// Compare live GPU silhouettes to their matching gallery plates. Align the
// eyes and feet before measuring, so moving the camera cannot fix a thin cat.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { build } from 'esbuild'
import { chromium } from 'playwright-core'
import sharp from 'sharp'
import { ids } from '../src/coats.ts'
import { studies } from '../src/specimens.ts'

const scene=await build({stdin:{resolveDir:process.cwd(),contents:`
  import { Display, axisY, startPitch } from './src/display.ts'
  import { loadPlate } from './src/plate.ts'
  import { Vector3 } from 'three/webgpu'
  const view=new Display(document.querySelector('canvas'),true,true)
  globalThis.ready=view.init()
  globalThis.silhouette=async([id,url])=>{
    view.model(id,1,await loadPlate(id,url))
    const {form,head,fit}=view.current
    // Remove the pedestal and the contact shadows, leaving the full cat.
    view.pedestal.visible=view.turn.children[1].visible=false
    view.yaw=form.yaw
    view.pitch=startPitch
    view.center.set(0,fit.middle,0)
    const width=872,height=640
    view.resize({width,height,x:width/2,y:height*axisY,unit:fit.unit(width,height)},1)
    view.draw()
    const mid=head.localToWorld(new Vector3(0,0,form.feature.eye.z)).project(view.camera)
    return [view.renderer.domElement.toDataURL(),height*(1-mid.y)/2]
  }
`},bundle:true,write:false,format:'iife',platform:'browser'})

const mean=xs=>xs.reduce((sum,x)=>sum+x,0)/xs.length
async function measure(image,eye){
  const {data,info}=await image.extractChannel('alpha').raw().toBuffer({resolveWithObject:true})
  const {width,height}=info
  const rows=[]
  for(let y=0;y<height;y++){
    let left=width,right=-1,opaque=0
    for(let x=2;x<width-2;x++){
      const k=y*width+x
      if(data[k]<144)continue
      opaque++
      // Ignore isolated guard hairs and whiskers at the two edges.
      if(data[k-2]+data[k-1]+data[k]+data[k+1]+data[k+2]<985)continue
      left=Math.min(left,x)
      right=Math.max(right,x)
    }
    rows.push({opaque,span:Math.max(0,right-left+1)})
  }
  const top=rows.findIndex(row=>row.opaque>.012*height)
  const base=rows.findLastIndex(row=>row.opaque>.047*height)
  assert.ok(0<=top&&top<eye&&eye<base,'Missing or inverted silhouette')
  const size=base-top+1
  const at=d=>Math.round(eye+(base-eye)*d)
  const band=(a,b)=>mean(rows.slice(at(a),at(b)).map(r=>r.span))/size
  return {frame:size/height,chest:band(.26,.41),ribs:band(.45,.62),seat:band(.64,.805)}
}

const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const errors=[],observed={}
try{
  const page=await browser.newPage()
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,250))})
  await page.setContent('<canvas></canvas>')
  await page.addScriptTag({content:scene.outputFiles[0].text})
  await page.evaluate(()=>globalThis.ready)
  for(const id of ids){
    const plate=await readFile('assets/gallery/'+id+'.webp')
    const [url,eye]=await page.evaluate(args=>globalThis.silhouette(args),[id,'data:image/webp;base64,'+plate.toString('base64')])
    const {eyes}=studies[id]
    const reference=await measure(sharp(plate).resize(400,500,{fit:'contain',background:'#00000000'}),(eyes[1]+eyes[3])/2)
    const model=await measure(sharp(Buffer.from(url.split(',')[1],'base64')),eye)
    observed[id]=model
    const values=[]
    // A pose may expose some extra flank. Allow that change of angle, but
    // keep the body broad enough and prevent an indiscriminate stretch.
    for(const [part,low,high] of [['frame',.846,.959],['chest',.92,1.18],['ribs',.92,1.24],['seat',.92,1.25]]){
      const ratio=model[part]/reference[part]
      if(ratio<low||ratio>high)errors.push(id+' '+part+' '+ratio.toFixed(3)+' outside '+low+'–'+high)
      values.push(part+'='+ratio.toFixed(3))
    }
    console.log(id,values.join(' '))
  }
}finally{await browser.close()}
assert.deepEqual(errors,[])
assert.ok(observed.siamese.chest<observed['british-shorthair'].chest*.78,'Lost the contrast between slender and round builds')
assert.ok(observed.oriental.seat<observed.ragdoll.seat*.76,'The two haunch profiles have converged')
console.log(ids.length+' live silhouettes measured against gallery plates')
