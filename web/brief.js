// Only the verified slot ledger drives the decision strip. A what-if preview is never an input.
export function spans(slots,count){
 const result=[]
 slots.forEach((claims,i)=>{
  if(claims.length!==count)return
  const prev=result.at(-1)
  if(prev&&prev.last===i)prev.last++
  else result.push({first:i+1,last:i+1})
 })
 return result
}
export const rangeText=({first,last})=>first===last?String(first):first+'–'+last
export function brief(state,select){
 const by=id=>document.getElementById(id)
 const held=state.duplicates>0||state.missing>0
 by('verdict').textContent=held?'On hold':'Human review'
 by('verdict').dataset.ready=String(!held)
 by('action').textContent=state.missing?'Request missing serials and resolve competing claims.':held?'Ask B to release the duplicate claim.':'Compare the paperwork with the delivery. No payment initiated.'
 const bar=by('exceptions')
 bar.replaceChildren()
 for(const [count,description] of [[2,'Repeated'],[0,'Missing']]){
  for(const range of spans(state.slots,count)){
   const button=document.createElement('button')
   button.textContent=description+' '+rangeText(range)
   button.onclick=()=>select(range.first-1)
   bar.append(button)
  }
 }
 if(!held)bar.textContent='100 unique claims · No gaps or repeats'
 by('finding').hidden=false
}
export function boxIndex(text){
 const nums=text.match(/\d+/g)||[]
 if(!nums.length)return null
 if(nums.length!==1||!/(?:\bbox|\bserial|\bnumber)\s*#?\s*\d+\b/i.test(text)||/[.\-]\d/.test(text)||Number(nums[0])<1||Number(nums[0])>100)throw Error('INVALID_BOX')
 return Number(nums[0])-1
}
