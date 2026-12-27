// A handoff link describes a synthetic edit only. It cannot assert a result.
// A second reviewer reopens the signed fixtures without receiving a transcript.
import {inspect,verifyOriginal,variant,draftFor} from './allocation.js'
import {reviewCopy} from './summary.js'
const expect=(ok,msg)=>{if(!ok)throw Error(msg)}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const schema='count-once-review/v1'
export const orders=Object.freeze(Array.from({length:25},(_,i)=>'PO-'+(1004+i*4)))
export function ticket(lot,mode,shift=0){
 expect(orders.includes(lot),'Unknown order')
 expect(['original','move','foreign'].includes(mode),'Unknown edit')
 expect(mode!=='move'||Number.isSafeInteger(shift)&&shift!==0&&Math.abs(shift)<=10,'Invalid split')
 return Object.freeze({schema,lot,mode,shift:mode==='move'?shift:0})
}
export function encode(review){
 const info=ticket(review.lot,review.mode,review.shift)
 return '#v1/'+[info.lot,info.mode,info.shift].join('/')
}
export function decode(fragment){
 expect(typeof fragment==='string'&&fragment.length<=50,'Invalid handoff link')
 const [,lot,mode,str]=fragment.split('/')
 const review=ticket(lot,mode,Number(str))
 expect(encode(review)===fragment,'Invalid handoff link')
 return review
}
export async function contextFor(data,job){
 const i=orders.indexOf(job.lot)
 expect(i>=0&&Array.isArray(data)&&data.length===100,'Incomplete order batch')
 const k=(i+1)%orders.length
 const [original,next]=await Promise.all([verifyOriginal(data[4*i+3],job.lot),verifyOriginal(data[4*k+3],orders[k])])
 const copy=variant(original,next,job.mode,job.shift)
 return {original,copy,next}
}
export function facts(proof){
 const {report,draft}=proof
 const checked=reviewCopy(report,draft)
 return {lot:report.lot,hold:checked.hold,reported:report.count.total,unique:report.count.distinct,
  missing:report.count.missing,duplicate:report.count.duplicate,
  changed:report.changed,failed:report.failed,contact:draft?.recipients||[],
  decision:report.decision,physicalDelivery:report.physicalDelivery,paymentAuthority:report.paymentAuthority}
}
export function makeReceipt(proof,job){
 expect(proof.report.lot===job.lot,'Report belongs to a different order')
 // Do not export the visitor's free-text question. Source bodies and draft text are synthetic.
 return {review:ticket(job.lot,job.mode,job.shift),synthetic:true,original:proof.original,copy:proof.copy,
  facts:facts(proof),report:proof.report,draft:proof.draft,
  unsignedTrace:{label:'Informational only. Not independently attested.',requestId:proof.execution.requestId,
   route:proof.choice.intent,focus:proof.focus?.serial||null,tools:proof.execution.steps}}
}
export async function replay(data,job,file=null){
 const clean=ticket(job.lot,job.mode,job.shift)
 expect(same(job,clean),'Unexpected review descriptor')
 const {original,copy}=await contextFor(data,job)
 const report=await inspect(original,copy,job.lot)
 const draft=report.failed.length?draftFor(report):null
 const verified={report,draft,original,copy}
 const fresh=facts(verified)
 if(file){
  // Compare the exact rendered evidence. Tool timing and trace IDs are explicitly not trusted.
  const keys=['review','synthetic','original','copy','facts','report','draft','unsignedTrace']
  expect(Object.keys(file).length===keys.length&&keys.every(k=>Object.hasOwn(file,k))&&file.synthetic===true,'Invalid file structure')
  for(const [k,v] of Object.entries({review:clean,original,copy,report,draft,facts:fresh}))
   expect(same(file[k],v),'Recheck failed for '+k+'. Do not use this receipt.')
 }
 return {...verified,facts:fresh}
}
