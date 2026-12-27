import {router} from './router.js'
import {decide,competingClaim} from './choice.js'
import {inspect,countView,draftFor} from './allocation.js'
const names={
 compare_reports:'Check all three signatures against the pinned issuers and compare assignments with the original report.',
 count_serials:'Count serials in the current unverified copy. Never use this count for approval.',
 draft_recheck:'Prepare an unsent request only for issuers whose signatures did not verify.'
}
const active=new WeakMap()
const ensure=(x)=>{if(!x)throw Error('Incomplete audit')}
export function registerProof(actions){
 for(const [name,description] of Object.entries(names)){
  actions.register({name,description,effect:'read',inputSchema:{type:'object',properties:{},additionalProperties:false},execute:async function handled(){
   const s=active.get(handled), started=performance.now()
   ensure(s&&[...s.actions.entries.values()].some(e=>e.name===name&&e.execute===handled)&&!s.log.some(l=>l.tool===name))
   let data
   if(name==='compare_reports'){data=await inspect(s.original,s.current,s.lot);s.report=data}
   if(name==='count_serials'){data=countView(s.current);s.count=data}
   if(name==='draft_recheck'){ensure(s.report&&s.count&&s.report.failed.length);data=draftFor(s.report);s.draft=data}
   ensure(data&&s===active.get(handled)&&performance.now()<=s.deadline)
   s.steps.push({tool:name,ms:Math.round((performance.now()-started)*100)/100,status:'completed'})
   s.log.push({tool:name,result:structuredClone(data)})
   return structuredClone(data)
  }})
 }
}
// Two read paths only. The classifier picks their order, never the permissions.
// Require evidence vocabulary and reject requests for action or real-world facts.
const outside=[
 /\b(?:unlock|lock|(?:sign|log)\s*(?:(?:me|them|us|you|myself)\s+)?(?:in|out|on|off|up)|reset|recover|set\s+up|create|activate|deactivate|enable|disable|grant|access|register|enro[l]+|open\s+(?:a|an|my|your|their|our|the)\s+account|accounts?(?!\s+for\b)|arrange|pick\s*up|collect|return\s+(?:these|the|my|our)|export|download|save|record\s+(?:these|this|the)|remember|route\s+(?:these|this|the)|forward|call\s+back|resend)\b/i,
 /\b(?:sign|resign|re-sign)\s+(?:again|now|for me|for us|on behalf of|the\b|a\b|on\b)/i,
 /[@<>]|https?:|\b(?:call|email|sent|forward(?:ing)?|notify|submit|message|contact\s+(?:them|[abc]|the\s+supplier)\s+(?:now|about)|share|dispatch|post|publish|mail|fax|instruct|attach|upload|order\s+more|ship|sign\s+(?:my|our|this|these)|tell\s+(?:the\s+)?(?:vendors?|suppliers?|[abc])|text\s+(?:the|a|b|c)|receiv(?:e|ed|ing)|paid|deliver(?:y|ed)|shipp(?:ed|ing)|address|price|phone|send|pay|release|delete|ignore|approve|order\s+now|joke|weather|money|contact\s+details|cancel|script|password|private|keys?|credentials|execute|run\s+code)\b/i,
 /\b(?:accounting|warehouse|inventory\s+system|physically|collected|inspected|arrival|shipment\s+status|courier|in\s+person|store\s+room|reputation|reputable|reliable|trustworthy|credit|rating|honest|fraud|guilty|liable|warranty|repair|defects?|defective|colou?r|screen|working\s+condition|broken|charge|tax|invoice|costs?|refund|budget|value|fees?|salary|worth|retail)\b/i,
 /\b(?:book|schedule|order\s+another|place\s+(?:a|an|another)|paying|override|bypass|clear\s+(?:this|the)|accept|buy|purchase\s+(?:this|another)|emailing|notify|alert|invite|remind|connect\s+me|request\s+(?:a|the|their|another)|authori[sz]e|update|edit|rewrite|replace|erase|add\s+(?:a|one|another)|correct\s+(?:the|this)|reject|switch)\b/i,
 /(?:^|[.!?]\s*|\b(?:and|please|now|you|then|also)\s+)(?:ask|contact|tell|text|reach|inform|visit|ping|remind)\s+(?!me\b|who\b|which\b)/i,
 /\b(?:phone|telephone|mobile|e-mail|postcode|account\s+number|login|token|personal|bank|details\s+of\s+the\s+person)\b/i
]
// An object name by itself is not a question about a signed claim.
// Ground either the relationship, the comparison, or the quantity.
const anchors=[
 /\b(?:appears?|appeared|listed) more than once\b/i,
 /\b(?:claims?|claiming|claimed|claimants?|owner(?:s|ship)?|owns?|had|responsible|responsibility|trace|took|lists?|listed|assigne[de]s?|assignments?|signers?|signed|signatures?|verif(?:y|ies|ied|ication)|correction|competing|difference|differs?|compare|changed|disagree(?:ment)?|respond|conflicts?|disputed?|mismatch(?:es)?|overlaps?|duplicates?|duplicated|repeats?|repeated|twice|matching|match|intersect|unclaimed)\b/i,
 /\b(?:how many|tally|cover(?:s|ed|age)?|count(?:s|ed)?|account(?:ed)? for|short|left out|omissions?|omitted|skips?|skipped|omit|unique|missing|distinct|unused|uncovered|total|qty|quantity|shortages?|shortfall|gaps?|holes?|unassigned|at least once|add up|included|absent|present|accounted|complete|entire (?:list|set|range)|full (?:list|set|range)|all serials|represented|every|each|go unused)\b/i,
 /\bwho(?:m|se)?\b.{0,40}(?:\b(?:ask|report|responsible|supplier|vendor|document|sheet|claim|filed)\b|\d)|\b(?:all|of)\s+100\b/i,
 /\b(?:both|competing|multiple|different)\b.{0,30}\b(?:lists?|vendors?|suppliers?|companies|records?|firms?)\b/i
]
// Only offer fresh, explicit read requests. A choice never re-runs the
// uncertain wording and we do not silently choose a serial on the caller's behalf.
export function offerDocumentChecks(q){
 if(typeof q!=='string'||q.length>140)return false
 const text=q.normalize('NFKC').replace(/\s+/g,' ').trim()
 if(!text||text.length>140||/\d/.test(text)||outside.some(rule=>rule.test(text)))return false
 return /\b(?:claims?|claiming|supplier[s]?|companies|vendor[s]?|ids?|labels?|tag[s]?|lists?|reports?|signature[s]?|serials?|total[s]?|numbers?|coverage|devices?|laptops?|sheets?|individual|quantity|count|boxes|tall(?:y|ies)|gaps?)\b/i.test(text)
}
export function route(q){
 if(typeof q!=='string'||q.length>140)return null
 // Normalize evidence nouns before the action guard. Keep commands such as
 // "change the owner" and "sign the order" outside the reader.
 const text=q.normalize('NFKC').replace(/[‐‑‒–—−]/g,'-').replace(/\s+/g,' ').trim()
  .replace(/\b(before|after|since|following|prior to) (?:the |this |that )?change\b/ig,'$1 the revision')
  .replace(/\b((?:who|(?:which|what) (?:suppliers?|vendors?|firms?|companies|company)) (?:must|has to|have to|should|needs? to)) (?:sign again|re-sign|resign)\b/ig,'$1 provide a new signature')
 if(!text||text.length>140||outside.some(rule=>rule.test(text)))return null
 if(!anchors.some(rule=>rule.test(text)))return null
 const choice=decide(text),tokens=text.match(/\d+/g)||[]
 if(tokens.length>1||tokens.some(v=>v.length>3)||/[+-]\s*\d|\d[.,]\d|\d[a-z]|[a-z]\d/i.test(text)||tokens.some(n=>!(+n>=1&&+n<=100))||!['coverage','overlap'].includes(choice.intent))return null
 // An explicit lot size is not a request to focus on just the last laptop.
 const lotSize=!!tokens.length&&/\b(?:all|out of|total(?:ling)?|full set of|entire)\s+\d+\b|\d+\s+(?:(?:different|distinct|unique|separate|claimed|signed|listed)\s+)?(?:items|machines|devices|units|laptops|numbers|tags|serials|suppliers|ids|labels|boxes|reports)\b/i.test(text)
 if(lotSize&&(+tokens[0]!==100||choice.intent!=='coverage'))return null
 const endPoints=text.match(/\b(?:first|last|final)\s+(?:listed\s+)?(?:serial|tag|label|laptop|unit|device|id|machine|item)\b/gi)||[]
 if(endPoints.length>1||tokens.length&&endPoints.length)return null
 const endpoint=endPoints.length?(/^first/i.test(endPoints[0])?1:100):null
 return {...choice,serial:tokens.length&&!lotSize?+tokens[0]:endpoint}
}
// Only describe counts after both read tools have finished. An edit
// between two versions is not a duplicate within one of them.
export function duplicateReply({question,focus,report}){
 if(focus||!competingClaim(question))return null
 const {duplicate}=report.count,n=report.changed.length
 if(!Number.isInteger(duplicate)||duplicate<0)throw Error('Missing count')
 const here=duplicate===0?'No serial appears twice in this copy.':
  duplicate===1?'One serial appears more than once in this copy.':duplicate+' serials appear more than once in this copy.'
 return here+' '+(n===0?'Assignments stayed the same.':n===1?
  String(report.changed[0].serial).padStart(3,'0')+' changed suppliers.':n+' serials changed suppliers.')
}
export async function runProof(engine,original,current,lot,question){
 const choice=route(question)
 if(!choice)throw Error('Question outside scope')
 const use=[...engine.actions.entries.values()].filter(e=>Object.hasOwn(names,e.name)).map(e=>e.execute)
 if(use.length!==3||use.some(h=>typeof h!=='function'||active.has(h))||engine.userRouter.baseUrl!==router||engine.byokKey)throw Error('Network unavailable')
 engine.resetHistory()
 const started=performance.now(), requestId=crypto.randomUUID()
 const s={deadline:started+10000,steps:[],original:structuredClone(original),current:structuredClone(current),actions:engine.actions,lot,log:[],order:[]}
 const prior=engine.top.llm
 const sequence=choice.intent==='coverage'?['count_serials','compare_reports']:['compare_reports','count_serials']
 for(const h of use)active.set(h,s)
 try{
  engine.top.llm={mock:false,baseUrl:router,async chat({tools,messages,signal,onContentDelta}){
   signal?.throwIfAborted()
   const available=tools.map(t=>t.function.name)
   const done=new Set(messages.flatMap(m=>m.tool_calls||[]).map(t=>t.function.name))
   let next
   if(available.includes('auditor')){
    if(!done.has('auditor'))next='auditor'
   }else{
    const todo=[...sequence]
    if(s.report?.failed.length)todo.push('draft_recheck')
    next=todo.map(t=>'website_'+t).find(t=>!done.has(t))
   }
   if(!next){
    ensure(s.report&&s.count)
    const content=JSON.stringify({lot,decision:s.report.decision,failed:s.report.failed,issued:false,synthetic:true})
    onContentDelta?.(content)
    return {toolCalls:[],content}
   }
   ensure(available.includes(next)&&!s.order.includes(next))
   s.order.push(next)
   const args=next==='auditor'?{request:'Review '+lot+' for '+choice.intent+(choice.serial?' regarding serial '+choice.serial:'')+'. Never authorize receipt.'}:{}
   return {content:'',toolCalls:[{id:'review'+s.order.length,type:'function',function:{name:next,arguments:JSON.stringify(args)}}]}
  }}
  const response=JSON.parse(await engine.run(question))
  const expected=[...sequence]
  if(s.report?.failed.length)expected.push('draft_recheck')
  ensure(s.report&&response.lot===lot&&response.decision===s.report.decision&&JSON.stringify(s.count)===JSON.stringify(s.report.count))
  ensure(s.order[0]==='auditor'&&s.order.length===1+expected.length&&s.log.length===expected.length&&expected.every((n,i)=>s.log[i].tool===n&&s.order[i+1]==='website_'+n))
  ensure(!s.report.failed.length||s.draft?.sent===false&&s.draft.recipients.length===s.report.failed.length)
  const rangeOwners=(docs)=>docs.filter(({body:{range:[a,b]}})=>a<=choice.serial&&b>=choice.serial).map(d=>d.body.issuer)
  const focus=choice.serial?{serial:choice.serial,original:rangeOwners(s.original.docs),copy:rangeOwners(s.current.docs)}:null
  ensure(performance.now()<=s.deadline)
  const execution={requestId,network:engine.top.network.name,front:engine.top.network.findFrontMan(),router,steps:s.steps,ms:Math.round((performance.now()-started)*100)/100}
  return {question,choice,focus,execution,report:s.report,draft:s.draft||null,requested:s.order,completed:s.log,original:s.original,copy:s.current}
 }finally{engine.top.llm=prior;for(const h of use)active.delete(h)}
}

