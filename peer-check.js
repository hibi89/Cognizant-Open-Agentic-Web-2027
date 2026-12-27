import {Engine,AgentNetwork,validateNetwork} from './runtime/index.js'
import {RemoteRegistry} from './runtime/remote.js'
import {DeadlineClock,consumeRemoteBudget,consumeAgentBudget} from './runtime/runner.js'
import {router,receive,outcomes} from './router.js'
export const peer='https://raw.githubusercontent.com/hibi89/hibi89.github.io/9ab61b5ef9b6a7bcdcf939167db77e24d9f64dfd/count-once/peer'
const name='receiving_policy'
const ref=peer+'/'+name
function assert(ok,why){if(!ok)throw Error(why)}
const budget=()=>({remoteCalls:0,peerCalls:new Map(),maxRemoteCalls:1,maxCallsPerPeer:1,agentCalls:0,maxAgentCalls:1,deadline:Date.now()+10000})
export const remoteFiles=Object.freeze(['agent-manifest.json','receiving.network.json','links.json'].map(f=>peer+'/'+f))
export async function secondReview(first,summary,consented,signal){
 signal?.throwIfAborted()
 assert(consented===true,'Permission denied. The review stayed on this page.')
 const {missing,duplicates}=summary
 const expected=outcomes[receive(missing,duplicates)]
 assert(first?.userRouter?.baseUrl===router&&!first.byokKey,'Unexpected caller router')
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./policy-worker.js',import.meta.url),{type:'module',credentials:'omit'})
  const close=()=>{clearTimeout(timer);signal?.removeEventListener('abort',stop);worker.terminate()}
  const stop=()=>{close();reject(Error('The review was cancelled.'))}
  signal?.addEventListener('abort',stop,{once:true})
  const fail=()=>{close();reject(Error('The policy could not be verified.'))}
  const timer=setTimeout(fail,14000)
  worker.onerror=e=>{e.preventDefault();fail()}
  worker.onmessage=({data})=>{
   if(data?.answer!==expected||data.reads!==3)return fail()
   close();resolve(expected)
  }
  // A fresh worker for one consent grant. No top-level history crosses this boundary.
  worker.postMessage({missing,duplicates})
 })
}
export async function evaluatePolicy(first,summary,consented){
 assert(consented===true,'Permission denied. The review stayed on this page.')
 const engine=new Engine({originUrl:first.top.base})
 await engine.loadTop()
 assert(engine.userRouter.baseUrl===router&&!engine.byokKey,'Unexpected caller router')
 const chain=[RemoteRegistry.keyOf(engine.top.base,engine.top.network.name)]
 const composition=budget()
 composition.clock=new DeadlineClock(composition)
 const denied=consumeRemoteBudget(composition,ref)
 if(denied)throw Error(denied)
 const session=await engine.resolveRemote(ref,chain,null,engine.top.manifest)
 assert(session.network.name===name&&session.network.findFrontMan()==='receiving','Unexpected network')
 assert(!session.bundleUrl&&session.llm.baseUrl===router&&!session.llm.apiKey,'Router changed')
 const {missing,duplicates}=summary
 const input=JSON.stringify({missing,duplicates})
 // Reuse the caller's local inference adapter. The peer supplies declarative
 // policy instructions only. No delegated prompt leaves the browser.
 session.llm={baseUrl:router,mock:false,async chat({messages,tools,signal}){
  signal?.throwIfAborted()
  assert(!tools?.length&&messages.some(m=>m.role==='user'&&m.content===input),'Unexpected peer context')
  const doc=JSON.parse(input)
  const instructions=messages.filter(m=>m.role==='system').map(m=>m.content).join(' ')
  const labels=instructions.match(/return one of ([A-Z]+), ([A-Z]+), ([A-Z]+), (?:or )?([A-Z]+)\./i)
  assert(labels,'Unrecognized policy')
  const index=1+(doc.missing===0?1:0)+(doc.duplicates===0?2:0)
  const outcome=labels[index]
  assert(Object.hasOwn(outcomes,outcome),'Unsupported action')
  return {content:outcome,toolCalls:[]}
 }}
 const {result,slyData}=await session.invoke({user_message:{text:input},sly_data:{}},{chain,composition})
 assert(!Object.keys(slyData||{}).length&&result.text===receive(missing,duplicates),'Unverified response')
 return outcomes[result.text]
}
export async function safetyChecks(engine){
 const blocked=[]
 async function expect(name,fn,pattern){
  try{await fn()}catch(e){if(pattern.test(e.message)){blocked.push(name);return}}
  throw Error('Check failed: '+name)
 }
 await expect('Denied origin',()=>engine.resolveRemote('https://denied.invalid/test',[],null,engine.top.manifest),/Policy:/)
 await expect('No consent',()=>secondReview(engine,{},false),/Permission denied/)
 const registry=new RemoteRegistry()
 await expect('Cycle',()=>registry.checkCycle([RemoteRegistry.keyOf(peer,name)],peer,name),/cycle/)
 const b=budget()
 assert(!consumeAgentBudget(b),'Unexpected initial budget')
 assert(consumeAgentBudget(b),'Agent budget not enforced')
 blocked.push('Agent limit')
 const invalid={tools:[{name:'broken',instructions:'Read',tools:['absent_agent']}]}
 await expect('Missing agent',()=>{
   const v=validateNetwork(new AgentNetwork(invalid,'invalid'))
   if(v.errors.length)throw Error('Invalid reference: '+v.errors.join(','))
 },/Invalid reference|absent_agent/)
 return blocked
}
