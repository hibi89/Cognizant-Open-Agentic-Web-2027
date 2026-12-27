import {Engine,validateNetwork,AgentNetwork} from './runtime/index.js'
import {peer,remoteFiles,secondReview,safetyChecks} from './peer-check.js'
import {manifestRequest,definitionRequest,readPublic,describeNetwork} from './network-check.js'
const $=id=>document.getElementById(id)
const set=(id,v)=>{$(id).textContent=v}
const own=new URL('./',location.href)
let pending,epoch=0,abort=null
const add=(target,tag,text)=>{const n=document.createElement(tag);n.textContent=text;target.append(n);return n}
const row=(title,detail)=>{const n=add($('output'),'li','');add(n,'strong',title);add(n,'span',detail)}
const state=(key,status,title,explanation)=>{
 $('review').dataset.status=key;set('step',status+' / 2');set('title',title);set('status',explanation)
}
function preview(req){
 pending=req
 set('purpose',req?req.purpose:'No request pending')
 set('destination',req?.url||'')
 set('allow',req?.kind==='definition'?'Read definition':req?'Read manifest':'Start over')
 $('allow').disabled=false
 $('deny').disabled=!req
}
function cancel(){
 epoch++;abort?.abort();abort=null
}
function refresh(){
 cancel()
 set('output','')
 try{
  const req=manifestRequest($('base').value.trim(),$('network').value.trim())
  state('idle',0,'No files requested.','Start with the manifest. Check the definition address before allowing the second request.')
  preview(req)
 }catch(e){
  preview(null);$('allow').disabled=true
  state('blocked',0,'Check the address.',e.message)
 }
}
function setSite(base,name){
 $('base').value=base;$('network').value=name;refresh()
}
$('base').oninput=$('network').oninput=refresh
$('here').onclick=()=>setSite(own.href,'order_review')
$('other').onclick=()=>setSite(peer+'/','receiving_policy')
$('deny').onclick=()=>{
 const number=pending?.kind==='definition'?1:0
 cancel();preview(null)
 state('blocked',number,'Permission declined.',number?'The definition was not requested.':'No request was sent.')
}
$('allow').onclick=async()=>{
 if(!pending)return refresh()
 const req=pending
 const key=++epoch
 $('allow').disabled=true
 const step=req.kind==='manifest'?0:1
 state('loading',step,'Reading one file…',req.origin)
 abort=new AbortController()
 try{
  const {data,access,bytes}=await readPublic(req,true,abort.signal)
  if(key!==epoch)return
  if(!step){
   const next=definitionRequest(req,data)
   row(req.network+' → '+next.front,access+' · '+bytes+' bytes')
   preview(next)
   state('loaded',1,'Exact match found.',next.origin!==req.origin?'The definition is on a different origin. Check the destination before continuing.':'Confirm the definition address to inspect the graph.')
   $('allow').focus({preventScroll:true})
   return
  }
  const d=describeNetwork(req,data)
  const actual=new AgentNetwork(data,d.network), check=validateNetwork(actual)
  if(check.errors.length||actual.findFrontMan()!==d.front)throw Error('Graph validation failed. Check the declared front agent and all tool references.')
  row(d.agents.length+' agent'+(d.agents.length===1?'':'s'),d.agents.join('  →  '))
  row(d.siteTools.length+' site actions',d.siteTools.map(x=>x.replace(/^website_/,'')).join(' · ')||'None declared')
  row('Definition',access+' · '+bytes+' bytes')
  if(check.warnings.length)row('Runtime warnings',check.warnings.slice(0,3).join(' ').slice(0,380))
  state('loaded',2,'The graph is readable.','The declared front agent and graph passed structural checks. No tools or models were called.')
  preview(null)
 }catch(e){
  if(key!==epoch)return
  state('blocked',step,'Check stopped.',e instanceof TypeError||e.name==='TimeoutError'?'No readable response. Check the address, CORS and redirect policy.':e.message.slice(0,180))
  preview(req)
 }
}
setSite(own.href,'order_review')
for(const f of remoteFiles)add($('files'),'li',f)
async function getEngine(){
 const engine=new Engine({originUrl:own.href});await engine.loadTop()
 return engine
}
$('remote').onclick=async()=>{
 const m=$('missing'),d=$('duplicate')
 if(!m.reportValidity()||!d.reportValidity()||!Number.isSafeInteger(m.valueAsNumber)||!Number.isSafeInteger(d.valueAsNumber)){
  set('opinion','Enter two whole numbers between 0 and 100.');return
 }
 const summary={missing:m.valueAsNumber,duplicates:d.valueAsNumber}
 const controls=[$('remote'),$('decline'),m,d]
 controls.forEach(x=>x.disabled=true)
 set('opinion','Reading the pinned policy and running it locally…')
 try{
  const value=await secondReview(await getEngine(),summary,true)
  set('opinion',value+'  ·  3 public files read, receiving_policy executed locally, no private fields.')
 }catch{set('opinion','The second site was unavailable or could not be verified. No policy result.')}
 finally{controls.forEach(x=>x.disabled=false)}
}
$('decline').onclick=()=>set('opinion','Permission declined. No new policy request was made.')
$('missing').oninput=$('duplicate').oninput=()=>set('opinion','The sample changed. Run again for a fresh result.')
$('guards').onclick=async()=>{
 $('guards').disabled=true
 set('guardReport','Checking locally…')
 try{
  const stops=await safetyChecks(await getEngine())
  set('guardReport',stops.length+' stopped · '+stops.join(' · ')+'. No third-party request.')
 }catch{set('guardReport','Incomplete checks. No pass recorded.')}
 finally{$('guards').disabled=false}
}
