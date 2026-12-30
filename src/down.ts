import { BufferAttribute, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, type BufferGeometry } from 'three/webgpu'
import { attribute, texture } from 'three/tsl'

// A seamless undercoat of fine fibres. The pigment map carries large
// markings. These individual filaments break up each marking at close range.
function nap() {
  const size=512,mask=size-1
  const field=new Float32Array(size*size)
  let seed=1309791
  const random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  for(let i=0;i<25072;i++){
    const a=Math.floor(random()*size),b=random()*size
    const length=Math.round(4+39*random()**1.58)
    const amount=(random()-.5)*1.65
    const angle=(random()-.5)*.314,curve=(random()-.5)*6
    for(let t=0;t<length;t++){
      const x=(a+t)&mask,u=t/length
      const y=b+t*angle+u*(1-u)*curve
      const row=Math.floor(y)
      const weight=amount*(1-(2*u-1)**2)
      field[(row&mask)*size+x]+=weight*(1-y+row)
      field[((row+1)&mask)*size+x]+=weight*(y-row)
    }
  }
  const pixels=new Uint8Array(size*size*4)
  for(let i=0;i<field.length;i++){
    const value=Math.round(127.5+127.5*Math.tanh(1.77*field[i]+(random()-.5)*.333))
    pixels[4*i]=pixels[4*i+1]=pixels[4*i+2]=value
    pixels[4*i+3]=255
  }
  const map=new DataTexture(pixels,size,size)
  map.name='Fine undercoat'
  map.wrapS=map.wrapT=RepeatWrapping
  map.magFilter=LinearFilter
  map.minFilter=LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.anisotropy=4
  map.needsUpdate=true
  return map
}
export type Nap={
  count:number
  flow:(x:number,y:number,z:number,i:number)=>[number,number,number]
}
let comb:DataTexture|undefined
export function fineFur(geometry:BufferGeometry,napMap:Nap) {
  const p=geometry.getAttribute('position')
  const data=new Float32Array(p.count*3)
  for(let i=0;i<napMap.count;i++)data.set(napMap.flow(p.getX(i),p.getY(i),p.getZ(i),i),i*3)
  geometry.setAttribute('nap',new BufferAttribute(data,3))
  const coords=attribute('nap','vec3')
  return texture(comb??=nap(),coords.xy).r.sub(.5).mul(coords.z).add(1)
}
