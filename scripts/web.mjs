import { build } from 'esbuild'
import { createServer } from 'node:http'
import { watch } from 'node:fs'
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { extname, resolve, basename } from 'node:path'

const serve=process.argv.includes('--serve')
const root=resolve(serve?'dist/dev':'dist/site')
const text=path=>readFile(path,'utf8')
const options={
  entryPoints:['src/main.ts'],bundle:true,target:['safari17','chrome117','firefox121'],
  charset:'utf8',minify:true,platform:'browser',define:{__FELIS_WEB__:'true'},legalComments:'inline'
}
const sources=['LICENSE','node_modules/three/LICENSE','node_modules/pinyin-pro/LICENSE','node_modules/opencc-js/LICENSE',
  'node_modules/opencc-js/THIRD_PARTY_LICENSES.md','assets/fonts/notoserifsc-OFL.txt','assets/fonts/fraunces-OFL.txt','assets/fonts/dmsans-OFL.txt']
async function bundle(){
  const template=await text('index.html')
  const notices=(await Promise.all(sources.map(async path=>path+'\n\n'+await text(path)))).join('\n\n')
  const credits=JSON.parse(await text('data/credits.json'))
  const photos=Object.entries(credits).map(([id,c])=>[id,c.title+' — '+c.author,c.source,c.license+' · '+c.terms].join('\n')).join('\n\n')
  const notice=notices+'\n\nPhotographs · Wikimedia Commons\nResized and encoded as WebP. Each photograph retains the licence listed below.\n\n'+photos+'\n'+
    '\nThe illustrated American Curl uses the ear shape in ACL Pointocurl Fiorentina.jpg as a reference. The illustration, thumbnail, mapped coat and rendered views of this cat are shared under CC BY-SA 2.0. See the american-curl credit above.\n'
  for(const output of [root,...(serve?[]:[resolve('dist/offline')])]) {
    await mkdir(output,{recursive:true})
    await cp('assets',output+'/assets',{recursive:true})
    await writeFile(output+'/NOTICE.txt',notice)
    const offline=output!==root
    if(offline){
      await mkdir(output+'/assets/maps',{recursive:true})
      for(const id of Object.keys(credits)){
        const data=(await readFile('assets/gallery/'+id+'.webp')).toString('base64')
        const script='globalThis.__felisOffline['+JSON.stringify(id)+']="data:image/webp;base64,'+data+'"'
        await writeFile(output+'/assets/maps/'+id+'.js',script)
      }
    }
    const result=await build({...options,format:offline?'iife':'esm',splitting:!offline,
      entryNames:'museum-[hash]',chunkNames:'[name]-[hash]',outdir:output,metafile:true})
    const script=basename(Object.entries(result.metafile.outputs).find(([,obj])=>obj.entryPoint==='src/main.ts')[0])
    const html=template.replace('<!-- browser -->','<script '+(offline?'defer':'type="module"')+' src="./'+script+'"></script>')
    await writeFile(output+'/index.html',html)
  }
  console.log('Felis Museum · '+root)
}
if(!serve)for(const name of ['dist/site','dist/offline']) await rm(name,{recursive:true,force:true})
await bundle()
if(serve){
  const server=createServer(async (req,res)=>{
    const path=new URL(req.url,'http://localhost').pathname
    const file=resolve(root,'.'+(path==='/'?'/index.html':path))
    const types={'.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.woff2':'font/woff2','.json':'application/json','.txt':'text/plain; charset=utf-8'}
    if(!file.startsWith(root+'/')||!types[extname(file)])return res.writeHead(404).end()
    try{
      const content=await readFile(file)
      res.writeHead(200,{'content-type':types[extname(file)],'cache-control':'no-store'}).end(content)
    }catch{res.writeHead(404).end()}
  })
  const port=Number(process.env.PORT||4318)
  server.listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port))
  let timer
  for(const dir of ['src','data','assets','index.html'])watch(dir,()=>{clearTimeout(timer);timer=setTimeout(()=>bundle().catch(console.error),160)})
}
