// Create the comparison sheet and optional silent turntable from actual
// meshes. Render each exposure with the same Display used by the exhibit.
import { execFileSync } from 'node:child_process'
import { mkdir,readFile,writeFile } from 'node:fs/promises'
import { basename,resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
import { build } from 'esbuild'
import sharp from 'sharp'
import { number,records } from '../src/collection.ts'
import { logo } from '../src/icons.ts'

const encode=process.argv.includes('--encode')
const film=process.argv.includes('--film')||encode
const figures=process.argv.includes('--figures')
const root=resolve('.artifacts/showcase')
const subjects=['ragdoll','maine-coon','bengal','british-shorthair']
const trio=subjects.slice(0,3)
const ffmpeg=process.env.FFMPEG||'ffmpeg'
const fps=24,frames=12*fps
if(film)execFileSync(ffmpeg,['-version'],{stdio:'ignore'})
await mkdir(root,{recursive:true})
const uri=(bytes,type='webp')=>'data:image/'+type+';base64,'+bytes.toString('base64')
const shared=`
  import { Display } from './src/display.ts'
  import { loadPlate } from './src/plate.ts'
  const view=new Display(document.querySelector('canvas'),false,true)
  globalThis.begin=view.init()
  globalThis.prepare=async([id,url])=>view.model(id,1,await loadPlate(id,url))
  globalThis.detail=([yaw,lift,span])=>{
    const f=view.current.form
    view.pitch=.066
    view.yaw=yaw
    view.zoom=1
    const mx=f.headX*Math.cos(yaw)+f.headZ*Math.sin(yaw)
    const mz=f.headZ*Math.cos(yaw)-f.headX*Math.sin(yaw)
    view.center.set(mx,f.headY+lift,mz)
    view.resize({width:960,height:808,x:480,y:412,unit:960/span},1)
    view.draw()
    return view.renderer.domElement.toDataURL()
  }
`
const options={stdin:{resolveDir:process.cwd(),contents:shared+`
  import { startPitch, facePitch, axisY } from './src/display.ts'
  const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
  globalThis.render=([kind,index,seconds])=>{
    const {form:f,fit,blink}=view.current
    const movie=kind==='movie'
    const width=movie?768:900,height=movie?936:900
    const t=seconds||0
    const focus=movie?ease((t-7.04)/1.35)*ease((11.96-t)/1.34):kind==='face'?1:0
    const spin=movie?2*Math.PI*ease(t/7.12):0
    const pan=movie?.469*Math.sin(2*Math.PI*(t-8.02)/3.18+index*.53):0
    const pose=kind==='side'?-Math.PI/2:f.yaw
    view.yaw=spin+pose*(1-focus)+(-f.rest[1]+pan)*focus
    view.pitch=startPitch*(1-focus)+facePitch*focus
    const unit=movie||kind==='side'?fit.unit(width,height):height/fit.height
    const detail=Math.min(height,width)*fit.zoom/fit.height
    view.zoom=1+(detail/unit-1)*focus
    const mx=f.headX*Math.cos(view.yaw)+f.headZ*Math.sin(view.yaw)
    const mz=f.headZ*Math.cos(view.yaw)-f.headX*Math.sin(view.yaw)
    view.center.set(mx*focus,(1-focus)*fit.middle+focus*(f.headY+fit.lift),mz*focus)
    if(movie){
      const dt=t-(8.733+.62*index)
      blink(Math.exp(-((dt/.137)**4)))
    }
    view.resize({width,height,x:.5*width,y:axisY*height,unit},1)
    view.draw()
    return view.renderer.domElement.toDataURL(movie?'image/jpeg':'image/png',.978)
  }
`},platform:'browser',bundle:true,write:false,format:'iife'}
const scene=await build(options)
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',err=>errors.push(err))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(new Error(msg.text().slice(0,240)))})
  await page.setContent('<canvas></canvas>')
  await page.addScriptTag({content:scene.outputFiles[0].text})
  await page.evaluate(()=>window.begin)
  const print=await browser.newPage()
  await print.goto(pathToFileURL(resolve('index.html')).href)
  const name=id=>{
    const [zh,en]=records[id].name.split('|')
    return `<div class="label"><i>NO. ${number(id)}</i><b>${zh}</b><em>${en}</em></div>`
  }
  async function paper(width,height,html,css){
    await print.setViewportSize({width,height})
    await print.evaluate(([html,css])=>{
      document.body.innerHTML=html
      const style=document.createElement('style')
      style.textContent=css
      document.head.append(style)
    },[html,`
      header{height:102px;margin:0 57px;border-bottom:1px solid #dbcbb9;display:flex;align-items:center;gap:16px}
      header svg,em,i{color:var(--accent)}
      h1,b{font-family:var(--book);font-size:32px;letter-spacing:.03em}
      h1{font-weight:850}
      header strong{margin-left:auto;font:italic 500 32px var(--display)}
      header i{font-size:19px;letter-spacing:.17em}
      i{font:700 17px DM;letter-spacing:.105em}
      .label{display:grid;gap:7px;align-content:center}
      b{font-weight:800}
      em{font:italic 460 25px var(--display)}
      ${css}`])
    await print.evaluate(async()=>{
      await Promise.all([...document.images].map(el=>el.decode()))
      await document.fonts.ready
    })
    return print.screenshot()
  }
  const header=`<header>${logo}<h1>猫咪博物馆</h1><strong>Felis Museum</strong><i> / &nbsp; 3D &nbsp;·&nbsp; 1.1</i></header>`
  const rows=[]
  const lineup=film?trio:figures?['british-shorthair',...trio,'siamese']:subjects
  for(const [index,id] of lineup.entries()){
    await page.evaluate(args=>window.prepare(args),[id,uri(await readFile('assets/gallery/'+id+'.webp'))])
    if(film){
      if(encode)continue
      const dir=resolve(root,id)
      await mkdir(dir,{recursive:true})
      for(let i=0;i<frames;i++){
        const jpg=await page.evaluate(args=>window.render(args),['movie',index,i/fps])
        await writeFile(resolve(dir,String(i).padStart(4,'0')+'.jpg'),Buffer.from(jpg.split(',')[1],'base64'))
        if((i+1)%72===0)console.log(id,i+1,'/',frames)
      }
    }else if(figures){
      // Place both shipped previews in identical square frames so the
      // change of camera distance is visible as well as the change of form.
      const body='assets/portraits/'+id+'-body.webp'
      const portrait=await readFile('assets/gallery/'+id+'.webp')
      const old=execFileSync('git',['show','v1.1.1:'+body])
      const side=await page.evaluate(args=>window.render(args),['side',index,0])
      const cells=[uri(portrait),uri(old),uri(await readFile(body)),side]
      rows.push('<section>'+name(id)+cells.map(src=>'<img src="'+src+'">').join('')+'</section>')
    }else{
      const old=execFileSync('git',['show','v1.0.0:assets/portraits/'+id+'-body.webp'])
      const row=[name(id),`<img src="${uri(old)}">`]
      for(const kind of ['body','side','face']){
        const png=await page.evaluate(args=>window.render(args),[kind,index,0])
        row.push(`<img src="${png}">`)
      }
      rows.push(`<section>${row.join('')}</section>`)
    }
    if(errors.length)throw errors[0]
  }
  if(film){
    const plate=await paper(1536,864,header+'<section>'+trio.map(name).join('')+'</section>',`
      section{position:absolute;inset:728px 0 0;display:flex}
      .label{width:33.333%;position:relative;justify-items:center;gap:5px}
      i{font-size:15px}b{font-size:28px}em{font-size:22px}
      header{height:90px}header strong{font-size:28px}
    `)
    await writeFile(resolve(root,'plate.png'),plate)
  }else{
    const legend=figures?
      ['坐姿观察','展览肖像','1.1.1  ·  全身','1.1.2  ·  全身','1.1.2  ·  侧面']:
      ['馆藏编号','1.0  ·  全身','1.1.2  ·  全身','1.1.2  ·  侧面','1.1.2  ·  面部特写']
    const content=header+'<section class="legend">'+legend.map(t=>'<span>'+t+'</span>').join('')+'</section>'+rows.join('')
    const sheet=await paper(1914,210+rows.length*389,content,`
      section{display:grid;grid-template-columns:240px repeat(4,390px);margin:0 57px;align-items:center;border-bottom:1px solid #dfd1c1;height:389px}
      section:last-child{border:0}
      .legend{height:80px;font-size:24px;letter-spacing:.045em;color:var(--soft);font-weight:600}
      .legend span:not(:first-child){text-align:center}
      .legend span:nth-child(n+${figures?4:3}){color:var(--accent)}
      img{justify-self:center;width:376px;height:376px;object-fit:contain}
      ${figures?'section img:first-of-type{height:333px}':'img:last-child{height:350px;border-radius:30px;object-fit:cover;background:#faf6ee}'}
      .label b{font-size:33px}
    `)
    await sharp(sheet).webp({quality:94,smartSubsample:true}).toFile(figures?'docs/figures.webp':'docs/sculptures.webp')
    if(process.argv.includes('--profiles')){
      // Compare two historical implementations in the same camera.
      async function historical(tag){
        const bundle=await build({...options,stdin:{...options.stdin,contents:shared},plugins:[{
          name:'previous-sculpture',
          setup(b){
            b.onLoad({filter:/\/src\/[^/]+\.ts$/},({path})=>{
              if(!path.startsWith(resolve('src')+'/'))return
              return {contents:execFileSync('git',['show',tag+':src/'+basename(path)]),loader:'ts',resolveDir:resolve('src')}
            })
          }
        }]})
        const history=await browser.newPage()
        history.on('pageerror',err=>errors.push(err))
        history.on('console',msg=>{if(msg.type()==='error')errors.push(new Error(msg.text().slice(0,210)))})
        await history.setContent('<canvas></canvas>')
        await history.addScriptTag({content:bundle.outputFiles[0].text})
        await history.evaluate(()=>window.begin)
        return history
      }
      const before=await historical('v1.1.0'),after=await historical('v1.1.1')
      const exhibits=[
        ['bengal','眼角与颊纹',-2.18,.154,1.91],
        ['maine-coon','颈毛与耳簇',.525,.199,2.033],
        ['russian-blue','头颈的毛流',-2.122,.167,1.943],
        ['scottish-fold','向前折下的耳廓',-1.685,.137,1.936],
        ['american-curl','向后弯的耳尖',.337,.203,1.986],
      ]
      const comparisons=[]
      for(const [id,topic,...camera] of exhibits){
        const file='assets/gallery/'+id+'.webp'
        const plate=await readFile(file)
        if(!plate.equals(execFileSync('git',['show','v1.1.0:'+file],{maxBuffer:8e6})))throw Error('Different source plate for '+id)
        const cells=[]
        for(const scene of [before,after]){
          await scene.evaluate(args=>window.prepare(args),[id,uri(plate)])
          const png=await scene.evaluate(args=>window.detail(args),camera)
          cells.push('<img src="'+png+'">')
        }
        if(errors.length)throw errors[0]
        comparisons.push('<section><div>'+name(id)+'<div class="topic">'+topic+'</div></div>'+cells.join('')+'</section>')
      }
      await before.close()
      await after.close()
      const caption='<section class="legend"><span>局部观察</span><span>1.1.0</span><span>1.1.1</span></section>'
      const detail=await paper(1584,102+80+exhibits.length*518+20,header+caption+comparisons.join(''),`
        section{grid-template-columns:280px repeat(2,595px);height:518px}
        .legend{font:600 27px DM,sans-serif}
        .label{gap:8px}
        .topic{color:var(--soft);margin-top:26px;font-size:23px;font-weight:500}
        section img,section img:last-child{width:575px;height:484px;border-radius:26px;object-fit:cover}
      `)
      await sharp(detail).webp({quality:94,smartSubsample:true}).toFile('docs/profiles.webp')
    }
  }
}finally{await browser.close()}
if(film){
  const sources=trio.flatMap(id=>['-threads','1','-framerate',String(fps),'-i',resolve(root,id,'%04d.jpg')])
  const layers=trio.map((_,i)=>'['+i+':v]scale=512:624:flags=lanczos,setsar=1[cat'+i+']')
  layers.push('[cat0][cat1][cat2]hstack=inputs=3[turn]','[3:v][turn]overlay=0:98:shortest=1,format=yuv420p[scene]')
  execFileSync(ffmpeg,['-v','error','-y',...sources,'-loop','1','-framerate',String(fps),'-i',resolve(root,'plate.png'),
    '-filter_complex_threads','1','-filter_complex',layers.join(';'),'-map','[scene]','-frames:v',String(frames),
    '-c:v','libx264','-threads','2','-preset','slow','-crf','23','-movflags','+faststart','-an','docs/turntable.mp4'],{stdio:'inherit'})
}
