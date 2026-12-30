import { chromium } from 'playwright-core'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import sharp from 'sharp'

const browser=await chromium.launch({headless:true,channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:1536,height:864},deviceScaleFactor:1.5,reducedMotion:'reduce'})
const site=pathToFileURL(resolve('dist/offline/index.html')).href
const click=key=>page.locator('[data-do="'+key+'"]:visible').first().click()
async function capture(key,query,setup){
  await page.goto(site+'?'+query)
  await setup?.()
  await page.evaluate(async()=>{
    await document.fonts.ready
    await Promise.all([...document.images].filter(i=>i.loading!=='lazy').map(i=>i.decode()))
  })
  const photo=await page.screenshot({animations:'disabled'})
  await sharp(photo).resize(1920).webp({quality:93,smartSubsample:true}).toFile('docs/'+key+'.webp')
  console.log(key)
}
try{
  await capture('exhibit','cat=ragdoll')
  await capture('model','cat=maine-coon&mode=model',async()=>{
    await page.waitForFunction(()=>document.documentElement.dataset.render==='ready')
    await click('labels')
    await page.waitForTimeout(230)
  })
  await capture('compare','cat=ragdoll&view=compare&with=birman&focus=face')
  await capture('atlas','cat=russian-blue&view=map&theme=blue')
}finally{await browser.close()}
