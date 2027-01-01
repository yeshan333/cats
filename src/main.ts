import { breedOK, familyKeys, ids, langOK, neighbors, partner, themesOf, type BreedId, type Family } from './collection.ts'
import { exhibit, note, observeStrip, specimen } from './exhibit.ts'
import { esc, favorite, lang, modalHeader, modes, native, pages, record, setLang, t, title, topbar, type Mode,type Page } from './format.ts'
import { icon } from './icons.ts'
import { Loupe,reader } from './loupe.ts'
import { canonical, choose, crops, loadSaved, query, readRoute, route, type Crop } from './navigation.ts'
import { about, atlas, batch, catalog, compare, emptyFilters, lookup, menu, newQuiz, picker, quiz, results } from './pages.ts'
import type { Viewer } from './viewer.ts'
import { mini, storage, share, onStorageError } from './platform.ts'

const one=<T extends HTMLElement=HTMLElement>(selector:string)=>document.querySelector<T>(selector)!
const all=(selector:string)=>Array.from(document.querySelectorAll<HTMLElement>(selector))
const root=document.documentElement
const main=one('#main'),bar=one('#bar'),app=one('#app')
const modal=one<HTMLDialogElement>('#modal'),notice=one('#notice')
const locale=storage.get('lang')
const initial=langOK(locale)?locale:'zh-CN'
let state=native?{...route(),mode:'model' as Mode,lang:initial}:readRoute(location.href,initial)
const saved=loadSaved(storage.get('saved'))
let labels=storage.get('labels')!=='0'
// A close-up opens with no lines across the face. Keep its optional pins
// independent from the visitor's saved preference for whole-body exhibits.
let portraitLabels=false
const portrait=()=>state.page==='home'&&state.mode==='model'&&state.face
const visibleLabels=()=>portrait()?portraitLabels:labels
function applyLabels(){
  one('.stage')?.classList.toggle('hide-marks',!visibleLabels())
  one('[data-do="labels"]')?.setAttribute('aria-pressed',String(visibleLabels()))
}
function showLabels(on:boolean){
  if(portrait())portraitLabels=on
  else{
    labels=on
    storage.put('labels',on?'1':'0')
  }
  applyLabels()
  if(!on)setNote()
}
let filters=emptyFilters()
let limit=batch
let game=newQuiz()
let viewer:Viewer|undefined
let loupe:Loupe|undefined
let dialog=''
let backProfile=false
let purpose='open'
let excluded:BreedId|undefined
let timer=0
let feature=-1
let full=false
let mountId=0
if(native)root.classList.add('desktop')

function announce(text:string){
  clearTimeout(timer)
  const container=modal.open?modal:app
  if(notice.parentElement!==container)container.appendChild(notice)
  notice.textContent=text
  notice.classList.add('show')
  timer=window.setTimeout(()=>notice.classList.remove('show'),2350)
}
function sync(push=false){
  const suffix=t('猫咪品种博物馆|Felis Museum')
  const name=state.page==='home'?title(state.id):state.page==='compare'?title(state.id)+' × '+title(state.other):t(pages[state.page])
  document.title=name+' · '+suffix
  if(!native&&!mini){
    const url=query(state)
    if(location.search!==url||location.hash)try{
      if(push)history.pushState(null,'',url)
      else history.replaceState(null,'',url)
    }catch{}
  }
}
function hideModal(){
  loupe?.leave()
  loupe=undefined
  if(modal.contains(notice))app.appendChild(notice)
  if(modal.open)modal.close()
  root.classList.remove('modal-open')
  modal.innerHTML=''
  dialog=''
  backProfile=false
}
function show(kind:string,content:string){
  hideModal()
  dialog=kind
  modal.className=kind
  modal.innerHTML=content
  modal.showModal()
  root.classList.add('modal-open')
  modal.querySelector<HTMLElement>('.scroll-dialog')?.scrollTo?.(0,0)
  if(kind==='picker')one('input#keyword').focus()
  else if(kind==='loupe')one('.lightbox').focus()
}
function close(){
  const restore=backProfile
  hideModal()
  if(restore){
    showProfile()
    return
  }
  if(state.detail){
    state.detail=false
    sync()
  }
}
function showProfile(){
  state.detail=true
  show('profile',record(state.id,saved.has(state.id)))
  sync()
}
function enlarge(id:BreedId,photo:boolean,index?:number){
  const restore=dialog==='profile'
  show('loupe',reader(id,photo,index))
  backProfile=restore
  loupe=new Loupe(id,photo,index)
}
async function copy(url:string){
  try{
    await share(url)
    if(!mini)announce(t('链接已复制|Link copied'))
  }catch{
    if(mini)return announce(t('当前无法分享，请在全屏模式下稍后再试|Sharing unavailable. Try again in full screen.'))
    if(state.detail){state.detail=false;sync()}
    show('small',modalHeader(t('复制链接|Copy link'))+`<div class="scroll-dialog"><input readonly id="address" value="${esc(url)}" aria-label="URL"></div>`)
    const field=one<HTMLInputElement>('#address')
    field.focus()
    field.select()
  }
}
function setNote(i=-1){
  const box=one('#note')
  if(!box)return
  feature=i
  box.hidden=i<0
  box.innerHTML=i<0?'':note(state.id,i)
  all('.marker').forEach((m,k)=>m.setAttribute('aria-pressed',String(i===k)))
}
function unavailable(error:unknown){
  console.warn('3D',error)
  viewer?.leave()
  const hint=one('.hint')
  if(!hint)return
  hint.textContent=t('设备未能开启 3D，当前为静态猫像。|3D unavailable. Showing the still sculpture.')
  one('.canvas-hit').classList.add('failed')
  all('.model .spec-tools button:not([data-do="enlarge"]),.model-marks,.face-tool').forEach(el=>el.hidden=true)
}
async function activate(){
  const token=++mountId
  feature=-1
  viewer?.leave()
  if(state.page!=='home'||state.mode!=='model')return
  try{
    const {Viewer}=await import('./viewer.ts')
    if(token!==mountId)return
    viewer??=new Viewer(one<HTMLCanvasElement>('#world'),unavailable,on=>{
      if(on===state.face||state.mode!=='model'||state.page!=='home')return
      state.face=on
      applyLabels()
      sync()
    })
    await viewer.mount(state.id,one('.stage'),state.face)
  }catch(error){if(token===mountId)unavailable(error)}
}
function keepInView(previous=0){
  const strip=one('.strip')
  if(!strip)return
  const active=strip.querySelector<HTMLElement>('[aria-current=true]')!
  strip.scrollLeft=previous
  const adjust=()=>{
    if(!strip.isConnected)return
    const edge=strip.getBoundingClientRect()
    const rect=active.getBoundingClientRect()
    if(rect.left<edge.left+1||rect.right>edge.right-1){
      strip.scrollLeft+=rect.left-edge.left-(edge.width-rect.width)/2
    }
  }
  if(native)setTimeout(adjust,110)
  else adjust()
}
function setFull(open:boolean){
  full=open
  root.classList.toggle('expanded',open)
  const btn=one('.model [data-do="enlarge"]')
  if(btn){
    const text=t(open?'退出全屏|Exit full view':'全屏观察|Full view')
    btn.title=text
    btn.setAttribute('aria-label',text)
    btn.innerHTML=icon(open?'shrink':'expand')
  }
  if(open)one('.canvas-hit')?.focus({preventScroll:true})
  viewer?.resize()
}
function draw(preserve=false,change=true){
  const strip=preserve?one('.strip')?.scrollLeft:0
  hideModal()
  if(full)setFull(false)
  setLang(state.lang)
  root.lang=lang
  bar.innerHTML=topbar(state.page,saved.size)
  const {page,id,mode,other,theme,detail}=state
  switch(page){
    case 'home':main.innerHTML=exhibit(id,mode,visibleLabels(),saved.has(id));keepInView(strip);break
    case 'catalog':limit=batch;main.innerHTML=catalog(filters,saved);break
    case 'map':main.innerHTML=atlas(id,theme);break
    case 'compare':main.innerHTML=compare(id,other,state.crop);break
    case 'quiz':main.innerHTML=quiz(game);break
  }
  if(mini)observeStrip(document.querySelector('.strip'))
  if(!preserve)window.scrollTo?.(0,0)
  void activate()
  if(change)sync(!preserve)
  else{
    const heading=one('main h1')
    if(heading)document.title=heading.textContent+' · '+t('猫咪品种博物馆|Felis Museum')
  }
  if(detail)showProfile()
}
function visit(page:Page,id?:BreedId,mode?:Mode,detail=false){
  if(id)choose(state,id)
  if(mode)state.mode=mode
  state.face=false
  state.page=page
  state.detail=detail&&page==='home'
  draw()
}
function pick(id:BreedId){
  const active=document.activeElement as HTMLElement
  const action=active?.dataset?.do||''
  choose(state,id)
  state.detail=false
  draw(true)
  const focus=action.startsWith('pick:')?'pick:'+id:action
  if(focus)one(`[data-do="${focus}"]`)?.focus({preventScroll:true})
  if(!native&&window.scrollY>105)window.scrollTo(0,0)
}
function browse(step:number){
  pick(ids[(ids.indexOf(state.id)+step+ids.length)%ids.length])
}
function changeMode(mode:Mode){
  if(state.mode===mode)return
  if(full)setFull(false)
  state.mode=mode
  state.face=false
  one('#display').innerHTML=specimen(state.id,mode,labels)
  void activate()
  sync()
}
function save(id:BreedId){
  if(saved.has(id))saved.delete(id)
  else saved.add(id)
  const ok=storage.put('saved',JSON.stringify([...saved]))
  if(state.page==='catalog')main.innerHTML=catalog(filters,saved,limit)
  else{
    all(`[data-do="save:${id}"]`).forEach(el=>{
      const holder=document.createElement('div')
      holder.innerHTML=favorite(id,saved.has(id),el.classList.contains('circle')?'circle':'')
      el.replaceWith(holder.firstElementChild!)
    })
  }
  bar.innerHTML=topbar(state.page,saved.size)
  announce(ok?t(saved.has(id)?'已加入收藏|Added to favourites':'已取消收藏|Removed from favourites'):t('收藏仅保留到本次浏览结束|Saved for this session only'))
}
function openSearch(command='open',skip?:BreedId){
  purpose=command
  excluded=skip
  show('picker',picker(command,skip))
}
function theme(value:Family){
  if(!familyKeys.includes(value))return
  if(!themesOf(state.id).includes(value))choose(state,neighbors(state.id,value)[0])
  state.theme=value
  state.detail=false
  const inMap=state.page==='map'
  state.page='map'
  draw(inMap)
}
function perform(action:string){
  const [cmd,v]=action.split(':')
  const i=Number(v),{id,mode,page}=state
  switch(cmd){
    case 'skip':main.focus();break
    case 'close':close();break
    case 'home':visit('home',ids[0],'art');break
    case 'page':
      if(!Object.hasOwn(pages,v))return
      if(v==='catalog')filters=emptyFilters()
      visit(v as Page)
      break
    case 'search':openSearch();break
    case 'catalog-more':
      limit=i
      one('#matches').innerHTML=results(filters,saved,limit)
      break
    case 'lookup-more':
      one('#lookup').innerHTML=lookup(one<HTMLInputElement>('#keyword').value,purpose,excluded,i)
      break
    case 'menu':case 'languages':show('small',menu(page,cmd==='languages'));break
    case 'lang':
      if(langOK(v)){
        state.lang=v
        storage.put('lang',v)
        draw(true)
      }
      break
    case 'copy':void copy(mini?'':canonical(state));break
    case 'favorites':filters={...emptyFilters(),saved:true};visit('catalog');break
    case 'only':filters.saved=!filters.saved;draw(true);break
    case 'clear':filters=emptyFilters();draw(true);break
    case 'about':show('small',about());break
    case 'prev':case 'next':browse(cmd==='prev'?-1:1);break
    case 'record':showProfile();break
    case 'mode':if(Object.hasOwn(modes,v))changeMode(v as Mode);break
    case 'note':setNote(feature===i?-1:i);break
    case 'dismiss':setNote();break
    case 'learn':
      close()
      if(mode==='photo')changeMode('art')
      if(!visibleLabels())showLabels(true)
      setNote(i)
      if(!native)one('.stage').scrollIntoView({block:'nearest'})
      break
    case 'detail':
      if(mode==='model'&&viewer?.active){setNote();viewer.inspect(i)}
      else enlarge(id,false,i)
      break
    case 'labels':showLabels(!visibleLabels());break
    case 'enlarge':
      if(mode==='model')setFull(!full)
      else enlarge(id,mode==='photo')
      break
    case 'in':case 'out':viewer?.zoomBy(cmd==='in'?1.23:1/1.23);break
    case 'face':setNote();viewer?.face();break
    case 'spin':viewer?.spin();break
    case 'reset':viewer?.reset();setNote();break
    case 'less':case 'more':loupe?.zoom(cmd==='more'?1.3:1/1.3);break
    case 'fit':loupe?.look();break
    case 'look':loupe?.look(i);break
    case 'theme':theme(v as Family);break
    case 'replace':openSearch(i===0?'first':'second',i===0?state.other:id);break
    case 'crop':
      if(Object.hasOwn(crops,v)){
        state.crop=v as Crop
        one('.compare').dataset.crop=v
        all('.crops button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.do===action)))
        sync()
      }
      break
    case 'swap':[state.id,state.other]=[state.other,state.id];state.theme=themesOf(state.id)[0];draw(true);break
    case 'again':game=newQuiz();draw();break
    case 'continue':if(game.answers.length===game.index+1){game.index++;draw()};break
    default:
      if(!breedOK(v))return
      switch(cmd){
        case 'open':visit('home',v,'art');break
        case 'profile':visit('home',v,'art',true);break
        case 'pick':pick(v);break
        case 'save':save(v);break
        case 'bigphoto':case 'portrait':enlarge(v,cmd==='bigphoto');break
        case 'focus':choose(state,v);draw(true);break
        case 'model':visit('home',v,'model');break
        case 'pair':state.other=partner(v);visit('compare');break
        case 'first':state.id=v;state.theme=themesOf(v)[0];draw(true);break
        case 'second':state.other=v;draw(true);break
        case 'answer':
          if(game.answers.length!==game.index||!game.items[game.index]?.options.includes(v))return
          game.answers.push(v)
          draw(true)
          one('.answer')?.scrollIntoView?.({block:'nearest'})
          break
      }
  }
}

document.addEventListener('click',event=>{
  const target=event.target as Element
  if(target===modal){
    const rect=modal.getBoundingClientRect()
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)close()
    return
  }
  const button=target?.closest?.<HTMLButtonElement>('button')
  if(!button||button.disabled)return
  if(button.dataset.url)void copy(button.dataset.url)
  else if(button.dataset.do)perform(button.dataset.do)
})
modal.addEventListener('cancel',e=>{e.preventDefault();close()})
document.addEventListener('input',event=>{
  const target=event.target as HTMLInputElement
  if(target.id==='keyword')one('#lookup').innerHTML=lookup(target.value,purpose,excluded)
  if(target.id==='filter'){
    limit=batch
    filters.q=target.value
    one('#matches').innerHTML=results(filters,saved)
  }
})
document.addEventListener('change',event=>{
  const target=event.target as HTMLSelectElement
  const key=target.dataset.filter
  if(key==='coat'||key==='origin'||key==='size'){
    limit=batch
    filters[key]=target.value
    one('#matches').innerHTML=results(filters,saved)
  }
})
window.addEventListener('keydown',e=>{
  if(e.isComposing)return
  if((e.metaKey||e.ctrlKey)&&e.key?.toLowerCase()==='k'&&!modal.open){
    e.preventDefault()
    openSearch()
    return
  }
  if(e.metaKey||e.ctrlKey||e.altKey)return
  if(modal.open){
    if(dialog==='picker'){
      const choices=all('#lookup button'),idx=choices.indexOf(document.activeElement as HTMLElement)
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){
        e.preventDefault()
        const n=idx+(e.key==='ArrowDown'?1:-1)
        if(n<0)one('#keyword').focus()
        else choices[n]?.focus()
      }else if(e.key==='Enter'&&document.activeElement===one('#keyword'))choices[0]?.click()
    }
    if(loupe&&['+','=','-','0'].includes(e.key))perform(e.key==='0'?'fit':e.key==='-'?'less':'more')
    return
  }
  if(state.page!=='home')return
  if(e.key==='Escape'){
    if(feature>=0)setNote()
    else if(full)setFull(false)
  }else if(viewer?.active&&(full||document.activeElement===one('.canvas-hit'))&&viewer.key(e.key))e.preventDefault()
  else if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault()
    browse(e.key==='ArrowLeft'?-1:1)
  }
})
window.addEventListener('scroll',()=>{if(viewer?.active)viewer.resize()},{passive:true})
if(!native&&!mini)window.addEventListener('popstate',()=>{
  state=readRoute(location.href,lang)
  draw(false,false)
})
draw(false,false)
onStorageError(message=>announce(t(message)))
