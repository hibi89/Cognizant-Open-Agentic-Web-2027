const group=a=>a.length>2?a.slice(0,-1).join(', ')+', and '+a.at(-1):a.join(' and ')
const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>v===b[i])
export function reviewCopy(r,draft){
 const valid=r.rows.filter(row=>row.valid===true).map(row=>row.issuer)
 const failed=r.rows.filter(row=>row.valid===false).map(row=>row.issuer)
 if(!same(failed,r.failed)||r.rows.length!==3||new Set(r.rows.map(row=>row.issuer)).size!==3||valid.length+failed.length!==r.rows.length)throw Error('Inconsistent report')
 if(!failed.length){
  if(r.decision!=='INSPECT'||r.changed.length||draft)throw Error('Not cleared for inspection')
  return {hold:false,title:'Ready for inspection.',note:'All three original signatures verify. A person still needs to inspect the laptops.',next:'Continue to physical inspection'}
 }
 const to=failed.map(id=>'Supplier '+id)
 if(r.decision!=='HOLD_SIGNATURE'||!draft||draft.lot!==r.lot||!draft.draftOnly||draft.sent!==false||!same(draft.recipients,to)||!same(draft.messages.map(m=>m.recipient),to))throw Error('Inconsistent drafts')
 const names=group(failed)
 const lead=valid.length?group(valid)+(valid.length===1?' still verifies. ':' verify. '):'No signatures verify. '
 const detail=r.changed.length?'Ask '+names+' to confirm '+(r.changed.length===1?'serial '+String(r.changed[0].serial).padStart(3,'0'):r.changed.length+' moved serials')+' before continuing.':'Request '+(to.length===1?'a fresh signed copy':'fresh signed copies')+' from '+names+'.'
 return {hold:true,title:failed.length===1?'Only '+names+' fails verification.':names+' fail verification.',note:lead+detail,next:'Hold for '+failed.join(' + '),button:['','See the request','See both requests','See all three requests'][failed.length]}
}
