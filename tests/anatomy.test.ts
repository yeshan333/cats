import { test } from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { ids, coats } from '../src/coats.ts'
import { frameOf } from '../src/proportions.ts'
import { studies } from '../src/specimens.ts'
import { neckJoint } from '../src/nape.ts'
import { skin } from '../src/skin.ts'

test('eye line and nose map to the three measured landmarks of every plate',()=>{
  assert.deepEqual(Object.keys(studies),ids)
  for(const id of ids){
    const f=frameOf(coats[id])
    const {eyes,nose}=studies[id]
    for(const [x,y,tx,ty] of [[-.5,0,eyes[0],eyes[1]],[.5,0,eyes[2],eyes[3]],[0,-f.drop,...nose]]){
      const xy=f.chart(x,y)
      assert.ok(Math.hypot(xy[0]-tx,xy[1]-ty)<.01,id+' misregistered feature at '+x+', '+y)
    }
  }
})

test('each of the 240 measured fur regions stays on opaque pixels',async()=>{
  for(const id of ids){
    const mask=await sharp('assets/gallery/'+id+'.webp')
      .resize(400,500,{fit:'contain',background:'#00000000'}).extractChannel('alpha').raw().toBuffer()
    const s=studies[id]
    const sample=(name:string,x:number,y:number)=>{
      const i=Math.round(x),j=Math.round(y)
      if(i<0||i>=400||j<0||j>=500||mask[i+400*j]<247)assert.fail(id+' '+name+' transparent at '+i+', '+j)
    }
    for(let i=0;i<=40;i++)for(let j=0;j<=40;j++){
      const u=i/20-1,v=j/40
      for(const name of ['chest','flank','tail'] as const){
        const [x,y,w,h]=s[name]
        sample(name,x+u*w,y+(2*v-1)*h)
      }
      const [a,b,c,d,r]=s.leg
      sample('leg',a+(c-a)*v+.95*r*u,b+(d-b)*v)
      sample('far',s.far[0]+(s.far[1]-s.far[0])*v+.95*.78*r*u,b+(s.far[2]-b)*v)
    }
  }
})

test('all trunk sections taper inside the sampling volume, including the tucked hairless neck',()=>{
  for(const id of ids){
    const neck=neckJoint(frameOf(coats[id]))
    for(let i=0;i<=600;i++){
      const {depth,waist,cz,xc}=neck.section(neck.top*i/600)
      assert.ok(depth>0&&waist>0,id+' reversed torso field')
      assert.ok(Math.abs(xc)+waist<1.14&&cz+depth<1.45&&cz-depth> -1.55,id+' open torso section')
    }
  }
})

test('a closed implicit surface has matching directed edges, outward normals and no unreferenced vertex',()=>{
  const mesh=skin(.046,1.57,y=>(x,z)=>Math.hypot(x,(y-.754)*.82,z)-.584)
  const {triangles,points,normals,occlusion}=mesh
  const edges=new Map<number,number>()
  const seen=new Set<number>()
  for(let i=0;i<triangles.length;i+=3){
    for(let j=0;j<3;j++){
      const a=triangles[i+j],b=triangles[i+(j+1)%3]
      assert.notEqual(a,b)
      seen.add(a)
      const key=a*points.length+b
      edges.set(key,(edges.get(key)??0)+1)
    }
  }
  assert.equal(seen.size,points.length)
  for(const [key,n] of edges){
    const a=Math.floor(key/points.length),b=key%points.length
    assert.equal(n,1)
    assert.equal(edges.get(b*points.length+a),1)
  }
  for(const [i,p] of points.entries()){
    assert.ok(normals[i].dot(p.clone().setY(p.y-.754))>.53)
    assert.ok(occlusion[i]>0&&occlusion[i]<=1)
  }
})
