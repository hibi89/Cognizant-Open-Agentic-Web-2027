import {reviewCopy} from './summary.js'
import {Engine} from './runtime/index.js'
import {inspect,variant,draftFor,countView} from './allocation.js'
import {runProof} from './proof-network.js'
const $=id=>document.getElementById(id)
function put(host,tag,value,css=''){
 const node=document.createElement(tag)
 node.textContent=value
 if(css)node.className=css
 host.append(node)
 return node
}
function shuffle(list){
 const items=list.slice()
 for(let i=items.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1))
  ;[items[i],items[j]]=[items[j],items[i]]
 }
 return items
}
const digits=x=>String(x).padStart(3,'0')
const span=a=>a.map(digits).join('–')
const panels=['welcome','workArea','between','resultsArea']
const human={direct:'Direct',guided:'Guided'}
const answer=s=>s==='inspect'?'Inspect':s.split(',').join('+')
const plan=[],records=[]
let live=false,started=0,hidden=false,locked=false,peek=0
function display(name){
 for(const item of panels)$(item).hidden=item!==name
 window.scrollTo({top:0,behavior:'instant'})
 const title=$(name).querySelector('h1')
 if(title)title.focus({preventScroll:true})
}
function touch(){if(live&&document.hidden)hidden=true}
document.addEventListener('visibilitychange',touch)
window.addEventListener('pagehide',()=>{if(live)hidden=true})
window.addEventListener('blur',()=>{if(live)hidden=true})
$('paperwork').addEventListener('toggle',()=>{if(live&&$('paperwork').open)peek++})
function drawTable(host,items,cl='fieldrow'){
 const div=put(host,'div','',cl)
 for(const item of items){
  if(Array.isArray(item))put(div,'span',item[0],item[1])
  else put(div,'span',item)
 }
}
async function prepare(){
 const rows=(await(await fetch('batch.json',{cache:'no-store'})).json()).filter((_,i)=>i%4===3)
 if(rows.length!==25)throw Error('Orders missing')
 const engine=new Engine({originUrl:new URL('./',location.href).href})
 await engine.loadTop()
 const selection=shuffle(rows).slice(0,6),arms=shuffle(['direct','guided'])
 const mix=arms.map(()=>shuffle(['original','move','foreign']))
 for(const [i,original] of selection.entries()){
  const arm=arms[i%2],kind=mix[i%2][Math.floor(i/2)]
  const other=rows[(rows.indexOf(original)+1)%rows.length]
  const current=variant(original,other,kind),lot=original.lot
  const serial=digits(original.docs[0].body.range[1])
  const query='Who claimed laptop '+serial+'?'
  let report,draft,focus=null,trace=[]
  if(arm==='direct'){
   const count=countView(current)
   report=await inspect(original,current,lot)
   if(JSON.stringify(count)!==JSON.stringify(report.count))throw Error('Counts disagree')
   draft=report.failed.length?draftFor(report):null
  }else{
   const s=await runProof(engine,original,current,lot,query)
   report=s.report;draft=s.draft;focus=s.focus;trace=s.completed.map(x=>x.tool)
  }
  if(!['HOLD_SIGNATURE','INSPECT'].includes(report.decision)||report.rows.length!==3||report.sent||draft?.sent)throw Error('Unsafe trial')
  plan.push({lot,arm,kind,report,draft,trace,query,focus})
 }
 $('startTask').textContent='Start six orders　→'
 $('startTask').disabled=false
}
function openCase(){
 if(live||locked||plan.length!==6||records.length>=6)return
 locked=true
 const data=plan[records.length],{arm,report,draft,lot}=data
 $('position').textContent=String(records.length+1).padStart(2,'0')+'   /   06'
 $('orderhead').textContent=lot
 $('arm').textContent=human[arm].toUpperCase()+'    /    SYNTHETIC'
 $('askline').textContent=data.query
 $('totals').textContent=report.count.distinct+' distinct serials   ·   100 ordered'
 $('evidence').replaceChildren()
 drawTable($('evidence'),['Supplier','Original','Copy','Signature'])
 for(const x of report.rows){
  drawTable($('evidence'),[x.issuer,span(x.before),[span(x.submitted),x.bodyEqual?'':'bad'],[x.valid?'Verified':'Mismatch',x.valid?'good':'fail']])
 }
 $('guidance').hidden=false
 $('guidance').dataset.mode=arm
 const suggestion=reviewCopy(report,draft).next
 $('suggestion').textContent=suggestion
 if(arm==='guided'){
  $('path').textContent='Reviewer → Auditor   /   '+data.trace.map(x=>({compare_reports:'Signatures',count_serials:'Count',draft_recheck:'Drafts'})[x]).join(' → ')
  const info=data.focus
  const origin=info.original.join(' + '),now=info.copy.join(' + ')
  $('reason').textContent='Serial '+digits(info.serial)+' · '+origin+' → '+now+'. '+(report.changed.length?'The paperwork changed.':draft?'One signature fails despite matching ranges.':'All signatures verify. Check delivery in person.')
 }else{
  $('path').textContent='Direct   /   Standard rule'
  $('reason').textContent=report.count.missing+' missing · '+report.count.duplicate+' duplicates. Contact issuers of unmatched reports.'
 }
 $('paperwork').open=false
 $('letterTitle').textContent=draft?'View unsent drafts':'View receiving note'
 $('letters').replaceChildren()
 if(draft){
  for(const {recipient,text} of draft.messages){
   const a=put($('letters'),'article','')
   put(a,'strong',recipient);put(a,'p',text)
  }
 }else put($('letters'),'p','Inspect all laptops before accepting delivery. No supplier messages drafted.')
 $('pick').disabled=true
 display('workArea')
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  started=performance.now();live=true;locked=false;peek=0;hidden=!!document.hidden
  $('pick').disabled=false
 }))
}
$('pick').addEventListener('click',event=>{
 const selected=event.target.closest('[data-pick]')?.dataset.pick
 if(!live||locked||!selected)return
 live=false;locked=true;$('pick').disabled=true
 const {lot,arm,kind,report}=plan[records.length],expected=report.failed.join(',')||'inspect'
 const chosen=selected==='inspect'?[]:selected.split(',')
 const correct=expected===selected
 records.push({position:records.length+1,arm,lot,kind,expected,selected,correct,
  missed:report.failed.filter(k=>!chosen.includes(k)).length,extra:chosen.filter(k=>!report.failed.includes(k)).length,
  premature:report.failed.length>0&&selected==='inspect',openings:peek,
  elapsedMs:Math.round(performance.now()-started),interrupted:hidden})
 if(records.length===6)finish()
 else{
  $('saved').textContent='Decision '+records.length+' recorded.'
  $('progress').textContent='Next up · '+human[plan[records.length].arm]+'. The clock is stopped.'
  display('between')
 }
 locked=false
})
function seconds(n){return n==null?'—':(n/1000).toFixed(2)+' s'}
function aggregate(arm){
 const events=records.filter(r=>r.arm===arm)
 const times=events.filter(r=>!r.interrupted).map(r=>r.elapsedMs).sort((a,b)=>a-b)
 const total=k=>events.reduce((n,x)=>n+Number(x[k]),0)
 const medianMs=times.length?(times[Math.floor(times.length/2)]+times[Math.floor((times.length-1)/2)])/2:null
 return {arm,n:events.length,correct:total('correct'),missed:total('missed'),extra:total('extra'),premature:total('premature'),timed:times.length,medianMs}
}
function finish(){
 const outcomes=['direct','guided'].map(aggregate)
 for(const a of outcomes){
  const card=put($('cards'),'article','')
  put(card,'h2',human[a.arm]);put(card,'strong',a.correct+' / '+a.n+' correct')
  for(const [metric,value] of [['Median · '+a.timed+' timed',seconds(a.medianMs)],['Missed / extra',a.missed+' / '+a.extra],['Premature inspection',a.premature]]){
   const line=put(card,'div','','totalrow')
   put(line,'span',metric);put(line,'b',value)
  }
 }
 drawTable($('details'),['Order','Mode','Choice','Needed','Time'],'logfield')
 for(const r of records)drawTable($('details'),[r.lot,human[r.arm],[answer(r.selected),r.correct?'good':'bad'],answer(r.expected),r.interrupted?'—':seconds(r.elapsedMs)],'logfield')
 $('explain').textContent='Synthetic cases. Dashes exclude interrupted timings. Your local results describe these six decisions only. No supplier was contacted.'
 $('download').onclick=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify({version:1,source:'local browser, participant not verified',synthetic:true,precomputed:true,metric:'display to first decision, milliseconds',records,outcomes},null,2)],{type:'application/json'}))
  const a=document.createElement('a');a.href=url;a.download='count-once-six-decisions.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
 }
 display('resultsArea')
}
$('startTask').onclick=openCase
$('step').onclick=openCase
prepare().catch(()=>{$('failure').textContent='Could not verify the study files. Start the local server or use HTTPS in a current browser.';$('startTask').textContent='Exercise unavailable'})

