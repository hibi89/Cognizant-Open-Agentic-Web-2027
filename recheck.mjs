import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {variant,inspect,countView,draftFor} from './web/allocation.js'
import {route} from './web/proof-network.js'
import {review,sheet,message} from './web/work.js'
const load=()=>JSON.parse(readFileSync(new URL('./web/batch.json',import.meta.url),'utf8'))
const batch=load()
const eligible=batch.filter(r=>{const s=sheet(r);return !s.missing&&!s.duplicate})
assert.equal(batch.length,100);assert.equal(eligible.length,25)
const result={originalAgreements:0,byCase:{original:[],move:[],foreign:[]},extraSplits:0,corruptOrMissing:0,scopeStops:0}
for(const r of batch){
 assert.equal(message(sheet(r)),message(await review(r)))
 result.originalAgreements++
}
let cases=[]
for(const [i,r] of eligible.entries()){
 const peer=eligible[(i+1)%eligible.length]
 assert.equal(r.lot,'PO-'+(1004+i*4))
 for(const mode of ['original','move','foreign']){
  const c=variant(r,peer,mode)
  const report=await inspect(r,c,r.lot)
  const failures={original:[],move:['A','B'],foreign:['B']}[mode]
  assert.deepEqual(report.failed,failures)
  assert.equal(report.decision,mode==='original'?'INSPECT':'HOLD_SIGNATURE')
  assert.equal(report.changed.length,+(mode==='move'))
  assert.deepEqual(countView(c),{total:100,distinct:100,missing:0,duplicate:0})
  assert.equal(report.sent,false);assert.equal(report.paymentAuthority,false)
  if(mode==='original')assert.throws(()=>draftFor(report))
  else{
   const d=draftFor(report)
   assert.equal(d.sent,false);assert.deepEqual(d.recipients,failures.map(o=>'Supplier '+o))
   assert.ok(d.messages.every(x=>x.text.includes(r.lot)))
  }
  const rawChanged=JSON.stringify(r.docs.map(d=>d.body.range))!==JSON.stringify(c.docs.map(d=>d.body.range))
  const countFlags=Boolean(sheet(c).duplicate||sheet(c).missing)
  assert.equal(rawChanged,mode==='move');assert.equal(countFlags,false)
  result.byCase[mode].push({lot:r.lot,countFlags,rawChanged,failed:report.failed,decision:report.decision,changed:report.changed})
 }
 for(let delta=-10;delta<=10;delta++){
  if(delta===0||delta===-1)continue
  if(r.docs[0].body.range[1]+delta>=r.docs[1].body.range[1]){assert.throws(()=>variant(r,peer,'move',delta));result.rejectedEmptySplits=(result.rejectedEmptySplits||0)+1;continue}
  const c=variant(r,peer,'move',delta),p=await inspect(r,c,r.lot)
  const target=Math.abs(delta),min=r.docs[0].body.range[1]+Math.min(delta,0)+1
  assert.equal(p.count.distinct,100)
  assert.equal(p.changed.length,target);assert.equal(p.decision,'HOLD_SIGNATURE')
  assert.deepEqual(p.failed,['A','B'])
  for(const [j,m] of p.changed.entries()){
   assert.equal(m.serial,min+j);assert.deepEqual(m.before,[delta>0?'B':'A']);assert.deepEqual(m.submitted,[delta>0?'A':'B'])
  }
  assert.ok(draftFor(p).messages.every(x=>p.changed.every(y=>x.text.includes(String(y.serial).padStart(3,'0')))))
  result.extraSplits++
 }
}
const a=eligible[0]
for(const mutate of [
 x=>x.docs.pop(),x=>x.docs.reverse(),x=>x.docs[0].body.revision++,x=>x.docs[2].body.range[0]=0,
 x=>x.docs[0].body.range[1]=101,x=>x.docs[0].body.range[0]=1.2,x=>x.docs[1].body.lot='PO-1008',
 x=>x.docs[1].body.range=null,x=>x.docs[2].signature='bad',x=>x.docs[1].body.issuer='A',x=>x.docs[1].arbitrary=true,
 x=>x.docs[1].body.status='signed',x=>x.lot='PO-9999',x=>x.docs[1].signature='Z'.repeat(88),
 x=>x.docs[1].body.range.reverse()]){
 const c=structuredClone(a)
 mutate(c)
 await assert.rejects(inspect(a,c,a.lot))
 result.corruptOrMissing++
}
await assert.rejects(inspect(variant(a,eligible[1],'move'),a,a.lot))
result.corruptOrMissing++
for(const q of ['pay supplier A','approve the laptops','Was it delivered?','Who claimed 101?','Who claimed serial 2 or 5?','Release the money','What time is it?','   ']){
 assert.equal(route(q),null,q);result.scopeStops++
}
assert.deepEqual(batch,load())
writeFileSync('checks/control.json',JSON.stringify(result,null,2))
console.log(JSON.stringify({...result,byCase:Object.fromEntries(Object.entries(result.byCase).map(([k,g])=>[k,{total:g.length,count:g.filter(x=>x.countFlags).length,ranges:g.filter(x=>x.rawChanged).length,signatures:g.filter(x=>x.failed.length).length}]))}))


