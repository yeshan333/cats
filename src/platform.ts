// The mini-tool build resolves this module to minitool/platform.ts.
export const mini=false
export const canShare=()=>true
export const share=(url:string)=>navigator.clipboard.writeText(url)
export const storage={
  get(k:string){try{return localStorage.getItem('felis.'+k)}catch{return null}},
  put(k:string,v:string){try{localStorage.setItem('felis.'+k,v);return true}catch{return false}}
}
export function onStorageError(_notify:(message:string)=>void){}
