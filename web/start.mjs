// Dependency-free loopback demo. No access to the whole work directory.
import {createServer} from 'node:http'
import {readFile,realpath} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {relative,resolve,isAbsolute} from 'node:path'
import {spawn} from 'node:child_process'
const site=await realpath(fileURLToPath(new URL('./',import.meta.url)))
const allowed={'.xlsx':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2','.html':'text/html','.txt':'text/plain'}
const host='127.0.0.1'
let origin
const app=createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Cross-Origin-Resource-Policy','same-origin')
 res.setHeader('X-Frame-Options','DENY')
 try{
  if(!['GET','HEAD'].includes(req.method)||!origin||'http://'+req.headers.host!==origin)throw Error()
  const raw=req.url.split('?')[0]
  const path=raw==='/'?'proof.html':raw.slice(1)
  if(!/^\/(?!\/)/.test(raw)||!/^([.a-zA-Z0-9_-]+\/)*[a-zA-Z0-9._-]+$/.test(path)||path.split('/').some(p=>p==='..'||p==='.'))throw Error()
  const type=path==='LICENSE'?'text/plain':allowed[path.slice(path.lastIndexOf('.'))]
  if(!type)throw Error()
  const file=await realpath(resolve(site,path)),child=relative(site,file)
  if(child.startsWith('..')||isAbsolute(child))throw Error()
  const body=await readFile(file)
  res.setHeader('Content-type',type+(type.startsWith('text/')?';charset=utf-8':''))
  res.end(req.method==='HEAD'?undefined:body)
 }catch{res.writeHead(404);res.end()}
})
app.listen(0,host,()=>{
 origin='http://'+host+':'+app.address().port
 console.log('Count Once • '+origin+'/')
 console.log('Press Ctrl+C when you finish the review.')
 if(process.argv.includes('--open')&&process.platform==='win32'){
  const child=spawn('explorer.exe',[origin+'/proof.html'],{stdio:'ignore',windowsHide:true})
  child.on('error',()=>console.log('Open the address above in your browser.'))
 }
})
