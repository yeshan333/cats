import { build, transform } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { mkdir, readFile, rm, writeFile, copyFile, rename, stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import sharp from 'sharp'
import { ids, credits, records, references } from '../src/collection.ts'

const root=resolve('dist/minitool')
const zip=resolve('dist/FelisMuseum-minitool.zip')
const candidate=zip+'.building.zip'
const audit=resolve('.codex/skills/minitool-zip-builder/scripts/audit_artifact.mjs')
const text=path=>readFile(path,'utf8')
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const target=['es2017','chrome61','ios18.4']
await rm(root,{recursive:true,force:true})
for(const dir of ['gallery','photos','portraits','fonts'])await mkdir(root+'/assets/'+dir,{recursive:true})

// Only the container build replaces platform bindings. The other editions keep
// their original Web/ThreeRT APIs and full-resolution meshes.
const bundle=await build({
  entryPoints:['src/minitool/start.ts'],bundle:true,format:'iife',target,charset:'utf8',
  minify:true,legalComments:'none',write:false,
  define:{__FELIS_WEB__:'true',__FELIS_MINI__:'true',globalThis:'window','Object.hasOwn':'Object.prototype.hasOwnProperty.call'},
  plugins:[{name:'minitool',setup(b){
    b.onResolve({filter:/^\.\/platform\.ts$/},()=>({path:resolve('src/minitool/platform.ts')}))
  }}]
})
const js=bundle.outputFiles[0].text
if(/\b(fetch|eval|import|Worker|Function)\s*\(|\b(XMLHttpRequest|WebAssembly|localStorage|sessionStorage|indexedDB|WebSocket|SharedWorker)\b|navigator\.clipboard|target="_blank"|javascript:|assets\/maps\//.test(js)){
  throw Error('Unexpected API or resource in bundle: '+RegExp.lastMatch)
}
await writeFile(root+'/museum.js',js)
const css=(await Promise.all(['assets/style.css','assets/pages.css','src/minitool/layout.css'].map(text))).join('\n')
// Expand inset for the baseline, and retain the same explicit grid gutters.
const baseline=css.replace(/(?<=[{;])inset:([^;}]+)/g,(decl,value)=>{
  if(value.includes('var('))return decl
  const [t,r=t,b=t,l=r]=value.split(' ')
  return 'top:'+t+';right:'+r+';bottom:'+b+';left:'+l
}).replace(/([;{]\s*)(gap|column-gap|row-gap):([^;}]+)/g,'$1grid-$2:$3;$2:$3')
const styles=await transform(baseline,{loader:'css',target,minify:true,charset:'utf8'})
await writeFile(root+'/assets/museum.css',styles.code)
await copyFile('assets/cat.svg',root+'/assets/cat.svg')
const licences=['LICENSE','node_modules/three/LICENSE','node_modules/pinyin-pro/LICENSE','node_modules/opencc-js/LICENSE',
  'node_modules/opencc-js/THIRD_PARTY_LICENSES.md']
for(const font of ['notoserifsc','fraunces','dmsans']){
  const path='assets/fonts/'+font
  licences.push(path+'-OFL.txt')
  await copyFile(path+'.woff2',root+'/'+path+'.woff2')
}
const notes=await Promise.all(licences.map(async file=>file+'\n'+await text(file)))
const photos=ids.map(id=>{
  const c=credits[id]
  return [records[id].name,c.title+' — '+c.author,c.source,c.license+' · '+c.terms,
    ...references(id).map(ref=>ref.label+' · '+ref.url)].join('\n')
})
const notice=['Wikimedia Commons · Photographs resized and encoded as WebP. Original licences apply.',
  'American Curl illustration, thumbnail, coat and rendered views use ACL Pointocurl Fiorentina.jpg as an ear reference and are shared under CC BY-SA 2.0.',
  ...photos,...notes].join('\n\n')
const html=await text('src/minitool/index.html')
await writeFile(root+'/index.html',html.replace('<!-- lead -->',escape(records.ragdoll.lead.split('|')[0]))
  .replace('<!-- credits -->',()=>escape(notice)))

for(const id of ids){
  await Promise.all([
    ['gallery/'+id,704,900,76],['gallery/'+id+'-sm',144,180,72],
    ['photos/'+id,680,680,73],['portraits/'+id+'-body',384,384,67]
  ].map(async([name,width,height,quality])=>{
    const path='assets/'+name+'.webp'
    await sharp(path).resize({width,height,fit:'inside',withoutEnlargement:true})
      .webp({quality,alphaQuality:65}).toFile(root+'/'+path)
  }))
}

function check(path){execFileSync(process.execPath,[audit,path],{stdio:'inherit'})}
check(root)
await rm(candidate,{force:true})
execFileSync('zip',['-Xqr',candidate,'.','-x','*.DS_Store'],{cwd:root})
execFileSync('unzip',['-tq',candidate])
check(candidate)
await rename(candidate,zip)
console.log(zip,(await stat(zip)).size,'bytes')
