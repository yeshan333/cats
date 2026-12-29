// Export optional source PNGs into the two delivery sizes. The generated
// originals are local inputs. Deployments use the checked-in WebP assets.
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'
import { ids } from '../src/coats.ts'

const [input,...selection]=process.argv.slice(2)
if(!input)throw Error('node scripts/gallery.mjs <png directory> [breed-id ...]')
await mkdir('assets/gallery',{recursive:true})
for(const id of selection.length?selection:ids){
  if(!ids.includes(id))throw Error('Unknown breed '+id)
  const {data,info}=await sharp(join(input,id+'.png')).toColourspace('srgb').raw().toBuffer({resolveWithObject:true})
  if(info.channels!==4||info.height<1000)throw Error('Expected a large RGBA portrait for '+id)
  // Quantise just the least-significant alpha noise to true transparency.
  // Preserve all other alpha values, in particular the fine whiskers.
  for(let i=3;i<data.length;i+=4)if(data[i]===1)data[i]=0
  const full=sharp(data,{raw:info})
  for(const thumbnail of [false,true]){
    const image=thumbnail?full.clone().resize({height:320}):full.clone()
    const out='assets/gallery/'+id+(thumbnail?'-sm':'')+'.webp'
    await image.webp({quality:thumbnail?90:94,alphaQuality:100,smartSubsample:true,effort:5}).toFile(out)
  }
  console.log(id,info.width,info.height)
}
