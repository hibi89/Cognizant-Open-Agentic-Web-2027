// Signed reports are fixtures. Only the application chooses the synthetic trust profile.
import {trusted} from './trust.js'
import {verifySeries} from './audit.js'
import {sheet} from './work.js'
const ok=(t,msg)=>{if(!t)throw Error(msg)}
const enc=new TextEncoder()
const copy=structuredClone
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const ids=['A','B','C']
const fields=(o,keys)=>o && Object.keys(o).length===keys.length && keys.every(k=>Object.hasOwn(o,k))
function clean(row,lot){
 ok(/^PO-1[0-9]{3}$/.test(lot)&&fields(row,['lot','docs'])&&row.lot===lot&&Array.isArray(row.docs)&&row.docs.length===3,'Order scope')
 for(const [i,d] of row.docs.entries()){
  ok(fields(d,['body','signature'])&&fields(d.body,['lot','issuer','revision','range'])&&d.body.lot===lot&&d.body.revision===1&&d.body.issuer===ids[i],'Sheet scope')
  const r=d.body.range
  ok(Array.isArray(r)&&r.length===2&&r.every(Number.isSafeInteger)&&r[0]>=1&&r[0]<=r[1]&&r[1]<=100,'Range')
  ok(typeof d.signature==='string'&&/^[A-Za-z0-9+/]{86}==$/.test(d.signature)&&btoa(atob(d.signature))===d.signature,'Signature format')
 }
 return row
}
const states=(r)=>Array.from({length:100},(_,i)=>r.docs.filter(({body:{range:[lo,hi]}})=>lo<=i+1&&i+1<=hi).map(({body})=>body.issuer))
function totals(a){
 return {total:a.reduce((n,x)=>n+x.length,0),distinct:a.filter(x=>x.length).length,missing:a.filter(x=>x.length===0).length,duplicate:a.filter(x=>x.length>1).length}
}
async function check(row){
 return verifySeries({keys:trusted,cases:[row.docs]},0,{issuers:trusted,lot:row.lot,first:1,size:100,revisions:1})
}
export function variant(orig,other,mode,shift=-1){
 const r=copy(orig)
 if(mode==='move'){
  ok(Number.isInteger(shift)&&shift!==0&&Math.abs(shift)<=10,'Split')
  r.docs[0].body.range[1]+=shift
  r.docs[1].body.range[0]+=shift
  clean(r,orig.lot)
 }else if(mode==='foreign'){
  ok(other&&other.lot!==orig.lot&&other.docs[1].signature!==orig.docs[1].signature,'Control input')
  r.docs[1].signature=other.docs[1].signature
 }else ok(mode==='original','Mode')
 return r
}
export function countView(input){
 const r=clean(copy(input),input.lot)
 const t=totals(states(r)),s=sheet(r)
 ok(!s.duplicate===!t.duplicate&&!s.missing===!t.missing&&r.docs[0].body.range[0]===1,'Formula layout')
 return t
}
export async function verifyOriginal(input,lot){
 const r=clean(copy(input),lot),state=await check(r)
 ok(state.total===100&&state.distinct===100&&!state.missing&&!state.duplicates,'Baseline must be complete')
 return r
}
export async function inspect(original,current,lot){
 const r=clean(copy(current),lot),base=await verifyOriginal(original,lot)
 const old=states(base),now=states(r)
 const changed=old.flatMap((s,i)=>same(s,now[i])?[]:[{serial:i+1,before:s,submitted:now[i]}])
 const rows=await Promise.all(r.docs.map(async(d,i)=>{
  const key=await crypto.subtle.importKey('jwk',trusted[ids[i]],'Ed25519',false,['verify'])
  const valid=await crypto.subtle.verify('Ed25519',key,Uint8Array.from(atob(d.signature),c=>c.charCodeAt(0)),enc.encode(JSON.stringify(d.body)))
  const previous=base.docs[i]
  return {issuer:ids[i],before:previous.body.range,submitted:d.body.range,bodyEqual:same(previous.body,d.body),signatureEqual:previous.signature===d.signature,valid}
 }))
 let accepted=true
 try{await check(r)}catch(e){if(e.message!=='Evidence mismatch')throw e;accepted=false}
 const failed=rows.filter(d=>!d.valid).map(d=>d.issuer)
 ok(accepted===!failed.length,'Verifier disagreement')
 const count=countView(r)
 const decision=failed.length?'HOLD_SIGNATURE':changed.length?'HOLD_CHANGE':'INSPECT'
 return {lot,synthetic:true,changed,rows,failed,count,decision,physicalDelivery:'unknown',sent:false,paymentAuthority:false}
}
export function draftFor(report){
 const {lot,failed,changed,decision}=report
 ok(decision==='HOLD_SIGNATURE'&&failed.length,'No signature exception')
 const serials=changed.map(c=>String(c.serial).padStart(3,'0')).join(', ')
 const item=changed.length>1?'laptops ':'laptop '
 const recipients=failed.map(id=>'Supplier '+id)
 return {lot,recipients,draftOnly:true,sent:false,subject:lot+' · '+(serials?'Confirm '+(changed.length>1?'serials ':'serial ')+serials:'Recheck signed report'),messages:recipients.map((recipient,i)=>{
  const id=failed[i],x=report.rows.find(o=>o.issuer===id)
  return {recipient,text:'Please confirm '+(serials?'your allocation for '+item+serials+' on ':'the report for ')+lot+'. '+(x.bodyEqual?'The listed range is unchanged, but its signature does not verify.':'The submitted range is '+x.submitted.join('–')+' and the previous range was '+x.before.join('–')+'.')+' Please return a freshly signed report.'}
 })}
}
