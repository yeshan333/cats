import { marker } from './anchors.ts'
import { ids, number, records, type BreedId, type Part } from './collection.ts'
import { caption, credit, facts, favorite, lang, modes, subtitle, t, thumb, title, tool, type Mode } from './format.ts'
import { icon } from './icons.ts'
import { mini } from './platform.ts'

function fleuron(){
  return `<svg class="fleur" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true"><path d="M16 0C14.6 12.8 12.8 14.6 0 16c12.8 1.4 14.6 3.2 16 16 1.4-12.8 3.2-14.6 16-16C19.2 14.6 17.4 12.8 16 0Z" fill="currentColor"/></svg>`
}
function tile(item:BreedId,selected:boolean,lazy:boolean){
  return `<span class="mini">${thumb(item,lazy)}</span>${caption(item)}${selected?icon('paw',16):''}`
}
export function strip(id:BreedId){
  const virtual=mini&&typeof IntersectionObserver!=='undefined'
  return `<div class="strip-outer">
    ${tool('prev','left',t('上一只|Previous cat'),'circle step',undefined,22)}
    <section class="strip" aria-label="${t('展品轮播|Exhibits')}">${ids.map((item,i)=>{
      const lazy=i>=8&&id!==item
      return `<button data-do="pick:${item}" aria-label="${title(item)}" aria-current="${id===item}" class="slide shade-${i%8}">${virtual&&lazy?'':tile(item,id===item,lazy)}</button>`
    }).join('')}</section>
    ${tool('next','right',t('下一只|Next cat'),'circle step',undefined,22)}
  </div>`
}
// Keep the snap targets and keyboard order stable while recycling offscreen images.
let slides:IntersectionObserver|undefined
export function observeStrip(strip:HTMLElement|null){
  slides?.disconnect()
  if(!mini||!strip||typeof IntersectionObserver==='undefined')return
  slides=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const button=entry.target as HTMLButtonElement
      const id=button.dataset.do!.slice(5) as BreedId
      if(!entry.isIntersecting)button.textContent=''
      else if(!button.firstChild)button.innerHTML=tile(id,button.getAttribute('aria-current')==='true',false)
    }
  },{root:strip,rootMargin:'0px 280px'})
  strip.querySelectorAll('.slide').forEach(button=>slides!.observe(button))
}
export function marks(id:BreedId) {
  return records[id].marks.map(([part,tag],i)=>{
    const {x,y,flip}=marker(id,i,part as Part)
    return `<button class="marker m${i} ${flip?'to-left':'to-right'}" data-do="note:${i}" style="left:${x}%;top:${y}%;--dx:${(x-50)/100}" aria-label="${t(tag)}" aria-pressed="false"><span class="pin"></span><span class="leader"><i></i><span>${t(tag)}${icon('plus',12)}</span></span></button>`
  }).join('')
}
export function specimen(id:BreedId,mode:Mode,labels:boolean) {
  const views=[['art','gallery'],['model','cube'],['photo','camera']] as const
  const alt=title(id)+' · '+t('AI 展览肖像|AI exhibition portrait')
  return `<div class="stage ${mode} ${labels?'':'hide-marks'}">
    <div class="lighting" aria-hidden="true"><div class="sun"></div><div class="orbit"></div>${fleuron()}${fleuron()}${fleuron()}</div>
    <div class="platform">${mode==='model'?
      `<div class="canvas-hit" tabindex="0" role="group" aria-label="${t('3D 猫像，用方向键旋转，加减键缩放，F 看面部，0 复位|3D model. Arrow keys orbit, plus and minus zoom, F for face, 0 resets.')}">
          <img alt="" class="poster" src="assets/portraits/${id}-body.webp">
          <div class="model-marks">${marks(id)}</div>
        </div>`:
      mode==='art'?`<div class="portrait">
        <button data-do="enlarge" title="${t('放大展览肖像|Enlarge portrait')}"><img class="artwork" src="assets/gallery/${id}.webp" alt="${alt}" fetchpriority="high" draggable="false"></button>
        ${marks(id)}
      </div>`:
      `<figure class="real"><button data-do="bigphoto:${id}"><img src="assets/photos/${id}.webp" alt="${title(id)}"></button><figcaption>${credit(id)}</figcaption></figure>`}
    </div>
    ${mode==='model'?`<button class="face-tool" data-do="face" aria-pressed="false" aria-label="${t('面部特写|Face close-up')}">${icon('eye',18)}<span>${t('面部特写|Face close-up')}</span></button>`:''}
    <div class="spec-tools">${mode==='model'?
      tool('spin','rotate',t('自动旋转|Auto-rotate'),'circle',false)+tool('in','plus',t('放大|Zoom in'),'circle')+tool('out','minus',t('缩小|Zoom out'),'circle')+tool('reset','reset',t('复位|Reset'),'circle'):''}
      ${mode==='photo'?'':tool('labels','target',t('特征标注|Feature labels'),'circle',labels)}
      ${tool('enlarge','expand',t('全屏观察|Full view'),'circle')}
    </div>
    <div id="note" hidden></div>
    <div class="modes" role="group" aria-label="${t('展品视图|Exhibit view')}">
      ${views.map(([view,i])=>`<button data-do="mode:${view}" aria-pressed="${mode===view}">${icon(i,17)}${t(modes[view])}</button>`).join('')}
    </div>
    ${mode==='model'?`<small class="hint" role="status">${t('正在准备猫像…|Preparing model…')}</small>`:''}
  </div>`
}
export function note(id:BreedId,i:number){
  const [,tag,desc]=records[id].marks[i]
  return `<div class="note-inner"><div><span>0${i+1} / 03</span><strong>${t(tag)}</strong>${tool('dismiss','close',t('关闭|Close'))}</div>
    <p>${t(desc)}</p><div class="note-nav"><button data-do="detail:${i}">${icon('zoom',16)}${t('放大细看|Look closer')}</button><button data-do="note:${(i+1)%3}">${t('下一处|Next')}${icon('right',16)}</button></div></div>`
}
export function exhibit(id:BreedId,mode:Mode,labels:boolean,saved:boolean){
  const d=records[id]
  const length=title(id).length
  const long=lang==='en'?length>14:length>6
  return `<div class="exhibit">
    <div class="hero">
      <article class="description ${long?'long':''}">
        <div class="ex-id">${icon('paw',19)} <span>${t('馆藏编号|Exhibit')}</span> <b>${number(id)}</b> <i></i> ${ids.length}</div>
        <div class="name" data-letters="${length}"><h1>${title(id)}</h1><div class="latin">${subtitle(id)}</div></div>
        <p class="intro">${t(d.lead)}</p>
        ${facts(id)}
        <div class="actions"><button class="primary" data-do="record">${t('查看品种档案|Breed profile')}${icon('arrow',19)}</button>
          ${favorite(id,saved,'circle')}${tool('copy','share',t('复制展品链接|Copy exhibit link'),'circle')}
        </div>
      </article>
      <div id="display">${specimen(id,mode,labels)}</div>
    </div>
    ${strip(id)}
    <div class="ex-footer"><button data-do="about">${icon('info',14)}${t('展览肖像由 AI 绘制 · 查看资料来源|AI portraits · About and sources')}</button><button data-do="page:catalog">${icon('grid',14)}${t('全部品种|All breeds')} ${icon('right',13)}</button></div>
  </div>`
}
