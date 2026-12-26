import {reviewCopy} from './summary.js'
import {Engine} from './runtime/index.js'
import {runProof,route} from './proof-network.js'
import {variant,verifyOriginal,inspect,countView} from './allocation.js'
const $=id=>document.getElementById(id)
const txt=(id,val)=>{$(id).textContent=val}
const add=(el,t,text,cls='')=>{const n=document.createElement(t);n.textContent=text;n.className=cls;el.append(n);return n}
const on=(id,f)=>$(id).addEventListener('click',f)
const digits=n=>String(n).padStart(3,'0')
const range=d=>d.body.range.map(digits).join('–')
const engine=new Engine({originUrl:new URL('./',location.href).href})
let shift=-1,start=0
let rows=[],base,copy,mode,latest,other,serial,locked=false,benching=false,available=false
const buttons=['lot','adjust','restore','detail','query','run','next','secondary','control','compare']
function lock(v){locked=v;for(const item of buttons)$(item).disabled=v||!available||item==='compare'&&benching}
function setAction(id,text,fn,arrow=false){
 const b=$(id);b.textContent=text;b.hidden=!text;b.onclick=fn
 if(arrow)add(b,'span','→')
}
function status(stage,label,title,note){
 $('scan').hidden=!latest||!['hold','pass'].includes(stage)
 txt('sealStatus',latest?(stage==='pass'?'CHECKED':'HOLD'):'')
 if(!$('scan').hidden){
  txt('stepsNow',latest.completed.map(({tool})=>({compare_reports:'Verify signatures',count_serials:'Count serials',draft_recheck:'Prepare drafts'})[tool]).join('　→　'))
  $('inspectTrace').onclick=()=>openLog('trace')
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
 const current=slot(copy,serial),id=digits(serial)
 const foreign=mode==='foreign'
 txt('qhead',foreign?'Which order did B sign':'Who claimed laptop ')
 txt('serial',foreign?'':id)
 txt('old',foreign?'B':slot(base,serial));txt('now',foreign?'B':current)
 document.querySelectorAll('.tagline').forEach((n,i)=>n.textContent=(foreign?['Expected order','Signature from']:['Signed original','Working copy'])[i])
 document.querySelectorAll('.no').forEach((n,i)=>n.textContent=foreign?(i?other.lot:base.lot):'№ '+id)
 txt('case',base.lot+'　/　'+(mode==='original'?'Original':mode==='move'?'Edit 01':'Edit 02'))
 const t=countView(copy)
 txt('distinct',t.distinct);txt('missing',t.missing);txt('duplicates',t.duplicate)
 const strip=$('strip');strip.replaceChildren()
 for(let n=serial-4;n<=serial+4;n++){
  const m=add(strip,'span',digits(n),!foreign&&slot(copy,n)!==slot(base,n)||!foreign&&n===serial?'mark':'');add(m,'em',slot(copy,n))
 }
 txt('story',mode==='original'?'Both copies list '+id+' under supplier A.':mode==='move'?(Math.abs(shift)===1?'Only '+id:Math.abs(shift)+' laptops')+' moved from '+(shift<0?'A to B':'B to A')+'. The signatures stayed the same.':'Ranges restored. B’s signature comes from '+other.lot+'.')
 table()
}
function renew(){
 document.body.classList.remove('pop');void $('right').offsetWidth;document.body.classList.add('pop')
}
function reset(){show('original')}
function show(next,delta=-1){
 if(locked||!base)return
 latest=null;mode=next;document.body.dataset.mode=mode
 shift=delta;serial=start+(mode==='move'&&shift>0?1:0);copy=variant(base,other,mode,shift)
 update()
 const id=digits(serial)
 $('query').value=mode==='foreign'?'Are all serials covered?':'Who claimed laptop '+id+'?'
 $('ask').hidden=mode==='original'
 const move=()=>show('move'),control=()=>show('foreign')
 if(mode==='original'){
  status('ready','01　 /　 Signed baseline','Would you sign off?','All three reports verify. Move one laptop to another supplier without updating the signatures.')
  setAction('next','Move '+id+' to supplier B',move,true)
  setAction('secondary','Check original',ask)
  setAction('control','Try a wrong signature',control)
 }else{
  status('question','02　 /　 Check the copy',mode==='move'?'The count still works.':'Every row still matches.',mode==='move'?'The signed report says '+(shift<0?'A. The copy says B.':'B. The copy says A.')+' Ask the agents to check the evidence.':'The numbers are identical. Check whether the signature belongs to this order.')
  setAction('next','',null)
  setAction('secondary','Restore original',reset)
  setAction('control',mode==='move'?'Try a wrong signature':'Try the range edit',mode==='move'?control:move)
 }
 renew()
}
function failed(){
 latest=null
 $('ask').hidden=true;setAction('next','Reload original',()=>location.reload(),true)
 setAction('secondary','',null);setAction('control','',null)
 for(const k of ['old','now','distinct','duplicates','missing','serial'])txt(k,'—')
 for(const n of document.querySelectorAll('.no'))n.textContent='—'
 $('reports').replaceChildren();$('strip').replaceChildren()
 txt('case','Paused');txt('source','No signatures confirmed');txt('story','No decision. The order has not been cleared.')
 status('hold','Paused','Evidence unavailable','Check the original files and browser support for Ed25519. No draft was produced.')
 available=false;lock(false);$('next').disabled=false
}
async function load(){
 if(locked)return
 lock(true);latest=null
 try{
  const i=$('lot').selectedIndex
  base=await verifyOriginal(rows[i],$('lot').value)
  other=await verifyOriginal(rows[(i+1)%rows.length],$('lot').options[(i+1)%rows.length].value)
  start=base.docs[0].body.range[1];available=true;lock(false);reset()
 }catch{failed()}
}
async function ask(){
 if(locked||!base)return
 const q=$('query').value.trim()
 if(!route(q)){status('question','Question out of scope','Try a supplier or count question.','For example, “Who claimed laptop '+digits(serial)+'?” No tools were run.');return}
 lock(true);latest=null;table()
 status('pending','In this browser','Checking the reports…','Reviewer → Auditor · No external requests')
 try{
  latest=await runProof(engine,base,copy,base.lot,q)
  const {report:r,focus:f}=latest
  table();$('ask').hidden=true
  const prefix=f&&f.serial!==serial?'Serial '+digits(f.serial)+' lists '+f.copy.join(' + ')+'. ':''
  const wording=reviewCopy(r,latest.draft)
  if(wording.hold){
   status('hold','03　 /　 Review on hold',wording.title,prefix+wording.note)
   setAction('next',wording.button,()=>openLog('draft'),true)
  }else{
   status('pass','03　 /　 Verified paperwork',wording.title,prefix+wording.note)
   setAction('next','Move '+digits(serial)+' to supplier B',()=>show('move'),true)
  }
  setAction('secondary','View agent trace',()=>openLog('trace'))
  setAction('control',mode==='move'?'Try a wrong signature':mode==='original'?'Try another question':'Restore original',mode==='move'?()=>show('foreign'):mode==='original'?()=>{show('original');$('ask').hidden=false;$('next').hidden=true;$('query').focus()}:reset)
  renew()
 }catch{failed()}
 finally{if(available)lock(false)}
}
function save(file,obj){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),8000)
}
function openLog(which){
 if(!latest||locked)return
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
  const info=add(dst,'details','');add(info,'summary','Question scores and actual tool outputs');add(info,'pre',JSON.stringify(latest,null,2))
 }
 $('save').onclick=()=>save(report.lot+'-'+mode+'.json',latest)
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
   for(const kind of ['original','move','foreign']){
    const current=variant(r,rows[(i+1)%rows.length],kind)
    const report=await inspect(r,current,r.lot)
    logs.push({lot:r.lot,kind,counts:!!(report.count.missing||report.count.duplicate),ranges:!!report.changed.length,signatures:!!report.failed.length,changed:report.changed,failed:report.failed})
   }
  }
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
on('compare',benchmark)
on('restore',reset)
on('detail',()=>{$('ledger').focus({preventScroll:true});$('ledger').scrollIntoView({block:'center'})})
for(const id of ['close','back'])on(id,()=>$('viewer').close())
$('ask').onsubmit=e=>{e.preventDefault();ask()}
$('lot').onchange=load
try{
 await engine.loadTop()
 const all=await(await fetch('batch.json',{cache:'no-store'})).json()
 rows=all.filter((_,i)=>i%4===3)
 if(all.length!==100||rows.length!==25)throw Error('Batch incomplete')
 rows.forEach((_,i)=>{
  const id='PO-'+(1004+i*4)
  add($('lot'),'option',id).value=id
 })
 await load()
}catch{failed()}
