import { Color, type Vector3 } from 'three/webgpu'
import { bell, ramp, v3 } from './sculpt.ts'
import type { Coat } from './coats.ts'

const {cos,sin,floor,max,min,sqrt,atan2}=Math

// A rosette has its own tangent frame. Seed on the 3D coat, with a minimum
// physical distance between centres. Flattening the whole side into one UV
// strip would stretch the spots across the spine and between the shoulders.
export function scatteredSpots(s:Coat,points:Vector3[],normals:Vector3[]) {
  const rosette=s.paint==='rosette'
  const silver=s.base==='#d6d2c7'
  const pigment=new Color(rosette?'#20120c':silver?'#2b2826':'#392113')
  const centre=new Color('#793a1c')
  const ground=new Color(rosette?'#c68b53':silver?'#bdb9b4':'#b57b4a')
  type Spot={p:Vector3;n:Vector3;axis:Vector3;cross:Vector3;radius:number;phase:number;aspect:number}
  const grid=new Map<number,Spot[]>()
  const cell=(p:Vector3)=>floor(p.x*3)+floor(p.y*3)*16+floor(p.z*3)*256
  let seed=241
  const random=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
  for(let i=0;i<4200;i++){
    const index=floor(points.length*random()),p=points[index],n=normals[index]
    if(p.y<.064||p.z>.945||n.y<-.672)continue
    const radius=(.082+.055*random())*(rosette?1.305:silver?.768:.944)*(1-.285*ramp(1.299,2.366,p.y))
    const sites=grid.get(cell(p))
    if(sites?.some(spot=>spot.p.distanceToSquared(p)<(.889*(radius+spot.radius))**2))continue
    const axis=v3(.125,1,.19).cross(n).normalize().applyAxisAngle(n,(random()-.554)*1.51)
    const cross=n.clone().cross(axis)
    const spot={p,n,axis,cross,radius,phase:random()*17,aspect:.773+.374*random()}
    for(let k=-1;k<=1;k++)for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const key=cell(p)+i+16*j+256*k
      const area=grid.get(key)
      if(area)area.push(spot)
      else grid.set(key,[spot])
    }
  }
  const d=v3(0,0,0)
  return (p:Vector3,n:Vector3)=>{
    const sites=grid.get(cell(p))
    let dark=0,inside=0
    if(sites)for(const spot of sites){
      if(spot.n.dot(n)<.28||spot.p.distanceToSquared(p)>(spot.radius*1.51)**2)continue
      d.subVectors(p,spot.p)
      const t=spot.phase
      const a=d.dot(spot.axis)/spot.radius,b=d.dot(spot.cross)/(spot.radius*spot.aspect)
      const theta=atan2(b,a)
      const r=sqrt(a*a+b*b)+.104*cos(theta*3+t)+.065*sin(theta*5+t*2.63)+.048*cos(14*a+3*b)
      if(rosette){
        const core=ramp(.631,.369,r+.127*sin(theta+t)+.082*cos(t))
        const breakUp=1-.661*bell((cos(theta-t)-.993)/.126)*ramp(-.23,.23,cos(3*t))
        dark=max(dark,breakUp*ramp(1.076,.846,r)*(1-core))
        inside=max(inside,core)
      }else dark=max(dark,ramp(.981,.62,r))
    }
    const belly=ramp(.31,.798,p.z)*ramp(1.802,.558,p.y)
    const variation=1+.115*sin(6.71*p.x+2.852*p.z)+.035*cos(117*p.y+27*p.x)+.073*cos(5.95*p.y+8.31*p.z)
    return ground.clone().lerp(new Color('#f2dfc1'),belly*.591).lerp(centre,min(1,inside*.813))
      .lerp(pigment,dark).multiplyScalar(variation*(1-.397*bell(p.y/.215)))
  }
}
