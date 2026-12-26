// Signed data in; display, optional local sample and no changes to evidence out.
const $=name=>document.getElementById(name)
function item(tag,style,text=''){
 const node=document.createElement(tag)
 node.className=style
 node.textContent=text
 return node
}
const fmt=n=>String(n).padStart(3,'0')
function label(issuer,number,range){
 const ticket=item('div','ticket')
 const title=item('div','row')
 title.append(item('span','issuer','Supplier '+issuer),item('span','stamp','✓ Signed'))
 const id=item('div','ident')
 id.append(item('span','no','№'),item('b','',fmt(number)))
 const bottom=item('div','row')
 bottom.append(item('span','','Lot 08'),item('span','',fmt(range[0])+'–'+fmt(range[1])))
 const band=item('div','barcode')
 band.setAttribute('aria-hidden','true')
 ticket.append(title,id,band,bottom)
 return ticket
}
export function inspect(state,idx){
 const owners=state.slots[idx],num=idx+1,slot=fmt(num)
 const names=owners.join(' and ')
 $('caseMark').textContent='Serial '+slot+'   /   R0'+state.revision
 $('caseTitle').textContent=owners.length===0?'No report lists this box.':owners.length===1?'Only '+names+' claims this box.':names+' both claim serial '+slot+'.'
 $('tickets').replaceChildren(...owners.map(name=>label(name,num,state.claims.find(c=>c.issuer===name).range)))
 if(owners.length>1){
  const link=item('div','link-mark','=')
  link.setAttribute('aria-hidden','true')
  $('tickets').append(link)
 }
 if(!owners.length){
  const blank=item('div','ticket empty-label')
  blank.append(item('span','','Search across A, B and C'),item('b','','№ '+slot),item('span','','No matching label'))
  $('tickets').append(blank)
 }
 $('tickets').dataset.count=String(owners.length)
 $('claimHeading').textContent=state.total+' claims. '
}
export function sample(kind){
 const scans=Array.from({length:100},(_,i)=>i+1)
 if(kind==='short')scans.splice(36,1)
 else if(kind==='repeat')scans[36]=38
 else if(kind==='foreign')scans[36]=137
 else if(kind!=='all')throw Error('Unknown exercise')
 return scans
}
export function reconcile(state,ids){
 if(!state||state.slots?.length!==100||!Array.isArray(ids)||ids.length>1000)throw Error('Invalid receiving evidence')
 const seen=new Map()
 for(const id of ids){
  if(!Number.isSafeInteger(id)||id<1)throw Error('Invalid scan')
  seen.set(id,(seen.get(id)||0)+1)
 }
 const repeated=[],unexpected=[],missing=[],disputed=[],unclaimed=[]
 for(const [id,count] of seen){
  if(count>1)repeated.push(id)
  if(id>100)unexpected.push(id)
 }
 for(let n=1;n<=100;n++){
  if(!seen.has(n))missing.push(n)
  if(!state.slots[n-1].length)unclaimed.push(n)
  if(state.slots[n-1].length>1)disputed.push(n)
 }
 return {revision:state.revision,scans:ids.length,missing,repeated,unexpected,unclaimed,disputed,
  exact:![missing,repeated,unexpected,unclaimed,disputed].some(a=>a.length),synthetic:true,authorizes:false}
}
export function receiving(state){
 const node=$('scan')
 $('register').hidden=!state
 $('breakdown').hidden=!state
 node.textContent=state?'Select a sample to compare locally.':''
 $('claimHeading').textContent=''
 for(const id of ['tickets','caseTitle','caseMark'])$(id).replaceChildren()
 for(const button of document.querySelectorAll('[data-scan]')){
  button.setAttribute('aria-pressed','false')
  button.onclick=!state?null:()=>{
   const r=reconcile(state,sample(button.dataset.scan))
   for(const b of document.querySelectorAll('[data-scan]'))b.setAttribute('aria-pressed',String(b===button))
   const differences=[['Missing',r.missing],['Repeated',r.repeated],['Unexpected',r.unexpected]].filter(([,ids])=>ids.length).map(([name,ids])=>name+' '+ids.map(fmt).join(', '))
   node.replaceChildren(item('b','',r.scans+' sample scans · '+(differences.join(' / ')||'All IDs present once')),
    item('p','',r.exact?'Sample matches the reports. Human inspection still required.':
     'Sample hold · '+(differences.length?'Recheck '+[...new Set([...r.missing,...r.repeated,...r.unexpected])].map(fmt).join(' and ')+'. ':'')+
     (r.disputed.length||r.unclaimed.length?'R0'+r.revision+' reports have '+r.disputed.length+' disputed and '+r.unclaimed.length+' unclaimed IDs. ':'The paperwork is consistent. ')+
     'Physical receipt unverified.'))
  }
 }
}
// Emit only facts returned by a completed current engine run, never a simulated completed stage.
export function drawTrace(root,evidence){
 const stage=item('ol','trace')
 stage.setAttribute('aria-label','Completed agent steps')
 const summary=evidence.summary
 const labels={auditor:['Auditor','Delegated'],website_read_sources:['Read sheets',evidence.reports.length+' signed'],website_check_allocation:['Count serials',summary.distinct+' distinct'],website_get_receipt:['Check status',evidence.receipt.status==='HELD'?'Held':'Human review']}
 for(const [i,action] of evidence.order.entries()){
  const row=item('li','')
  const [name,value]=labels[action]
  row.append(item('small','','0'+(i+1)+'   '+name),item('strong','',value))
  stage.append(row)
 }
 root.append(stage)
}
