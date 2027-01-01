import { Raycaster, Vector2, Vector3 } from 'three/webgpu'
import { loadPlate } from './plate.ts'
import { Display,axisY,facePitch,startPitch } from './display.ts'
import { type BreedId, type Part, records } from './collection.ts'
import { coats } from './coats.ts'
import { native,t } from './format.ts'
import { mini } from './platform.ts'

const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n))
const reduce=()=>typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches
type Motion={start:number;length:number;update:(p:number)=>void}
type Touch={x:number;y:number}
// Before WKWebView reports layout, ThreeRT may return a text-sized rectangle
// at the origin. Headless captures never receive a second layout at all.
function stageBounds(el:HTMLElement){
  const r=el.getBoundingClientRect()
  if(!native||(r.width>=120&&r.height>=120))return r
  const width=innerWidth,height=innerHeight
  const small=width<=760||(width<=890&&height>=width)
  const expanded=document.documentElement.classList.contains('expanded')
  const w=expanded?width*.94:small?width*.89:width*.48
  const h=expanded?height*.95:small?Math.min(height*.42,width*.91):Math.max(292,height*.59)
  const left=expanded||small?(width-w)*.5:width*.68-w*.5
  const top=expanded?height*.01:small?145:height*.105
  return {width:w,height:h,top,left,bottom:top+h,right:left+w}
}
function pinch(pointers:Map<number,Touch>) {
  const [a,b]=pointers.values()
  return Math.hypot(a.x-b.x,a.y-b.y)
}
const pos=(a:number,b:number,c:number)=>new Vector3(a,b,c)
const vertical=pos(0,1,0)

// Track a point in the same space as the vertex mesh, including head tilt.
function socket(id:BreedId,i:number,display:Display) {
  const f=display.current!
  const [part]=records[id].marks[i]
  const p=part as Part
  const positive=!(p==='nose'||(p==='eye'&&i===1))
  const side=positive?1:-1
  const {feature,breadth:B,height:H}=f.form
  switch(p) {
    case 'ear':return f.head.localToWorld(feature.ear.clone())
    case 'eye':return f.head.localToWorld(feature.eye.clone().multiply(pos(side,1,1)))
    case 'nose':return f.head.localToWorld(feature.nose.clone())
    case 'chest':return f.cat.localToWorld(pos(-.144*B,1.784*H,1.09))
    case 'flank':return f.cat.localToWorld(pos(.841*B,.86*H,-.161))
    case 'paw':return f.cat.localToWorld(f.paws[0].clone().add(pos(0,.054,.061)))
    case 'tail':{
      const tail=coats[id].tail
      if(tail==='none')return f.cat.localToWorld(pos(.087,.61*H,-1.218))
      const [x,y,z,r]=f.arc[tail==='normal'?9:4]
      return f.cat.localToWorld(pos(x,y+r*.59,z))
    }
  }
}

export class Viewer {
  display:Display
  pending:Promise<void>
  active=false
  rotating=false
  private frame=0
  private settle=0
  private prev=0
  private gestureStart?:Touch
  private distance=0
  private drag=false
  private pointers=new Map<number,Touch>()
  private motion?:Motion
  private breath?:Motion
  private observer?:ResizeObserver
  private id:BreedId='ragdoll'
  private fail: (reason:unknown)=>void
  private onFace:(on:boolean)=>void
  private hit?:HTMLElement
  private labels:HTMLElement[]=[]
  private error=false
  private low=false
  private slowFrames=0
  constructor(canvas:HTMLCanvasElement,fail:(reason:unknown)=>void,onFace:(on:boolean)=>void){
    this.onFace=onFace
    this.fail=fail
    if(mini&&(!String.prototype.trimEnd||!Promise.prototype.finally||typeof WebGL2RenderingContext==='undefined')){
      throw Error('Use the still sculpture on this WebView')
    }
    this.display=new Display(canvas)
    if(mini){
      canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();this.stop(event)})
      // A restored context has no valid resources. Stay on the poster until reopen.
      canvas.addEventListener('webglcontextrestored',()=>this.leave())
      this.display.renderer.debug.onShaderError=()=>{throw Error('Shader compilation failed')}
    }
    this.pending=this.display.init().then(()=>{
      this.display.renderer.onDeviceLost=info=>this.stop(info)
    })
    window.addEventListener('resize',()=>this.resize())
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden)this.wake()
      else if(mini){
        if(this.frame)cancelAnimationFrame(this.frame)
        this.prev=this.frame=this.slowFrames=0
      }
    })
  }
  private stop(e:unknown) {
    this.error=true
    const was=this.active
    this.leave()
    if(was)this.fail(e)
  }
  private hint(s:string) {
    const hint=document.querySelector<HTMLElement>('.hint')
    if(hint)hint.textContent=s
  }
  async mount(id:BreedId,stage:HTMLElement,portrait=false) {
    this.leave()
    this.id=id
    if(this.error)throw Error('Graphics device lost')
    const hit=this.hit=stage.querySelector<HTMLElement>('.canvas-hit')!
    this.labels=Array.from(stage.querySelectorAll<HTMLElement>('.marker'))
    await this.pending
    if(this.hit!==hit||!hit.isConnected)return
    if(this.display.id!==id){
      const map=await loadPlate(id)
      if(this.hit!==hit||!hit.isConnected||this.error){
        map.dispose()
        return
      }
      const compactDensity=['long','silky','wool'].includes(coats[id].fur) ? .04 : 0
      try{this.display.model(id,mini?compactDensity:innerWidth<780?.72:1,map)}
      catch(error){map.dispose();throw error}
    }
    this.active=true
    this.reset(false)
    if(portrait)this.face(true)
    if(typeof ResizeObserver!=='undefined'){
      this.observer=new ResizeObserver(()=>this.resize())
      this.observer.observe(hit)
    }
    this.resize()
    this.listen(hit)
    this.hint(t('拖动旋转 · 双指或滚轮缩放 · 轻点摸摸|Drag to orbit · Pinch or scroll to zoom · Tap to pet'))
    // The host reports CSS measurements after the first DOM patch.
    if(native)setTimeout(()=>{if(this.hit===hit)this.resize()},250)
  }
  leave() {
    this.active=false
    this.observer?.disconnect()
    this.pointers.clear()
    this.hit=undefined
    this.motion=undefined
    this.breath=undefined
    this.rotating=false
    if(this.frame)cancelAnimationFrame(this.frame)
    this.frame=0
    this.prev=0
    this.slowFrames=0
    this.rest()
    document.documentElement.removeAttribute('data-render')
  }
  resize() {
    if(!this.active||!this.hit||!this.display.current)return
    const r=stageBounds(this.hit)
    if(r.height<=1||r.width<=1)return
    const height=innerHeight,width=innerWidth
    const unit=this.display.current.fit.unit(r.width,r.height)
    const mount=document.getElementById('app')!
    const bounds=[r.top,width-r.right,height-r.bottom,r.left].map(n=>n.toFixed(1)+'px').join(' ')
    if(mount.style.getPropertyValue('--opening')!==bounds)mount.style.setProperty('--opening',bounds)
    if(mini&&!CSS.supports('inset','0')){
      const sides=['top','right','bottom','left']
      bounds.split(' ').forEach((value,i)=>mount.style.setProperty('--cut-'+sides[i],value))
    }
    const ratio=mini?Math.min(devicePixelRatio||1,this.low?1:1.5,Math.sqrt((this.low?1e6:2e6)/(width*height))):
      Math.min(native?2:2.2,Math.max(native?1:1.5,devicePixelRatio||1))
    this.display.resize({width,height,x:r.left+r.width*.5,y:r.top+r.height*axisY,unit},ratio)
    this.wake()
  }
  private wake() {
    if(native)this.settle=5
    this.schedule()
  }
  private schedule() {
    if(!this.active || this.frame || document.hidden)return
    this.frame=requestAnimationFrame(time=>this.draw(time))
  }
  private draw(time:number) {
    this.frame=0
    if(!this.active||!this.display.frame||document.hidden)return
    if(mini&&this.prev){
      const elapsed=time-this.prev
      if(elapsed<31){this.schedule();return}
      this.slowFrames=elapsed>55?this.slowFrames+1:0
      if(this.slowFrames>=20){
        if(this.low)return this.stop(Error('Slow rendering'))
        this.low=true
        this.slowFrames=0
        this.resize()
      }
    }
    const dt=this.prev?clamp(time-this.prev,0,50):0
    this.prev=time
    try{
      for(const prop of ['motion','breath'] as const){
        const m=this[prop]
        if(!m)continue
        const p=clamp((time-m.start)/m.length,0,1)
        m.update(p)
        if(p>=1)this[prop]=undefined
      }
      if(this.rotating)this.orbit(dt*.00051)
      this.display.draw()
      this.align()
      if(document.documentElement.dataset.render!=='ready')document.documentElement.dataset.render='ready'
      if(this.motion||this.breath||this.rotating)this.wake()
      else if(this.settle>0){this.settle--;this.schedule()}
      else if(mini)this.prev=this.slowFrames=0
    }catch(error){this.stop(error)}
  }
  private align(){
    const display=this.display
    const {width,height}=display.frame!
    const box=stageBounds(this.hit!)
    this.labels.forEach((el,i)=>{
      const p=socket(this.id,i,display)
      const v=p.clone().project(display.camera)
      const baseX=(v.x*.5+.5)*width,y=(.5-v.y*.5)*height
      const part=records[this.id].marks[i][0]
      // Keep the actual iris, nose and ear rim visible. The leader and the
      // hit area move by a physical offset as the camera zooms.
      const leftSide=el.classList.contains('to-left')
      const scale=display.frame!.unit*display.zoom
      const distance=part==='eye'?.612:part==='nose'?(box.width<505?.304:.572):part==='ear'?.412:
        part==='chest'?.649:part==='tail'?.494:.439
      const aim=baseX+(leftSide?-1:1)*scale*distance
      const compact=box.width<470
      const x=clamp(aim,box.left+(compact&&y<box.top+65?52:18),box.right-(compact?54:19))
      const reverse=part==='tail'&&coats[this.id].tail!=='normal'
      const face=part==='ear'||part==='eye'||part==='nose'
      const offset=face?display.current!.head.rotation.y+(part==='eye'?(i===1?-.353:.353):0)
        :part==='flank'?1.22:part==='tail'&&!reverse?.7:0
      const facing=Math.cos(display.yaw+offset)*(reverse?-1:1)
      const hide=facing<.12||baseX<box.left+8||baseX>box.right-8||y<box.top+11||y>box.bottom-8
      if(el.hidden!==hide)el.hidden=hide
      if(!el.hidden){
        const left=(x-box.left).toFixed(2)+'px',top=(y-box.top).toFixed(2)+'px'
        if(el.style.left!==left)el.style.left=left
        if(el.style.top!==top)el.style.top=top
        const line=Math.max(0,Math.abs(x-baseX)-(face?.147:.063)*scale).toFixed(1)+'px'
        if(el.style.getPropertyValue('--ray')!==line)el.style.setProperty('--ray',line)
      }
    })
  }
  private rest() {
    const f=this.display.current
    if(!f)return
    f.head.rotation.set(...f.form.rest)
    f.blink(0)
    f.tufts.forEach(e=>e.rotation.z=0)
    f.tail.rotation.y=0
    f.trunk.scale.y=1
  }
  pet() {
    const f=this.display.current
    if(!f)return
    this.hint(t('它对你慢慢眨了眨眼。|A slow blink, just for you.'))
    if(reduce())return
    this.breath={start:performance.now(),length:1530,update:p=>{
      const n=Math.sin(Math.PI*p)**2
      f.head.rotation.x=f.form.rest[0]-.112*n
      f.head.rotation.z=f.form.rest[2]+.143*n
      f.trunk.scale.y=1+.013*n
      f.blink(Math.exp(-(((p-.413)*6.44)**4)))
      f.tufts.forEach((ear,i)=>ear.rotation.z=(2*i-1)*n*Math.sin((p+i*.02)*Math.PI*4)*.074)
      f.tail.rotation.y=-.091*n
      if(p===1)this.rest()
    }}
    this.wake()
  }
  private press(x:number,y:number){
    const caster=new Raycaster()
    caster.setFromCamera(new Vector2(2*x/innerWidth-1,1-2*y/innerHeight),this.display.camera)
    if(caster.intersectObject(this.display.current!.cat,true).length)this.pet()
  }
  // The model and its point of interest must rotate together. Otherwise a
  // quarter turn orbits the centre of the plinth and loses a zoomed-in head.
  private orbit(angle:number) {
    this.display.yaw+=angle
    this.display.center.applyAxisAngle(vertical,angle)
  }
  private manual() {
    this.motion=undefined
    this.spin(false)
  }
  spin(on=!this.rotating) {
    this.rotating=on
    if(on)this.motion=undefined
    const btn=document.querySelector('[data-do="spin"]')
    btn?.setAttribute('aria-pressed',String(on))
    this.wake()
  }
  private faceState(on:boolean,notify=true){
    if(notify)this.onFace(on)
    const button=document.querySelector<HTMLElement>('[data-do="face"]')
    if(!button)return
    const text=t(on?'查看全身|Full body':'面部特写|Face close-up')
    button.setAttribute('aria-pressed',String(on))
    button.setAttribute('aria-label',text)
    button.title=text
    button.querySelector('span')!.textContent=text
  }
  zoomBy(scale:number,point?:Touch) {
    if(!this.active)return
    this.manual()
    const {center,pitch,frame,zoom}=this.display
    const z=clamp(zoom*scale,.67,3.5)
    if(z===zoom||!frame)return
    // Orthographic zoom about the cursor. Keep two-finger scale centred so
    // both contacts can cross a model label without a jump in the view.
    const base=pos(0,this.display.current!.fit.middle,0)
    if(z<=1){
      center.copy(base)
      this.faceState(false)
    }else if(point){
      const delta=(1/Math.max(zoom,1)-1/z)/frame.unit
      const dy=(frame.y-point.y)*delta
      center.x+=(point.x-frame.x)*delta
      center.y+=dy*Math.cos(pitch)
      center.z-=dy*Math.sin(pitch)
      if(z<1.25)center.lerp(base,1-(z-1)/.25)
    }else if(this.pointers.size<2){
      // A toolbar zoom has no cursor inside the exhibit. Bias it upwards so
      // that the whisker pads and eyes stay visible at high magnification.
      const head=this.headAt(this.display.yaw)
      const weight=(n:number)=>clamp((n-1)/1.58,0,1)
      if(z>zoom)center.lerp(head,(weight(z)-weight(zoom))/Math.max(.001,1-weight(zoom)))
      else center.lerp(base,1-weight(z)/Math.max(.001,weight(zoom)))
    }
    this.display.zoom=z
    this.wake()
  }
  reset(notify=true){
    const f=this.display.current
    if(!f)return
    this.manual()
    this.faceState(false,notify)
    this.display.zoom=1
    this.display.yaw=f.form.yaw
    this.display.pitch=startPitch
    this.display.center.set(0,f.fit.middle,0)
    this.wake()
  }
  private headAt(yaw:number){
    const f=this.display.current!.form
    const target=f.head.clone().applyAxisAngle(vertical,yaw)
    target.y+=this.display.current!.fit.lift
    return target
  }
  private focus(target:Vector3,targetYaw:number,elevate:number,magnification:number,instant=false) {
    this.manual()
    const {yaw,pitch,zoom,center}=this.display
    const start=center.clone()
    const change=Math.atan2(Math.sin(targetYaw-yaw),Math.cos(targetYaw-yaw))
    const update=(p:number)=>{
      const s=p*p*(3-2*p)
      this.display.yaw=yaw+s*change
      this.display.pitch=pitch*(1-s)+s*elevate
      this.display.zoom=zoom*(1-s)+s*magnification
      center.copy(start).lerp(target,s)
    }
    if(instant||reduce())update(1)
    else this.motion={start:performance.now(),length:535,update}
    this.wake()
  }
  face(instant=false){
    if(!this.active)return
    const on=document.querySelector('[data-do="face"]')?.getAttribute('aria-pressed')!=='true'
    this.faceState(on)
    const {form,fit}=this.display.current!
    if(!on){
      this.focus(pos(0,fit.middle,0),form.yaw,startPitch,1)
      return
    }
    const yaw=-form.rest[1]
    this.focus(this.headAt(yaw),yaw,facePitch,fit.zoom,instant)
  }
  inspect(i:number) {
    const part=records[this.id].marks[i][0]
    const face=part==='ear'||part==='eye'||part==='nose'
    this.faceState(face)
    const yaw=face?-this.display.current!.form.rest[1]:part==='tail'&&coats[this.id].tail!=='normal'?-2.78:
      part==='flank'?-1.25:part==='tail'?-.72:part==='paw'?.04:-.282
    const target=socket(this.id,i,this.display).applyAxisAngle(vertical,yaw-this.display.yaw)
    if(face)target.lerp(this.headAt(yaw),part==='ear'?.55:.68)
    else target.x*=.87
    this.focus(target,yaw,part==='tail'||part==='paw'?.26:.055,face?2.93:2.06)
  }
  key(key:string){
    const step=Math.PI/12
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','0','+','=','-','f','F'].includes(key))return false
    this.manual()
    if(key==='0')this.reset()
    else if(key.toLowerCase()==='f')this.face()
    else if(key==='+'||key==='=')this.zoomBy(1.2)
    else if(key==='-')this.zoomBy(1/1.2)
    else if(key==='ArrowLeft'||key==='ArrowRight')this.orbit(key==='ArrowLeft'?-step:step)
    else this.display.pitch=clamp(this.display.pitch+(key==='ArrowUp'?step:-step),.017,.92)
    this.wake()
    return true
  }
  private listen(el:HTMLElement) {
    // A pinch can start on a label. Keep both pointers in this same surface
    // and let the original button receive an ordinary single tap.
    el.addEventListener('click',e=>{
      if(this.drag&&e.detail>0)e.stopPropagation()
    })
    el.addEventListener('pointerdown',e=>{
      if(e.button!==0||!this.active)return
      this.manual()
      const p={x:e.clientX,y:e.clientY}
      this.pointers.set(e.pointerId,p)
      if(this.pointers.size===1){this.gestureStart=p;this.drag=false}
      else {this.gestureStart=undefined;this.drag=true;this.distance=pinch(this.pointers)}
      const target=(e.target as Element)?.closest?.('.marker')||el
      try{target.setPointerCapture(e.pointerId)}catch{}
    })
    el.addEventListener('pointermove',e=>{
      const old=this.pointers.get(e.pointerId)
      if(!old)return
      const p={x:e.clientX,y:e.clientY}
      this.pointers.set(e.pointerId,p)
      if(this.pointers.size>=2){
        const d=pinch(this.pointers)
        if(this.distance>3&&d>3)this.zoomBy(d/this.distance)
        this.distance=d
      }else{
        const start=this.gestureStart
        if(!this.drag&&start&&Math.hypot(p.x-start.x,p.y-start.y)<4)return
        this.drag=true
        this.orbit((p.x-old.x)*.0104)
        this.display.pitch=clamp(this.display.pitch+(p.y-old.y)*.006,.017,.92)
        this.wake()
      }
    })
    for(const name of ['pointerup','pointercancel','lostpointercapture'] as const)el.addEventListener(name,e=>{
      if(!this.pointers.delete(e.pointerId))return
      if(!this.drag&&this.gestureStart&&name==='pointerup'&&e.target===el)this.press(e.clientX,e.clientY)
    })
    el.addEventListener('wheel',e=>{
      if(!e.ctrlKey&&innerWidth<800&&this.display.zoom===1)return
      e.preventDefault()
      this.zoomBy(Math.exp(clamp(-e.deltaY*.0018,-.25,.25)),{x:e.clientX,y:e.clientY})
    },{passive:false})
  }
}
