import {router,classify,nextAction} from './router.js'
export async function checkNetwork(engine,question='',choice=null){
  const intent=choice?.intent??classify(question)
  if(!['receipt','coverage','overlap','unknown'].includes(intent))throw Error('BAD_CHOICE')
  const completedTools=[]
  if(intent==='unknown')throw Error('UNKNOWN_QUESTION')
  if(engine.userRouter.baseUrl!==router||engine.byokKey)throw Error('ROUTER')
  engine.resetHistory()
  const seen=new Map(),order=[]
  let failure
  const originals=[]
  for(const entry of engine.actions.entries.values()){
    const fn=entry.execute
    originals.push(()=>{entry.execute=fn})
    entry.execute=async(...args)=>{
      try{
        const data=await fn(...args)
        seen.set(entry.name,data);completedTools.push({tool:entry.name,result:structuredClone(data)})
        return data
      }catch(e){failure=e;throw e}
    }
  }
  const llm=engine.top.llm
  engine.top.llm={mock:false,baseUrl:router,
    async chat({tools,messages,signal,onContentDelta}){
      signal?.throwIfAborted()
      const names=tools.map(t=>t.function.name)
      const completed=new Set(messages.flatMap(m=>m.tool_calls||[]).map(t=>t.function.name))
      let next=nextAction(intent,names,completed)
      const counts=seen.get('check_allocation')
      if(choice&&!next&&counts&&seen.has('read_sources')&&names.includes('website_read_sources')){
        if(counts.missing&&!seen.has('request_evidence'))next='website_request_evidence'
        else if(counts.duplicates&&!seen.has('resolve_ownership'))next='website_resolve_ownership'
      }
      if(!next){
        const content=JSON.stringify({synthetic:true,intent,summary:seen.get('check_allocation'),receipt:seen.get('get_receipt')})
        onContentDelta?.(content)
        return {toolCalls:[],content}
      }
      if(!names.includes(next))throw Error('MISSING_TOOL '+next)
      order.push(next)
      const args=next==='auditor'?{request:'Check signed reports for '+intent+'.'}:{}
      return {content:'',toolCalls:[{id:'step'+order.length,type:'function',function:{name:next,arguments:JSON.stringify(args)}}]}
    }}
  try{
    const res=await engine.run(question||'How many distinct boxes are here?')
    if(JSON.parse(res).intent!==intent)throw Error('INTENT_MISMATCH')
    if(failure)throw failure
    const counts=seen.get('check_allocation')
    const expected=3+(choice?Number(!!counts?.missing)+Number(!!counts?.duplicates):0)
    if(seen.size!==expected||!order.includes('auditor'))throw Error('NETWORK_STEP '+order.join(' / '))
    return {completedTools,summary:seen.get('check_allocation'),reports:seen.get('read_sources'),receipt:seen.get('get_receipt'),order,intent}
  }finally{
    engine.top.llm=llm
    originals.forEach(restore=>restore())
  }
}
