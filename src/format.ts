import { translate, type Language,type BreedId, records, number, hair, size, credits, repoURL, references, families, themesOf } from './collection.ts'
import { icon,logo,type Icon } from './icons.ts'
import { canShare, mini } from './platform.ts'
declare const __FELIS_WEB__:boolean
declare const __FELIS_MINI__:boolean
export const native=typeof __FELIS_WEB__==='undefined'
export const pages={home:'展厅漫游|Exhibit',catalog:'品种图鉴|Breeds',map:'特征图谱|Atlas',compare:'双猫对比|Compare',quiz:'识猫测验|Quiz'}
export type Page=keyof typeof pages
export const modes={art:'肖像|Portrait',model:'3D 猫像|3D model',photo:'实拍|Photo'}
export type Mode=keyof typeof modes
export let lang:Language='zh-CN'
export const setLang=(v:Language)=>{lang=v}
export function t(pair:string){return translate(pair,lang)}
export function title(id:BreedId){return t(records[id].name)}
export function subtitle(id:BreedId){return records[id].name.split('|')[lang==='en'?0:1]}
export const esc=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')
export function tool(action:string,name:Icon,label:string,style='',active?:boolean,dim=20) {
  if(action==='copy'&&mini){
    if(!canShare())return ''
    label=t('分享小工具|Share museum')
  }
  return `<button type="button" data-do="${action}" title="${esc(label)}" aria-label="${esc(label)}" class="tool ${style}" ${active===undefined?'':'aria-pressed="'+active+'"'}>${icon(name,dim,name==='heart'&&active)}</button>`
}
export function favorite(id:BreedId,on:boolean,style='') {
  return tool('save:'+id,'heart',on?t('取消收藏|Remove from favourites'):t('加入收藏|Add to favourites'),style,on,21)
}
export function thumb(id:BreedId,lazy=true) {
  return `<img class="thumb" alt="" src="assets/gallery/${id}-sm.webp" ${lazy?'loading="lazy"':''} width="160" height="200" draggable="false">`
}
export const caption=(id:BreedId)=>`<span class="thumb-title">${title(id)}</span>`
export function external(url:string,text:string) {
  if(typeof __FELIS_MINI__!=='undefined'&&__FELIS_MINI__)return `<span class="source">${esc(text)}</span>`
  const content=esc(text)+icon(native?'share':'external',14)
  return native?`<button class="source" data-url="${esc(url)}">${content}</button>`:
    `<a class="source" target="_blank" rel="noopener noreferrer" href="${esc(url)}">${content}</a>`
}
export function credit(id:BreedId) {
  const c=credits[id]
  return `<small class="credit">${external(c.source,c.author)} · ${external(c.terms,c.license)} · Wikimedia Commons</small>`
}
export function facts(id:BreedId){
  return `<dl class="facts">${([
    ['pin','来源地|Origin',records[id].origin],
    ['feather','毛长|Coat',hair(id)],
    ['ruler','体型|Size',size(id)]
  ] as const).map(([i,key,v])=>`<div>${icon(i,23)}<dt>${t(key)}</dt><dd>${t(v)}</dd></div>`).join('')}</dl>`
}
export function topbar(page:Page,count:number) {
  return `<button class="skip" data-do="skip">${t('跳到正文|Skip to content')}</button><div class="bar-wrap">
    <button class="brand" data-do="home" aria-label="${t('猫咪品种博物馆首页|Felis Museum home')}">${logo}
      <span><b>${t('猫咪博物馆|Felis Museum')}</b><small>${lang==='en'?'CAT BREED COLLECTION':'FELIS MUSEUM'}</small></span>
    </button>
    <nav aria-label="${t('主导航|Main navigation')}">${(Object.keys(pages) as Page[]).map(key=>`<button data-do="page:${key}" ${page===key?'aria-current="page"':''}>${t(pages[key])}</button>`).join('')}</nav>
    <div class="right-tools">
      <button class="search-toggle" data-do="search" aria-label="${t('搜索品种|Search breeds')}">${icon('search',18)}<span>${t('搜索品种|Search')}</span><kbd>⌘ K</kbd></button>
      <button class="tool favorites" data-do="favorites" title="${t('我的收藏|Favourites')}" aria-label="${t('我的收藏|Favourites')} ${count}">${icon('heart',21)}${count?'<small>'+count+'</small>':''}</button>
      ${tool('languages','globe',t('切换语言|Language'),'language')}
      ${tool('menu','menu',t('菜单|Menu'),'menu')}
    </div></div>`
}
export const cardTitle=(en:string,heading:string,action='')=>`<div class="section-head"><div><span class="kicker">${en}</span><h1>${heading}</h1></div>${action}</div>`
export const modalHeader=(heading:string,kicker='',extras='')=>`<div class="modal-head"><div>${kicker?`<span class="kicker">${kicker}</span>`:''}<h2 id="dialog-title">${heading}</h2></div>${extras}${tool('close','close',t('关闭|Close'),'circle')}</div>`
export const footer=()=>`<footer><button data-do="about">${icon('info',16)} ${t('关于本馆与资料来源|About and sources')}</button> <span>FELIS MUSEUM</span> ${external(repoURL,'GitHub')}</footer>`
export function record(id:BreedId,on:boolean){
  const b=records[id]
  return `${modalHeader(title(id),'Nº '+number(id)+'　'+subtitle(id),'<div class="inline-tools">'+favorite(id,on)+tool('copy','share',t('复制档案链接|Copy link'))+'</div>')}
   <div class="scroll-dialog">
    <div class="record-grid"><div class="photo-block">
    <button data-do="bigphoto:${id}" aria-label="${t('放大实拍|Enlarge photograph')}"><img alt="${title(id)}" src="assets/photos/${id}.webp"><span>${icon('zoom')}</span></button>${credit(id)}</div>
    <div class="record-copy">${facts(id)}
    <p>${t(b.lead)}</p><h3>${t('品种故事|Origins')}</h3><p>${t(b.story)}</p>
    <div class="chips">${themesOf(id).map(key=>`<button data-do="theme:${key}">${t(families[key])}${icon('external',13)}</button>`).join('')}</div></div></div>
    <h3>${t('观察笔记|Field notes')}</h3>
    <div class="field-notes">${b.marks.map(([,key,note],i)=>`<button data-do="learn:${i}"><strong><i>0${i+1}</i>${t(key)}${icon('external',15)}</strong><span>${t(note)}</span></button>`).join('')}</div>
    <div class="keeping"><h3>${t('相处与照护|Living together')}</h3><b>${t(b.mood)}</b><p>${t(b.care)}</p></div>
    <div class="sources"><h3>${t('资料出处|References')}</h3>${references(id).map(({url,label})=>external(url,label)).join('')}
      <p class="fine">${t('来源地为历史来源或现代培育地。性情因个体而异，外观不能证明血统。|Origin indicates a place of association or development. Temperament varies. Appearance alone does not establish pedigree.')}</p>
    </div>
    <div class="actions"><button class="primary" data-do="pair:${id}">${icon('compare')}${t('对比|Compare')} · ${title(b.similar as BreedId)}</button>
    <button class="secondary" data-do="model:${id}">${icon('cube')}${t('看立体猫像|Explore in 3D')}</button></div>
    </div>`
}
