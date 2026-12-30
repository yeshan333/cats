// Measure the opaque body, not a stray whisker or the tip of a guard hair.
// These widths are in the same 400 x 500 space as the manually placed eyes.
import { readFile,writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import sharp from 'sharp'
import { ids } from '../src/coats.ts'
import { studies } from '../src/specimens.ts'

const rows=[]
for(const id of ids){
  const {eyes,shape}=studies[id]
  const eye=(eyes[1]+eyes[3])/2
  const alpha=await sharp('assets/gallery/'+id+'.webp')
    .resize(400,500,{fit:'contain',background:'#00000000'}).ensureAlpha().extractChannel(3).raw().toBuffer()
  function section(level){
    const cy=Math.round(eye+level*(shape[3]-eye))
    const left=[],right=[]
    for(let y=cy-7;y<=cy+7;y++){
      let first=400,last=-1
      for(let x=2;x<398;x++){
        const i=y*400+x
        if(alpha[i-2]+alpha[i-1]+alpha[i]+alpha[i+1]+alpha[i+2]<1020)continue
        first=Math.min(first,x)
        last=Math.max(last,x)
      }
      if(first>=last)throw Error('No silhouette at '+id+' row '+y)
      left.push(first)
      right.push(last)
    }
    return [left.sort((a,b)=>a-b)[7],right.sort((a,b)=>a-b)[7]]
  }
  const width=([l,r])=>r-l+1
  const dimensions={cheeks:width(section(.044)),ribs:width(section(.523)),seat:section(.71)}
  rows.push('  '+JSON.stringify(id)+': '+JSON.stringify(dimensions))
}
const json='{\n'+rows.join(',\n')+'\n}\n'
const path=resolve('data/contours.json')
if(process.argv.includes('--check')){
  if(await readFile(path,'utf8')!==json)throw Error('Outdated silhouettes. Run npm run contours and rebuild the 3D previews.')
}else await writeFile(path,json)
console.log(ids.length+' silhouettes · cheek, rib cage and both haunches')
