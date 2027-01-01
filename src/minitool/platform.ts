import { breedOK, langOK } from '../collection.ts'

type Rect={width:number;height:number;bottom:number}
type Layout={
  windowHeight:number
  safeArea?:{top:number;bottom:number}
  menuButtons?:Partial<Record<'capsule'|'back'|'me'|'share',Rect|null>>
}
type Launch={miniToolEnv?:{buildVersion?:number|string;windowInfo?:Layout}}
type Bridge={
  getLaunchOptions?():Promise<Launch>
  getWindowInfo?():Promise<Layout>
  getStorage?(options:{key:string}):Promise<{data:string|null}>
  setStorage?(options:{key:string;data:string}):Promise<{errMsg:string}>
  share?(options:{type:'card'}):Promise<unknown>
}
declare global {
  interface Window { xhs?:{launchOptions?:Launch;miniTool?:Bridge} }
}

export const mini=true
let version=0
const api=()=>window.xhs?.miniTool
const values=new Map<string,string>()
const writable=new Set<string>()
const writes=new Map<string,Promise<void>>()
let readFailed=false
let notify=(message:string)=>{void message}
const sessionOnly='更改仅在本次浏览有效|Changes are for this visit only'

function bounded<T>(job:Promise<T>,ms=1200){
  return new Promise<T>((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Bridge timeout')),ms)
    job.then(value=>{clearTimeout(timer);resolve(value)},error=>{clearTimeout(timer);reject(error)})
  })
}

function layout(info?:Layout){
  if(!info)return
  const buttons=info.menuButtons
  let top=info.safeArea?.top||0
  for(const rect of [buttons?.capsule,buttons?.back,buttons?.me,buttons?.share]){
    if(rect&&rect.width>0&&rect.height>0)top=Math.max(top,rect.bottom)
  }
  const style=document.documentElement.style
  style.setProperty('--host-top',top+'px')
  if(info.safeArea)style.setProperty('--host-bottom',Math.max(0,info.windowHeight-info.safeArea.bottom)+'px')
}

let generation=0
async function measure(){
  const token=++generation
  const host=api()
  if(version<9490||typeof host?.getWindowInfo!=='function')return
  try{
    const info=await bounded(host.getWindowInfo())
    if(token===generation)layout(info)
  }catch{} // Keep the launch snapshot or CSS safe areas.
}

function clientVersion(value:unknown){
  if(typeof value!=='number'&&typeof value!=='string')return 0
  if(!/^[1-9]\d{6,}$/.test(String(value))||!Number.isSafeInteger(Number(value)))return 0
  return Math.floor(Number(value)/1000)
}

export async function prepare(){
  const host=api()
  let env=window.xhs?.launchOptions?.miniToolEnv
  if(!clientVersion(env?.buildVersion)&&typeof host?.getLaunchOptions==='function'){
    try{env=(await bounded(host.getLaunchOptions())).miniToolEnv}catch{}
  }
  version=clientVersion(env?.buildVersion)
  layout(env?.windowInfo)
  void measure()
  window.addEventListener('resize',measure)
  if(version<9460||typeof host?.getStorage!=='function')return
  await Promise.all(['lang','labels','saved'].map(async key=>{
    try{
      const {data}=await bounded(host.getStorage!({key:'felis.'+key}))
      if(data!==null&&data!==''){
        const value=JSON.parse(data)
        const valid=key==='saved'?Array.isArray(value)&&value.every(breedOK):
          key==='lang'?typeof value==='string'&&langOK(value):value==='0'||value==='1'
        if(!valid)throw Error('Invalid preference')
        values.set(key,key==='saved'?data:value)
      }
      writable.add(key)
    }catch{readFailed=true} // Never overwrite an unreadable previous value.
  }))
}
export function onStorageError(callback:typeof notify){
  notify=callback
  if(readFailed)notify('部分偏好读取失败，原数据已保留|Some settings could not be read. Previous data kept.')
}
export const storage={
  get:(key:string)=>values.get(key)??null,
  put(key:string,value:string){
    values.set(key,value)
    const host=api()
    if(!writable.has(key)||typeof host?.setStorage!=='function'){
      if(key!=='saved')notify(sessionOnly)
      return false
    }
    // Serialize rapid taps. A timeout is ambiguous, so stop writes for that key.
    const data=key==='saved'?value:JSON.stringify(value)
    const pending=(writes.get(key)??Promise.resolve()).then(async()=>{
      if(!writable.has(key))return
      const result=await bounded(host.setStorage!({key:'felis.'+key,data}))
      if(result.errMsg!=='setStorage:ok')throw Error('Storage unavailable')
    }).catch(()=>{
      writable.delete(key)
      notify('未能确认保存，请稍后重新打开核对|Save could not be confirmed. Reopen to check.')
    })
    writes.set(key,pending)
    return true
  }
}

let sharing=false
export const canShare=()=>version>=9530&&typeof api()?.share==='function'
export async function share(){
  const host=api()
  if(!canShare()||!host?.share)throw Error('Sharing unavailable')
  if(sharing)return
  sharing=true
  try{await bounded(host.share({type:'card'}),60000)}finally{sharing=false}
}
