import assert from 'node:assert/strict'
import {spawn,execFileSync} from 'node:child_process'
import {mkdirSync} from 'node:fs'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
mkdirSync('checks',{recursive:true})
const r=JSON.parse(execFileSync(process.execPath,['recheck.mjs'],{encoding:'utf8'}))
assert.equal(r.originalAgreements,100)
for (const [name,ranges,signatures] of [['original',0,0],['move',25,25],['foreign',0,25]]) {
  assert.deepEqual(r.byCase[name],{total:25,count:0,ranges,signatures})
}
console.log(r)
const app=spawn(process.execPath,['web/start.mjs'],{stdio:['ignore','pipe','inherit']})
const timeout=setTimeout(()=>app.kill(),15000)
try {
  const origin=await new Promise((resolve,reject)=>{
    let output=''
    app.stdout.on('data',data=>{
      output+=data
      const match=output.match(/http:\/\/127\.0\.0\.1:\d+\//)
      if(match)resolve(match[0])
    })
    app.once('error',reject)
    app.once('exit',()=>reject(Error('Server stopped before ready')))
  })
  for(const path of ['index.html','proof.html','field.html','agent-manifest.json','order_review.network.json','.well-known/nsdeploy.json','.well-known/nsdeploy-agent.json','runtime/index.js','proof-network.js']){
    const res=await fetch(origin+path,{redirect:'error',signal:AbortSignal.timeout(3000)})
    assert.equal(res.status,200,path)
    const mime=res.headers.get('content-type')||''
    assert.match(mime,path.endsWith('json')?/json/:path.endsWith('html')?/html/:/javascript/,path)
    if(path.endsWith('json'))await res.json()
    else assert.ok((await res.text()).trim(),path)
    console.log('OK',path)
  }
  console.log('Local only. Browser actions, public deployment and specification conformance still need review.')
} finally {
  clearTimeout(timeout)
  if(app.exitCode===null && app.signalCode===null){const stopped=once(app,'exit');app.kill();await stopped}
}
