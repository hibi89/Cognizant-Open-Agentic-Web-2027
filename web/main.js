import {recordJSON} from './parse.js'
import {inspect,receiving,drawTrace} from './inspection.js'
import {mountComparison} from './compare.js'
import {totals} from './totals.js'
import {brief,boxIndex,spans,rangeText} from './brief.js'
import {compare,mount} from './delta.js'
import {Engine} from './runtime/index.js'
import {checkNetwork} from './plan.js?v=04'
import {secondReview,safetyChecks} from './peer-check.js'
import {publish,examine} from './audit.js'
const $=s=>document.getElementById(s)
const tabs=[...document.querySelectorAll('button[data-n]')]
const engine=new Engine({originUrl:new URL('./',location.href).href})
const story=[
 ['The overlap is hidden in the total.','Both A and B claim serials 37–60. Ask for the missing serials and a revised claim from B.'],
 ['24 more boxes add only 20.','The third supplier also claims 73–76. Those four are already on sheet B. We still need 97–100.'],
 ['All serials appear on paper. 24 are disputed.','The new sheet covers 77–100. The original 24 serials still appear on two sheets. Ask B to release 37–60.'],
 ['One claim for every serial.','B now claims 61–76. No serial appears twice. A human can now compare the revised sheets with the physical delivery.']]
const trials=[[100,'HOLD',100,'HOLD'],[96,'HOLD',99,'HOLD'],[100,'HOLD',100,'CLEAR'],[100,'CLEAR',100,'CLEAR']]
let state,bundle,selected,cross
// Only independently checked sheets participate. Never let a reference publish a decision.
function trail(){
 if(!state||selected==null)return
 const wrap=$('trail'),title=$('trailTitle'),path=$('claimPath')
 path.replaceChildren()
 const code=String(selected+1).padStart(3,'0'),short=a=>a.join(' + ')||'Unclaimed'
 wrap.hidden=false
 if(!cross){
  title.textContent='Serial '+code+' · '+(cross===false?'Comparison unavailable':'Verifying comparison…')
  $('trailHint').textContent='Showing revision 0'+state.revision+' only.'
  return
 }
 const [prev,next]=cross
 const snapshots=prev.revision<state.revision&&state.revision<next.revision?[prev,state,next]:cross
 const first=state.revision===4?prev:state
 title.textContent='Compare  ·  R0'+first.revision+'  '+short(first.slots[selected])+'   →   R04  '+short(next.slots[selected])
 for(const snap of snapshots){
  const owners=snap.slots[selected],row=document.createElement('div')
  const label=document.createElement('b'),body=document.createElement('span')
  const active=snap.revision===state.revision
  label.textContent='R0'+snap.revision+(active?' · Selected':'')
  body.textContent=owners.map(o=>'Supplier '+o+'  '+snap.claims.find(c=>c.issuer===o).range.map(n=>String(n).padStart(3,'0')).join('–')).join('   /   ')||'No matching claim'
  row.append(label,body);path.append(row)
 }
 $('trailHint').textContent='Signed sheets for '+code+'. The selected revision stays in effect. Verify delivery separately.'
}
$('mapResult').onclick=()=>{
 if(!state)return
 $('trail').open=true
 $('caseTitle').focus({preventScroll:true});$('trail').parentElement.scrollIntoView({block:'start'})
}
const busy=value=>[...tabs,$('run'),$('question'),...$('cells').children,...$('exceptions').children].forEach(b=>b.disabled=value)
$('question').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('run').click()}
let answerEpoch=0, running=false, waiting=null
function invalidate(){
 answerEpoch++
 waiting=null
 const panel=$('report')
 panel.hidden=true
 panel.removeAttribute('aria-busy')
 panel.replaceChildren()
}
$('question').oninput=invalidate
$('checks').onclick=async()=>{
 try{$('checkResult').textContent='Blocked as expected · '+(await safetyChecks(engine)).join(' · ')}
 catch(e){$('checkResult').textContent='Could not verify every safeguard. '+e.message}
}
function choose(i,jump=false){
 invalidate()
 const input=$('question')
 if(/\d/.test(input.value)){
  try{boxIndex(input.value);input.value=input.value.replace(/\d+/,String(i+1))}
  catch{input.value='Who claimed box '+(i+1)+'?'}
 }
 pick(i)
 $('report').hidden=true
 if(jump){
  $('cells').children[i].focus({preventScroll:true})
  $('cells').scrollIntoView({block:'center'})
 }
}
function pick(i){
 selected=i
 inspect(state,i)
 trail()
 $('question').placeholder='Who claimed box '+(i+1)+'?'
 const serial=state.slots[i]
 $('mapResult').textContent=String(i+1).padStart(3,'0')+'  ·  '+(serial.length===0?'Unclaimed':serial.length===1?'Only '+serial[0]:serial.join(' + ')+' both claim')
 $('mapResult').dataset.multi=String(serial.length>1)
 $('mapResult').setAttribute('aria-label',$('mapResult').textContent+'. Inspect signed sheets')
 $('tip').textContent='Box '+String(i+1).padStart(3,'0')+'　·　'+(serial.length?'Claimed by '+serial.join(' and '):'No supplier has claimed this box.')
 Array.from($('cells').children).forEach((el,j)=>{el.tabIndex=j===i?0:-1;el.setAttribute('aria-pressed',String(j===i))})
}
$('cells').onkeydown=e=>{
 if(!state||e.target.disabled)return
 const columns=getComputedStyle($('cells')).gridTemplateColumns.split(' ').length
 const next={ArrowLeft:selected-1,ArrowRight:selected+1,ArrowUp:selected-columns,ArrowDown:selected+columns,Home:0,End:99}
 if(!Object.hasOwn(next,e.key))return
 e.preventDefault()
 choose(Math.max(0,Math.min(99,next[e.key])))
 $('cells').children[selected].focus()
 $('report').hidden=true
}
function fail(n,network=false,source=false){
 clearEvidence()
 $('headline').textContent='Evidence unavailable.'
 $('badge').textContent='UNVERIFIED'
 $('evidenceNote').textContent='No decision issued.'
 $('unavailable').hidden=false
 $('evidence').hidden=true
 $('question').placeholder='Evidence unavailable'
 $('failure').textContent=network?'The agent network could not start. Reload to try again.':source?'Could not load revision 0'+(n+1)+'. Check your connection and retry.':'Revision 0'+(n+1)+' could not be verified. Check the signed data and retry or choose another revision.'
 if(!network)tabs[n].setAttribute('data-failed','true')
 $('retry').onclick=()=>network?location.reload():show(n,true)
 tabs.forEach(b=>{b.disabled=network;b.setAttribute('aria-pressed','false')})
}
function clearEvidence(){
 $('contrast').hidden=true
 $('contrast').replaceChildren()
 invalidate()
 $('finding').hidden=true
 for(const tab of tabs)tab.removeAttribute('data-failed')
 $('evidence').hidden=true
 receiving(null)
 for(const id of ['verdict','action','exceptions'])$(id).replaceChildren()
 $('unavailable').hidden=true
 $('report').hidden=true
 publish(null);state=null;selected=null;bundle=null;cross=null
 $('trail').open=false;$('trail').hidden=true
 $('mapResult').removeAttribute('aria-label')
 for(const name of ['claimPath','trailHint','trailTitle'])$(name).replaceChildren()
 tabs.forEach(b=>b.setAttribute('aria-pressed','false'))
 $('question').placeholder='Waiting for verified evidence'
 $('delta').hidden=true;$('delta').replaceChildren()
 for(const key of ['counts','story','reason','sources','cells','tip','mapResult','report'])$(key).replaceChildren()
 $('headline').textContent='Checking serials…'
 $('badge').textContent='CHECKING';$('badge').className=''
 $('evidenceNote').textContent='Checking signatures…'
}
let revisionRequest=0
async function show(n,retry=false){
 const ticket=++revisionRequest
 let source=true
 clearEvidence()
 $('headline').textContent='Checking revision 0'+(n+1)+'…'
 busy(true);$('report').hidden=true
 try{
  const response=await fetch('./reports.json',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(6500)})
  if(!response.ok)throw Error('SOURCE')
  source=false
  const text=await response.text()
  const next=recordJSON(text)
  if(next.cases?.length!==4)throw Error('Incomplete series')
  if(ticket!==revisionRequest)return
  const checked=await examine(next,n)
  if(ticket!==revisionRequest)return
  bundle=next;state=checked;publish(state)
  $('evidence').hidden=false
  receiving(state)
  const {distinct,missing,duplicates,slots,total}=state
  tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(n===i)))
  $('headline').textContent=distinct+' distinct serials.'
  const contrast=$('contrast')
  contrast.replaceChildren()
  for(const [label,value] of [['Row count',total+' claimed'],['Unique IDs',distinct+' / 100'],['Ownership',duplicates?duplicates+' disputed':'No overlap'],['Still missing',missing+' IDs']]){
   const row=document.createElement('div'),name=document.createElement('small'),num=document.createElement('strong')
   name.textContent=label;num.textContent=value;row.append(name,num);contrast.append(row)
  }
  contrast.hidden=false
  $('badge').textContent=missing||duplicates?'ON HOLD':'REVIEW'
  $('badge').className=missing||duplicates?'':'good'
  $('counts').innerHTML=[[total,'Claimed'],[duplicates,'Repeated'],[missing,'Missing']].map(([v,t])=>'<div><strong>'+v+'</strong><small>'+t+'</small></div>').join('')
  $('story').textContent=story[n][0];$('reason').textContent=story[n][1]
  $('cells').replaceChildren(...slots.map((ids,i)=>{
   const b=document.createElement('button')
   b.textContent=i+1;b.className=['missing','one','two'][ids.length]
   b.setAttribute('aria-label','Box '+(i+1)+' '+(ids.join(' and ')||'missing'))
   b.onclick=()=>choose(i);return b
  }))
  brief(state,i=>choose(i,true))
  // Work directly from the verified sheets. A preview cannot change this line.
  const ranges=[]
  state.slots.forEach((s,i)=>{
   if(!s.includes('A')||!s.includes('B'))return
   if(ranges.length&&ranges.at(-1)[1]===i)ranges.at(-1)[1]=i+1
   else ranges.push([i+1,i+1])
  })
  const corrected=state.claims.find(x=>x.issuer==='B')?.range
  if(state.revision===3&&ranges.length)$('action').textContent='A and B both claim '+ranges.map(([lo,hi])=>String(lo).padStart(3,'0')+'–'+String(hi).padStart(3,'0')).join(', ')+'. Ask B to correct its report.'
  if(state.revision===4&&corrected)$('action').textContent='B now claims '+corrected.map(x=>String(x).padStart(3,'0')).join('–')+'. Check the physical delivery.'
  const box=$('question').value.match(/(?:box|serial|number)\s*#?\s*(\d+)\b/i)
  pick(box&&Number(box[1])>=1&&Number(box[1])<=100?Number(box[1])-1:[36,72,36,36][n])
  $('sources').innerHTML=state.claims.map(c=>'<div class="source">Supplier '+c.issuer+' <small>'+(c.range?'Serials '+c.range.join('–'):'No allocation')+'</small><span>'+(c.range?c.range[1]-c.range[0]+1:0)+'</span></div>').join('')
  $('evidenceNote').textContent=(retry?'Restored · ':'')+'Check complete · 3 demo signatures verified · revision '+(n+1)
  try{
   const diff=await compare(bundle,n)
   if(ticket!==revisionRequest)return
   mount($('delta'),diff)
   if(n<3){
    const label=document.createElement('p')
    label.textContent='Signed revision 0'+(n+1)+' stays on hold. Preview only.'
    $('delta').append(label)
   }
  }catch{
    if(ticket!==revisionRequest)return
    $('delta').hidden=false
    $('delta').textContent='Comparison unavailable. Check the signed reference.'
  }
  try{
   const checkedPair=await Promise.all([0,3].map(index=>index===n?state:examine(next,index)))
   if(ticket!==revisionRequest)return
   cross=checkedPair
  }catch{
   if(ticket!==revisionRequest)return
   cross=false
  }
  trail()
  busy(false)
 }catch{if(ticket===revisionRequest)fail(n,false,source)}
}
// Keep one owner of the engine. New input invalidates both queued and rendered work.
$('run').onclick=async()=>{
 if(!state||$('run').disabled)return
 const question=$('question').value.trim()||$('question').placeholder
 if(running&&waiting?.question===question&&waiting.ticket===revisionRequest)return
 invalidate()
 waiting={question,ticket:revisionRequest,epoch:answerEpoch}
 const r=$('report')
 r.dataset.kind='notice'
 r.hidden=false
 r.setAttribute('aria-busy','true')
 r.textContent=running?'Waiting to check your latest question…':'Checking all three issuer sheets…'
 if(running)return
 running=true
 try{
  while(waiting){
   const next=waiting
   waiting=null
   if(next.ticket!==revisionRequest||next.epoch!==answerEpoch||!state)continue
   await answer(next)
  }
 }finally{running=false}
}
async function answer({question,ticket:source,epoch}){
 const r=$('report')
 r.dataset.kind='notice'
 const current=()=>source===revisionRequest&&epoch===answerEpoch&&!!state
 try{
  r.textContent='Checking all three issuer sheets…'
  const boundary='Physical delivery is unverified. These signatures cover paperwork only. Ask a person to inspect the delivery.'
  const idx=boxIndex(question)
  if(idx!==null)pick(idx)
  if(/\b(physical(?:ly)?|actual(?:ly)? (?:here|present|received|delivered|arrived)|on site|in (?:our |the )?warehouse|deliver(?:ed|y|ies|ing)?|arriv(?:e|es|ed|al|ing)|receiv(?:e|es|ed|ing)|here|in stock|on hand|on the dock|unload(?:ed|ing)?|in hand)\b/i.test(question)){
   r.dataset.kind='notice'
   r.textContent=boundary
   return
  }
  if(idx!==null){
   // A serial alone does not turn an arbitrary request into a claim lookup.
   const q=question.toLowerCase().replace(/(?:box|serial|number)\s*#?\s*\d+\b/,'@').replace(/\s+/g,' ').replace(/[?.!]+$/,'').trim()
   if(/\b(?:approve|approved|approval|release|released|pay|paid|payment|transfer|transferred|hold|held|process|processed|clear|cleared|authorize|authorized|cancel|refund)\b/.test(q)){
    r.textContent='Review status applies to the whole order. This demo cannot authorize a box or move money. Ask “Is the order on hold?”'
    return
   }
   if(!/^(?:(?:please )?(?:(?:show(?: me)?|check|trace|inspect|find|look up)(?: (?:the )?(?:claims?|sources?) for)? |who (?:has |had )?(?:claims?|claimed|reported|listed|counted) |which (?:supplier|issuer|sheet)s? (?:claims?|claimed|reported|listed|counted) |(?:is|was) |what about |what happened to |(?:claims?|sources?) for )?@(?: (?:claimed(?: twice)?|counted twice|missing|unclaimed|duplicated|shared|disputed|covered|listed|a duplicate|claimed by whom))?|who (?:claims?|claimed) @ twice)$/.test(q)){
    r.textContent='Only claims are available for one box. Try “Who claimed box '+(idx+1)+'?” or ask about the whole order.'
    return
   }
  }
  const query=idx!==null?'Who claimed box '+(idx+1)+'?':/\bunclaimed\b/i.test(question)?'What is missing?':question
  const evidence=await checkNetwork(engine,query)
  if(!current())return
  if(evidence.summary.distinct!==state.distinct||evidence.receipt.version!==state.revision||evidence.order.length!==4)throw Error()
  const {distinct,duplicates,missing,claimed}=evidence.summary
  const reports=evidence.reports
  const serial=selected+1
  if(idx!==null&&idx!==selected)throw Error('SELECTION_DRIFT')
  const owners=reports.filter(c=>c.range&&serial>=c.range[0]&&serial<=c.range[1]).map(c=>c.issuer)
  if(reports.length!==3||JSON.stringify(reports)!==JSON.stringify(state.claims)||claimed!==state.total||duplicates!==state.duplicates||missing!==state.missing||
     owners.join()!==state.slots[selected].join()||evidence.receipt.status!==(missing||duplicates?'HELD':'READY FOR HUMAN REVIEW'))throw Error()
  const [a,b,c,d]=trials[state.revision-1]
  const agreed=a===c&&b===d
  r.dataset.kind=evidence.receipt.status==='HELD'?'held':'review'
  r.replaceChildren()

  const line=(tag,copy)=>{const el=document.createElement(tag);el.textContent=copy;r.append(el)}
  const ranges=qty=>spans(state.slots,qty).map(rangeText).join(', ')
  line('h2',idx!==null?'Box '+serial+' · '+(owners.length===0?'Unclaimed':owners.length===1?'One claim':'Competing claims'):evidence.intent==='receipt'?evidence.receipt.status:evidence.intent==='overlap'?
   (duplicates?'Repeated serials · '+ranges(2):'No competing claims'):
   (missing?'Missing serials · '+ranges(0):'All 100 serials are covered'))
  drawTrace(r,evidence)
  line('p','Box '+serial+' · '+(owners.length?'Claimed by '+owners.join(' and '):'Missing from every sheet')+'. The auditor counted '+distinct+' distinct serials across three verified sheets.')
  line('p','Signed revision 0'+state.revision+' · '+evidence.receipt.status+' · Physical delivery is unverified. No transfer initiated.')
  line('p',story[state.revision-1][1])
  line('h3','Recorded model test · '+(agreed?(a===distinct?'Matching counts':'Shared counting error'):'Different answers'))
  line('p','Inventory role: '+a+' / '+b+'　·　Challenge role: '+c+' / '+d)
  line('p','Saved answers from two prompts to the same Qwen3 4B model.')
  const steps={auditor:'Auditor',website_read_sources:'Read sheets',website_check_allocation:'Count serials',website_get_receipt:'Check status'}
  const trace=document.createElement('details'),head=document.createElement('summary'),log=document.createElement('pre')
  head.textContent='Inspect actual tool returns · local run'
  log.textContent=JSON.stringify({read_sources:evidence.reports,check_allocation:evidence.summary,get_receipt:evidence.receipt},null,2)
  trace.append(head,log);r.append(trace)
  line('p','Live route · Reviewer → '+evidence.order.map(step=>steps[step]).join(' → '))
  const snapshot=JSON.stringify({synthetic:true,selected:serial,owners,summary:evidence.summary,receipt:evidence.receipt,toolOrder:evidence.order,keys:bundle.keys,reports:bundle.cases[state.revision-1]},null,2)
  const ticket=revisionRequest, version=state.revision
  const actions=document.createElement('div')
  actions.className='downloads'
  const message=document.createElement('div')
  message.setAttribute('role','status')
  const active=()=>ticket===revisionRequest&&state?.revision===version&&actions.isConnected&&!r.hidden
  function option(title,caption,compact){
   const cell=document.createElement('div')
   const button=document.createElement('button')
   button.textContent=title
   const note=document.createElement('small')
   note.textContent=caption
   button.onclick=async()=>{
    if(!active()||actions.dataset.busy==='yes')return
    actions.dataset.busy='yes'
    message.textContent='Rechecking signed reports…'
    try{
     const minimal=await totals(JSON.parse(snapshot),version)
     if(!active())return
     const data=compact?JSON.stringify(minimal,null,2):snapshot
     const link=document.createElement('a')
     link.href=URL.createObjectURL(new Blob([data],{type:'application/json'}))
     link.download=(compact?'totals-r':'sample-08-r')+version+'.json'
     link.click()
     setTimeout(()=>URL.revokeObjectURL(link.href),5000)
     message.textContent='Download requested · revision '+version+' · '+(compact?'totals only':'full evidence')
    }catch{
     if(active())message.textContent='Could not verify this revision. Nothing exported.'
    }finally{actions.dataset.busy='no'}
   }
   cell.append(button,note);actions.append(cell)
  }
  option('Save totals (.json)','Counts and review status only. No supplier names or serials.',true)
  option('Save evidence (.json)','Internal review. Includes all signed sheets and serials.',false)
  r.insertBefore(actions,r.querySelector('h3'))
  actions.after(message);mountComparison(message,snapshot,version,active)
  const details=document.createElement('details')
  const summary=document.createElement('summary')
  summary.textContent='Optional · Check the receiving policy'
  const info=document.createElement('p')
  info.textContent='Load three public files from raw.githubusercontent.com for this check? GitHub receives a web request including your IP. The policy runs here on two counts. Your question, shipment and credentials stay in this browser.'
  const allow=document.createElement('button'),deny=document.createElement('button')
  allow.textContent='Allow once';deny.textContent='Keep local'
  const status=document.createElement('p');status.setAttribute('role','status')
  details.append(summary,info,allow,deny,status);r.append(details)
  const run=async ok=>{
   allow.disabled=deny.disabled=true
   status.textContent='Checking…'
   try{
    const answer=await secondReview(engine,evidence.summary,ok)
    status.textContent='Receiving policy · '+answer+' Local execution · No private context.'
   }catch(e){
    status.textContent=ok?'Policy unavailable. No external confirmation.':'Permission denied. No external request sent.'
    if(ok)console.warn('Policy check failed',e.message)
   }
  }
  allow.onclick=()=>run(true);deny.onclick=()=>run(false)
 }catch(e){if(!current())return;if(e.message==='INVALID_BOX'){r.textContent='Choose one box from 1 to 100. For example, “Who claimed box 37?”';return}if(e.message!=='UNKNOWN_QUESTION')console.warn('Review failed',e.name,e.message.slice(0,120));r.textContent=e.message==='UNKNOWN_QUESTION'?'Physical delivery is unverified. Try “Which boxes overlap?”, “What is missing?” or “Is the order on hold?”':'This run could not be verified. No decision was issued.'}
 finally{
  if(current()){
   r.removeAttribute('aria-busy')
   if([$('run'),$('question'),document.body].includes(document.activeElement)){
    r.focus({preventScroll:true});r.scrollIntoView({block:'start'})
   }
  }
 }
}
tabs.forEach((b,i)=>b.onclick=()=>show(i))
busy(true)
try{

  await engine.loadTop()
  if(engine.top.network.name!=='order_review'||engine.top.network.findFrontMan()!=='reviewer')throw Error('NETWORK_MISMATCH')
 await show(0)
}catch{fail(0,true)}
