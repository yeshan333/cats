// Run against an already built site, offline file or the public HTTPS copy.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { mkdir, readFile } from 'node:fs/promises'
import { extname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium, webkit } from 'playwright-core'
import sharp from 'sharp'
import { ids, records, partner, publicURL } from '../src/collection.ts'

const fileMode=process.argv.includes('--offline')
let base=fileMode?pathToFileURL(resolve('dist/offline/index.html')).href:process.env.BASE_URL
let server
if(!base){
  const root=resolve('dist/site')
  const types={'.webp':'image/webp','.jpg':'image/jpeg','.js':'text/javascript','.css':'text/css','.html':'text/html; charset=utf-8','.woff2':'font/woff2','.svg':'image/svg+xml'}
  server=createServer(async(req,res)=>{
    const url=new URL(req.url,'http://localhost')
    const path=resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname))
    if(!path.startsWith(root+'/')||!types[extname(path)])return res.writeHead(404).end()
    try{
      const data=await readFile(path)
      res.writeHead(200,{'Content-Type':types[extname(path)]}).end(data)
    }catch{res.writeHead(404).end()}
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  base='http://127.0.0.1:'+server.address().port+'/'
}
const safari=process.argv.includes('--webkit')
const folder=resolve('.artifacts/'+(safari?'webkit-':'')+(fileMode?'offline':process.env.BASE_URL?'published':'web'))
await mkdir(folder,{recursive:true})
const browser=safari?await webkit.launch():await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'})
// Do not touch the computer clipboard. Assert on the exact URL given to it.
await context.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{window.lastShare=s}}}))
const page=await context.newPage()
function monitor(p){
  p.on('pageerror',e=>errors.push(String(e)))
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  p.on('requestfailed',r=>{
    if(!/aborted|cancelled|canceled|interrupted/i.test(r.failure()?.errorText||''))errors.push(r.url()+' '+r.failure()?.errorText)
  })
  p.setDefaultTimeout(14000)
}
monitor(page)
const button=key=>'button[data-do="'+key+'"]'
const click=key=>page.locator(button(key)+':visible').first().click()
const wait=selector=>page.locator(selector).first().waitFor()
const ready=()=>page.waitForFunction(()=>document.documentElement.dataset.render==='ready')
const shot=async key=>page.screenshot({path:resolve(folder,key+'.png'),animations:'disabled'})
const imageReady=async selector=>{
  await wait(selector)
  await page.locator(selector).first().evaluate(el=>el.decode())
}
async function home(id='ragdoll',extra=''){
  await page.goto(base+'?cat='+id+extra,{waitUntil:'domcontentloaded'})
  await wait('.name h1')
  assert.equal(await page.locator('.name h1').textContent(),records[id].name.split('|')[0])
}
async function assertFits(p=page){
  const result=await p.evaluate(()=>({
    delta:document.documentElement.scrollWidth-innerWidth,
    clipped:[...document.querySelectorAll('h1, .description dd,.description .actions button,.modes,.section-head,dialog[open] .modal-head')].filter(el=>{
      const rect=el.getBoundingClientRect()
      return rect.width>0&&(rect.left< -1||rect.right>innerWidth+1)
    }).map(el=>el.textContent.slice(0,60))
  }))
  assert.ok(result.delta<=1&&result.clipped.length===0,p.url()+' '+JSON.stringify(result))
}
async function frame(){
  await page.waitForTimeout(160)
  return sharp(await page.locator('.canvas-hit').screenshot()).resize(160,140,{fit:'fill'}).removeAlpha().raw().toBuffer()
}
function difference(a,b){
  let changed=0
  for(let i=0;i<a.length;i+=3)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>32)changed++
  return changed/(a.length/3)
}
try{
  await home()
  await imageReady('.artwork')
  await page.evaluate(()=>document.fonts.ready)
  await assertFits()
  assert.equal(await page.locator('.slide').count(),48)
  assert.equal(await page.locator('.marker').count(),3)
  await shot('exhibit')
  await click('note:0')
  assert.ok((await page.locator('#note').textContent()).includes('椭圆'))
  await click('detail:0')
  await imageReady('.lightbox img')
  assert.equal(await page.locator('.scale button').nth(1).textContent(),'330%')
  const first=await page.locator('.lightbox img').getAttribute('style')
  await click('look:2')
  assert.notEqual(await page.locator('.lightbox img').getAttribute('style'),first)
  await click('more')
  const rect=await page.locator('.lightbox').boundingBox()
  await page.mouse.move(rect.x+rect.width*.44,rect.y+rect.height*.48)
  const before=await page.locator('.lightbox img').getAttribute('style')
  await page.mouse.down()
  await page.mouse.move(rect.x+rect.width*.60,rect.y+rect.height*.5,{steps:6})
  await page.mouse.up()
  assert.notEqual(await page.locator('.lightbox img').getAttribute('style'),before)
  await click('fit')
  assert.equal(await page.locator('.scale button').nth(1).textContent(),'100%')
  await page.keyboard.press('Escape')
  await click('dismiss')
  await click('save:ragdoll')
  await page.reload()
  await wait('.favorites small')
  await click('favorites')
  assert.equal(await page.locator('.catalog-card').count(),1)
  await click('open:ragdoll')
  await click('record')
  await imageReady('.photo-block img')
  await shot('profile')
  await page.locator('#modal '+button('copy')).click()
  assert.equal(await page.evaluate(()=>window.lastShare),publicURL+'?cat=ragdoll&profile=1')
  await click('bigphoto:ragdoll')
  await imageReady('.lightbox img')
  assert.ok(await page.locator('.loupe .credit a').count()>=2)
  await click('close')
  await wait('dialog.profile[open]')
  await click('pair:ragdoll')
  assert.equal(await page.locator('.compare-card').count(),2)
  assert.equal(await page.locator('.swap').nth(1).textContent().then(s=>s.trim()),records[partner('ragdoll')].name.split('|')[0])
  await click('replace:1')
  assert.equal(await page.locator('#lookup '+button('second:ragdoll')).count(),0)
  await page.fill('#keyword','英短')
  await page.keyboard.press('Enter')
  await wait('.compare-card '+button('profile:british-shorthair'))
  await click('swap')
  await click('copy')
  assert.equal(await page.evaluate(()=>window.lastShare),publicURL+'?cat=british-shorthair&view=compare&with=ragdoll')
  await click('crop:face')
  const transforms=()=>page.locator('.pair-image img').evaluateAll(els=>els.map(el=>getComputedStyle(el).transform))
  const faces=await transforms()
  assert.ok(faces.length===2&&faces.every(t=>t!=='none'))
  await click('crop:fur')
  assert.ok((await transforms()).every((t,i)=>t!=='none'&&t!==faces[i]))
  await click('copy')
  assert.equal(await page.evaluate(()=>window.lastShare),publicURL+'?cat=british-shorthair&view=compare&with=ragdoll&focus=fur')
  await click('crop:full')
  assert.deepEqual(await transforms(),['none','none'])
  await click('page:map')
  await click('theme:wave')
  await click('focus:laperm')
  await wait('.node.center'+button('open:laperm').replace('button',''))
  await shot('atlas')
  await click('page:catalog')
  assert.equal(await page.locator('.catalog-card').count(),48)
  await page.selectOption('select[data-filter=origin]',{value:records['li-hua'].origin})
  assert.equal(await page.locator('.catalog-card').count(),1)
  await page.fill('#filter','暹罗')
  await wait('.empty')
  await click('clear')
  await page.fill('#filter','buou')
  await click('open:ragdoll')
  await page.keyboard.press('Control+k')
  await page.fill('#keyword','俄羅斯藍貓')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await wait('.name h1')
  assert.equal(await page.locator('.name h1').textContent(),'俄罗斯蓝猫')
  await page.goBack()
  if(!fileMode)assert.equal(await page.locator('.name h1').textContent(),'布偶猫')
  await click('languages')
  await click('lang:en')
  assert.equal(await page.locator('html').getAttribute('lang'),'en')
  await click('page:quiz')
  for(let i=0;i<5;i++){
    await imageReady('.quiz img')
    assert.equal(await page.locator('.question .answer').count(),0)
    const id=(await page.locator('.quiz img').getAttribute('src')).split('/').pop().split('.')[0]
    if(i!==2)await click('answer:'+id)
    else await page.locator('.options button:not([data-do="answer:'+id+'"])').first().click()
    assert.equal(await page.locator('.options .correct').count(),1)
    assert.equal(await page.locator('.options .wrong').count(),i===2?1:0)
    assert.equal(await page.locator('.options button:disabled').count(),4)
    await click('continue')
  }
  assert.equal(await page.locator('.finish h2').textContent(),'4 / 5')
  await click('again')
  await wait('.quiz')
  await click('languages')
  await click('lang:zh-CN')
  console.log('PASS · details, zoom, pan, history, favourites, compare, atlas, filters, keyboard and quiz')

  await home('ragdoll','&mode=model')
  await ready()
  await wait('.hint')
  assert.equal(await page.locator('.poster').isVisible(),false)
  const frame0=await frame()
  assert.ok(frame0.filter(x=>x<145).length>2700,'3D render was empty')
  await shot('model')
  const stage=await page.locator('.canvas-hit').boundingBox()
  const at={x:stage.x+stage.width*.5,y:stage.y+stage.height*.42}
  await page.mouse.click(at.x,at.y)
  await wait('.hint:text("眨")')
  await page.mouse.move(at.x,at.y)
  await page.mouse.down()
  await page.mouse.move(at.x+170,at.y+22,{steps:8})
  await page.mouse.up()
  const orbited=await frame()
  assert.ok(difference(frame0,orbited)>.09,'drag should rotate a substantial portion of the animal')
  await click('reset')
  assert.ok(difference(frame0,await frame())<.012,'reset did not return to initial camera')
  await click('note:0')
  await click('detail:0')
  assert.ok(difference(frame0,await frame())>.17,'feature zoom should move the camera')
  await click('reset')
  await click('spin')
  const current=await frame()
  await page.waitForTimeout(480)
  assert.ok(difference(current,await frame())>.025,'automatic spin did not present new pixels')
  await click('enlarge')
  await wait('.expanded')
  assert.deepEqual(await page.locator('.model-marks').boundingBox(),await page.locator('.canvas-hit').boundingBox(),
    'fullscreen marker coordinates must share the projection rectangle')
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('.expanded').count(),0)
  await click('pick:siamese')
  await ready()
  await click('mode:photo')
  await imageReady('.real img')
  assert.equal(await page.locator('#world').isVisible(),false)
  await click('mode:art')
  await page.keyboard.press('ArrowLeft')
  await wait('.artwork[src$="maine-coon.webp"]')
  console.log('PASS · real GPU frame, drag, focus, reset, spin, fullscreen, photo and keyboard navigation')

  const mobile=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2,reducedMotion:'reduce'})
  monitor(mobile)
  await mobile.goto(base+'?cat=maine-coon')
  await mobile.locator('.artwork').evaluate(img=>img.decode())
  await assertFits(mobile)
  await mobile.screenshot({path:resolve(folder,'mobile.png')})
  await mobile.tap(button('note:0'))
  await mobile.tap(button('detail:0'))
  await mobile.locator('.lightbox img').evaluate(img=>img.decode())
  await mobile.tap(button('fit'))
  if(!safari){
    const client=await mobile.context().newCDPSession(mobile)
    const pinch=async selector=>{
      const r=await mobile.locator(selector).boundingBox()
      const contacts=d=>[-1,1].map((sign,id)=>({x:r.x+r.width/2+sign*d,y:r.y+r.height*.49,id}))
      await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:contacts(28)})
      for(const d of [42,55,74])await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:contacts(d)})
      await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    }
    await pinch('.lightbox')
    assert.ok(parseInt(await mobile.locator('.scale button').nth(1).textContent())>180)
    await mobile.tap(button('close'))
    await mobile.tap(button('dismiss'))
    await mobile.tap(button('mode:model'))
    await mobile.waitForFunction(()=>document.documentElement.dataset.render==='ready')
    const marker=mobile.locator('.model .m0')
    await marker.waitFor({state:'visible'})
    await mobile.evaluate(()=>{
      window.pinchTargets=[]
      document.addEventListener('pointerdown',e=>{
        window.pinchTargets.push(e.target.closest('.marker')?'marker':e.target.closest('.canvas-hit')?'model':'other')
      },true)
    })
    const start=await marker.evaluate(el=>el.getBoundingClientRect().top)
    const offset=()=>mobile.locator('.model .m1').evaluate(el=>{
      const surface=el.closest('.canvas-hit').getBoundingClientRect()
      const r=el.getBoundingClientRect()
      return Math.hypot(r.x+r.width/2-surface.x-surface.width*.5,r.y+r.height/2-surface.y-surface.height*.485)
    })
    const distance=await offset()
    await pinch('.canvas-hit')
    assert.deepEqual(await mobile.evaluate(()=>window.pinchTargets.sort()),['marker','model'])
    await mobile.waitForFunction(orig=>{
      const el=document.querySelector('.model .m0')
      return el.hidden||Math.abs(el.getBoundingClientRect().top-orig)>20
    },start)
    await mobile.waitForFunction(orig=>{
      const el=document.querySelector('.model .m1')
      const surface=el.closest('.canvas-hit').getBoundingClientRect()
      const r=el.getBoundingClientRect()
      const d=Math.hypot(r.x+r.width/2-surface.x-surface.width*.5,r.y+r.height/2-surface.y-surface.height*.485)
      return !el.hidden&&Math.abs(d/orig-74/28)<.04
    },distance)
    assert.equal(await mobile.locator('#note').isVisible(),false)
    await mobile.tap(button('reset'))
    await mobile.waitForFunction(orig=>Math.abs(document.querySelector('.model .m0').getBoundingClientRect().top-orig)<1,start)
    assert.ok(Math.abs(await offset()-distance)<1)
    await mobile.tap(button('note:1'))
    await mobile.locator('#note .note-inner').waitFor()
    await mobile.tap(button('dismiss'))
    await mobile.tap(button('mode:art'))
  }else await mobile.tap(button('close'))
  await mobile.tap(button('menu'))
  await mobile.tap('dialog '+button('page:catalog'))
  assert.equal(await mobile.locator('.catalog-card').count(),48)
  await assertFits(mobile)
  await mobile.close()
  console.log('PASS · touch gestures and mobile menu')

  await home()
  for(const [width,height] of [[320,700],[390,844],[820,1180],[960,540],[1024,760],[1366,768]]){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>document.fonts.ready)
    for(const id of ids){
      await page.locator(button('pick:'+id)).evaluate(el=>el.click())
      assert.equal(await page.locator('h1').textContent(),records[id].name.split('|')[0])
      await assertFits()
      const bad=await page.evaluate(()=>{
        const failures=[]
        const spans=[...document.querySelectorAll('.marker .leader span')].map(el=>el.getBoundingClientRect()).filter(r=>r.width)
        for(const el of document.querySelectorAll('.marker')){
          const r=el.getBoundingClientRect()
          const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
          if(!el.contains(hit))failures.push(el.getAttribute('aria-label')+' covered by '+hit?.className)
        }
        for(const span of spans){
          if(span.left<0||span.right>innerWidth)failures.push('caption outside')
          for(const other of spans){
            if(span!==other&&span.left<other.right&&span.right>other.left&&span.top<other.bottom&&span.bottom>other.top)failures.push('captions overlap')
          }
        }
        return failures
      })
      assert.deepEqual(bad,[],id+' '+width+' '+bad)
    }
  }
  assert.deepEqual(errors,[])
  console.log('PASS · all 48 exhibits × 6 widths and zero resource or page errors · '+base)
}catch(e){
  console.error('Current URL',page.url(),errors.slice(0,5))
  await shot('failure').catch(()=>{})
  throw e
}finally{
  await browser.close()
  server?.close()
}
