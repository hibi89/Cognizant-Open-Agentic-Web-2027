import {examine} from './audit.js'
function requireKeys(value,keys){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==keys.length||!keys.every(k=>Object.hasOwn(value,k)))throw Error('Unexpected evidence fields')
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
export async function totals(input,revision){
 const e=structuredClone(input)
 if(!Number.isInteger(revision)||revision<1||revision>4)throw Error('Revision required')
 requireKeys(e,['synthetic','selected','owners','summary','receipt','toolOrder','keys','reports'])
 requireKeys(e.receipt,['id','version','status','receipts','synthetic'])
 requireKeys(e.summary,['distinct','duplicates','missing','claimed'])
 if(e.synthetic!==true||e.receipt.synthetic!==true||e.receipt.id!=='sample-08'||e.receipt.receipts!==0||e.receipt.version!==revision)throw Error('Wrong scope')
 if(!Array.isArray(e.reports)||e.reports.length!==3)throw Error('Missing reports')
 for(const item of e.reports){
  requireKeys(item,['signature','body'])
  requireKeys(item.body,['lot','issuer','revision','range'])
 }
 const routes=[
  ['auditor','website_read_sources','website_check_allocation','website_get_receipt'],
  ['auditor','website_check_allocation','website_read_sources','website_get_receipt'],
  ['website_get_receipt','auditor','website_read_sources','website_check_allocation']]
 if(!routes.some(a=>same(a,e.toolOrder)))throw Error('Unknown route')
 const cases=[];cases[revision-1]=e.reports
 const x=await examine({keys:e.keys,cases},revision-1)
 if(!Number.isInteger(e.selected)||e.selected<1||e.selected>x.slots.length||!same(x.slots[e.selected-1],e.owners))throw Error('Selection mismatch')
 const status=x.duplicates||x.missing?'HELD':'READY FOR HUMAN REVIEW'
 if(e.receipt.status!==status||e.summary.distinct!==x.distinct||e.summary.duplicates!==x.duplicates||e.summary.missing!==x.missing||e.summary.claimed!==x.total)throw Error('Result mismatch')
 return Object.freeze({schema:'count-once.totals.v1',synthetic:true,revision,distinct:x.distinct,repeated:x.duplicates,missing:x.missing,claimed:x.total,status,physicalCheck:'UNVERIFIED'})
}
