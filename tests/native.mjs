// Exercise a real ThreeRT desktop overlay and its back-and-forth DOM bridge.
// Only the isolated fixture receives the driver. Production bundles are immutable.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'

const source=resolve(process.env.FELIS_DESKTOP||'.threert/desktop')
const bin=process.env.FELIS_BINARY||join(source,'threert-hybrid')
mkdirSync('.artifacts',{recursive:true})
const dir=mkdtempSync(resolve('.artifacts/hybrid-'))
for(const file of ['runtime.js','_assets','app.json'])cpSync(join(source,file),join(dir,file),{recursive:true,dereference:true})

function reporter(){
  const el=document.createElement('input')
  el.id='probe'
  el.style.position='fixed'
  el.style.left='-400px'
  el.addEventListener('input',()=>{
    console.log('FELIS '+el.value)
    if(el.value.startsWith('FAIL'))__native.sys.exit(1)
    if(el.value.startsWith('PASS'))__native.sys.exit(0)
  })
  document.body.appendChild(el)
  const status=()=>console.log('FELIS engine',document.hidden,document.documentElement.dataset.render,document.querySelector('.canvas-hit')?.getBoundingClientRect().width,document.querySelector('.m0')?.style.left)
  for(const t of [1700,4900,11000])setTimeout(status,t)
  setTimeout(()=>{console.error('FELIS timeout');__native.sys.exit(1)},76000)
}
async function exercise(){
  const one=selector=>document.querySelector(selector)
  const action=key=>'[data-do="'+key+'"]'
  const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
  const report=msg=>{
    const el=one('#probe')
    if(!el)return
    el.value=msg
    el.dispatchEvent(new InputEvent('input',{bubbles:true,data:msg,inputType:'insertText'}))
  }
  async function wait(check,reason){
    const stop=performance.now()+10000
    while(performance.now()<stop){
      if(check())return
      await pause(45)
    }
    throw Error(reason+' · '+document.documentElement.outerHTML.slice(0,150)+' · '+one('main')?.innerText.slice(0,160))
  }
  async function click(key){
    report('TAP '+key)
    const selector=action(key)
    let previous
    await wait(()=>{
      const button=one(selector)
      if(!button||button.disabled)return false
      button.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
      const rect=button.getBoundingClientRect()
      const x=rect.x+rect.width*.5,y=rect.y+rect.height*.5
      const hit=document.elementFromPoint(x,y)
      const settled=previous?.button===button&&previous.x===x&&previous.y===y
      previous={button,x,y}
      if(!settled||!hit||!button.contains(hit)||!rect.width||!rect.height)return false
      hit.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,clientX:x,clientY:y,detail:1}))
      return true
    },'unreachable '+key)
  }
  const loaded=sel=>one(sel)?.complete&&one(sel).naturalWidth>50
  const visible=sel=>{
    const el=one(sel)
    return el&&el.getBoundingClientRect().height>0&&+getComputedStyle(el).opacity>.95
  }
  const position=()=>one('.model-marks .m0')?.style.left
  try{
    await wait(()=>one('#probe')&&one('.model')&&document.querySelectorAll('.slide').length===48,'missing exhibit')
    report('READY '+innerWidth+'x'+innerHeight+' '+document.documentElement.dataset.render+' '+getComputedStyle(one('.poster')).display+' '+position()+' '+document.visibilityState)
    await wait(()=>document.documentElement.dataset.render==='ready'&&getComputedStyle(one('.poster')).display==='none','model failed')
    await wait(()=>loaded('.slide img')&&position()?.endsWith('px'),'overlay images or 3D anchors')
    report('ASSETS '+position())
    await pause(380)
    const pin=one('.model-marks .m0').getBoundingClientRect()
    const region=one('.canvas-hit').getBoundingClientRect()
    if(pin.left<region.left||pin.right>region.right||pin.top<region.top||pin.bottom>region.bottom)throw Error('pin outside stage '+JSON.stringify([pin,region]))
    const start=position()
    await click('spin')
    await wait(()=>one(action('spin')).getAttribute('aria-pressed')==='true'&&position()!==start,'3D orbit did not update')
    await click('reset')
    await wait(()=>position()===start&&one(action('spin')).getAttribute('aria-pressed')==='false','orbit reset')
    report('ORBIT '+start)
    await click('mode:art')
    await wait(()=>loaded('.artwork')&&visible('.artwork')&&!document.documentElement.dataset.render,'portrait failed')
    await click('note:0')
    await wait(()=>visible('.note-inner'),'missing field note')
    await click('detail:0')
    await wait(()=>visible('dialog.loupe')&&loaded('.lightbox img')&&one('.scale')?.textContent.includes('330%'),'eye detail')
    await click('close')
    await click('pick:maine-coon')
    await wait(()=>one('.name h1')?.textContent==='缅因猫'&&loaded('.artwork'),'carousel')
    await click('record')
    await wait(()=>visible('dialog.profile')&&loaded('.photo-block img')&&one('.profile .credit'),'missing photograph')
    await click('close')
    await click('search')
    await wait(()=>one('#keyword'),'missing search')
    const input=one('#keyword')
    input.value='英短'
    input.dispatchEvent(new InputEvent('input',{bubbles:true,data:input.value,inputType:'insertText'}))
    await wait(()=>one('#lookup button')?.dataset.do==='open:british-shorthair','search ranking')
    await click('open:british-shorthair')
    await wait(()=>one('.name h1')?.textContent==='英国短毛猫'&&!one('dialog[open]'),'selection')
    await click('page:compare')
    await wait(()=>document.querySelectorAll('.pair-image').length===2&&loaded('.pair-image img'),'comparison')
    for(const [part,scale] of [['face',2.84],['fur',3.1],['full',1]]){
      await click('crop:'+part)
      await wait(()=>{
        const images=[...document.querySelectorAll('.pair-image img')]
        return one(action('crop:'+part))?.getAttribute('aria-pressed')==='true'&&images.length===2&&
          images.every(img=>img.naturalWidth>0&&Math.abs(img.getBoundingClientRect().width/img.offsetWidth-scale)<.025)
      },'synchronised close-up '+part)
    }
    await click('page:map')
    await wait(()=>one('.node.center')&&loaded('.node.center img'),'atlas')
    await click('page:quiz')
    await wait(()=>loaded('.quiz img')&&document.querySelectorAll('.options button').length===4,'quiz')
    await click('page:catalog')
    await wait(()=>document.querySelectorAll('.catalog-card').length===48,'catalog')
    await click('open:ragdoll')
    await click('mode:model')
    await wait(()=>document.documentElement.dataset.render==='ready'&&position()?.endsWith('px'),'return to model')
    report('PASS '+[innerWidth,innerHeight,devicePixelRatio].join(' / '))
  }catch(e){report(('FAIL '+String(e)).slice(0,350))}
}
for(const [name,fn] of [['sample.js',reporter],['hud.js',exercise]]){
  const src=readFileSync(join(source,name),'utf8')
  writeFileSync(join(dir,name),src+'\n;('+fn.toString()+')();\n')
}
for(const size of (process.argv.length>2?process.argv.slice(2):['1280x800@1','960x540@1','1280x800@2'])){
  const child=spawn(bin,['--window','--size',size,'--script',join(dir,'sample.js'),'--runtime',join(dir,'runtime.js')],{timeout:88000})
  let log=''
  for(const stream of [child.stdout,child.stderr])stream.on('data',chunk=>{
    const s=String(chunk)
    log+=s
    if(/FELIS|error|overlay ready/i.test(s))console.log(s.slice(0,600))
  })
  const [code,signal]=await once(child,'exit')
  assert.equal(code,0,String(signal)+' '+log.slice(-1400))
  assert.match(log,/FELIS ORBIT/)
  assert.match(log,/FELIS PASS/)
}
rmSync(dir,{recursive:true,force:true})
