// Render the real native package to Metal textures without creating a window.
// This checks the JS side of the app and the pixels drawn by the renderer.
// The separate native.mjs test exercises the visible WKWebView bridge.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import sharp from 'sharp'

const source=resolve(process.env.FELIS_DESKTOP||'.threert/desktop')
const bin=process.env.FELIS_BINARY||join(source,'threert-hybrid')
await mkdir('.artifacts',{recursive:true})
const dir=await mkdtemp(resolve('.artifacts/offscreen-'))
for(const file of ['_assets','app.json','runtime.js']){
  await symlink(join(source,file),join(dir,file))
}

// This function runs in the isolated copy of the packaged entry point. Use
// the same DOM events as the controls. Do not bypass document visibility.
async function exercise(){
  const frame=()=>new Promise(done=>requestAnimationFrame(done))
  const one=sel=>document.querySelector(sel)
  const action=name=>one('[data-do="'+name+'"]')
  const pin=()=>one('.m0')?.style.left
  const ready=()=>document.documentElement.dataset.render==='ready'
  async function wait(check,reason){
    for(let i=0;i<400;i++){
      if(check())return
      if(one('.canvas-hit.failed'))throw Error('GPU failure, showing poster')
      await frame()
    }
    throw Error(reason)
  }
  function report(name){console.log('CAT '+name+' '+__native.sys.frameIndex+' '+pin())}
  try{
    await wait(()=>ready()&&pin()?.endsWith('px'),'first frame')
    await frame()
    report('front')
    const start=pin()
    action('spin').click()
    await wait(()=>action('spin').getAttribute('aria-pressed')==='true'&&Math.abs(parseFloat(start)-parseFloat(pin()))>7,'orbit')
    report('orbit')
    action('reset').click()
    await wait(()=>pin()===start&&action('spin').getAttribute('aria-pressed')==='false','reset')
    await frame()
    report('reset')
    action('face').click()
    await wait(()=>action('face').getAttribute('aria-pressed')==='true'&&
      action('labels').getAttribute('aria-pressed')==='false'&&
      Math.abs(parseFloat(start)-parseFloat(pin()))>16,'face camera')
    await frame()
    report('portrait')
    action('reset').click()
    await wait(()=>pin()===start&&action('labels').getAttribute('aria-pressed')==='true','return to full body')
    action('pick:bengal').click()
    await wait(()=>ready()&&action('pick:bengal').getAttribute('aria-current')==='true'&&pin()?.endsWith('px'),'coat switch')
    await frame()
    report('bengal')
    action('note:1').click()
    action('detail:1').click()
    await wait(()=>one('.m1')?.style.left&&one('#note').hidden,'inspect')
    const before=one('.m1').style.left
    await wait(()=>Math.abs(parseFloat(before)-parseFloat(one('.m1').style.left))>8,'close up')
    await frame()
    report('detail')
    console.log('CAT DONE')
    __native.sys.exit(0)
  }catch(err){console.error('CAT FAILED '+String(err));__native.sys.exit(1)}
}
const src=await readFile(join(source,'sample.js'),'utf8')
await writeFile(join(dir,'sample.js'),src+'\n;('+exercise.toString()+')();\n')
async function pixels(path){
  return sharp(path).resize(200,138,{fit:'fill'}).removeAlpha().raw().toBuffer()
}
function difference(a,b){
  let n=0
  for(let i=0;i<a.length;i+=3)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>45)n++
  return n
}
const sizes=process.argv.length>2?process.argv.slice(2):['1280x800@1','960x540@1','1280x800@2']
for(const size of sizes){
  const frames=join(dir,size)
  await mkdir(frames,{recursive:true})
  const child=spawn(bin,['--sequence',frames,'--size',size,'--frames','92','--timeout','78',
    '--script',join(dir,'sample.js'),'--runtime',join(dir,'runtime.js')],{timeout:95000})
  let log=''
  for(const stream of [child.stdout,child.stderr])stream.on('data',chunk=>{log+=String(chunk)})
  const [code,signal]=await once(child,'exit')
  await writeFile(join(dir,size+'.log'),log)
  const reason=size+' '+(signal||'')+' '+dir+' '+log.slice(-650)
  assert.equal(code,0,reason)
  assert.match(log,/CAT DONE/,reason)
  const files=(await readdir(frames)).filter(x=>x.endsWith('.png')).sort()
  assert.ok(files.length>=5,reason)
  const captures=Object.fromEntries([...log.matchAll(/CAT (\w+) (\d+) /g)].map(([,name,i])=>[name,Number(i)]))
  const framesAt=async name=>{
    const i=captures[name]
    assert.ok(Number.isInteger(i)&&i<files.length,reason)
    return pixels(join(frames,files[i]))
  }
  const front=await framesAt('front')
  assert.ok(front.filter(v=>v<150).length>900,'missing cat '+reason)
  assert.ok(difference(front,await framesAt('orbit'))>80,'no motion '+reason)
  assert.ok(difference(front,await framesAt('reset'))<45,'reset changed the image '+reason)
  assert.ok(difference(front,await framesAt('portrait'))>250,'face camera did not move '+reason)
  const bengal=await framesAt('bengal')
  assert.ok(difference(front,bengal)>650,'stale coat '+reason)
  assert.ok(difference(bengal,await framesAt('detail'))>160,'focus did not change pixels '+reason)
  console.log('PASS · native offscreen · '+size+' · '+files.length+' frames · orbit, reset, face, coat switch, close-up')
  await rm(frames,{recursive:true,force:true})
}
await rm(dir,{recursive:true,force:true})
