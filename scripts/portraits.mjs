import { chromium } from 'playwright-core'
import { build } from 'esbuild'
import { mkdir } from 'node:fs/promises'
import { existsSync, readFileSync } from 'node:fs'
import { ids } from '../src/coats.ts'
import sharp from 'sharp'

const chrome = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const browser=await chromium.launch({headless:true,executablePath: existsSync(chrome)?chrome:undefined, args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:900,height:900}})
const bundle=await build({stdin:{resolveDir:process.cwd(),contents:`
  import { Display, axisY, startPitch, facePitch } from './src/display.ts'
  import { loadPlate } from './src/plate.ts'
  const view = new Display(document.querySelector('canvas'),true,true)
  globalThis.init = view.init()
  globalThis.prepare = async(id,url)=>view.model(id,1,await loadPlate(id,url))
  globalThis.pose = (kind,yaw,side) => {
    const {form:f,fit}=view.current
    const face=kind!=='pose'
    view.yaw = yaw ?? (face?-f.rest[1]:f.yaw)
    view.pitch = face?facePitch:startPitch
    view.current.blink(kind==='closed'?1:kind==='blink'?.63:0)
    if(face){
      view.center.copy(f.head).applyAxisAngle(view.turn.up,view.yaw)
      view.center.y+=fit.lift
    }else view.center.set(0,fit.middle,0)
    view.pedestal.visible=view.turn.children[1].visible=!face
    const unit = face?side*fit.zoom/fit.height:yaw==null?side/fit.height:fit.unit(side,side)
    view.resize({width:side,height:side,x:.5*side,y:axisY*side,unit},1)
    view.draw()
    return view.renderer.domElement.toDataURL()
  }
`},bundle:true,write:false,format:'iife',platform:'browser'})
page.on('console',msg=>{ if(msg.type()==='error')console.error(msg.text()) })
page.on('pageerror',e=>console.error(e))
try {
  await page.setContent('<canvas width="900" height="900"></canvas>')
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  await page.evaluate(()=>window.init)
  await mkdir('.artifacts/poses',{recursive:true})
  await mkdir('assets/portraits',{recursive:true})
  const preview=process.argv.includes('--preview')
  for(const id of process.argv.slice(2).some(x=>ids.includes(x)) ? process.argv.filter(x=>ids.includes(x)) : ids){
    console.log(id)
    await page.evaluate(args=>window.prepare(...args),[id,'data:image/webp;base64,'+readFileSync('assets/gallery/'+id+'.webp').toString('base64')])
    for(const [kind,angle,size,save] of preview?
      [['pose',null,840,'main'],['pose',0,620,'front'],['pose',-1.5,620,'side'],['pose',2.7,620,'back'],['face',null,680,'face'],
        ['face',-2.18,590,'profile'],['face',.34,590,'quarter'],...(process.argv.includes('--lids')?[['closed',null,620,'closed'],['blink',null,620,'blink']]:[])]:
      [['pose',null,1512,'body'],['face',null,810,'face']]){
      const data=await page.evaluate(a=>window.pose(...a),[kind,angle,size])
      const img=sharp(Buffer.from(data.split(',')[1],'base64'))
      if(preview)await img.flatten({background:'#faf6ee'}).png().toFile('.artifacts/poses/'+id+'-'+save+'.png')
      else await img.resize(kind==='face'?270:850).webp({quality:93,smartSubsample:true}).toFile('assets/portraits/'+id+'-'+save+'.webp')
    }
  }
} finally { await browser.close() }
