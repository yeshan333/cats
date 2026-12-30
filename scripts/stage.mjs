import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import sharp from 'sharp'
import { publicURL,ids } from '../src/collection.ts'

const site=resolve('dist/site')
const src=resolve('.threert/package')
const sdk=resolve(process.env.THREERT_ROOT||'.tools/ThreeRT')
const project=JSON.parse(await readFile('threert.json','utf8'))
const manifest=JSON.parse(await readFile(join(src,'files.json'),'utf8'))
const folder=new URL(project.package)
assert.equal(project.web,publicURL)
assert.equal(folder.origin,new URL(publicURL).origin)
assert.match(folder.pathname,/^\/threert\/v\d+\/$/)
assert.equal(manifest.renderer,'hybrid')
assert.equal(manifest.builtWith.three,JSON.parse(await readFile('node_modules/three/package.json','utf8')).version)
for(const key of ['name','id','version','build'])assert.equal(manifest[key],project[key],key)
const entries=Object.entries(manifest.files)
for(const [path,file] of entries){
  const bytes=await readFile(join(src,path))
  assert.equal(bytes.length,file.bytes,path)
  assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256,path)
  if(path.startsWith('assets/'))assert.deepEqual(await readFile(join(site,path)),bytes,path)
}
for(const filename of await readdir('assets',{recursive:true,withFileTypes:true})){
  if(!filename.isFile()||filename.name.startsWith('.'))continue
  const relative=join(filename.parentPath,filename.name).replaceAll('\\','/')
  assert.ok(manifest.files[relative],relative)
}
for(const id of ids)for(const path of ['gallery/'+id,'gallery/'+id+'-sm','photos/'+id,'portraits/'+id+'-body']){
  assert.ok(manifest.files['assets/'+path+'.webp'],path)
}
const artwork=sharp(project.poster)
const {width,height}=await artwork.metadata()
assert.ok(width/height>=16/9,'ThreeRT needs a landscape library poster, 16:9 or wider')
await artwork.resize({width:1600,withoutEnlargement:true}).jpeg({quality:91,mozjpeg:true}).toFile(join(site,'poster.jpg'))
// Optional viewing material. Neither the first visit nor a model switch
// fetches these files. Keep them out of the ThreeRT and offline packages.
for(const file of ['sculptures.webp','profiles.webp','figures.webp','turntable.mp4'])await cp(join('docs',file),join(site,file))
const target=join(site,folder.pathname)
await rm(target,{recursive:true,force:true})
await mkdir(target,{recursive:true})
await cp(src,target,{recursive:true})
const notes=await Promise.all(['LICENSE','THIRD_PARTY_NOTICES.md'].map(async name=>
  'ThreeRT SDK · '+name+'\n\n'+await readFile(join(sdk,name),'utf8')))
await writeFile(join(target,'NOTICE.txt'),await readFile(join(site,'NOTICE.txt'),'utf8')+'\n'+notes.join('\n\n'))
console.log('ThreeRT '+manifest.builtWith.sdk+' · '+entries.length+' verified package files · '+project.package)
