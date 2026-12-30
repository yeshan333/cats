// Exercise the same, long-lived renderer as someone browsing the carousel.
// No renderer internals or synthetic replacement textures are used.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
import sharp from 'sharp'
import { coats, ids } from '../src/coats.ts'
import { records } from '../src/collection.ts'

const base=process.env.BASE_URL||pathToFileURL(resolve('dist/offline/index.html')).href
const mobile=process.argv.includes('--mobile')
const viewport=mobile?{width:320,height:720}:{width:1360,height:830}
const out=resolve('.artifacts/models-'+viewport.width+(process.env.BASE_URL?'-live':''))
await mkdir(out,{recursive:true})
const browser=await chromium.launch({headless:true,channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile,deviceScaleFactor:mobile?2:1,reducedMotion:'reduce'})
const failed=[]
page.on('pageerror',e=>failed.push(e.message))
page.on('response',r=>{if(r.status()>=400)failed.push(r.status()+' '+r.url())})
page.on('console',m=>{if(m.type()==='error')failed.push(m.text().slice(0,192))})
const action=name=>page.locator('[data-do="'+name+'"]').first().evaluate(el=>el.click())
const timings=[],whole=new Set(),faces=new Set()
// Compare a central crop in the same world units on narrow and wide stages.
// The reference is rendered separately by scripts/portraits.mjs with the
// default pose and the full coat. This catches late and incorrectly bound maps.
async function crop(input,still=false){
  const image=sharp(input).flatten({background:'#faf6ee'})
  const {width,height}=await image.metadata()
  const span=Math.min(height,width*1.12)
  return image.extract({
    left:Math.round(width*(still?.51:.5)-span*.286),
    top:Math.round(height*(still?.5:.485)-span*.357),
    width:Math.round(.572*span),height:Math.round(.714*span)
  }).resize(52,65,{fit:'fill'}).removeAlpha().raw().toBuffer()
}
const refs=[]
for(const id of ids)refs.push({id,pixels:await crop('assets/portraits/'+id+'-body.webp',true)})
const recordsOnScreen=[]
const waitFrame=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
async function shot(id,face){
  await waitFrame()
  const box=await page.locator('.canvas-hit').boundingBox()
  const frame=await page.screenshot({clip:box})
  if(face&&id==='siamese'){
    // The ears have a dark colour point, a transition into the nape and
    // untextured furnishings in the same draw call. Probe each ear *above*
    // the skull. A dropped ear mesh otherwise leaves a plausible face.
    const {width,height}=await sharp(frame).metadata()
    const span=Math.min(height,width*1.12),radius=Math.round(.041*span)
    for(const [side,u,v] of [['left',-.202,-.267],['right',.255,-.172]]){
      const left=Math.round(width*.5+span*u)-radius
      const top=Math.round(height*.485+span*v)-radius
      const ear=await sharp(frame).extract({left,top,width:radius*2,height:radius*2}).greyscale().raw().toBuffer()
      const coverage=ear.filter(value=>value<172).length/ear.length
      if(coverage<.69)failed.push([id,side+' ear missing',coverage])
    }
  }
  if(!face){
    const pixels=await crop(frame)
    const ranking=refs.map(still=>{
      let error=0
      for(let i=0;i<pixels.length;i++)error+=Math.abs(pixels[i]-still.pixels[i])
      return {id:still.id,error:error/pixels.length}
    }).sort((a,b)=>a.error-b.error)
    if(ranking[0].id!==id||ranking[0].error>16)failed.push([id,'mismatched coat',ranking.slice(0,2)])
  }
  // Capture only the central body/head region, away from text and controls.
  const {data,info}=await sharp(frame).resize(180,160,{fit:'fill'}).extract({top:34,left:58,width:64,height:84})
    .removeAlpha().raw().toBuffer({resolveWithObject:true})
  const fg=data.filter(v=>v<217).length/(info.width*info.height*3)
  if(fg<(face?.29:.109))failed.push([id,face?'face':'body','empty frame',fg])
  const digest=createHash('sha256').update(data).digest('hex')
  const keys=face?faces:whole
  if(keys.has(digest))failed.push([id,face?'face':'body','duplicate frame'])
  keys.add(digest)
  await writeFile(resolve(out,id+(face?'-face':'-body')+'.png'),frame)
}
try {
  await page.goto(base+'?cat='+ids[0]+'&mode=model',{waitUntil:'domcontentloaded'})
  for(const [i,id] of ids.entries()){
    const start=performance.now()
    if(i)await action('pick:'+id)
    await page.waitForFunction(()=>document.documentElement.dataset.render==='ready'||document.querySelector('.canvas-hit.failed'))
    assert.equal(await page.locator('.canvas-hit.failed').count(),0,id+' GPU failed')
    timings.push(Math.round(performance.now()-start))
    assert.equal(await page.locator('.name h1').textContent(),records[id].name.split('|')[0])
    assert.equal(await page.locator('.poster').isVisible(),false,id+' still showing the poster')
    const result=await page.evaluate(()=>{
      const issues=[]
      const points=[]
      for(const el of document.querySelectorAll('.marker,.face-tool')){
        if(el.hidden)continue
        const box=el.getBoundingClientRect()
        const x=box.left+box.width/2,y=box.top+box.height/2
        const hit=document.elementFromPoint(x,y)
        if(!el.contains(hit))issues.push(el.dataset.do+' covered by '+(hit?.closest('button')?.dataset?.do||hit?.className))
        points.push({cmd:el.dataset.do,x:Math.round(x),y:Math.round(y)})
      }
      return {issues,points}
    })
    recordsOnScreen.push([id,result.points])
    if(result.issues.length)failed.push([id,...result.issues])
    for(const [j,[part]] of records[id].marks.entries()){
      if(part==='tail'&&coats[id].tail!=='normal')continue // view from behind
      if(!result.points.some(p=>p.cmd==='note:'+j))failed.push([id,'missing mark '+part])
    }
    await action('labels')
    await shot(id,false)
    await action('labels')
    await action('face')
    await shot(id,true)
    await action('reset')
    if((i+1)%8===0)console.log(i+1+' / '+ids.length+' · '+id+' · '+timings.at(-1)+' ms · '+failed.length+' issues')
  }
  await writeFile(resolve(out,'measurements.json'),JSON.stringify({timings,recordsOnScreen,failed},null,2))
  assert.deepEqual(failed,[])
  assert.equal(whole.size,ids.length)
  assert.equal(faces.size,ids.length)
  const sorted=timings.slice(1).sort((a,b)=>a-b)
  console.log('PASS · '+viewport.width+'px · 48 unique whole bodies and faces · median switch '+sorted[23]+' ms, p95 '+sorted[44]+' ms')
}finally{await browser.close()}
