import type { Vector3 } from 'three/webgpu'
import { v3 } from './sculpt.ts'

// Dual surface nets. A lattice cell straddling the skin owns one vertex at
// the mean of its edge crossings. Four incident cells close each crossing.
// This makes the union of shoulder, pelvis, legs and toes one continuous mesh.
export function skin(step:number,top:number,section:(y:number)=>(x:number,z:number)=>number) {
  const nx=Math.ceil(2.33/step)+1
  const nz=Math.ceil(3.04/step)+1
  const ny=Math.ceil((top+.15)/step)+1
  const stride=nx*nz
  const field=new Float32Array(stride*ny)
  const cells=new Uint32Array(field.length)
  const x0=-.5*(nx-1)*step,z0=-1.563,y0=-.062
  for(let j=0;j<ny;j++){
    const plane=section(y0+step*j)
    for(let k=0,p=j*stride;k<nz;k++)for(let i=0;i<nx;i++){
      field[p++]=plane(x0+step*i,z0+step*k)
    }
  }
  const points:Vector3[]=[]
  const normals:Vector3[]=[]
  const triangles:number[]=[]
  const corners=[0,1,stride,stride+1,nx,nx+1,stride+nx,stride+nx+1]
  const axes=[1,stride,nx]
  const edges=[]
  for(let i=0;i<8;i++)for(let a=0;a<3;a++)if(!(i&(1<<a))) {
    edges.push({from:corners[i],to:corners[i]+axes[a],x:i&1,y:i>>1&1,z:i>>2,axis:a})
  }
  function quad(a:number,b:number,c:number,d:number) {
    const p=points
    if(p[a].distanceToSquared(p[c])<=p[b].distanceToSquared(p[d]))
      triangles.push(a,b,c,a,c,d)
    else triangles.push(b,c,d,b,d,a)
  }
  for(let j=0;j<ny-1;j++)for(let k=0;k<nz-1;k++)for(let i=0;i<nx-1;i++){
    const cell=j*stride+k*nx+i
    const inside=field[cell]<0
    if((field[cell+1]<0)===inside && (field[cell+nx]<0)===inside &&
      (field[cell+nx+1]<0)===inside && (field[cell+stride]<0)===inside &&
      (field[cell+stride+1]<0)===inside && (field[cell+stride+nx]<0)===inside &&
      (field[cell+stride+nx+1]<0)===inside)continue
    let x=0,y=0,z=0,n=0
    for(const edge of edges){
      const a=field[cell+edge.from],b=field[cell+edge.to]
      if((a<0)===(b<0))continue
      const t=a/(a-b)
      n++
      x+=edge.x+(edge.axis===0?t:0)
      y+=edge.y+(edge.axis===1?t:0)
      z+=edge.z+(edge.axis===2?t:0)
    }
    const vertex=points.length
    cells[cell]=vertex
    points.push(v3(x0+step*(i+x/n),y0+step*(j+y/n),z0+step*(k+z/n)))
    normals.push(v3(0,0,0))
    for(let a=0;a<3;a++)if((field[cell+axes[a]]<0)!==inside){
      const u=axes[(a+(inside?1:2))%3],v=axes[(a+(inside?2:1))%3]
      quad(vertex,cells[cell-u],cells[cell-u-v],cells[cell-v])
    }
  }
  // One tangential relaxation removes grid steps at tight creases.
  const weights=new Uint16Array(points.length)
  const u=v3(0,0,0),v=v3(0,0,0)
  for(let i=0;i<triangles.length;i+=3){
    const a=triangles[i],b=triangles[i+1],c=triangles[i+2]
    normals[a].add(points[b]).add(points[c])
    normals[b].add(points[c]).add(points[a])
    normals[c].add(points[a]).add(points[b])
    weights[a]+=2
    weights[b]+=2
    weights[c]+=2
  }
  for(let i=0;i<points.length;i++){
    points[i].lerp(normals[i].multiplyScalar(1/weights[i]),.41)
    normals[i].set(0,0,0)
  }
  for(let i=0;i<triangles.length;i+=3){
    const a=triangles[i],b=triangles[i+1],c=triangles[i+2]
    u.subVectors(points[b],points[a]).cross(v.subVectors(points[c],points[a]))
    normals[a].add(u)
    normals[b].add(u)
    normals[c].add(u)
  }
  for(const n of normals)n.normalize()
  // A short and a wide ring of samples above the local tangent plane
  // measure the loss of skylight in folds. The scalar travels with the
  // model and is shared by the skin, undercoat and guard hairs.
  const occlusion=new Float32Array(points.length)
  const samples=Array.from({length:10},(_,i)=>[Math.cos(i*.2*Math.PI),Math.sin(i*.2*Math.PI)])
  const probe=v3(0,0,0)
  for(let i=0;i<points.length;i++){
    const p=points[i],n=normals[i]
    if(Math.abs(n.y)<.924)u.set(n.z,0,-n.x).normalize()
    else u.set(n.y,-n.x,0).normalize()
    v.crossVectors(n,u)
    let dim=0
    for(const [a,b] of samples)for(const radius of [.115,.308]){
      probe.copy(p).addScaledVector(n,.212*radius).addScaledVector(u,a*radius).addScaledVector(v,b*radius)
      const col=Math.round((probe.x-x0)/step),row=Math.round((probe.y-y0)/step),layer=Math.round((probe.z-z0)/step)
      if(col<0||col>=nx||layer<0||layer>=nz||row<0||row>=ny)continue
      const clearance=field[col+layer*nx+row*stride]/radius
      dim+=Math.max(0,Math.min(1,.432-3.566*clearance))
    }
    occlusion[i]=Math.max(.34,1-dim*.058)
  }
  return {points,normals,triangles,occlusion}
}

// Shape-preserving cubic interpolation on unevenly spaced transverse sections.
// The slope drops to zero at local extrema, avoiding a ledge at the withers.
export function sections(rows:number[][]){
  const slopes=rows.slice(1).map((row,i)=>row.map((v,k)=>(v-rows[i][k])/(row[0]-rows[i][0])))
  const tangent=rows.map((row,i)=>row.map((_,k)=>{
    if(i===0)return slopes[i][k]
    if(i===rows.length-1)return slopes[i-1][k]
    const a=slopes[i-1][k],b=slopes[i][k]
    return a*b>0?2*a*b/(a+b):0
  }))
  return (y:number)=>{
    let i=0
    while(i<rows.length-2&&y>rows[i+1][0])i++
    const row=rows[i],next=rows[i+1]
    const h=next[0]-row[0]
    const t=Math.min(1,Math.max(0,(y-row[0])/h))
    const w=t*t*(3-2*t)
    return row.map((v,k)=>v+(next[k]-v)*w+h*t*(1-t)*((1-t)*tangent[i][k]-t*tangent[i+1][k]))
  }
}
