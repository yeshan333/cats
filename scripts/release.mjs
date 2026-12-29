// macOS directory edition uses the SDK's unmodified arm64 host. Ship the
// exact set of content-addressed assets, excluding stale local build cache.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

assert.equal(process.platform,'darwin')
const rt=JSON.parse(await readFile('threert.json','utf8'))
const pkg=join(resolve('dist/site'),new URL(rt.package).pathname)
const build=resolve('.threert/desktop')
const release=resolve('dist/release')
const native=resolve('dist/FelisMuseum-Desktop')
const manifest=JSON.parse(await readFile(join(pkg,'files.json'),'utf8'))
const app=JSON.parse(await readFile(join(build,'app.json'),'utf8'))
for(const field of ['id','build','version'])assert.equal(app[field],rt[field])
for(const dir of [native,release])await rm(dir,{recursive:true,force:true})
await mkdir(join(native,'_assets'),{recursive:true})
await mkdir(release,{recursive:true})
const script=await readFile(join(build,'sample.js'))
for(const [path,{sha256}] of Object.entries(manifest.files)){
  if(!path.startsWith('assets/'))continue
  assert.ok(script.includes(sha256),'Outdated native script for '+path)
  const source=join(build,'_assets',sha256)
  assert.equal(createHash('sha256').update(await readFile(source)).digest('hex'),sha256)
  await copyFile(source,join(native,'_assets',sha256))
}
for(const name of ['threert-hybrid','app.json','runtime.js','sample.js','hud.js']){
  await copyFile(join(build,name),join(native,name))
}
await copyFile(join(pkg,'NOTICE.txt'),join(native,'NOTICE.txt'))
const host=join(native,'threert-hybrid')
execFileSync('codesign',['--verify','--strict',host])
const arch=execFileSync('lipo',['-archs',host],{encoding:'utf8'}).trim().replaceAll(' ','-')
const files=[]
for(const [name,cwd,entries] of [
  ['FelisMuseum-web.zip',resolve('dist/offline'),['.']],
  ['FelisMuseum-ThreeRT.zip',pkg,['.']],
  ['FelisMuseum-Desktop-macOS-'+arch+'.zip',resolve('dist'),['FelisMuseum-Desktop']]
]){
  const file=join(release,name)
  execFileSync('zip',['-X','-q','-r',file,...entries,'-x','*.DS_Store'],{cwd})
  execFileSync('unzip',['-tqq',file])
  const hash=createHash('sha256').update(await readFile(file)).digest('hex')
  files.push(hash+'  '+name)
}
await writeFile(join(release,'SHA256SUMS'),files.join('\n')+'\n')
console.log(files.join('\n'))
