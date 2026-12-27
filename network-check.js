// Read-only, dependency-free helper for public JSON agent sites. No network at import time.
// Inputs and results are untrusted data. The caller provides the consent interface and renderer.
const requireValue=(condition,message)=>{if(!condition)throw Error(message)}
const isRecord=v=>!!v&&typeof v==='object'&&!Array.isArray(v)
const nameOK=n=>typeof n==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,95}$/.test(n)
const loopback=u=>['localhost','127.0.0.1','[::1]'].includes(u.hostname)
export function publicUrl(address){
 requireValue(typeof address==='string'&&address.length<1200&&!/[\\\r\n\t]/.test(address),'Enter an absolute public site address.')
 let u
 try{u=new URL(address)}catch{throw Error('Enter an absolute public site address.')}
 const local=typeof location!=='undefined'&&loopback(location)&&loopback(u)
 requireValue((local&&['http:','https:'].includes(u.protocol))||(u.protocol==='https:'&&!u.port&&u.hostname.includes('.')&&!/^[\d.]+$|(?:^|\.)(?:local|internal|localhost|lan|home|test|invalid)\.?$/i.test(u.hostname)),'Use a public HTTPS hostname. Loopback is available only in the local build.')
 requireValue(!u.username&&!u.password&&!u.search&&!u.hash,'Remove credentials, query parameters and fragments.')
 requireValue(!/%(?:00|0a|0d|2f|5c)/i.test(u.pathname),'Use a plain directory path.')
 return u
}
export function manifestRequest(input,network){
 requireValue(nameOK(network),'Choose a single exact network name.')
 const u=publicUrl(input)
 u.pathname=u.pathname.replace(/\/agent-manifest\.json$/,'/').replace(/\/?$/,'/')
 return Object.freeze({purpose:'Read the public network list',kind:'manifest',network,base:u.href,url:new URL('agent-manifest.json',u).href,origin:u.origin})
}
export function definitionRequest(req,doc){
 requireValue(req.kind==='manifest'&&isRecord(doc)&&Array.isArray(doc.networks)&&doc.networks.length>0&&doc.networks.length<=128,'Missing or oversized network list.')
 const items=doc.networks
 requireValue(items.every(n=>isRecord(n)&&nameOK(n.name))&&new Set(items.map(n=>n.name)).size===items.length,'Invalid or duplicate network names.')
 const entry=items.find(n=>n.name===req.network)
 requireValue(entry,'No exact match. No fallback network was loaded.')
 requireValue(nameOK(entry.front_man)&&typeof entry.hocon==='string'&&entry.hocon.length>0,'Missing front agent or definition path.')
 const u=publicUrl(new URL(entry.hocon,req.base).href)
 return Object.freeze({purpose:'Read the selected network definition',kind:'definition',network:req.network,front:entry.front_man,url:u.href,origin:u.origin})
}
function checkShape(value,depth=0,limit={left:16000}){
 requireValue(depth<=36&&--limit.left>=0,'Document exceeds the inspection budget.')
 if(value&&typeof value==='object')for(const [k,v] of Object.entries(value)){
  requireValue(!['__proto__','constructor','prototype'].includes(k),'Unsupported object field.')
  checkShape(v,depth+1,limit)
 }
}
export async function readPublic(request,approval,signal){
 requireValue(approval===true,'Permission denied. No request was made.')
 const u=publicUrl(request.url)
 requireValue(request.origin===u.origin,'Destination changed. Please start again.')
 const timeout=AbortSignal.timeout(8500)
 const bounded=signal?AbortSignal.any([signal,timeout]):timeout
 const response=await fetch(u.href,{credentials:'omit',redirect:'error',cache:'no-store',mode:'cors',referrerPolicy:'no-referrer',signal:bounded,headers:{Accept:'application/json, text/plain'}})
 requireValue(response.ok&&response.url===u.href&&response.body,'The public file could not be read. Check HTTPS, the exact path and CORS.')
 const max=512*1024
 requireValue(Number(response.headers.get('Content-Length')||0)<=max,'Maximum file size is 512 KiB.')
 const reader=response.body.getReader(),bytes=new Uint8Array(max)
 let used=0
 for(;;){
  const {done,value}=await reader.read()
  if(done)break
  if(used+value.length>max){await reader.cancel();throw Error('Maximum file size is 512 KiB.')}
  bytes.set(value,used);used+=value.length
 }
 let data
 try{data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,used)))}
 catch{throw Error('This check accepts resolved UTF-8 JSON only.')}
 checkShape(data)
 return {data,bytes:used,access:response.type==='cors'?'Cross-origin read succeeded':'Same-origin read succeeded'}
}
export function describeNetwork(req,doc){
 checkShape(doc)
 requireValue(req.kind==='definition'&&Array.isArray(doc?.tools)&&doc.tools.length>0&&doc.tools.length<=256,'Missing or oversized tool list.')
 const names=doc.tools.map(t=>t?.name)
 requireValue(names.every(nameOK)&&new Set(names).size===names.length,'Invalid or duplicate tool names.')
 const agents=doc.tools.filter(t=>isRecord(t.function))
 requireValue(agents.some(a=>a.name===req.front),'The declared front agent is absent.')
 const tools=doc.tools.filter(t=>typeof t.toolbox==='string'&&t.toolbox.startsWith('website_'))
 const calls=[]
 for(const item of agents){
  requireValue(Array.isArray(item.tools||[])&&isRecord(item.function.parameters),'Missing tool references or input schema.')
  for(const t of item.tools||[]){
   requireValue(typeof t==='string'&&t.length<512,'Unsupported reference format.')
   calls.push({from:item.name,to:t})
  }
 }
 return {network:req.network,front:req.front,agents:agents.map(a=>a.name),siteTools:tools.map(t=>t.name),calls}
}
