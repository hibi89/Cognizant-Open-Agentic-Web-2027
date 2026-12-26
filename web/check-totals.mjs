import {recordJSON} from './parse.js'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {totals} from './totals.js'
try{
 const [r,full,min]=process.argv.slice(2)
 if(!/^[1-4]$/.test(r)||!full||process.argv.length>5)throw Error()
 const read=file=>recordJSON(readFileSync(file,'utf8'))
 const result=await totals(read(full),Number(r))
 if(min)assert.deepEqual(read(min),result)
 console.log(JSON.stringify(result))
}catch{
 console.error('Cannot verify. Use Node 24 with check-totals.mjs REVISION EVIDENCE.json [TOTALS.json].')
 process.exitCode=1
}
