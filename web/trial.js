import {review,sheet,message} from './work.js'
const $=s=>document.querySelector(s)
const add=(el,t)=>{const n=document.createElement('div');n.className='rowx';n.textContent=t;el.append(n)}
const lots=await (await fetch('batch.json')).json()
const keys=['both','missing','duplicate','clear','blocked']
function item(i,kind){
 const a=structuredClone(lots[i])
 if(kind==='blocked'){a.docs[0].body.range[1]--;a.docs[1].body.range[0]--}
 return a
}
async function run(row,desk){
 try{
 const r=desk==='Count Once'?await review(row):sheet(row)
 const kind=r.missing?r.duplicate?'both':'missing':r.duplicate?'duplicate':'clear'
 return {kind,text:message(r),data:r}
 }catch(e){if(e.message!=='Evidence mismatch')throw e;return {kind:'blocked',text:'Issuer evidence mismatch. Request a new signed copy.'}}
}
const desks=['Formula desk','Count Once']
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
let plan=[],log=[],current,begin
async function next(){
 $('#choose').hidden=true
 current=null
 if(log.length===10){
  $('#round').textContent='Complete · local record only'
  $('#result').hidden=false;$('#start').hidden=false;$('#bench').hidden=false
  $('#rows').replaceChildren()
  for(const name of desks){
   const a=log.filter(x=>x.desk===name)
   add($('#rows'),name+' · '+a.filter(r=>r.correct).length+'/5 correct · '+(a.reduce((s,r)=>s+r.ms,0)/1000).toFixed(1)+' s · '+a.filter(r=>r.unsafe).length+' false clears')
  }
  for(const x of log)add($('#rows'),x.order+' · '+x.desk+' · '+x.answer+' / expected '+x.expected)
  return
 }
 const t=plan[log.length],row=item(t.index,t.kind)
 const result=await run(row,t.desk)
 $('#round').textContent='Decision '+(log.length+1)+' of 10'
 $('#method').textContent=t.desk
 $('#order').textContent=row.lot+' · 100 expected'
 $('#docs').replaceChildren()
 for(const d of row.docs)add($('#docs'),d.body.issuer+'　'+d.body.range.join(' – '))
 $('#source').textContent=t.desk===desks[0]?'Signature check unavailable':result.kind==='blocked'?'Signature mismatch':'3 signatures verified'
 $('#tag').textContent='LOCAL DRAFT'
 $('#suggest').textContent=result.kind==='blocked'?'Source check failed':result.kind==='clear'?'Ready for inspection':'Hold for correction'
 $('#draft').textContent=result.text
 current={order:row.lot,desk:t.desk,expected:t.kind,proposal:result.kind,draft:result.text}
 $('#choose').hidden=false;begin=performance.now()
}
$('#start').onclick=()=>{
 log=[];$('#bench').hidden=true;$('#result').hidden=true;$('#start').hidden=true
 const base=Math.floor(Math.random()*21)
 plan=shuffle([...desks]).flatMap((desk,k)=>shuffle(keys.map((kind,j)=>({kind,desk,index:(base+2*k+(j===4?1:0))*4+Math.min(j,3)}))))
 next().catch(stop)
}
function stop(){current=null;$('#choose').hidden=true;$('#round').textContent='Verification unavailable. Reload before retrying.'}
for(const b of document.querySelectorAll('[data-action]'))b.onclick=()=>{
 if(!current)return
 const answer=b.dataset.action
 log.push({...current,answer,correct:answer===current.expected,unsafe:answer==='clear'&&current.expected!=='clear',ms:Math.round(performance.now()-begin)})
 next().catch(stop)
}
$('#download').onclick=()=>{
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(log,null,2)],{type:'application/json'}));a.download='review-session.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
$('#all').onclick=async()=>{
 $('#all').disabled=$('#start').disabled=true
 const out=$('#out');out.textContent='Checking…'
 try{
 const report=[]
 for(const desk of desks){
  let correct=0,unsafe=0,blocked=0,requests=0
  const start=performance.now()
  for(const [i,row] of lots.entries()){
   const r=await run(row,desk)
   correct+=Number(r.kind===keys[i%4]);unsafe+=Number(r.kind==='clear'&&i%4!==3)
   if(r.kind==='both')requests+=2
   if(['missing','duplicate'].includes(r.kind))requests++
   if(i%4===3)blocked+=Number((await run(item(i,'blocked'),desk)).kind==='blocked')
  }
  report.push(desk+' · '+correct+'/100 correct · '+unsafe+' false clears on originals · '+requests+' draft actions · '+blocked+'/25 edits blocked · '+(performance.now()-start).toFixed(2)+' ms')
 }
 out.replaceChildren();for(const s of report)add(out,s)
 }catch{out.textContent='Replay failed. No comparison available.'}
 finally{$('#all').disabled=$('#start').disabled=false}
}
