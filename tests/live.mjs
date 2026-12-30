// Compare the actual response bodies with the staged files, including the
// ThreeRT manifest, entry point and each content asset in both locations.
import { readFile, readdir } from 'node:fs/promises'
import { resolve, relative } from 'node:path'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { publicURL } from '../src/collection.ts'
const base=process.env.BASE_URL||publicURL
const root=resolve('dist/site')
// The Surge CLI creates CNAME and the local .surge cache after uploading.
const entries=(await readdir(root,{recursive:true,withFileTypes:true})).filter(d=>
  d.isFile()&&d.name!=='.DS_Store'&&!(d.parentPath===root&&d.name==='CNAME')&&
  !relative(root,d.parentPath).split(/[\\/]/).includes('.surge'))
const hash=buf=>createHash('sha256').update(buf).digest('hex')
let n=0,bytes=0
const queue=entries.map(entry=>relative(root,resolve(entry.parentPath,entry.name)).replaceAll('\\','/'))
assert.ok(queue.includes('threert/v1/files.json'))
assert.ok(queue.includes('poster.jpg'))
for(const file of ['sculptures.webp','profiles.webp','figures.webp','turntable.mp4'])assert.ok(queue.includes(file),file)
// When checking the freshly deployed folder, also ensure the CLI included
// every staged file. A 200 on just the homepage cannot certify this build.
const cache=await readFile(resolve(root,'.surge/base.json'),'utf8').catch(err=>{
  if(err.code!=='ENOENT')throw err
})
if(cache){
  const upload=JSON.parse(cache)
  assert.deepEqual(Object.keys(upload.manifest).sort(),queue.map(p=>'/'+p).sort(),'Surge manifest differs from build')
  for(const path of queue){
    const entry=upload.manifest['/'+path]
    assert.equal(hash(await readFile(resolve(root,path))),entry.sha256sum,'Surge upload mismatch '+path)
  }
  console.log('Surge '+upload.rev+' · '+queue.length+' payload hashes verified')
}
const problems=[]
async function worker(){
  for(let path;path=queue.shift();){
    const url=new URL(path==='index.html'?'':path,base)
    const expected=await readFile(resolve(root,path))
    for(let attempt=0;attempt<3;attempt++){
      try{
        const res=await fetch(url,{signal:AbortSignal.timeout(40000),cache:'no-store'})
        assert.ok(res.ok,'HTTP '+res.status)
        const actual=Buffer.from(await res.arrayBuffer())
        assert.equal(hash(actual),hash(expected),'SHA-256 mismatch ('+actual.length+' vs '+expected.length+' bytes)')
        n++
        bytes+=actual.length
        if(n%50===0)console.log(n+' / '+entries.length)
        break
      }catch(e){
        if(attempt===2)problems.push(path+' '+e.message+' '+(e.cause?.message||''))
      }
    }
  }
}
await Promise.all(Array.from({length:5},worker))
console.log(n+' / '+entries.length+' matched · '+bytes+' bytes · '+base)
assert.equal(problems.length,0,problems.slice(0,10).join('\n'))
