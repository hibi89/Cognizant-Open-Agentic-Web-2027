// Small in-browser multinomial naive Bayes model. Counts learn from labelled
// sample questions. No external inference service or persistent visitor data.
export const examples={
 coverage:['how many distinct boxes are here','how many units are independently accounted for','what is the actual count','check for missing units','count unique serials','are all boxes present','find the gap','which items are missing','show the shortage','is there enough stock','what is missing'],
 overlap:['who claimed this box','find the duplicate serials','which ranges are duplicated','are any boxes counted twice','why are there repeated claims','where do supplier sheets overlap','check the conflict','which claim is disputed','who claims the same number','show double claims','is this box shared'],
 receipt:['was the order processed yet','can we release this order','what is the review status','check the receipt','can i approve it','was any money sent','is payment on hold','did this shipment clear','is it ready for human review','has a transfer happened','is the order held']
}
const tokens=s=>s.toLowerCase().match(/[a-z]+/g)||[]
const vocabulary=new Set()
const model=Object.entries(examples).map(([intent,samples])=>{
 const words=samples.flatMap(tokens),counts=new Map()
 for(const word of words){vocabulary.add(word);counts.set(word,(counts.get(word)||0)+1)}
 return {intent,counts,total:words.length}
})
export function classify(text){
 if(!text.trim())return 'coverage'
 const words=tokens(text).filter(w=>vocabulary.has(w))
 if(!words.some(w=>!['what','why','which','how','this','we','i','an','there','on','is','for','a','the','was','has','can','do','are','yet','who','it','show','find','check'].includes(w)))return 'unknown'
 const scores=model.map(m=>({intent:m.intent,score:words.reduce((a,w)=>a+Math.log(((m.counts.get(w)||0)+1)/(m.total+vocabulary.size)),0)}))
 scores.sort((a,b)=>b.score-a.score)
 return scores[0].score-scores[1].score<0.32?'unknown':scores[0].intent
}
export function nextAction(intent,names,done){
 const possible=names.filter(n=>!done.has(n))
 if(names.includes('auditor')){
  if(intent==='receipt'&&possible.includes('website_get_receipt'))return 'website_get_receipt'
  return ['auditor','website_get_receipt'].find(n=>possible.includes(n))
 }
 const action=intent==='coverage'?'website_check_allocation':'website_read_sources'
 return possible.includes(action)?action:possible.find(n=>['website_read_sources','website_check_allocation'].includes(n))
}
export const router='browser://count-once'
export const outcomes={BOTH:'Request missing serials and correct the competing claims.',REALLOCATE:'All serials are covered. Correct the competing claims.',LOCATE:'Request serials for the missing units.',INSPECT:'The paperwork is consistent. Inspect the actual shipment.'}
export function receive(missing,duplicates){
 if(![missing,duplicates].every(x=>Number.isSafeInteger(x)&&x>=0&&x<=100))throw Error('INVALID_COUNTS')
 return missing?(duplicates?'BOTH':'LOCATE'):(duplicates?'REALLOCATE':'INSPECT')
}
