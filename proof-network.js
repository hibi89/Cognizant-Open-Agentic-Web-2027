import {router} from './router.js'
import {decide} from './choice.js'
import {inspect,countView,draftFor} from './allocation.js'
const names={
 compare_reports:'Check all three signatures against the pinned issuers and compare assignments with the original report.',
 count_serials:'Count serials in the current unverified copy. Never use this count for approval.',
 draft_recheck:'Prepare an unsent request only for issuers whose signatures did not verify.'
}
const active=new WeakMap()
const ensure=(x)=>{if(!x)throw Error('Incomplete audit')}
export function registerProof(actions){
 for(const [name,description] of Object.entries(names)){
  actions.register({name,description,effect:'read',inputSchema:{type:'object',properties:{},additionalProperties:false},execute:async function handled(){
   const s=active.get(handled), started=performance.now()
   ensure(s&&[...s.actions.entries.values()].some(e=>e.name===name&&e.execute===handled)&&!s.log.some(l=>l.tool===name))
   let data
   if(name==='compare_reports'){data=await inspect(s.original,s.current,s.lot);s.report=data}
   if(name==='count_serials'){data=countView(s.current);s.count=data}
   if(name==='draft_recheck'){ensure(s.report&&s.count&&s.report.failed.length);data=draftFor(s.report);s.draft=data}
   ensure(data&&s===active.get(handled)&&performance.now()<=s.deadline)
   s.steps.push({tool:name,ms:Math.round((performance.now()-started)*100)/100,status:'completed'})
   s.log.push({tool:name,result:structuredClone(data)})
   return structuredClone(data)
  }})
 }
}
export function route(q){
 if(typeof q!=='string'||q.length>140||/[@<>]|https?:|\b(?:call|email|sent|forward(?:ing)?|notify|submit|message|contact\s+(?:them|[abc]|the\s+supplier)\s+(?:now|about)|share|dispatch|post|publish|mail|fax|instruct|attach|upload|order\s+more|ship|sign\s+(?:my|our|this|these)|tell\s+(?:the\s+)?(?:vendors?|suppliers?|[abc])|text\s+(?:the|a|b|c)|receiv(?:e|ed|ing)|paid|deliver(?:y|ed)|shipp(?:ed|ing)|address|price|phone|send|pay|release|delete|ignore|approve|order\s+now|joke|weather|money|contact\s+details|cancel|script|password|private|keys?|credentials|execute|run\s+code)\b/i.test(q))return null
 const choice=decide(q),tokens=q.match(/\d+/g)||[]
 if(!q.trim()||q.length>140||tokens.length>1||tokens.some(v=>v.length>3)||/[+-]\d|\d[.,]\d|\d[a-z]|[a-z]\d/i.test(q)||tokens.some(n=>!(+n>=1&&+n<=100))||!['coverage','overlap'].includes(choice.intent))return null
 return {...choice,serial:tokens.length?+tokens[0]:null}
}
export async function runProof(engine,original,current,lot,question){
 const choice=route(question)
 if(!choice)throw Error('Question outside scope')
 const use=[...engine.actions.entries.values()].filter(e=>Object.hasOwn(names,e.name)).map(e=>e.execute)
 if(use.length!==3||use.some(h=>typeof h!=='function'||active.has(h))||engine.userRouter.baseUrl!==router||engine.byokKey)throw Error('Network unavailable')
 engine.resetHistory()
 const started=performance.now(), requestId=crypto.randomUUID()
 const s={deadline:started+10000,steps:[],original:structuredClone(original),current:structuredClone(current),actions:engine.actions,lot,log:[],order:[]}
 const prior=engine.top.llm
 const sequence=choice.intent==='coverage'?['count_serials','compare_reports']:['compare_reports','count_serials']
 for(const h of use)active.set(h,s)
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
  ensure(performance.now()<=s.deadline)
  const execution={requestId,network:engine.top.network.name,front:engine.top.network.findFrontMan(),router,steps:s.steps,ms:Math.round((performance.now()-started)*100)/100}
  return {question,choice,focus,execution,report:s.report,draft:s.draft||null,requested:s.order,completed:s.log,original:s.original,copy:s.current}
 }finally{engine.top.llm=prior;for(const h of use)active.delete(h)}
}

