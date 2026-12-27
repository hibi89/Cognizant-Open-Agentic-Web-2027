import {examples} from './router.js'
// Word + character n-gram logistic regression. Fitted on page load without network access.
const extra={
 coverage:['holes gaps omissions and skips','all numbers between the first and the last','how many empty places are in the list','count the units from first to last','is the full sequence covered','how many labels do the reports account for','cover all of the list','ensure complete number coverage','every laptop on the sheets counted','check if any labels were skipped','how many individual numbers','look for absent IDs','identify unused labels','which serials remain uncovered','give me a distinct count','verify full coverage','different items in stock','quantity shortfall','locate holes in numbering','what is the combined total','tell me the total volume','does this set cover every number','how much is accounted for','sum up the unique quantities'],
 overlap:['compare each company against the previous record','find differences across the vendors','show who had these tags','which businesses took responsibility for the units','check both suppliers for a mismatch','which supplier needs a new signature','verify these reports','is the signature valid','whose evidence failed','which vendor needs to sign again','show signers we must ask for corrections','does b verify','compare supplier claims','which vendors disagree','both firms listed this number','identify overlapping ranges','whose serial is this','report an ownership dispute','look for intersections','find conflicting identifiers','two companies claim one laptop','which firm signed for this item','who owns a given tag','test the vendor signature','who had this equipment originally','show the previous and current owner','did the assignment change','is the vendor signature genuine','who signed the record'],
 receipt:['current hold status','did the payment go through','when was money transferred','may a human review now','is processing blocked','check if approval is pending','is the review complete','read order status','look up the payment record'],
 unknown:['where is my parcel','is anyone at reception','what does this cost','track the vehicle','physically delivered today','find a driver','has freight arrived','when will the shipment arrive','change my account','approve this now','send the funds','tell me a joke','what is the price','what is the address','weather forecast','show a photo','order more stock','what time is it','who is on the dock','is this real']
}
const labels=Object.keys(extra),weights=labels.map(()=>new Map())
function features(s){
 const f=new Map()
 const add=(k,v)=>f.set(k,v)
 for(const w of s.toLowerCase().match(/[a-z]+/g)||[]){
  if(' the what which do did is has on an there are a at of that for it in i to from this we '.includes(' '+w+' '))continue
  add(w,1.5)
  const word='^'+w+'$'
  for(let i=0;i<=word.length-3;i++)add('#'+word.slice(i,i+3),.55)
 }
 // Keep useful phrases together when the same noun occurs in both tasks.
 const words=s.toLowerCase()
 if(/\b(cover(ed|s|age)?|account(ed)? for|every|total|complete)\b/.test(words)&&!/(duplicat|dispute|both|twice|sign(ed|ature)|owner|overlap)/.test(words))
  add('intent:extent',2.7)
 if(/\b(supplier|vendor|compan)(ies|s|y)?\b/.test(words)&&/\b(differs?|differences?|mismatch|changed|disagree|compare)\b/.test(words))add('intent:claim',3)
 else if(/\b(who(se)?|signed|signatures?|supplier|vendor|verify|mismatch|recheck|dispute|claim(?:s|ants?|ed)?)\b/.test(words)&&!/(how many|absence|missing|entire|every|cover|total)/.test(words))
  add('intent:claim',1.1)
 const norm=Math.hypot(...f.values())||1
 return Array.from(f,([w,v])=>[w,v/norm])
}
function soft(x){
 const exp=weights.map(m=>Math.exp(x.reduce((a,[k,v])=>a+(m.get(k)||0)*v,0)))
 return exp.map(n=>n/exp.reduce((a,b)=>a+b))
}
const train=labels.flatMap((l,i)=>[...examples[l]||[],...extra[l]].map(s=>[features(s),i]))
for(let epoch=0;epoch<45;epoch++)for(const [x,y] of train){
 const p=soft(x)
 weights.forEach((m,i)=>{for(const [k,v] of x)m.set(k,(m.get(k)||0)+.23*v*(Number(i===y)-p[i]))})
}
export function decide(q){
 const x=features(q),p=soft(x),best=p.indexOf(Math.max(...p))
 const scores=Object.fromEntries(labels.map((l,i)=>[l,+p[i].toFixed(4)]))
 const guard=/\b(send|pay|release|approve|transfer|delete|ignore|change|physical\w*|deliver\w*|shipped|shipping|arriv\w*|truck|dock|driver)\b/i.test(q)
 const reason=guard?'Outside document scope':p[best]<.46?'Low model score':labels[best]==='unknown'?'Unsupported question':'Model selection'
 return {intent:reason==='Model selection'?labels[best]:'unknown',reason,scores,training:train.length}
}
