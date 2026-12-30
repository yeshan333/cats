import { publicURL, breedOK, langOK, resolveBreed, partner, ids, themesOf, type BreedId, type Language, type Family } from './collection.ts'
import { modes,pages, type Page,type Mode } from './format.ts'

export const crops={full:'全身|Full body',face:'脸部|Face',fur:'被毛|Coat'}
export type Crop=keyof typeof crops
export interface Route {
  id:BreedId
  mode:Mode
  lang:Language
  page:Page
  other:BreedId
  crop:Crop
  face:boolean
  theme:Family
  detail:boolean
}
export function route(id:BreedId='ragdoll'):Route {
  return {id,mode:'art',page:'home',lang:'zh-CN',other:partner(id),crop:'full',face:false,theme:themesOf(id)[0],detail:false}
}
export function readRoute(input:string,language:Language='zh-CN'){
  const url=new URL(input,publicURL)
  const p=url.searchParams
  let hash=''
  try { hash=decodeURIComponent(url.hash.slice(1)) }catch{}
  const id=resolveBreed(hash)||resolveBreed(p.get('cat')||'')||ids[0]
  const state=route(id)
  const page=p.get('view')||'',mode=p.get('mode')||'',lang=p.get('lang')
  if(Object.hasOwn(pages,page))state.page=page as Page
  if(Object.hasOwn(modes,mode))state.mode=mode as Mode
  const compare=p.get('with'),theme=p.get('theme')
  if(breedOK(compare)&&compare!==id)state.other=compare
  const crop=p.get('focus')
  if(state.page==='compare'&&crop&&Object.hasOwn(crops,crop))state.crop=crop as Crop
  state.face=state.page==='home'&&state.mode==='model'&&crop==='face'
  if(themesOf(id).includes(theme as Family))state.theme=theme as Family
  state.lang=langOK(lang)?lang:language
  state.detail=state.page==='home'&&p.get('profile')==='1'
  return state
}
export function query(state:Route) {
  const params=['cat='+state.id]
  if(state.page!=='home')params.push('view='+state.page)
  if(state.page==='home'&&state.mode!=='art')params.push('mode='+state.mode)
  if(state.page==='home'&&state.mode==='model'&&state.face)params.push('focus=face')
  if(state.page==='compare')params.push('with='+state.other)
  if(state.page==='compare'&&state.crop!=='full')params.push('focus='+state.crop)
  if(state.page==='map')params.push('theme='+state.theme)
  if(state.detail)params.push('profile=1')
  if(state.lang!=='zh-CN')params.push('lang='+state.lang)
  return '?'+params.join('&')
}
export const canonical=(state:Route)=>publicURL+query(state)

export function choose(state:Route,id:BreedId) {
  state.id=id
  state.other=partner(id)
  if(!themesOf(id).includes(state.theme))state.theme=themesOf(id)[0]
}
export function loadSaved(value:string|null) {
  try{
    const stored=JSON.parse(value||'[]')
    if(Array.isArray(stored))return new Set<BreedId>(stored.filter(breedOK))
  }catch{}
  return new Set<BreedId>()
}

export function shuffle<T>(items:T[],random=Math.random) {
  const out=[...items]
  for(let i=out.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1))
    ;[out[i],out[j]]=[out[j],out[i]]
  }
  return out
}

export function questions(random=Math.random) {
  return shuffle(ids,random).slice(0,5).map(id=>{
    const groups=themesOf(id)
    const others=shuffle(ids.filter(other=>!themesOf(other).some(k=>groups.includes(k))&&other!==partner(id)),random).slice(0,3)
    return {id,options:shuffle([id,...others],random)}
  })
}
