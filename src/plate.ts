import { SRGBColorSpace, TextureLoader } from 'three/webgpu'
import type { BreedId } from './coats.ts'
declare const __FELIS_MINI__:boolean

declare const __FELIS_WEB__:boolean
declare global {
  var __felisOffline:Partial<Record<BreedId,string>>|undefined
}

// Local file URLs are distinct opaque origins in Chromium. In the standalone
// edition, load just the selected plate as a classic script, then decode the
// data URL in the page origin. No disk-wide permissions or server required.
const loading=new Map<BreedId,Promise<string>>()
function offline(id:BreedId) {
  const pending=loading.get(id)
  if(pending)return pending
  const request=new Promise<string>((resolve,reject)=>{
    globalThis.__felisOffline??={}
    const script=document.createElement('script')
    script.src='assets/maps/'+id+'.js'
    const read=()=>{
      const value=globalThis.__felisOffline?.[id]
      delete globalThis.__felisOffline?.[id]
      script.remove()
      if(value)resolve(value)
      else reject(Error('The offline coat is missing for '+id))
    }
    script.onload=script.onerror=read
    document.head.append(script)
  }).finally(()=>loading.delete(id))
  loading.set(id,request)
  return request
}

export async function loadPlate(id:BreedId,source?:string) {
  const fromFile=typeof __FELIS_MINI__==='undefined'&&typeof __FELIS_WEB__!=='undefined'&&location.protocol==='file:'
  const path=source??(fromFile?await offline(id):'assets/gallery/'+id+'.webp')
  const map=await new TextureLoader().loadAsync(path)
  map.colorSpace=SRGBColorSpace
  map.anisotropy=4
  return map
}
