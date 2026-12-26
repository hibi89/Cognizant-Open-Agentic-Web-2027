import {router} from './router.js'
import {decide} from './choice.js'
import {inspect,countView,draftFor} from './allocation.js'
const names={
 compare_reports:'Check all three signatures against the pinned issuers and compare assignments with the original report.',
 count_serials:'Count serials in the current unverified copy. Never use this count for approval.',
 draft_recheck:'Prepare an unsent request only for issuers whose signatures did not verify.'
}
let active=null
const ensure=(x)=>{if(!x)throw Error('Incomplete audit')}
export function registerProof(actions){
 for(const [name,description] of Object.entries(names)){
  actions.register({name,description,effect:'read',inputSchema:{type:'object',properties:{},additionalProperties:false},execute:async function handled(){
   const s=active
   ensure(s&&[...s.actions.entries.values()].some(e=>e.name===name&&e.execute===handled)&&!s.log.some(l=>l.tool===name))
   let data
   if(name==='compare_reports'){data=await inspect(s.original,s.current,s.lot);s.report=data}
   if(name==='count_serials'){data=countView(s.current);s.count=data}
   if(name==='draft_recheck'){ensure(s.report&&s.count&&s.report.failed.length);data=draftFor(s.report);s.draft=data}
   ensure(data&&s===active)
   s.log.push({tool:name,result:structuredClone(data)})
   return structuredClone(data)
  }})
 }
}
export function route(q){
 const choice=decide(q),tokens=q.match(/\d+/g)||[]
 if(!q.trim()||q.length>140||tokens.length>1||tokens.some(n=>!(+n>=1&&+n<=100))||!['coverage','overlap'].includes(choice.intent))return null
 return {...choice,serial:tokens.length?+tokens[0]:null}
}
export async function runProof(engine,original,current,lot,question){
 const choice=route(question)
 if(!choice)throw Error('Question outside scope')
 if(active||engine.userRouter.baseUrl!==router||engine.byokKey)throw Error('Network unavailable')
 engine.resetHistory()
 const s={original:structuredClone(original),current:structuredClone(current),actions:engine.actions,lot,log:[],order:[]}
 const prior=engine.top.llm
 const sequence=choice.intent==='coverage'?['count_serials','compare_reports']:['compare_reports','count_serials']
 active=s
 try{
  engine.top.llm={mock:false,baseUrl:router,async chat({tools,messages,signal,onContentDelta}){
   signal?.throwIfAborted()
   const available=tools.map(t=>t.function.name)
   const done=new Set(messages.flatMap(m=>m.tool_calls||[]).map(t=>t.function.name))
   let next
   if(available.includes('auditor')){
    if(!done.has('auditor'))next='auditor'
   }else{
    const todo=[...sequence]
    if(s.report?.failed.length)todo.push('draft_recheck')
    next=todo.map(t=>'website_'+t).find(t=>!done.has(t))
   }
   if(!next){
    ensure(s.report&&s.count)
    const content=JSON.stringify({lot,decision:s.report.decision,failed:s.report.failed,issued:false,synthetic:true})
    onContentDelta?.(content)
    return {toolCalls:[],content}
   }
   ensure(available.includes(next)&&!s.order.includes(next))
   s.order.push(next)
   const args=next==='auditor'?{request:'Review '+lot+' for '+choice.intent+(choice.serial?' regarding serial '+choice.serial:'')+'. Never authorize receipt.'}:{}
   return {content:'',toolCalls:[{id:'review'+s.order.length,type:'function',function:{name:next,arguments:JSON.stringify(args)}}]}
  }}
  const response=JSON.parse(await engine.run(question))
  const expected=[...sequence]
  if(s.report?.failed.length)expected.push('draft_recheck')
  ensure(s.report&&response.lot===lot&&response.decision===s.report.decision&&JSON.stringify(s.count)===JSON.stringify(s.report.count))
  ensure(s.order[0]==='auditor'&&s.order.length===1+expected.length&&s.log.length===expected.length&&expected.every((n,i)=>s.log[i].tool===n&&s.order[i+1]==='website_'+n))
  ensure(!s.report.failed.length||s.draft?.sent===false&&s.draft.recipients.length===s.report.failed.length)
  const rangeOwners=(docs)=>docs.filter(({body:{range:[a,b]}})=>a<=choice.serial&&b>=choice.serial).map(d=>d.body.issuer)
  const focus=choice.serial?{serial:choice.serial,original:rangeOwners(s.original.docs),copy:rangeOwners(s.current.docs)}:null
  return {question,choice,focus,report:s.report,draft:s.draft||null,requested:s.order,completed:s.log,original:s.original,copy:s.current}
 }finally{engine.top.llm=prior;active=null}
}

