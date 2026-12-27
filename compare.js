import {totals} from './totals.js'
const label=n=>'R'+String(n).padStart(2,'0')
const owners=(e,i)=>e.reports.filter(({body:{range:r}})=>r&&i>=r[0]&&i<=r[1]).map(({body})=>body.issuer).join(' + ')||'None'
export async function comparison(text,snapshot,revision){
 if(typeof text!=='string'||text.length>65536)throw Error('Invalid evidence')
 const saved=JSON.parse(text),live=JSON.parse(snapshot)
 // Accept only the exact output format. Reject duplicate keys and edited formatting.
 if(JSON.stringify(saved,null,2)!==text)throw Error('Unsupported export format')
 const [a,b]=await Promise.all([totals(saved,saved.receipt.version),totals(live,revision)])
 const changed=[]
 for(let i=1;i<=100;i++)if(owners(saved,i)!==owners(live,i))changed.push(i)
 return {a,b,changed,serial:live.selected,from:owners(saved,live.selected),to:owners(live,live.selected),differentSelection:live.selected!==saved.selected}
}
export function mountComparison(anchor,snapshot,version,active){
 const el=(name,text)=>{const n=document.createElement(name);n.textContent=text;return n}
 const root=el('section','')
 root.className='evidence-diff'
 const button=el('button','Compare saved evidence')
 button.type='button'
 const input=el('input','')
 input.type='file';input.accept='.json';input.hidden=true
 const help=el('small','Select an unedited “Save evidence” file. Both sets of sheets are checked locally. No upload.')
 const result=el('div','')
 result.setAttribute('role','status')
 result.setAttribute('aria-atomic','true')
 root.append(button,input,help,result)
 anchor.after(root)
 let epoch=0
 button.onclick=()=>{epoch++;result.replaceChildren();input.click()}
 input.onchange=async()=>{
  const request=++epoch
  const file=input.files[0]
  input.value=''
  result.replaceChildren()
  if(!file)return
  const valid=()=>request===epoch&&active()&&root.isConnected
  result.textContent='Checking both sets of evidence…'
  try{
   if(!file.size||file.size>65536)throw Error('Wrong file size')
   const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer())
   if(!valid())return
   const {a,b,changed,serial,from,to,differentSelection}=await comparison(text,snapshot,version)
   if(!valid())return
   const headline=a.revision===b.revision?'Same revision':a.revision<b.revision?'Saved evidence is older':'Saved evidence is newer'
   const box=el('div','')
   box.append(el('strong',headline+' · Screen stays on '+label(version)))
   const table=el('table','')
   table.setAttribute('aria-label','Signed document comparison')
   const row=(heading,x,y,head=false)=>{
    const tr=el('tr','')
    const h=el('th',heading);h.scope=head?'col':'row'
    tr.append(h,el(head?'th':'td',x),el(head?'th':'td',y))
    table.append(tr)
   }
   row('Paperwork','File '+label(a.revision),'View '+label(b.revision),true)
   row('Distinct',a.distinct,b.distinct)
   row('Claims',a.claimed,b.claimed)
   row('Repeated',a.repeated,b.repeated)
   row('Missing',a.missing,b.missing)
   row('Box '+serial,from,to)
   const status=x=>x.status==='HELD'?'Held':'Human review'
   row('Decision',status(a),status(b))
   box.append(table)
   if(a.distinct===b.distinct&&a.repeated!==b.repeated)box.append(el('b','Same distinct count. Different overlap.'))
   box.append(el('small',changed.length+' boxes changed claimants.'+(differentSelection?' Selections differ. Both columns use the box on screen.':'')+' Physical receipt is unverified.'))
   result.replaceChildren(box)
  }catch{
   if(valid())result.textContent='Comparison unavailable. Choose an original full evidence export. Totals alone cannot verify the sheets.'
  }
 }
}
