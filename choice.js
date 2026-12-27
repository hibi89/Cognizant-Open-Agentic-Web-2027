import {examples} from './router.js'
// Word + character n-gram logistic regression. Fitted on page load without network access.
const extra={
 coverage:['holes gaps omissions and skips','all numbers between the first and the last','how many empty places are in the list','count the units from first to last','is the full sequence covered','how many labels do the reports account for','cover all of the list','ensure complete number coverage','every laptop on the sheets counted','check if any labels were skipped','how many individual numbers','look for absent IDs','identify unused labels','which serials remain uncovered','give me a distinct count','verify full coverage','different items in stock','quantity shortfall','locate holes in numbering','what is the combined total','tell me the total volume','does this set cover every number','how much is accounted for','sum up the unique quantities'],
 overlap:['compare each company against the previous record','find differences across the vendors','show who had these tags','which businesses took responsibility for the units','check both suppliers for a mismatch','which supplier needs a new signature','verify these reports','is the signature valid','whose evidence failed','which vendor needs to sign again','show signers we must ask for corrections','does b verify','compare supplier claims','which vendors disagree','both firms listed this number','identify overlapping ranges','whose serial is this','report an ownership dispute','look for intersections','find conflicting identifiers','two companies claim one laptop','which firm signed for this item','who owns a given tag','test the vendor signature','who had this equipment originally','show the previous and current owner','did the assignment change','is the vendor signature genuine','who signed the record'],
 receipt:['current hold status','did the payment go through','when was money transferred','may a human review now','is processing blocked','check if approval is pending','is the review complete','read order status','look up the payment record'],
 unknown:['where is my parcel','is anyone at reception','what does this cost','track the vehicle','physically delivered today','find a driver','has freight arrived','when will the shipment arrive','change my account','approve this now','send the funds','tell me a joke','what is the price','what is the address','weather forecast','show a photo','order more stock','what time is it','who is on the dock','is this real']
}
// Short evidence questions can omit the noun. Teach both count and issuer paraphrases.
extra.coverage.push('did we run short','which tags were omitted','each unit appears at least once',
 'one entry per item','look for a hole or a missing label','omit a serial from this batch',
 'are we short on laptops','count entries listed at least once','unassigned numbers in the sequence',
 'do the sheets show a hundred individual units','do we have all 100 laptops')
extra.overlap.push('is there disagreement across vendors','name the owner of this device',
 'which companies must respond to the dispute','check who owns the numbered tag',
 'who do i ask for evidence','a and b disagree about the assignment','which vendors require a reply',
 'find the supplier for the disputed claim','what company took the original tag','which company claimed this laptop')
extra.unknown.push('is this company reputable','contact our accounting team','schedule an inspection',
 'book an appointment','which room are we in','what is the condition of the equipment')
extra.coverage.push('unclaimed labels on the list','any devices still unclaimed','which numbers have no claimant')
extra.overlap.push('compare the signed original with the copy','compare these versions of a report',
 'original document versus the working copy','whose list shows this machine after revision',
 'find the vendor who needs to provide a new signature')
// A missing claimant means a gap. Multiple claimants for one serial
// means a different check, even when both questions say "numbers".
export function competingClaim(text){
 const q=text.normalize('NFKC').toLowerCase().replace(/\s+/g,' ')
 return /\b(?:two|both|several|multiple|competing|different|more than one) (?:of the |different )?(?:claimants?|owners?|claims?)\b/.test(q)
  || /\b(?:two|both|multiple|several) (?:suppliers|companies|vendors|firms|sheets|lists|reports)\b.{0,34}\b(?:same|share|claim|claimed|list|listed)\b/.test(q)
  || /\b(?:serials?|tags?|labels?|items?|numbers?|ids?|laptops?)\b.{0,28}\b(?:on|in|by|across) (?:two|both|multiple) (?:suppliers|companies|vendors|sheets|lists|reports)\b/.test(q)
  || /\b(?:claim(?:ed)?|listed|assigned|appear(?:s|ed|ing)?) (?:twice|more than once)\b|\b(?:duplicate|duplicated|overlapping|repeated) (?:serials?|claims?|numbers?|ids?|labels?)\b/.test(q)
}
extra.overlap.push('find the labels listed twice','find competing owners for a device',
 'did multiple suppliers claim the same laptop','are any identifiers on both reports')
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
 if(/\b(cover(ed|s|age)?|account(ed)? for|every|total|complete|at least once|omit(ted)?|short|holes?|left out|absent|excluded|unassigned)\b/.test(words)&&!/(duplicat|dispute|both|twice|sign(ed|ature)|owner|overlap)/.test(words))
  add('intent:extent',2.7)
 if(/\b(supplier|vendor|compan)(ies|s|y)?\b/.test(words)&&/\b(differs?|differences?|mismatch|changed|disagree(ment)?|respond|compare)\b/.test(words))add('intent:claim',3)
 else if(/\b(who(se)?|signed|owners?|ownership|disagreement|signatures?|supplier|vendor|company|verify|mismatch|recheck|dispute|claim(?:s|ants?|ed)?)\b/.test(words)&&!/(how many|absence|missing|entire|every|cover|total)/.test(words))
  add('intent:claim',1.1)
 if(competingClaim(words))add('intent:multiple-claims',5)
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
