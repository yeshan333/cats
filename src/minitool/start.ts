import { prepare } from './platform.ts'

const probe=document.createElement('div')
probe.style.cssText='position:absolute;visibility:hidden;display:flex;flex-direction:column;row-gap:1px'
probe.append(document.createElement('div'),document.createElement('div'))
document.body.appendChild(probe)
if(probe.scrollHeight!==1)document.documentElement.classList.add('no-flex-gap')
probe.remove()

prepare().then(()=>import('../main.ts')).then(()=>{
  document.getElementById('opening')?.remove()
  document.getElementById('app')?.removeAttribute('hidden')
  window.dispatchEvent(new Event('resize'))
}).catch(()=>{
  const status=document.querySelector('#opening [role=status]')
  if(status)status.textContent='展厅未能打开，请退出后重试。'
})
