import { Raycaster, Vector2, Vector3 } from 'three/webgpu'
import { Display,field,middle,startPitch,startYaw } from './display.ts'
import { type BreedId, type Part, records } from './collection.ts'
import { coats } from './coats.ts'
import { native,t } from './format.ts'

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

// Track a point in the same space as the vertex mesh, including head tilt.
function socket(id:BreedId,i:number,display:Display) {
  const f=display.current!
  const [part]=records[id].marks[i]
  const p=part as Part
  const positive=!(p==='nose'||(p==='eye'&&i===1))
  const side=positive?1:-1
  switch(p) {
    case 'ear':return f.head.localToWorld(pos(.665,.72,.11))
    case 'eye':return f.head.localToWorld(pos(.485*side,.035,.618))
    case 'nose':return f.head.localToWorld(pos(-.112,-.25,.78))
    case 'chest':return f.cat.localToWorld(pos(-.19,1.265,.738))
    case 'flank':return f.cat.localToWorld(pos(.811,.78,-.073))
    case 'paw':return f.cat.localToWorld(pos(-.231,.216,.894))
    case 'tail':{
      const tail=coats[id].tail
      if(tail==='none')return f.cat.localToWorld(pos(.055,.632,-.96))
      if(tail!=='normal')return f.cat.localToWorld(pos(.522,.452,-1.14))
      return f.cat.localToWorld(pos(1.042,.334,.848))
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
  private hit?:HTMLElement
  private labels:HTMLElement[]=[]
  private error=false
  constructor(canvas:HTMLCanvasElement,fail:(reason:unknown)=>void){
    this.fail=fail
    this.display=new Display(canvas)
    this.pending=this.display.init().then(()=>{
      this.display.renderer.onDeviceLost=info=>this.stop(info)
    })
    window.addEventListener('resize',()=>this.resize())
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden)this.wake()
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
  async mount(id:BreedId,stage:HTMLElement) {
    this.leave()
    this.id=id
    if(this.error)throw Error('Graphics device lost')
    this.active=true
    const hit=this.hit=stage.querySelector<HTMLElement>('.canvas-hit')!
    this.labels=Array.from(stage.querySelectorAll<HTMLElement>('.marker'))
    await this.pending
    if(this.hit!==hit || !this.active || !hit.isConnected)return
    this.display.model(id,innerWidth<780?.72:1)
    this.reset()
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
    this.rest()
    document.documentElement.removeAttribute('data-render')
  }
  resize() {
    if(!this.active||!this.hit||!this.display.current)return
    const r=stageBounds(this.hit)
    if(r.height<=1||r.width<=1)return
    const height=innerHeight,width=innerWidth
    const span=Math.min(r.height,r.width*1.12)
    const mount=document.getElementById('app')!
    const bounds=[r.top,width-r.right,height-r.bottom,r.left].map(n=>n.toFixed(1)+'px').join(' ')
    if(mount.style.getPropertyValue('--opening')!==bounds)mount.style.setProperty('--opening',bounds)
    this.display.resize({width,height,x:r.left+r.width*.5,y:r.top+r.height*.485,
      unit:span/field(this.id)},Math.min(native?2:2.2,Math.max(native?1:1.5,devicePixelRatio||1)))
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
      if(this.rotating)this.display.yaw+=dt*.00051
      this.display.draw()
      this.align()
      if(document.documentElement.dataset.render!=='ready')document.documentElement.dataset.render='ready'
      if(this.motion||this.breath||this.rotating)this.wake()
      else if(this.settle>0){this.settle--;this.schedule()}
    }catch(error){this.stop(error)}
  }
  private align(){
    const display=this.display
    const {width,height}=display.frame!
    const box=stageBounds(this.hit!)
    this.labels.forEach((el,i)=>{
      const p=socket(this.id,i,display)
      const v=p.clone().project(display.camera)
      const x=(v.x*.5+.5)*width,y=(.5-v.y*.5)*height
      const part=records[this.id].marks[i][0]
      const reverse=part==='tail'&&coats[this.id].tail!=='normal'
      const facing=Math.cos(display.yaw+(part==='flank'?1.22:part==='tail'&&!reverse?.7:part==='eye'?.25:0))*(reverse?-1:1)
      const hide=facing<.12||x<box.left+7||x>box.right-7||y<box.top+7||y>box.bottom-5
      if(el.hidden!==hide)el.hidden=hide
      if(!el.hidden){
        const left=(x-box.left).toFixed(2)+'px',top=(y-box.top).toFixed(2)+'px'
        if(el.style.left!==left)el.style.left=left
        if(el.style.top!==top)el.style.top=top
      }
    })
  }
  private rest() {
    const f=this.display.current
    if(!f)return
    f.head.rotation.set(-.087,.216,-.083,'YXZ')
    f.eyes.forEach(e=>e.scale.y=1)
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
      f.head.rotation.x=-.087-.163*n
      f.head.rotation.z=-.083+.205*n
      f.trunk.scale.y=1+.013*n
      f.eyes.forEach(eye=>eye.scale.y=1-.972*Math.exp(-(((p-.39)*6.6)**2)))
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
  zoomBy(scale:number) {
    this.manual()
    this.display.zoom=clamp(this.display.zoom*scale,.67,2.65)
    this.wake()
  }
  reset(){
    this.manual()
    this.display.zoom=1
    this.display.yaw=startYaw
    this.display.pitch=startPitch
    this.display.center.set(0,middle(this.id),0)
    this.wake()
  }
  inspect(i:number) {
    this.manual()
    const {yaw,pitch,zoom,center}=this.display
    const start=center.clone()
    const part=records[this.id].marks[i][0]
    const targetYaw=part==='tail'&&coats[this.id].tail!=='normal'?-2.78:
      part==='flank'?-1.25:part==='tail'?-.72:part==='paw'?.04:-.282
    const change=Math.atan2(Math.sin(targetYaw-yaw),Math.cos(targetYaw-yaw))
    const elevate=part==='tail'||part==='paw'?.26:.055
    const target=socket(this.id,i,this.display).applyAxisAngle(new Vector3(0,1,0),change)
    target.x*=.72
    const update=(p:number)=>{
      const s=p*p*(3-2*p)
      this.display.yaw=yaw+s*change
      this.display.pitch=pitch*(1-s)+s*elevate
      this.display.zoom=zoom*(1-s)+s*1.95
      center.copy(start).lerp(target,s)
    }
    if(reduce())update(1)
    else this.motion={start:performance.now(),length:580,update}
    this.wake()
  }
  key(key:string){
    const step=Math.PI/12
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','0','+','=','-'].includes(key))return false
    this.manual()
    if(key==='0')this.reset()
    else if(key==='+'||key==='=')this.zoomBy(1.2)
    else if(key==='-')this.zoomBy(1/1.2)
    else if(key==='ArrowLeft'||key==='ArrowRight')this.display.yaw+=key==='ArrowLeft'?-step:step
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
        this.display.yaw+=(p.x-old.x)*.0104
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
      this.zoomBy(Math.exp(clamp(-e.deltaY*.0018,-.25,.25)))
    },{passive:false})
  }
}
