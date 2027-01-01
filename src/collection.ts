import first from '../data/breeds-01-08.json' with {type:'json'}
import second from '../data/breeds-09-16.json' with {type:'json'}
import third from '../data/breeds-17-24.json' with {type:'json'}
import fourth from '../data/breeds-25-32.json' with {type:'json'}
import fifth from '../data/breeds-33-40.json' with {type:'json'}
import last from '../data/breeds-41-48.json' with {type:'json'}
import credits from '../data/credits.json' with {type:'json'}
import localeData from '../data/locale.json' with {type:'json'}
import { ids, type BreedId } from './coats.ts'

export { ids, credits, type BreedId }
export const publicURL = 'https://felis-museum.surge.sh/'
export const repoURL = 'https://github.com/yeshan333/cats'
export const records = {...first,...second,...third,...fourth,...fifth,...last}
export type Language = 'zh-CN'|'zh-TW'|'en'
export const languages: Record<Language,string> = {'zh-CN':'简体中文','zh-TW':'繁體中文',en:'English'}
export const coats = {short:'短毛|Short',semi:'半长毛|Semi-long',long:'长毛|Long',both:'长毛或短毛|Long or short',bare:'近无毛|Nearly hairless'}
export const sizes = {small:'小型|Small',medium:'中型|Medium',mediumLarge:'中大型|Medium–large',large:'大型|Large'}
export const parts = {ear:'耳朵|Ears',eye:'眼睛|Eyes',nose:'口鼻|Muzzle',chest:'胸颈|Chest',paw:'四肢|Legs',flank:'被毛|Coat',tail:'尾巴|Tail'}
export type Part = keyof typeof parts
export type Hair = keyof typeof coats
export type Size = keyof typeof sizes
export type Entry = (typeof records)[BreedId]
export const hair = (id: BreedId)=>coats[records[id].coat as Hair]
export const size = (id: BreedId)=>sizes[records[id].build as Size]
export const partner = (id: BreedId)=>records[id].similar as BreedId
export const number = (id: BreedId)=>String(ids.indexOf(id)+1).padStart(2,'0')
export const langOK=(value:string | undefined | null):value is Language=>Boolean(value&&Object.hasOwn(languages,value))
export const breedOK=(value:string | undefined | null):value is BreedId=>Boolean(value&&Object.hasOwn(records,value))
export const tr=(value:string)=>Object.hasOwn(localeData.tw,value)?(localeData.tw as Record<string,string>)[value]:value
export function translate(pair:string,lang:Language) {
  const [cn,en]=pair.split('|')
  return lang==='en'?en??cn:lang==='zh-TW'?tr(cn):cn
}
export const shortNames:Partial<Record<BreedId,string>>={
  'british-shorthair':'英国短毛猫','colorpoint-shorthair':'重点色短毛猫'
}
export const environments = [...new Set(ids.map(id=>records[id].origin))]

export function references(id: BreedId) {
  const name=records[id].name.split('|')[1]
  const sources: {label:string;url:string}[]=[]
  if(['toyger','snowshoe','british-longhair','thai'].includes(id)) {
    sources.push({label:'TICA · '+name,url:'https://tica.org/breed/'+id+'/'})
  }else if(id==='li-hua'){
    sources.push({label:'CFA · Board minutes, 2010 · pp. 96 ff.',url:'https://cfa.org/wp-content/uploads/2024/06/20100206-transcript.pdf#page=96'},
      {label:'维基百科 · 狸花猫',url:'https://zh.wikipedia.org/wiki/%E7%8B%B8%E8%8A%B1%E7%8C%AB'})
  }else{
    const slug=['maine-coon','norwegian-forest'].includes(id)?id+'-cat':id
    sources.push({label:'CFA · '+(id==='oriental'?'Oriental':id==='exotic'?'Exotic':name),url:'https://cfa.org/breed/'+slug+'/'})
  }
  if(id==='scottish-fold')sources.push({label:'UC Davis · Scottish Fold',url:'https://vgl.vetmed.ucdavis.edu/test/scottish-fold'})
  if(id==='manx')sources.push({label:'GCCF · Manx',url:'https://www.gccfcats.org/getting-a-cat/choosing/cat-breeds/manx/'})
  if(id==='persian'||id==='exotic')sources.push({label:'Cats Protection · Flat-faced cats',url:'https://www.cats.org.uk/extreme-traits/brachycephalic-cats'})
  return sources
}

// These are museum viewing themes. They describe the examples on display,
// not a genealogical classification or an exhaustive list of accepted colours.
export const families = {
  points:'重点色|Point colour',blue:'蓝灰被毛|Blue coats',ruff:'长毛围脖|Long ruffs',
  spotted:'斑点|Spotted',tabby:'虎斑条纹|Tabby stripes',wave:'卷曲被毛|Waves and curls',
  white:'白色与双色|White and bicolour',silk:'缎面短毛|Sleek coats',ticking:'毛尖分色|Tipping and ticking',
  unusual:'特别的耳尾|Ears and tails',sparse:'稀疏被毛|Sparse coats',
}
export type Family=keyof typeof families
const themes:Record<Family,BreedId[]>={
  points:['ragdoll','siamese','birman','balinese','tonkinese','snowshoe','thai','colorpoint-shorthair'],
  blue:['british-shorthair','russian-blue','chartreux','korat'],
  ruff:['ragdoll','maine-coon','persian','norwegian-forest','birman','ragamuffin','siberian','turkish-angora','somali','british-longhair'],
  spotted:['bengal','egyptian-mau','ocicat'],
  tabby:['american-shorthair','li-hua','maine-coon','norwegian-forest','siberian','american-bobtail','toyger','scottish-fold'],
  wave:['devon-rex','selkirk-rex','laperm','cornish-rex','american-wirehair'],
  white:['turkish-angora','exotic','japanese-bobtail','turkish-van','ragdoll','khao-manee','snowshoe','ragamuffin','persian'],
  silk:['bombay','burmese','havana-brown','oriental','siamese','tonkinese','thai','colorpoint-shorthair'],
  ticking:['abyssinian','somali','singapura','burmilla','british-longhair'],
  unusual:['japanese-bobtail','american-curl','scottish-fold','manx','american-bobtail','maine-coon'],
  sparse:['sphynx','lykoi'],
}
export const familyKeys=Object.keys(families) as Family[]
export const themesOf=(id:BreedId)=>familyKeys.filter(key=>themes[key].includes(id))
export const neighbors=(id:BreedId,key:Family)=>themes[key].filter(k=>k!==id)

const normalize=(q:string)=>q.toLowerCase().replace(/[\s\-_.·]+/g,'')
const index = ids.map(id=>{
  const {name,aliases,origin,marks,lead,mood}=records[id]
  const fields=[id,...name.split('|'),tr(name.split('|')[0]),...aliases.split(' '),...tr(aliases).split(' ')]
  const words=[...fields,localeData.phonetic[id],...[origin,hair(id),size(id),mood,lead,
    ...marks.map(x=>x[1]),...themesOf(id).map(key=>families[key])].reduce<string[]>((out,pair)=>out.concat(pair.split('|'),tr(pair.split('|')[0])),[])]
  return {id, fields:fields.map(normalize), full:words.map(normalize).join(' ')}
})
export function search(query:string,pool:BreedId[]=ids) {
  const q=query.trim()
  if(!q)return pool
  const parts=q.split(/\s+/).map(normalize).filter(Boolean)
  const term=normalize(q)
  return index.filter(row=>pool.includes(row.id)&&parts.every(s=>row.full.includes(s)))
    .map(row=>({id:row.id,rank:row.fields.includes(term)?0:row.fields.some(s=>s.startsWith(term))?1:row.fields.some(s=>s.includes(term))?2:3}))
    .sort((a,b)=>a.rank-b.rank).map(r=>r.id)
}
export function resolveBreed(value:string) {
  const key=normalize(value)
  return key ? index.find(row=>row.fields.includes(key))?.id : undefined
}
export interface Filters { q:string; coat:string; origin:string; size:string; saved:boolean }
export function filterBreeds(f:Filters,saved:Set<BreedId>) {
  return search(f.q,ids.filter(id=>{
    const d=records[id]
    const coatMatch=!f.coat || d.coat===f.coat ||
      d.coat==='both'&&['short','long'].includes(f.coat)
    return coatMatch&&(!f.origin||d.origin===f.origin)&&(!f.size||d.build===f.size)&&(!f.saved||saved.has(id))
  }))
}
