// Local regression checks against the unpacked ZIP. No platform login, network
// service or real bridge is involved. These checks cannot replace device tests.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium, webkit } from 'playwright-core'
import { ids } from '../src/coats.ts'

const zip='dist/FelisMuseum-minitool.zip'
const files=execFileSync('unzip',['-Z1',zip],{encoding:'utf8'}).trim().split('\n').filter(s=>!s.endsWith('/'))
assert.deepEqual(files.filter(f=>f.endsWith('.html')),['index.html'])
assert.equal(new Set(files).size,files.length)
for(const f of files)assert.match(f,/^(?:[\w-]+\/)*[\w-]+\.(html|js|css|svg|webp|woff2)$/)
for(const id of ids){
  for(const file of ['gallery/'+id,'gallery/'+id+'-sm','photos/'+id,'portraits/'+id+'-body']){
    assert.ok(files.includes('assets/'+file+'.webp'),file)
  }
}
const temp=await mkdtemp(resolve('dist/minitool-test-'))
const origin='https://museum.invalid'
const csp="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'"
const errors=[]
let browser
try{
  execFileSync('unzip',['-q',zip,'-d',temp])
  const safari=process.argv.includes('--webkit')
  browser=safari?await webkit.launch():await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  async function open(mode){
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,javaScriptEnabled:mode!=='static',reducedMotion:'reduce'})
    page.setDefaultTimeout(6000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url())
      const file=url.pathname.slice(1)
      if(url.origin!==origin||!files.includes(file)){
        errors.push(url.href)
        return route.abort()
      }
      return route.fulfill({path:temp+'/'+file,headers:{'Content-Security-Policy':csp}})
    })
    if(mode!=='static')await page.addInitScript(mode=>{
      window.writes=[]
      window.shares=[]
      if(mode==='fallback'){
        window.WebGL2RenderingContext=undefined
        return
      }
      window.xhs={launchOptions:{miniToolEnv:{buildVersion:9620001}},miniTool:{
        getWindowInfo:async()=>({windowHeight:844,safeArea:{top:24,bottom:810},menuButtons:{capsule:{width:82,height:32,bottom:64}}}),
        getStorage:async({key})=>{
          if(mode==='broken'&&key==='felis.saved')throw Error('Read error')
          return {data:key==='felis.saved'?'["siamese"]':key==='felis.labels'?'':null}
        },
        setStorage:async item=>{window.writes.push(item);return {errMsg:'setStorage:ok'}},
        share:async item=>{window.shares.push(item);return {errMsg:'share:ok'}}
      }}
    },mode)
    await page.goto(origin+'/index.html')
    return page
  }
  const shell=await open('static')
  assert.ok(await shell.locator('#opening h1').isVisible())
  assert.match(await shell.locator('#opening p').innerText(),/蓝/)
  await shell.close()
  const p=await open('normal')
  const tap=(action,parent='')=>p.locator(parent+' [data-do="'+action+'"]').first().tap()
  const visit=async name=>{await tap('menu');await tap('page:'+name,'dialog')}
  await p.waitForSelector('.artwork')
  assert.equal((await p.locator('#bar').boundingBox()).y,64)
  await p.locator('.slide').last().scrollIntoViewIfNeeded()
  await p.waitForFunction(()=>document.querySelector('.slide:last-child img')?.naturalWidth>0)
  assert.ok(await p.locator('.slide img').count()<48)
  await p.locator('.slide').first().scrollIntoViewIfNeeded()
  assert.equal(await p.locator('.favorites small').innerText(),'1')
  await tap('save:ragdoll')
  await tap('copy')
  assert.deepEqual(await p.evaluate(()=>window.shares),[{type:'card'}])
  assert.deepEqual(await p.evaluate(()=>window.writes),[{key:'felis.saved',data:'["siamese","ragdoll"]'}])
  await tap('note:0')
  await tap('detail:0')
  await p.waitForSelector('.loupe .lightbox')
  await tap('close')
  await tap('record')
  await tap('pair:ragdoll')
  await tap('crop:face')
  assert.equal(await p.locator('.compare[data-crop=face] .compare-card').count(),2)
  await visit('map')
  await tap('theme:wave')
  await tap('focus:laperm')
  await p.waitForSelector('.node.center[data-do="open:laperm"]')
  await visit('catalog')
  assert.equal(await p.locator('.catalog-card').count(),12)
  for(const n of [24,36,48])await tap('catalog-more:'+n)
  assert.equal(await p.locator('.catalog-card').count(),48)
  await p.fill('#filter','buou')
  await tap('open:ragdoll')
  await tap('search')
  await p.fill('#keyword','英短')
  await tap('open:british-shorthair','#lookup')
  await tap('mode:photo')
  await p.waitForSelector('.real img')
  await tap('mode:model')
  await p.waitForSelector('html[data-render=ready]')
  await tap('face')
  assert.equal(await p.locator('.face-tool').getAttribute('aria-pressed'),'true')
  await tap('spin')
  assert.equal(await p.locator('[data-do=spin]').getAttribute('aria-pressed'),'true')
  await tap('reset')
  await tap('pick:maine-coon')
  await p.waitForSelector('html[data-render=ready]')
  await p.evaluate(()=>document.querySelector('#world').dispatchEvent(new Event('webglcontextlost',{cancelable:true})))
  await p.waitForSelector('.failed .poster')
  await tap('mode:art')
  await visit('quiz')
  for(let i=0;i<5;i++){
    const id=(await p.locator('.quiz img').getAttribute('src')).split('/').pop().split('.')[0]
    if(i===2)await p.locator('.options button:not([data-do="answer:'+id+'"])').first().tap()
    else await tap('answer:'+id)
    assert.equal(await p.locator('.options .wrong').count(),i===2?1:0)
    await tap('continue')
  }
  assert.equal(await p.locator('.finish h2').innerText(),'4 / 5')
  await tap('languages')
  await tap('lang:en')
  assert.equal(await p.locator('html').getAttribute('lang'),'en')
  await tap('about','footer')
  assert.match(await p.locator('details pre').textContent(),/Wikimedia Commons/)
  for(const mode of ['broken','fallback']){
    const page=await open(mode)
    await page.tap('[data-do="save:ragdoll"]')
    assert.deepEqual(await page.evaluate(()=>window.writes),[])
    assert.match(await page.locator('#notice').innerText(),/本次浏览/)
    if(mode==='fallback'){
      assert.equal(await page.locator('[data-do=copy]').count(),0)
      await page.tap('[data-do="mode:model"]')
      await page.waitForSelector('.failed .poster')
    }
    await page.close()
  }
  assert.deepEqual(errors,[])
  console.log('PASS',browser.browserType().name(),browser.version(),files.length,'files')
}finally{
  await browser?.close()
  await rm(temp,{recursive:true,force:true})
}
