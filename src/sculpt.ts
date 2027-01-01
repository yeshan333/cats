import {
  BufferGeometry, Color, InterleavedBuffer, InterleavedBufferAttribute,
  Mesh, MeshLambertNodeMaterial, Vector3 as V, type Texture,
} from 'three/webgpu'
import { attribute, mix as blend, texture, modelNormalMatrix, normalView, positionViewDirection, vec3 } from 'three/tsl'
import { Channels, Triangles } from './streams.ts'
import { fineFur, type Nap } from './down.ts'
import type { Fur } from './coats.ts'
import { mini } from './platform.ts'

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
// Coordinates in the plate's top-left space, contribution and light gain.
export type Swatch = [number,number,number,number]
export type Texel = Swatch | [...Swatch,...Swatch] | [...Swatch,...Swatch,...Swatch]
export type Chart = (p:V,u:number,v:number) => Texel
const plain:Texel=[0,0,0,1]
export const layer=(a:Swatch,b:Swatch,c?:Swatch):Texel=>c?[...a,...b,...c]:[...a,...b]
export function patch(area:Swatch,x:number,y:number,strength:number,gain:number):Swatch{
  // Mirror alternate repeats at their boundary. The phase is driven by
  // surface coordinates, so a marking stays attached as the animal turns.
  const repeat=(v:number)=>1-Math.abs((v+5)%4-2)
  return [area[0]+area[2]*repeat(x),area[1]+area[3]*repeat(y),strength,gain]
}
interface Vertex { p: V; n: V; c: Color; u: number; v: number; t:Texel }
const lengthByFur = { short:.039, bare:0, long:.188, silky:.148, rex:.048, wool:.169, wire:.071, sparse:.043 }

// A surface and its tapered guard hairs share a vertex-coloured draw call.
// Start every hair on a triangle (area-weighted), then comb along the tangent
// plane. The normals stay those of the coat, even at the silhouette.
export class Sculpt {
  positions=new Channels(3)
  normals=new Channels(3)
  colours=new Channels(3)
  primary=new Channels(4)
  ground=new Channels(4)
  mantle=new Channels(4)
  fibres=new Channels(4)
  private strand?:V
  indices=new Triangles()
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
  point(p: V,n: V,c: Color,t:Texel=plain,gain=1) {
    this.positions.push(p.x,p.y,p.z)
    this.normals.push(n.x,n.y,n.z)
    this.colours.push(c.r,c.g,c.b)
    if(this.fur!=='bare'){
      const d=this.strand
      if(d)this.fibres.push(d.x,d.y,d.z,Math.min(1,gain*.91))
      else this.fibres.push(0,-1,0,0)
    }
    this.primary.push(t[0]/400,1-t[1]/500,t[2],t[3]*gain)
    if(t.length!==4)this.ground.push(t[4]/400,1-t[5]/500,t[6],t[7]*gain)
    else this.ground.push(0,0,0,1)
    // One draw can contain a layered ear and untextured ear hairs. A
    // missing attribute entry on either part invalidates the entire mesh.
    if(t.length===12){
      const previous=this.positions.length/3-1
      while(this.mantle.length<previous*4)this.mantle.push(0,0,0,1)
      this.mantle.push(t[8]/400,1-t[9]/500,t[10],t[11]*gain)
    }else if(this.mantle.length)this.mantle.push(0,0,0,1)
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
      const wool=this.fur==='wool'
      const guard=this.rand()<(wool?.029:frizz?.182:long?.31:.117)
      const length=lengthByFur[this.fur]*strength*(.49+this.rand()*.74)
        *(wool?(guard?1.146:.627):guard?1.23:1)*(1+.115*lock+.055*wave)
      const spread=wool?.091:frizz?.35:guard?.236:.136
      dir.multiplyScalar(1/strength)
      dir.x+=(frizz?.238:.159)*lock
      dir.z+=(frizz?.213:.152)*wave
      dir.add(v3(this.rand()-.5,this.rand()-.5,this.rand()-.5).multiplyScalar(spread))
      dir.addScaledVector(n,-dir.dot(n)+.136+this.rand()*.238).normalize()
      const across = n.clone().cross(dir).normalize()
      const width = (.00082 + this.rand()*.0027) * (frizz ? 1.47 : 1)
      const tip = p.clone().addScaledVector(dir,length)
      const colour = a.c.clone().multiplyScalar(1-u-v)
        .add(b.c.clone().multiplyScalar(u)).add(c.c.clone().multiplyScalar(v))
      const shade = (this.rand()-.51) * (this.fur==='sparse'?1.45:.436)
      const light=.93+shade+.087*lock+.062*wave
      colour.multiplyScalar(light)
      const sample=(i:number)=>a.t[i]*(1-u-v)+b.t[i]*u+c.t[i]*v
      const fibre:Texel=[sample(0),sample(1),sample(2),sample(3)*light]
      if(a.t.length!==4)fibre.push(sample(4),sample(5),sample(6),sample(7)*light)
      if(a.t.length===12)fibre.push(sample(8),sample(9),sample(10),sample(11)*light)
      if(mini){
        // Represent a lock with a single two-sided taper. Keep the comb direction,
        // plate coordinates and highlights without generating individual curls.
        this.strand=dir
        const halfWidth=.016+width*4
        const i=this.point(p.clone().addScaledVector(across,halfWidth),n,colour,fibre)
        this.point(p.clone().addScaledVector(across,-halfWidth),n,colour,fibre)
        this.point(tip,n,colour,fibre,1.15)
        this.indices.push(i,i+1,i+2,i+2,i+1,i)
        continue
      }
      if(wool&&guard) {
        this.curl(p,n,dir,across,length,width,colour,fibre,1.08*lock+wave)
        continue
      }
      this.strand=dir
      const i = this.point(p.clone().addScaledVector(across,width),n,colour,fibre)
      this.point(p.clone().addScaledVector(across,-width),n,colour,fibre)
      const bright = this.rand()*.17
      if(guard&&frizz){
        // A lock of rex hair winds along a tapered helix. Neighbouring
        // strands share their phase so the outline reads as waves.
        const phase=2.37*lock+1.13*wave
        const radius=length*.17
        const prev=p.clone(),tangent=dir.clone()
        const offset=across.clone()
        for(let j=1;j<=5;j++){
          const t=j*.2,a=phase+t*(6.7+.74*lock)
          const center=p.clone().addScaledVector(dir,t*length*.827)
            .addScaledVector(n,radius*(1.28-Math.cos(a))*(1-(1-t)**3))
            .addScaledVector(across,radius*Math.sin(a)*Math.sin(Math.PI*t*.839))
          tangent.subVectors(center,prev).normalize()
          this.strand=tangent
          offset.crossVectors(n,tangent).normalize().multiplyScalar(width*(1-t*.964))
          const k=this.point(center.clone().add(offset),n,colour,fibre,1+t*bright)
          this.point(center.clone().sub(offset),n,colour,fibre,1+t*bright)
          this.indices.push(k-2,k-1,k,k-1,k+1,k,k,k-1,k-2,k,k+1,k-1)
          prev.copy(center)
        }
      }else if(guard){
        const curve=(frizz?.245:.069)*wave+.029*lock
        const bend=p.clone().lerp(tip,.55).addScaledVector(across,length*curve).addScaledVector(n,length*(long?.115:.062))
        const shine=n.clone().addScaledVector(across,curve*.6).normalize()
        colour.multiplyScalar(1.07+bright*.73)
        this.point(bend.clone().addScaledVector(across,width*.55),shine,colour,fibre,1.05+bright*.63)
        this.point(bend.clone().addScaledVector(across,-width*.55),shine,colour,fibre,1.05+bright*.63)
        this.point(tip,n,colour.multiplyScalar(1.04+bright*.22).lerp(ivory,bright*bright*.65),fibre,1.12+bright)
        this.indices.push(i,i+1,i+2,i+1,i+3,i+2,i+2,i+3,i+4, i+2,i+1,i,i+2,i+3,i+1,i+4,i+3,i+2)
      }else{
        this.point(tip,n,colour.multiplyScalar(1.08+bright).lerp(ivory,bright*bright*.48),fibre,1.07+bright)
        this.indices.push(i,i+1,i+2, i+2,i+1,i)
      }
    }
    this.strand=undefined
  }
  // Several fibres share one winding centreline. Grouped curls keep a
  // clean silhouette and separate highlights on the outside of each lock.
  private curl(p:V,n:V,dir:V,across:V,length:number,width:number,colour:Color,t:Texel,phase:number){
    const curve:V[]=[]
    const sections=14
    const size=length*(.128+.045*this.rand())
    const sign=this.rand()<.5?-1:1
    const depth=.873+.079*this.rand()
    for(let i=0;i<=sections;i++){
      const u=i/sections
      const a=phase+u*(6.516+.244*phase)
      const radius=size*ramp(0,.36,u)
      curve.push(p.clone().addScaledVector(dir,u*length*depth)
        .addScaledVector(n,radius*(.576-.767*Math.cos(a)))
        .addScaledVector(across,sign*radius*Math.sin(a)))
    }
    const q=p.clone(),previous=p.clone(),tangent=dir.clone(),ribbon=across.clone()
    width=.00053+.366*width
    for(let i=0;i<4;i++){
      const offset=(i-1.5+.54*this.rand())*width*3.507
      const lift=(.521-this.rand())*width*5.556
      const reflectance=.842+.359*this.rand()
      for(let j=0;j<=sections;j++){
        const u=j/sections
        q.copy(curve[j]).addScaledVector(across,offset*(.987-.439*u)).addScaledVector(n,lift*u)
        tangent.subVectors(j===0?curve[1]:q,j===0?curve[0]:previous).normalize()
        previous.copy(q)
        ribbon.copy(across).addScaledVector(tangent,-across.dot(tangent))
          .normalize().multiplyScalar(width*1.203*(1-.958*u))
        this.strand=tangent
        const value=reflectance*(.872+.338*u)
        const k=this.point(q.clone().add(ribbon),n,colour,t,value)
        this.point(q.clone().sub(ribbon),n,colour,t,value)
        if(j>0)this.indices.push(k-2,k-1,k,k-1,k+1,k,k,k-1,k-2,k,k+1,k-1)
      }
    }
  }
  skin(mesh:{points:V[],normals:V[],triangles:number[],occlusion:Float32Array},tint:(p:V,n:V)=>Color,
    comb:Comb,density:number,chart:(p:V,n:V)=>Texel){
    const {points,normals,triangles}=mesh
    const start=this.positions.length/3
    const vertices=points.map((p,i)=>{
      const n=normals[i],c=tint(p,n),t=chart(p,n)
      const ao=mesh.occlusion[i]
      c.multiplyScalar(ao)
      for(let j=3;j<t.length;j+=4)t[j]*=ao
      this.point(p,n,c,t)
      return {p,n,c,t,u:0,v:0}
    })
    const hairs=this.fur==='bare'?0:this.density*density
    for(let i=0;i<triangles.length;i+=3){
      const a=triangles[i],b=triangles[i+1],c=triangles[i+2]
      this.indices.push(a+start,b+start,c+start)
      if(hairs)this.grow(vertices[a],vertices[b],vertices[c],hairs,comb)
    }
  }
  surface(nx: number,ny: number,position: Surface,tint: Paint, comb?: Comb, density=4200, flip=false, chart?:Chart,
    contour?:(p:V,n:V)=>void) {
    const vertices: Vertex[] = []
    const start = this.positions.length / 3
    const h = .00015
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++) {
      const u = i/nx, v = j/ny
      const p = position(u,v)
      const du = position(u+h,v).sub(position(u-h,v))
      const dv = position(u,clamp(v+h)).sub(position(u,clamp(v-h)))
      const n = du.cross(dv).normalize().multiplyScalar(flip ? -1 : 1)
      if(contour)contour(p,n)
      const c = tint(p,u,v)
      const t=chart?chart(p,u,v):plain
      this.point(p,n,c,t)
      vertices.push({p,n,c,u,v,t})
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
  tube(rows: number[][], tint: Paint, comb?: Comb, density?: number, segments=56, sides=28, chart?:Chart) {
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
    },tint,comb,density,false,chart)
  }
  mesh(plate?:Texture,nap?:Nap) {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position',this.positions.finish())
    geometry.setAttribute('normal',this.normals.finish())
    geometry.setAttribute('color',this.colours.finish())
    geometry.setIndex(this.indices.finish(geometry.attributes.position.count))
    const material=new MeshLambertNodeMaterial()
    if(plate){
      // Keep the UVs and their blend weight/gain in one 16-byte record.
      // With all three swatches, fibres and down this uses eight vertex
      // buffers, the default limit on WebGPU devices.
      const primary=new InterleavedBuffer(this.primary.finish().array,4)
      geometry.setAttribute('uv',new InterleavedBufferAttribute(primary,2,0))
      geometry.setAttribute('coat',new InterleavedBufferAttribute(primary,2,2))
      geometry.setAttribute('ground',this.ground.finish())
      const sample=texture(plate)
      const coat=attribute('coat','vec2')
      const ground=attribute('ground','vec4')
      const second=texture(plate,ground.xy)
      let under=blend(attribute('color','vec3'),second.rgb.mul(ground.w),second.a.mul(ground.z))
      if(this.mantle.length) {
        geometry.setAttribute('mantle',this.mantle.finish())
        const mantle=attribute('mantle','vec4')
        const outer=texture(plate,mantle.xy)
        under=blend(under,outer.rgb.mul(mantle.w),outer.a.mul(mantle.z))
      }
      const colour=blend(under,sample.rgb.mul(coat.y),sample.a.mul(coat.x))
      const albedo=nap&&this.fur!=='bare'?colour.mul(fineFur(geometry,nap)):colour
      material.colorNode=albedo
      if(this.fibres.length){
        geometry.setAttribute('fibre',this.fibres.finish())
        // The cylindrical highlight follows the combed strand, not the
        // surface normal. A soft back light catches fur at grazing angles.
        const fibre=attribute('fibre','vec4')
        const tangent=modelNormalMatrix.mul(fibre.xyz).normalize()
        const key=vec3(-.527,.713,.463).normalize()
        const half=key.add(positionViewDirection).normalize()
        const projected=tangent.dot(half)
        const glint=projected.mul(projected).oneMinus().clamp().pow(12)
          .mul(normalView.dot(key).clamp()).mul(fibre.w)
        const rim=normalView.dot(positionViewDirection).abs().clamp().oneMinus().pow(2.75)
          .mul(normalView.y.mul(.4).add(.582)).mul(fibre.w.mul(.68).add(.32))
        const silk=this.fur==='silky'||this.fur==='long'
        material.emissiveNode=albedo.max(0).sqrt().mul(vec3(1,.962,.909))
          .mul(glint.mul(silk?.096:.071).add(rim.mul(silk?.236:.146)))
      }
    }else material.vertexColors=true
    return new Mesh(geometry,material)
  }
}
