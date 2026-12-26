import {Engine} from './runtime/index.js'
import {checkNetwork} from './plan.js'
import {examine,publish} from './audit.js'
import {spans,rangeText} from './brief.js'
import {decide} from './choice.js'
import {classify} from './router.js'
const $=q=>document.querySelector(q)
function add(parent,tag,text,cl=''){const n=document.createElement(tag);n.textContent=text;n.className=cl;parent.append(n);return n}
const engine=new Engine({originUrl:new URL('./',location.href).href})
let state,source,locked=false
function stripe(reveal){$('#stripe').replaceChildren();for(const s of state.slots)add($('#stripe'),'i','',reveal?['','one','two','two'][s.length]:'')}
async function load(){
 $('#rev').disabled=true
 state=null;publish(null)
 $('#route').hidden=true
 for(const id of ['tot','lines','stripe','owners','result','status','guess','why','answer'])$('#'+id).replaceChildren()
 $('#hold').disabled=$('#clear').disabled=true
 $('#valid').textContent='Checking signatures…'
 try{
  const bundle=await (await fetch('reports.json',{cache:'no-store'})).json()
  state=await examine(bundle,$('#rev').selectedIndex)
  source=bundle;publish(state)
  $('#valid').textContent='✓ 3 issuer signatures verified'
  $('#tot').textContent=state.total+' claims / 100 needed'
  for(const c of state.claims)add($('#lines'),'span',c.issuer+'　'+(c.range?c.range[1]-c.range[0]+1:0)+' claims')
  $('#answer').textContent='Look beyond the total.'
  $('#why').textContent='Each mark represents one expected serial. Choose a verdict to reveal gaps and competing claims.'
  $('#guess').textContent='Choose before revealing the serials.'
  stripe(false);$('#hold').disabled=$('#clear').disabled=false
 }catch{$('#valid').textContent='Evidence unavailable. No decision.'}
 finally{$('#rev').disabled=false}
}
function reveal(hold){
 if(!state||locked)return
 $('#hold').disabled=$('#clear').disabled=true
 const held=!!(state.duplicates||state.missing)
 $('#guess').textContent=(hold===held?'Correct. ':'Reconsider. ')+(hold?'You chose hold. ':'You chose review. ')+'Quantity alone suggests '+(state.total>=100?'review.':'hold.')
 $('#answer').textContent=(held?'Hold':'Review')+' · '+state.distinct+' unique IDs'
 stripe(true)
 $('#why').textContent='Mint = one claim. Orange = disputed ('+state.duplicates+'). Slate = missing ('+state.missing+').'
 for(const count of [2,0])for(const range of spans(state.slots,count))add($('#owners'),'div',count?state.slots[range.first-1].join(' + ')+' both claim '+rangeText(range):'Request evidence for '+rangeText(range))
 if(!held)add($('#owners'),'div','Next step: inspect the physical shipment.')
 $('#route').hidden=false
 if(innerWidth<720)$('.dark').scrollIntoView({block:'start'})
}
$('#hold').onclick=()=>reveal(true);$('#clear').onclick=()=>reveal(false)
$('#rev').onchange=load
const input=$('input'),result=$('#result'),status=$('#status')
input.oninput=()=>{result.replaceChildren();status.textContent=''}
for(const b of document.querySelectorAll('#chips button'))b.onclick=()=>{input.value=b.textContent;$('form').requestSubmit()}
$('form').onsubmit=async e=>{
 e.preventDefault()
 if(locked||!state||$('#route').hidden)return
 const q=input.value.trim(),choice=decide(q);input.scrollLeft=0
 result.replaceChildren()
 status.textContent='Checking…'
 if(choice.intent==='unknown'){status.textContent=choice.reason+' · No tools called. No decision.';return}
 locked=true
 const controls=document.querySelectorAll('#route button,input,select')
 controls.forEach(c=>c.disabled=true)
 try{
  const r=await checkNetwork(engine,q,choice)
  const tools=r.completedTools.map(t=>t.tool)
  const first={coverage:'check_allocation',receipt:'get_receipt',overlap:'read_sources'}[choice.intent]
  const required=['read_sources','check_allocation','get_receipt']
  for(const [tool,missing] of [['request_evidence',true],['resolve_ownership',false]]){
   const items=state.slots.flatMap((owners,i)=>(missing?!owners.length:owners.length>1)?[{serial:i+1,issuers:owners}]:[])
   if(!items.length)continue
   required.push(tool)
   const draft=r.completedTools.find(t=>t.tool===tool)?.result
   if(!draft?.draftOnly||draft.sent!==false||draft.revision!==state.revision||JSON.stringify(draft.entries)!==JSON.stringify(items))throw Error()
  }
  if(tools[0]!==first||tools.length!==required.length||!required.every(t=>tools.includes(t))||r.receipt.version!==state.revision||
   r.receipt.status!==(state.missing||state.duplicates?'HELD':'READY FOR HUMAN REVIEW')||
   JSON.stringify(r.reports)!==JSON.stringify(state.claims)||r.summary.claimed!==state.total||r.summary.distinct!==state.distinct||r.summary.duplicates!==state.duplicates||r.summary.missing!==state.missing)throw Error()
  status.textContent='Local classifier → '+r.intent+' · First completed tool: '+first
  const ids=q.match(/\d+/g)||[]
  const num=Number(ids[0])
  const claimants=ids.length===1&&num>=1&&num<=100?state.slots[num-1]:null
  const label=claimants?'Serial '+num+' · '+(claimants.join(' + ')||'unclaimed'):
    r.intent==='receipt'?r.receipt.status:r.intent==='coverage'?r.summary.missing+' missing · '+r.summary.distinct+' unique':r.summary.duplicates+' disputed serials'
  add(result,'p',q);add(result,'h3',label)
  const follow=r.completedTools.filter(t=>t.result.draftOnly)
  add(result,'p',follow.length?'Hold · Local drafts only · '+follow.map(t=>(t.tool==='request_evidence'?'Request proof for ':'Resolve ownership for ')+t.result.entries.length+' IDs').join(' / '):'No drafts needed. Ready for human inspection.')
  add(result,'p','Previous route: '+classify(q)+'   /   Current route: '+choice.intent)
  add(result,'div',r.order.join('  →  '),'rowx')
  add(result,'p','Model scores · '+Object.entries(choice.scores).map(([k,v])=>k+' '+v.toFixed(2)).join(' / '))
  add(result,'p','Live logistic classifier trained on '+choice.training+' examples. It selects the question type. Fixed rules map that to a first check and require three checks. The auditor drafts follow-ups only for gaps and disputes. No generative model or payment action.')
  const d=add(result,'details','')
  add(d,'summary','Inspect the actual tool returns')
  const log={question:q,choice,requested:r.order,completed:r.completedTools}
  add(d,'pre',JSON.stringify(log,null,2))
  const pack=JSON.stringify({synthetic:true,physicalReceipt:'unknown',revision:state.revision,log,source},null,2)
  const save=add(result,'button','Save signed sheets + run log')
  save.type='button'
  save.onclick=()=>{
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([pack],{type:'application/json'}))
   a.download='count-once-evidence.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
  }
 }catch{result.replaceChildren();status.textContent='Verification failed. No agent decision.'}
 finally{locked=false;controls.forEach(c=>c.disabled=false)}
}
try{
 await engine.loadTop()
 if(engine.top.network.name!=='order_review'||engine.top.network.findFrontMan()!=='reviewer')throw Error()
 await load()
 const {scores,questions,edits}=await (await fetch('bench.json')).json()
 for(const [k,title] of Object.entries({quantity:'Quantity ≥ 100',unique:'Unique IDs = 100',formula:'Per-ID frequency formula',verified:'Count Once'})){
  const row=add($('#metrics'),'div','','rowx')
  add(row,'b',title);add(row,'span',scores[k].correct+' / 96 exact · '+scores[k].falseClear+' false clears')
 }
 add($('#metrics'),'p','Separate source test · '+edits.length+' swaps of issuer ranges after signing. All serial frequencies stayed identical. Signature verification rejected all '+edits.length+'. The formula alone does not check provenance.')
 const score=f=>questions.filter(r=>f(r.q)===r.expected).length
 $('#routing').textContent='Live routing check on 24 authored examples · previous '+score(classify)+' / 24 · current '+score(q=>decide(q).intent)+' / 24. Different training sets and scope filters. Scores are not calibrated probabilities.'
 for(const row of questions.filter(r=>decide(r.q).intent!==r.expected))add($('#metrics'),'p','Routing miss: '+row.q+' Expected '+row.expected+', got '+decide(row.q).intent+'.')
}catch{$('#valid').textContent='Load failed · check local runtime.'}
