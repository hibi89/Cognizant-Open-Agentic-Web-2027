import {verifySeries,query,publish} from './audit.js'
import {trusted} from './trust.js'
function span(nums){
 if(!nums.length)return ''
 if(nums.some((v,i)=>v!==nums[0]+i))throw Error('Non-contiguous evidence')
 return nums[0]+'-'+nums.at(-1)
}
export function sheet({lot,docs}){
 const [[,a],[b,c],[d,e]]=docs.map(x=>x.body.range)
 if(!(a<c&&b<=a+1&&d===c+1&&e>=d&&e<=100))throw Error('Unsupported fixture')
 return {lot,missing:e===100?'':(e+1)+'-100',duplicate:a<b?'':b+'-'+a}
}
export async function review({lot,docs}){
 const state=await verifySeries({keys:trusted,cases:[docs]},0,{issuers:trusted,lot,first:1,size:100,revisions:1})
 publish(state)
 try{
  const drafts=[]
  function read(name,n){
   if(!n)return ''
   const r=query(name)
   if(r.sent!==false||r.entries.length!==n)throw Error('Unsafe evidence')
   drafts.push({name,...r})
   return span(r.entries.map(x=>x.serial))
  }
  const missing=read('request_evidence',state.missing),duplicate=read('resolve_ownership',state.duplicates)
  return {lot,missing,duplicate,drafts}
 }finally{publish(null)}
}
export function message({lot,missing,duplicate}){
 return lot+' / '+(!missing&&!duplicate?'Inspect delivery':(missing?'Request proof '+missing:'')+(missing&&duplicate?' / ':'')+(duplicate?'Reconcile A and B '+duplicate:''))
}
