import {replay,decode,encode} from './receipts.js'
import {reviewCopy} from './summary.js'
const $=id=>document.getElementById(id)
const text=(id,str)=>{$(id).textContent=str}
const digits=n=>String(n).padStart(3,'0')
let seq=0,permalink=''
function clear(){
 for(const key of ['lot','reports','quantity','changed','fails','decision','shared'])text(key,'')
 $('receipt').hidden=true;permalink=''
}
async function check(input=null){
 const key=++seq
 clear()
 if(!input&&!location.hash){
  $('review').dataset.status='idle'
  text('title','Ready to recheck')
  text('kind','SYNTHETIC DATA')
  text('info','Choose a sample or the JSON file from “Save receipt”.')
  return
 }
 $('review').dataset.status='pending'
 text('title','Rechecking the source…')
 text('kind',input?'LOCAL FILE':'CASE LINK')
 text('info','Reading the pinned sample order and verifying the signatures.')
 try{
  if(input&&input.size>131072)throw Error()
  const raw=input?await input.text():null
  const file=raw?JSON.parse(raw):null
  if(input&&(!file||raw!==JSON.stringify(file,null,2)))throw Error()
  const job=input?file.review:decode(location.hash)
  const r=await fetch('batch.json',{credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000)})
  if(!r.ok)throw Error()
  const verified=await replay(await r.json(),job,file)
  const info=reviewCopy(verified.report,verified.draft)
  if(key!==seq)return
  const {facts:f,report}=verified
  text('lot',job.lot);text('kind',file?'RECEIPT MATCHED':'CASE REBUILT')
  text('title',info.title)
  text('info',info.note)
  text('quantity',f.unique);text('changed',f.changed.length);text('fails',f.failed.length)
  for(const row of report.rows){
   const d=document.createElement('div');d.className='reportRow'
   const label=document.createElement('strong'),range=document.createElement('span'),state=document.createElement('b')
   label.textContent='Supplier '+row.issuer;range.textContent=row.submitted.map(digits).join('–')
   state.textContent=row.valid?'Verified':'Mismatch'
   if(!row.valid)state.className='warn'
   d.append(label,range,state);$('reports').append(d)
  }
  text('decision',f.hold?'Hold for '+f.failed.join(' + ')+' · Nothing sent':'Inspect the shipment · No payment')
  $('review').dataset.status=f.hold?'hold':'pass'
  $('receipt').hidden=false
  text('shared','Link contains only the order and edit. It cannot certify the saved file or the sender.')
  const url=new URL(location.pathname,location.origin)
  url.hash=encode(job)
  permalink=url.href
 }catch{
  if(key!==seq)return
  clear();$('review').dataset.status='blocked'
  text('kind','NO RESULT')
  text('title','Cannot verify this case.')
  text('info',input?'No decision. Use an unedited Count Once receipt, the same sample set and a current browser.':'No decision. The link or source may be incomplete. Select a sample to retry.')
 }
}
$('file').onchange=e=>{
 const file=e.target.files[0];e.target.value=''
 if(!file)return
 history.replaceState(null,'',location.pathname)
 check(file)
}
$('copy').onclick=async()=>{
 const key=seq,link=permalink
 if(!link)return
 try{await navigator.clipboard.writeText(link);if(seq===key)text('shared','Copied. The recipient sees the synthetic edit and runs a new check.')}
 catch{if(seq===key)text('shared',link)}
}
$('print').onclick=()=>{if(permalink)print()}
addEventListener('hashchange',()=>check())
check()
