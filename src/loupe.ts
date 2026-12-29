import { anchor } from './anchors.ts'
import { credits, records, type BreedId } from './collection.ts'
import { credit,modalHeader,t,title,tool } from './format.ts'
import { icon } from './icons.ts'

export function reader(id:BreedId,photo:boolean,feature?:number) {
  const b=records[id]
  const label=t(photo?'实拍照片|Photograph':'AI 展览肖像|AI exhibition portrait')
  return `${modalHeader(title(id),label)}
    <div class="lightbox ${photo?'camera':''}" tabindex="0" aria-label="${t('拖动移动图像，双指或加减键缩放|Drag to pan, pinch or use plus and minus to zoom')}">
      <img src="assets/${photo?'photos':'gallery'}/${id}.webp" alt="${title(id)}" draggable="false">
    </div>
    <div class="under-glass">
      ${photo?credit(id):`<div class="chips">${b.marks.map(([,tag],i)=>`<button data-do="look:${i}" aria-pressed="${feature===i}">${t(tag)}</button>`).join('')}</div>`}
      <div class="scale">${tool('less','minus',t('缩小|Zoom out'))}<button data-do="fit" title="${t('复位|Reset')}">100%</button>${tool('more','plus',t('放大|Zoom in'))}${tool('fit','reset',t('复位|Reset'))}</div>
    </div>
    ${photo?'':`<p id="glass-note">${icon('zoom',17)}<span></span></p>`}`
}

const bound=(v:number,d:number)=>Math.max(-d,Math.min(d,v))
interface Point {x:number;y:number}
export class Loupe {
  private image:HTMLImageElement
  private frame:HTMLElement
  private id:BreedId
  private aspect:number
  private tx=0
  private ty=0
  private scale=1
  private target?:number
  private width=0
  private height=0
  private observer?:ResizeObserver
  constructor(id:BreedId,photo:boolean,feature?:number) {
    this.id=id
    this.aspect=photo?credits[id].width/credits[id].height:.8
    this.frame=document.querySelector<HTMLElement>('.lightbox')!
    this.image=this.frame.querySelector('img')!
    this.target=feature
    this.measure()
    if(typeof ResizeObserver!=='undefined'){
      this.observer=new ResizeObserver(()=>this.measure())
      this.observer.observe(this.frame)
    }
    this.events()
  }
  leave(){this.observer?.disconnect()}
  private measure(){
    const rect=this.frame.getBoundingClientRect()
    if(rect.width<=0||rect.height<=0)return
    this.width=Math.min(rect.width,rect.height*this.aspect)
    this.height=this.width/this.aspect
    this.image.style.width=this.width+'px'
    this.image.style.height=this.height+'px'
    this.look(this.target)
  }
  look(index?:number){
    this.target=index
    this.tx=this.ty=0
    this.scale=1
    const note=document.querySelector<HTMLElement>('#glass-note span')
    if(note){
      if(index!==undefined){
        const [part,,description]=records[this.id].marks[index]
        const [x,y]=anchor(this.id,index)
        this.scale=part==='eye'||part==='nose'||part==='ear'?3.3:2.4
        this.tx=this.width*this.scale*(.5-x/100)
        this.ty=this.height*this.scale*(.5-y/100)
        note.textContent=t(description)
      }else note.textContent=t('选一处特征看细节，也可以双指或滚轮缩放，拖动移动图像。|Pick a trait for a closer look. Pinch or scroll to zoom, drag to pan.')
      document.querySelectorAll('[data-do^="look:"]').forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)))
    }
    this.draw()
  }
  private draw(){
    this.tx=bound(this.tx,(this.scale-1)*this.width/2)
    this.ty=bound(this.ty,(this.scale-1)*this.height/2)
    this.image.style.transform=`translate(-50%,-50%) translate(${this.tx}px,${this.ty}px) scale(${this.scale})`
    document.querySelector<HTMLElement>('.scale button[data-do="fit"]')!.textContent=Math.round(this.scale*100)+'%'
  }
  zoom(factor:number,point?:Point){
    const next=Math.max(1,Math.min(this.scale*factor,5))
    const rect=this.frame.getBoundingClientRect()
    const x=point?point.x-rect.left-rect.width/2:0
    const y=point?point.y-rect.top-rect.height/2:0
    this.tx=x+(this.tx-x)*next/this.scale
    this.ty=y+(this.ty-y)*next/this.scale
    this.scale=next
    this.draw()
  }
  private events(){
    const pointers=new Map<number,Point>()
    const distance=()=>{
      const [a,b]=pointers.values()
      return Math.hypot(a.x-b.x,a.y-b.y)
    }
    const frame=this.frame
    frame.addEventListener('wheel',e=>{
      e.preventDefault()
      this.zoom(Math.exp(bound(-e.deltaY*.002,.32)),{x:e.clientX,y:e.clientY})
    },{passive:false})
    frame.addEventListener('dblclick',e=>this.zoom(this.scale>1?.1:2.3,{x:e.clientX,y:e.clientY}))
    frame.addEventListener('pointerdown',e=>{
      if(e.button!==0)return
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
      try{frame.setPointerCapture(e.pointerId)}catch{}
    })
    frame.addEventListener('pointermove',e=>{
      const before=pointers.get(e.pointerId)
      if(!before)return
      const d=pointers.size===2?distance():0
      const after={x:e.clientX,y:e.clientY}
      pointers.set(e.pointerId,after)
      if(d>4){
        const [a,b]=pointers.values()
        this.zoom(distance()/d,{x:(a.x+b.x)/2,y:(a.y+b.y)/2})
      }else{
        this.tx+=after.x-before.x
        this.ty+=after.y-before.y
        this.draw()
      }
    })
    for(const ev of ['pointerup','pointercancel','lostpointercapture'] as const)frame.addEventListener(ev,e=>pointers.delete(e.pointerId))
  }
}
