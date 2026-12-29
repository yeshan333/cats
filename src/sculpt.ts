import { BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshLambertMaterial, Vector3 as V } from 'three/webgpu'
import type { Fur } from './coats.ts'

export const TAU = Math.PI * 2
export const clamp = (x: number) => Math.min(1, Math.max(0, x))
export function ramp(a: number, b: number, x: number) {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const bell = (x: number) => Math.exp(-x * x)
export const ivory = new Color('#fffaf2')
export const ash = new Color('#382c31')
export const mix = (a: Color,b: Color,t: number) => a.clone().lerp(b,clamp(t))
export const v3 = (x: number, y: number, z: number) => new V(x,y,z)

// The spline describes slices from base to crown. Centripetal interpolation is
// unnecessary here: adjacent samples represent roughly equal arc lengths.
export function spline(rows: number[][], t: number) {
  const q = clamp(t) * (rows.length-1)
  const i = Math.min(Math.floor(q), rows.length - 2)
  const f = q-i
  return rows[i].map((b,j) => {
    const a = rows[Math.max(0,i-1)][j], c = rows[i+1][j], d = rows[Math.min(i+2,rows.length-1)][j]
    return b + .5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)))
  })
}

type Surface = (u: number, v: number) => V
type Paint = (p: V, u: number, v: number) => Color
type Comb = (p: V, n: V, u: number, v: number) => V
interface Vertex { p: V; n: V; c: Color; u: number; v: number }
const lengthByFur = { short:.048, bare:0, long:.19, silky:.14, rex:.04, wool:.107, wire:.058, sparse:.035 }

// A surface and its tapered guard hairs share a vertex-coloured draw call.
// Start every hair on a triangle (area-weighted), then comb along the tangent
// plane. The normals stay those of the coat, even at the silhouette.
export class Sculpt {
  positions: number[] = []
  normals: number[] = []
  colours: number[] = []
  indices: number[] = []
  seed = 1427
  fur: Fur
  density: number
  constructor(fur: Fur, density = 1) {
    this.fur = fur
    this.density = density
  }
  private rand() {
    this.seed = Math.imul(1664525,this.seed) + 1013904223 >>> 0
    return this.seed / 4294967296
  }
  point(p: V,n: V,c: Color) {
    this.positions.push(p.x,p.y,p.z)
    this.normals.push(n.x,n.y,n.z)
    this.colours.push(c.r,c.g,c.b)
    return this.positions.length/3-1
  }
  private grow(a: Vertex,b: Vertex,c: Vertex, density: number, comb: Comb) {
    const ab = b.p.clone().sub(a.p), ac = c.p.clone().sub(a.p)
    const count = Math.floor(.5*ab.clone().cross(ac).length()*density + this.rand())
    for(let k=0;k<count;k++) {
      let u = this.rand(), v = this.rand()
      if(u+v>1) { u=1-u; v=1-v }
      const p = a.p.clone().addScaledVector(ab,u).addScaledVector(ac,v)
      const n = a.n.clone().multiplyScalar(1-u-v).addScaledVector(b.n,u).addScaledVector(c.n,v).normalize()
      const dir = comb(p,n,a.u*(1-u-v)+b.u*u+c.u*v,a.v*(1-u-v)+b.v*u+c.v*v)
      const strength = dir.length()
      if(strength<.01)continue
      // Adjacent fibres follow soft locks, with fine flyaways above the nap.
      const lock=Math.sin(28*p.x+7*p.y+4*Math.cos(13*p.z+5*p.x))
      const wave=Math.sin(32*p.y+6*p.z+2*Math.sin(23*p.x))
      const frizz=this.fur==='wire'||this.fur==='wool'||this.fur==='rex'
      const long=this.fur==='silky'||this.fur==='long'||this.fur==='wool'
      const guard=this.rand()<(long?.26:frizz?.42:.10)
      const length=lengthByFur[this.fur]*strength*(.49+this.rand()*.74)
        *(guard?1.23:1)*(1+.115*lock+.055*wave)
      const spread=frizz?.71:guard?.38:.27
      dir.multiplyScalar(1/strength)
      dir.x+=(frizz?.41:.159)*lock
      dir.z+=(frizz?.51:.152)*wave
      dir.add(v3(this.rand()-.5,this.rand()-.5,this.rand()-.5).multiplyScalar(spread))
      dir.addScaledVector(n,-dir.dot(n)+.211+this.rand()*.346).normalize()
      const across = n.clone().cross(dir).normalize()
      const width = (.00124 + this.rand()*.00394) * (frizz ? 1.39 : 1)
      const tip = p.clone().addScaledVector(dir,length)
      const colour = a.c.clone().multiplyScalar(1-u-v)
        .add(b.c.clone().multiplyScalar(u)).add(c.c.clone().multiplyScalar(v))
      const shade = (this.rand()-.51) * (this.fur==='sparse'?1.45:.436)
      colour.multiplyScalar(.899+shade+.065*lock+.059*wave)
      const i = this.point(p.clone().addScaledVector(across,width),n,colour)
      this.point(p.clone().addScaledVector(across,-width),n,colour)
      const bright = this.rand()*.17
      if(guard){
        const curve=(frizz?.245:.069)*wave+.029*lock
        const bend=p.clone().lerp(tip,.55).addScaledVector(across,length*curve).addScaledVector(n,length*(long?.115:.062))
        const shine=n.clone().addScaledVector(across,curve*.6).normalize()
        colour.multiplyScalar(1.07+bright*.73)
        this.point(bend.clone().addScaledVector(across,width*.55),shine,colour)
        this.point(bend.clone().addScaledVector(across,-width*.55),shine,colour)
        this.point(tip,n,colour.multiplyScalar(1.04+bright*.22).lerp(ivory,bright*bright*.65))
        this.indices.push(i,i+1,i+2,i+1,i+3,i+2,i+2,i+3,i+4, i+2,i+1,i,i+2,i+3,i+1,i+4,i+3,i+2)
      }else{
        this.point(tip,n,colour.multiplyScalar(1.08+bright).lerp(ivory,bright*bright*.48))
        this.indices.push(i,i+1,i+2, i+2,i+1,i)
      }
    }
  }
  surface(nx: number,ny: number,position: Surface,tint: Paint, comb?: Comb, density=4200, flip=false) {
    const vertices: Vertex[] = []
    const start = this.positions.length / 3
    const h = .00015
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++) {
      const u = i/nx, v = j/ny
      const p = position(u,v)
      const du = position(u+h,v).sub(position(u-h,v))
      const dv = position(u,clamp(v+h)).sub(position(u,clamp(v-h)))
      const n = du.cross(dv).normalize().multiplyScalar(flip ? -1 : 1)
      const c = tint(p,u,v)
      this.point(p,n,c)
      vertices.push({p,n,c,u,v})
    }
    const hairs = comb && this.fur!=='bare' ? density*this.density : 0
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++) {
      const a = i+j*(nx+1), b=a+1, c=a+nx+1, d=c+1
      if(flip)this.indices.push(start+a,start+c,start+b, start+b,start+c,start+d)
      else this.indices.push(start+a,start+b,start+c, start+b,start+d,start+c)
      if(hairs) {
        this.grow(vertices[a],vertices[b],vertices[c],hairs,comb!)
        this.grow(vertices[b],vertices[d],vertices[c],hairs,comb!)
      }
    }
  }
  ellipsoid(at: V, radii: V, tint: Paint, comb?: Comb, density?: number, resolution=48) {
    this.surface(resolution,resolution/2,(u,v)=>{
      const a=TAU*u, b=(v-.5)*(Math.PI-.0002)
      return v3(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)).multiply(radii).add(at)
    },tint,comb,density)
  }
  // Parallel transport a cross-section along a cubic spine.
  tube(rows: number[][], tint: Paint, comb?: Comb, density?: number, segments=56, sides=28) {
    const frames: {p:V; a:V; b:V; r:number}[] = []
    let up = new V(0,1,0)
    for(let i=0;i<=segments;i++){
      const s=i/segments
      const [x,y,z,r] = spline(rows,s)
      const d = new V().fromArray(spline(rows,s+.0001)).sub(new V().fromArray(spline(rows,s-.0001))).normalize()
      if(Math.abs(up.dot(d))>.999) up.set(1,0,0)
      const a = up.clone().cross(d).normalize()
      up = d.clone().cross(a).normalize()
      frames.push({p:v3(x,y,z),a,b:up,r:Math.max(.0005,r)})
    }
    this.surface(sides,segments,(u,v)=>{
      const i = Math.min(segments-1,Math.floor(v*segments))
      const f = v*segments-i
      const bisect = (frame: typeof frames[number]) => frame.p.clone()
        .addScaledVector(frame.a,frame.r*Math.cos(TAU*u)).addScaledVector(frame.b,frame.r*Math.sin(TAU*u))
      return bisect(frames[i]).lerp(bisect(frames[i+1]),f)
    },tint,comb,density)
  }
  mesh() {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position',new Float32BufferAttribute(this.positions,3))
    geometry.setAttribute('normal',new Float32BufferAttribute(this.normals,3))
    geometry.setAttribute('color',new Float32BufferAttribute(this.colours,3))
    geometry.setIndex(this.indices)
    return new Mesh(geometry,new MeshLambertMaterial({vertexColors:true}))
  }
}
