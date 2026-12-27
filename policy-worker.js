// Dedicated second-origin renderer. Change the fetch policy only in this disposable worker.
import {evaluatePolicy,remoteFiles} from './peer-check.js'
const local=new URL('./',import.meta.url)
const once=new Set(remoteFiles.concat(['agent-manifest.json','order_review.network.json','links.json'].map(f=>new URL(f,local).href)))
const read=globalThis.fetch.bind(globalThis)
let reads=0
globalThis.fetch=async(url,options={})=>{
 const u=new URL(url,local)
 if(!once.delete(u.href)||(options.method||'GET')!=='GET'||options.body)throw Error('Unexpected contact')
 const external=u.origin!==local.origin
 const response=await read(u,{credentials:'omit',mode:'cors',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)})
 if(!response.ok||response.url!==u.href)throw Error('File unavailable')
 if(external)reads++
 return response
}
self.onmessage=async({data})=>{
 self.onmessage=null
 try{
  const {missing,duplicates}=data
  const answer=await evaluatePolicy({top:{base:local.href}},{missing,duplicates},true)
  self.postMessage({answer,reads})
 }catch{self.postMessage({failed:true})}
}
