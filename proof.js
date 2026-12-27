import {remoteFiles,secondReview} from './peer-check.js'
import {ticket,encode,makeReceipt} from './receipts.js'
import {reviewCopy} from './summary.js'
import {Engine} from './runtime/index.js'
import {runProof,route,offerDocumentChecks,duplicateReply} from './proof-network.js'
import {variant,verifyOriginal,inspect,countView} from './allocation.js'
const $=id=>document.getElementById(id)
const txt=(id,val)=>{$(id).textContent=val}
const add=(el,t,text,cls='')=>{const n=document.createElement(t);n.textContent=text;n.className=cls;el.append(n);return n}
const on=(id,f)=>$(id).addEventListener('click',f)
const digits=n=>String(n).padStart(3,'0')
const range=d=>d.body.range.map(digits).join('–')
const engine=new Engine({originUrl:new URL('./',location.href).href})
let shift=-1,start=0,revision=0,latestRevision=null
let rows=[],base,copy,mode,latest,other,serial,locked=false,benching=false,available=false
const buttons=['retryCount','retryClaims','policy','alternate','again','lot','adjust','restore','detail','query','run','next','secondary','control','compare']
function lock(v){locked=v;for(const item of buttons)$(item).disabled=v||!available||item==='compare'&&benching}
function setAction(id,text,fn,arrow=false){
 const b=$(id);b.textContent=text;b.hidden=!text;b.onclick=fn
 if(arrow)add(b,'span','→')
}
let pendingPolicy=null
function cancelPolicy(){
 pendingPolicy?.abort()
 pendingPolicy=null
}
function invalidate(){
 $('clarify').hidden=true
 $('query').setAttribute('aria-describedby','questionHint')
 cancelPolicy()
 if($('cross').open)$('cross').close()
 latest=null;latestRevision=null;revision++
 $('save').onclick=null
 $('content').replaceChildren()
 $('direct').textContent='';$('direct').hidden=true
 $('again').onclick=null
 $('replay').removeAttribute('href')
 $('scan').hidden=true
 $('stepsNow').textContent=''
 if($('viewer').open)$('viewer').close()
}
function reviewKey(){return ticket(base.lot,mode,shift)}
function status(stage,label,title,note){
 $('stage').setAttribute('aria-busy',String(stage==='pending'))
 $('questionHint').hidden=$('ask').hidden
 $('scan').hidden=!latest||!['hold','pass'].includes(stage)
 txt('sealStatus',latest?(stage==='pass'?'CHECKED':'HOLD'):'')
 if(!$('scan').hidden){
  txt('stepsNow',latest.completed.map(({tool})=>({compare_reports:'Verify signatures',count_serials:'Count serials',draft_recheck:'Prepare drafts'})[tool]).join(' · '))
  $('again').onclick=()=>{
   if(locked||!latest)return
   const q=latest.choice.intent==='coverage'?'Who claimed laptop '+digits(serial)+'?':'How many unique serials?'
   show(mode,shift);$('ask').hidden=false;$('questionHint').hidden=false;$('next').hidden=true
   $('query').value=q;alternateLabel();$('query').focus()
  }
  $('replay').href='receipt.html'+encode(reviewKey())
 }
 document.body.dataset.stage=stage;txt('eyebrow',label);txt('action',title);txt('note',note)
}
function table(){
 const target=$('reports');target.replaceChildren()
 copy.docs.forEach((doc,i)=>{
  const t=add(target,'tr','',range(doc)!==range(base.docs[i])?'different':'')
  const h=add(t,'td','Supplier ');add(h,'strong',doc.body.issuer)
  add(t,'td',range(base.docs[i]));add(t,'td',range(doc))
  const valid=latest?.report.rows[i].valid
  const pending=valid===undefined&&mode!=='original'
  add(add(t,'td',''),'span',pending?'Unchecked':valid===false?'Mismatch':'Verified','tabletag '+(pending?'neutral':valid===false?'bad':'ok'))
 })
 txt('source',latest? (3-latest.report.failed.length)+' of 3 signatures verified on this copy':mode==='original'?'Original verified against 3 pinned keys':'Original verified · Copy not checked yet')
}
function update(){
 const slot=(data,n)=>data.docs.find(d=>d.body.range[0]<=n&&n<=d.body.range[1]).body.issuer
 // Follow the question without changing which boundary was edited.
 const focus=latest?.focus
 const spot=focus?.serial??serial
 const original=slot(base,spot),current=slot(copy,spot),id=digits(spot)
 const foreign=mode==='foreign'&&!focus
 const same=!!focus&&original===current
 document.body.toggleAttribute('data-same',same)
 txt('qhead',foreign?'Which order did B sign':'Who claimed laptop ')
 txt('serial',foreign?'':id)
 txt('old',foreign?'B':original);txt('now',foreign?'B':current)
 document.querySelectorAll('.tagline').forEach((n,i)=>n.textContent=(foreign?['Expected order','Signature from']:['Signed original','Working copy'])[i])
 document.querySelectorAll('.no').forEach((n,i)=>n.textContent=foreign?(i?other.lot:base.lot):'№ '+id)
 txt('case',base.lot+'　/　'+(mode==='original'?'Original':mode==='move'?'Edit 01':'Edit 02'))
 const t=countView(copy)
 txt('distinct',t.distinct);txt('missing',t.missing);txt('duplicates',t.duplicate)
 const strip=$('strip');strip.replaceChildren()
 const first=Math.max(1,Math.min(92,spot-4))
 strip.dataset.edge=spot===1?'first':spot===100?'last':'middle'
 for(let n=first;n<first+9;n++){
  const edited=slot(copy,n)!==slot(base,n)
  const m=add(strip,'span',digits(n),!foreign&&(edited||n===spot)?'mark':'')
  if(focus&&n===spot&&(same||Math.abs(shift)>1))m.classList.add('focusSerial')
  if(same&&n===spot)m.classList.add('stable')
  add(m,'em',slot(copy,n))
 }
 const oldID=digits(serial)
 const moveNote=(Math.abs(shift)===1?'Only '+oldID:Math.abs(shift)+' laptops')+' moved from '+(shift<0?'A to B':'B to A')+'. The signatures stayed the same.'
 const sameNote=mode==='move'?id+' stays with '+current+'. '+Math.abs(shift)+(Math.abs(shift)===1?' other laptop moved.':' other laptops moved.'):
  id+' stays with '+current+'. B’s signature belongs to '+other.lot+'.'
 txt('story',mode==='original'?'Both copies list '+id+' under supplier '+original+'.':same?sameNote:mode==='move'?moveNote:'Ranges restored. B’s signature comes from '+other.lot+'.')
 table()
}
function renew(){
 document.body.classList.remove('pop');void $('right').offsetWidth;document.body.classList.add('pop')
}
function reset(){show('original')}
function alternateLabel(){
 const coverage=route($('query').value)?.intent==='coverage'
 txt('alternate',coverage?'Ask who claimed '+digits(serial):'Ask about the count')
}
function retryCheck(question){
 if(locked||!available||$('clarify').hidden||$('ask').hidden)return
 $('query').value=question
 alternateLabel()
 $('run').focus({preventScroll:true})
 ask()
}
on('retryCount',()=>retryCheck('How many unique serials?'))
on('retryClaims',()=>retryCheck('Which signatures do not match?'))
$('query').oninput=()=>{
 if(!$('clarify').hidden){
  $('clarify').hidden=true
  $('query').setAttribute('aria-describedby','questionHint')
  $('questionHint').hidden=$('ask').hidden
  alternateLabel()
  txt('note','Ask about the serial count or a supplier claim. No tools have run for this question.')
 }
}
$('query').onchange=alternateLabel
on('alternate',()=>{
 if(locked)return
 $('query').value=route($('query').value)?.intent==='coverage'?'Who claimed laptop '+digits(serial)+'?':'How many unique serials?'
 alternateLabel();$('query').focus()
})
function show(next,delta=-1){
 if(locked||!base)return
 invalidate();mode=next;document.body.dataset.mode=mode
 shift=delta;serial=start+(mode==='move'&&shift>0?1:0);copy=variant(base,other,mode,shift)
 update()
 const id=digits(serial)
 $('query').value=mode==='foreign'?'Are all serials covered?':'Who claimed laptop '+id+'?'
 alternateLabel();$('ask').hidden=mode==='original'
 const move=()=>{show('move');$('run').focus({preventScroll:true})},control=()=>{show('foreign');$('run').focus({preventScroll:true})}
 if(mode==='original'){
  status('ready','01　 /　 Signed baseline','Would you sign off?','Three suppliers signed for 100 laptops. Change one assignment. Can a count alone catch it?')
  setAction('next','Move '+id+' to supplier B',move,true)
  setAction('secondary','Check original',ask)
  setAction('control','Try a wrong signature',control)
 }else{
  status('question','02　 /　 Check the copy',mode==='move'?'100 before. 100 after.':'Every range still matches.',mode==='move'?'The signed report says '+(shift<0?'A. The copy says B.':'B. The copy says A.')+' Ask the agents to check the evidence.':'The numbers are identical. Check whether the signature belongs to this order.')
  setAction('next','',null)
  setAction('secondary','Restore original',reset)
  setAction('control',mode==='move'?'Try a wrong signature':'Try the range edit',mode==='move'?control:move)
 }
 renew()
}
function failed(){
 invalidate()
 $('ask').hidden=true;setAction('next','Reload original',()=>location.reload(),true)
 setAction('secondary','',null);setAction('control','',null)
 for(const k of ['old','now','distinct','duplicates','missing','serial'])txt(k,'—')
 for(const n of document.querySelectorAll('.no'))n.textContent='—'
 $('reports').replaceChildren();$('strip').replaceChildren()
 txt('case','Paused');txt('source','No signatures confirmed');txt('story','No decision. The order has not been cleared.')
 status('hold','Paused','Evidence unavailable','Check the original files and browser support for Ed25519. No draft was produced.')
 txt('results','Comparison unavailable.');available=false;lock(false);$('next').disabled=false
}
function bounded(promise,milliseconds=10000){
 let id
 const deadline=new Promise((_,fail)=>{id=setTimeout(()=>fail(Error('Timed out')),milliseconds)})
 return Promise.race([promise,deadline]).finally(()=>clearTimeout(id))
}
function clearOrder(){
 for(const k of ['old','now','distinct','duplicates','missing','serial'])txt(k,'—')
 for(const n of document.querySelectorAll('.no'))n.textContent='—'
 $('reports').replaceChildren();$('strip').replaceChildren()
 $('ask').hidden=true
 txt('source','Checking the new order…')
 txt('story','Checking the original signatures…')
 txt('case','Verifying original')
 setAction('next','Loading…',null)
 setAction('secondary','',null);setAction('control','',null)
 status('pending','Loading','Checking sources…','The original reports must pass verification first.')
}
async function load(){
 if(locked)return
 lock(true);invalidate();clearOrder()
 try{
  const i=$('lot').selectedIndex
  const j=(i+1)%rows.length
  const pair=await bounded(Promise.all([verifyOriginal(rows[i],$('lot').value),verifyOriginal(rows[j],$('lot').options[j].value)]))
  base=pair[0];other=pair[1]
  if($('lot').selectedIndex!==i||$('lot').value!==base.lot)throw Error('Selection changed')
  start=base.docs[0].body.range[1];available=true;lock(false);reset()
 }catch{failed()}
}
async function ask(){
 if(locked||!base)return
 const q=$('query').value.trim()
 const returnFocus=['secondary','run','query'].includes(document.activeElement?.id)
 invalidate()
 const picked=route(q)
 if(!picked&&offerDocumentChecks(q)&&!$('ask').hidden){
  status('question','Clarification needed','What should I check first?','I could not resolve that wording. No tools ran. Choose a new check for '+base.lot+'.')
  $('questionHint').hidden=true
  $('clarify').hidden=false
  $('query').setAttribute('aria-describedby','note')
  $('retryCount').focus()
  $('clarify').scrollIntoView({block:'nearest',behavior:'instant'})
  return
 }
 if(!picked){status('question','Question out of scope','Try a supplier or count question.','For example, “Who claimed laptop '+digits(serial)+'?” No tools were run.');return}
 const requested=revision, snapshot=reviewKey()
 lock(true);table()
 status('pending','In this browser','Checking the reports…','Reviewer → Auditor · No external requests')
 try{
  const result=await bounded(runProof(engine,base,copy,base.lot,q),11000)
  if(requested!==revision||$('lot').value!==snapshot.lot||encode(reviewKey())!==encode(snapshot)||result.report.lot!==snapshot.lot)throw Error('Case changed')
  latest=result;latestRevision=requested
  const {report:r,focus:f}=latest
  update();$('ask').hidden=true
  const answer=f?'Serial '+digits(f.serial)+' · '+f.original.join(' + ')+' on the original → '+f.copy.join(' + ')+' on the copy':
   latest.choice.intent==='coverage'?r.count.distinct+' distinct · '+r.count.missing+' missing · '+r.count.duplicate+' duplicated':
    r.changed.length===0?'No serial changed suppliers.':r.changed.length+' reassigned · '+r.changed[0].before.join(' + ')+' → '+r.changed[0].submitted.join(' + ')
  txt('direct',duplicateReply(latest)??answer);$('direct').hidden=false
  const wording=reviewCopy(r,latest.draft)
  if(wording.hold){
   status('hold','03　 /　 Review on hold',wording.title,wording.note)
   setAction('next',wording.button,()=>openLog('draft'),true)
  }else{
   status('pass','03　 /　 Verified paperwork',wording.title,wording.note)
   setAction('next','Move '+digits(serial)+' to supplier B',()=>show('move'),true)
  }
  setAction('secondary','View agent trace',()=>openLog('trace'))
  setAction('control',mode==='foreign'?'Restore original':'Try a wrong signature',mode==='foreign'?reset:()=>{show('foreign');$('run').focus({preventScroll:true})})
  renew()
 }catch{failed()}
 finally{if(available){lock(false);if(returnFocus)$('next').focus({preventScroll:true})}}
}
function save(file,obj){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),8000)
}
function openLog(which){
 if(!latest||locked||latestRevision!==revision||latest.report.lot!==$('lot').value)return
 const dst=$('content');dst.replaceChildren()
 const {choice,report,question,draft,completed,focus}=latest
 if(which==='draft'){
  if(!draft)return
  txt('dtitle',draft.subject)
  add(dst,'p','Local drafts only. Nothing was sent.')
  for(const msg of draft.messages){
   const row=add(dst,'article','')
   add(row,'h3','To '+msg.recipient);add(row,'p',msg.text)
  }
  const go=add(dst,'button','View agent trace ↗');go.onclick=()=>openLog('trace')
 }else{
  txt('dtitle','Reviewer → Auditor')
  add(dst,'p','“'+question+'”')
  if(focus)add(dst,'p','Serial '+digits(focus.serial)+' · Original '+focus.original.join(', ')+' → Copy '+focus.copy.join(', ')+'. The copy is '+(report.failed.length?'unverified.':'verified.'))
  add(dst,'p','A local classifier selected '+choice.intent+'. Rules set the tool order. Both counts and signatures are required.')
  for(const [i,l] of completed.entries()){
   const row=add(dst,'article','')
   add(row,'h3','0'+(i+1)+'　'+({compare_reports:'Compare signed reports',count_serials:'Count serials',draft_recheck:'Draft a request'})[l.tool])
   add(row,'p',l.tool==='compare_reports'?report.rows.map(r=>r.issuer+(r.valid?' verified':' mismatch')).join('　'):l.tool==='count_serials'?report.count.distinct+' unique · '+report.count.duplicate+' duplicate · '+report.count.missing+' missing':draft.recipients.join(', ')+' · Unsent')
  }
  const run=latest.execution
  add(dst,'p',run.network+' · '+run.router+' · '+run.ms+' ms local','measure')
  const info=add(dst,'details','');add(info,'summary','Question scores and actual tool outputs');add(info,'pre',JSON.stringify(latest,null,2))
 }
 const id=latestRevision
 $('save').onclick=()=>{
  if(!locked&&latest&&id===revision&&latestRevision===revision&&latest.report.lot===$('lot').value)
   save(report.lot+'-'+mode+'.json',makeReceipt(latest,reviewKey()))
 }
 if(!$('viewer').open)$('viewer').showModal()
 $('viewer').scrollTop=0
}
async function benchmark(){
 if(benching||!available)return
 benching=true;$('compare').disabled=true
 const dst=$('results');txt('results','Checking signed orders…')
 try{
  const logs=[]
  for(const [i,r] of rows.entries()){
   if(r.lot!=='PO-'+(1004+i*4))throw Error('Unexpected batch order')
   for(const kind of ['original','move','foreign']){
    const current=variant(r,rows[(i+1)%rows.length],kind)
    const report=await inspect(r,current,r.lot)
    logs.push({lot:r.lot,kind,counts:!!(report.count.missing||report.count.duplicate),ranges:!!report.changed.length,signatures:!!report.failed.length,changed:report.changed,failed:report.failed})
   }
  }
  if(!available||logs.length!==75)throw Error('Incomplete batch')
  dst.replaceChildren()
  const t=add(dst,'table','')
  const heading=add(add(t,'thead',''),'tr','')
  for(const s of ['Copy','Count flags','Range changes','Signature failures'])add(heading,'th',s)
  const body=add(t,'tbody','')
  for(const [key,label] of [['original','Unchanged'],['move','One laptop moved'],['foreign','Wrong signature']]){
   const group=logs.filter(x=>x.kind===key)
   const row=add(body,'tr','');add(row,'td',label)
   for(const k of ['counts','ranges','signatures'])add(row,'td',group.filter(g=>g[k]).length+' / '+group.length)
  }
  add(dst,'p','Each column counts orders flagged. The count checks gaps and duplicates. The range check compares two versions. The signature check uses pinned demo keys. These controlled edits do not measure human time or real-world accuracy.')
  add(dst,'button','Download the 75 checks ↓').onclick=()=>save('supplier-checks.json',logs)
 }catch{txt('results','Incomplete comparison. No results released.')}
 finally{benching=false;$('compare').disabled=!available||locked}
}
function showRange(){
 const end=+$('boundary').value
 txt('value',digits(end))
 txt('bands','A　001–'+digits(end)+'　　 B　'+digits(end+1)+'–'+digits(base.docs[1].body.range[1]))
}
on('adjust',()=>{
 if(locked)return
 const r=$('boundary')
 r.min=Math.max(1,start-10);r.max=Math.min(base.docs[1].body.range[1]-1,start+10)
 r.value=copy.docs[0].body.range[1]
 txt('ehint',base.lot+' · The signed original splits after '+digits(start)+'.')
 showRange();$('editor').showModal()
})
on('undo',()=>{$('boundary').value=start;showRange()})
$('boundary').oninput=showRange
on('apply',()=>{
 const d=+$('boundary').value-start
 $('editor').close();show(d===0?'original':'move',d)
})
on('cancel',()=>$('editor').close())
for(const file of remoteFiles)add($('destinations'),'li',file)
on('xclose',()=>$('cross').close())
on('xdeny',()=>$('cross').close())
$('cross').addEventListener('close',cancelPolicy)
on('policy',()=>{
 if(!latest||locked||latestRevision!==revision||latest.report.lot!==$('lot').value)return
 const report=latest.report,hold=report.failed.length
 txt('crossLot','SECOND OPINION　 /　 '+report.lot)
 txt('ours',hold?'Hold':'Inspect')
 txt('ourReason',hold?'Signature mismatch · '+report.failed.join(' + '):'Three signatures verified')
 txt('theirs','Not checked')
 txt('theirReason',report.count.missing+' missing · '+report.count.duplicate+' duplicates')
 txt('explainCross','The second site’s policy sees just the two counts. It cannot change this review.')
 $('disclosure').hidden=$('xallow').hidden=$('xallow').disabled=false
 txt('xallow','Allow once & compare →');txt('xdeny','Skip comparison')
 $('cross').showModal();$('cross').scrollTop=0
})
on('xallow',async()=>{
 if(!latest||locked||latestRevision!==revision||latest.report.lot!==$('lot').value||pendingPolicy||!$('cross').open)return
 const id=revision, snapshot=latest.report
 const cs=new AbortController()
 pendingPolicy=cs
 const current=()=>pendingPolicy===cs&&id===revision&&$('cross').open&&latest?.report===snapshot&&$('lot').value===snapshot.lot
 const {missing,duplicate:duplicates}=snapshot.count
 $('xallow').disabled=true
 txt('xdeny','Stop');txt('theirs','Reading…')
 txt('explainCross','Checking the named policy in a separate browser worker…')
 try{
  const message=await secondReview(engine,{missing,duplicates},true,cs.signal)
  if(!current())return
  const inspectable=!missing&&!duplicates
  txt('theirs',inspectable?'Inspect':'Hold')
  txt('theirReason',message)
  txt('explainCross',snapshot.failed.length&&inspectable?
   'Both counts look clean. The signatures tell a different story. Keep the hold until '+snapshot.failed.join(' and ')+' respond'+(snapshot.failed.length===1?'s':'')+'.':
   'Both checks agree. A person still has to inspect the laptops. No payment is authorized.')
  $('disclosure').hidden=$('xallow').hidden=true
  txt('xdeny','Return to order');$('xdeny').focus({preventScroll:true})
 }catch{
  if(!current())return
  txt('theirs','No result')
  txt('explainCross','The second policy could not be verified. Your original review is unchanged.')
  txt('xallow','Allow once & retry →');txt('xdeny','Return to order')
  $('xallow').disabled=false
 }finally{if(pendingPolicy===cs)pendingPolicy=null}
})
on('compare',benchmark)
on('restore',reset)
on('detail',()=>{$('ledger').focus({preventScroll:true});$('ledger').scrollIntoView({block:'center'})})
for(const id of ['close','back'])on(id,()=>$('viewer').close())
$('ask').onsubmit=e=>{e.preventDefault();ask()}
$('lot').onchange=load
try{
 const {network,manifest}=await bounded(engine.loadTop())
 if(network.name!=='order_review'||network.findFrontMan()!=='reviewer'||manifest.networks.length!==1||manifest.networks[0].front_man!=='reviewer')throw Error('Wrong network')
 const response=await fetch('batch.json',{credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)})
 if(!response.ok)throw Error('Missing sample batch')
 const all=await response.json()
 rows=all.filter((_,i)=>i%4===3)
 if(all.length!==100||rows.length!==25)throw Error('Batch incomplete')
 rows.forEach((_,i)=>{
  const id='PO-'+(1004+i*4)
  add($('lot'),'option',id).value=id
 })
 await load()
}catch{failed()}
