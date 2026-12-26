import {examine} from './audit.js'

// Compare two verified snapshots of the same synthetic lot. Never publish this projection.
export function project(base,target,choice){
 if(base.length!==3||target.length!==3||!Number.isInteger(choice)||choice<0||choice>7)throw Error('Bad subset')
 const claims=base.map((old,i)=>choice&(1<<i)?target[i]:old)
 const bins=new Uint8Array(100)
 for(const c of claims)if(c.range)for(let i=c.range[0]-1;i<c.range[1];i++)bins[i]++
 return {choice,missing:bins.filter(n=>!n).length,overlap:bins.filter(n=>n>1).length}
}
export async function compare(bundle,n){
 const original=await examine(bundle,n)
 const reference=await examine(bundle,3)
 const changed=original.claims.reduce((mask,c,i)=>JSON.stringify(c.range)===JSON.stringify(reference.claims[i].range)?mask:mask|(1<<i),0)
 const candidates=Array.from({length:8},(_,m)=>m).filter(m=>(m&changed)===m).map(m=>project(original.claims,reference.claims,m))
 const cost=m=>m.toString(2).replaceAll('0','').length
 const best=candidates.filter(t=>!t.missing&&!t.overlap).sort((a,b)=>cost(a.choice)-cost(b.choice))[0]
 if(!best)throw Error('Reference unresolved')
 return {changed,candidates,best}
}
export function mount(node,plan){
 const names=['A','B','C']
 let choice=0
 const format=m=>names.filter((s,i)=>m&(1<<i)).join(' + ')
 node.innerHTML='<div><small>WHAT IF　 /　 REFERENCE 04</small><h2></h2><p>Compare against revision 04. This preview cannot change the signed record or authorize a transfer.</p></div><div><div class="switches"></div><p role="status"></p></div>'
 node.querySelector('h2').textContent=plan.changed?'Fewest sheets to replace: '+format(plan.best.choice):'All three ranges match the reference.'
 const controls=node.querySelector('.switches')
 const render=()=>{
  for(const b of controls.children)b.textContent=(choice&Number(b.value)?'Undo ':'Use ')+names[Math.log2(Number(b.value))]+' from 04'
  const current=plan.candidates.find(x=>x.choice===choice)
  Array.from(controls.children).forEach(b=>b.setAttribute('aria-pressed',!!(choice&Number(b.value))))
  node.querySelector('[role=status]').textContent=current.missing||current.overlap?
   current.overlap+' repeated · '+current.missing+' missing':'No gaps or repeats · Human review still required.'
 }
 names.forEach((name,i)=>{
  const flag=1<<i
  if(!(plan.changed&flag))return
  const btn=document.createElement('button')
  btn.textContent='Use '+name+' from 04'
  btn.value=flag
  btn.onclick=()=>{choice^=flag;render()}
  controls.append(btn)
 })
 render()
 node.hidden=false
}
