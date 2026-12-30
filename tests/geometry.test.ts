import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { Box3, Mesh, Raycaster, Texture, Vector3 } from 'three/webgpu'
import { sculptCat, type Figure } from '../src/anatomy.ts'
import { coats, ids } from '../src/coats.ts'
import { axisY, dispose, facePitch, fitSculpture, startPitch, startYaw } from '../src/display.ts'
import { Sculpt, ivory, v3 } from '../src/sculpt.ts'

test('an ear and its untextured furnishings keep the third pigment layer at the correct vertices',()=>{
  const surface=new Sculpt('bare')
  const up=v3(0,1,0)
  surface.point(v3(-1,0,0),up,ivory)
  surface.point(v3(0,1,0),up,ivory,[0,0,0,1,0,0,0,1,100,125,.5,.75])
  surface.point(v3(1,0,0),up,ivory,[10,20,1,1,50,60,1,1])
  surface.indices.push(0,2,1)
  const texture=new Texture()
  const mesh=surface.mesh(texture)
  try{
    const layer=mesh.geometry.getAttribute('mantle')
    assert.deepEqual([...layer.array],[0,0,0,1, .25,.75,.5,.75, 0,0,0,1])
    const {uv,coat}=mesh.geometry.attributes
    assert.ok(Math.abs(uv.getX(2)-.025)<1e-6&&Math.abs(uv.getY(2)-.96)<1e-6)
    assert.deepEqual([coat.getX(2),coat.getY(2)],[1,1])
  }finally{dispose(mesh);texture.dispose()}
})

function meshSignature(cat:import('three/webgpu').Object3D,id:string){
  const digest=createHash('sha256')
  cat.traverse(obj=>{
    if(!(obj instanceof Mesh))return
    const {attributes,index}=obj.geometry
    assert.ok(attributes.position&&attributes.normal&&attributes.color,id+' missing primary attribute')
    // The WebGPU renderer binds a buffer once for all its interleaved views.
    const buffers=new Set()
    for(const name of Object.keys(attributes)){
      const data=attributes[name]
      buffers.add(data.isInterleavedBufferAttribute?data.data:data)
      assert.equal(data.count,attributes.position.count,id+' '+name)
      const values=data.array as Float32Array
      for(let i=0;i<values.length;i++){
        if(!Number.isFinite(values[i]))assert.fail(id+' non-finite '+name+' '+i)
      }
      if(name==='position')digest.update(values)
    }
    assert.ok(buffers.size<=8,id+' '+obj.name+' requires '+buffers.size+' WebGPU vertex buffers')
    if(index){
      const limit=attributes.position.count
      for(let i=0;i<index.count;i++){
        if(index.array[i]>=limit)assert.fail(id+' invalid vertex reference '+index.array[i])
      }
      digest.update(index.array)
    }
  })
  return digest.digest('hex')
}

// Project every mesh, including the guard hairs. Over a full revolution
// each vertex sweeps a circle. Its two depth extremes bound the screen y.
function checkOrbit(figure:Figure,id:string){
  const fit=fitSculpture(figure)
  const p=new Vector3()
  const {head}=figure.form
  const c=Math.cos(startPitch),s=Math.sin(startPitch)
  const cf=Math.cos(facePitch),sf=Math.sin(facePitch)
  let left=-1.568,right=1.568,top=0,bottom=0,apex=0
  figure.cat.traverse(obj=>{
    if(!(obj instanceof Mesh))return
    const positions=obj.geometry.attributes.position
    for(let i=0;i<positions.count;i++){
      p.fromBufferAttribute(positions,i).applyMatrix4(obj.matrixWorld)
      const r=Math.sqrt(p.x*p.x+p.z*p.z)
      left=Math.min(left,-r)
      right=Math.max(right,r)
      const y=(p.y-fit.middle)*c
      top=Math.max(top,y+r*s)
      bottom=Math.min(bottom,y-r*s)
      if(p.y>head.y){
        const depth=Math.sqrt((p.x-head.x)**2+(p.z-head.z)**2)
        apex=Math.max(apex,(p.y-head.y-fit.lift)*cf+depth*sf)
      }
    }
  })
  bottom=Math.min(bottom,(-.234-fit.middle)*c-1.475*s)
  for(const [w,h] of [[642,472],[290,243],[320,540]]){
    const u=fit.unit(w,h)
    const msg=id+' '+w+'×'+h
    assert.ok(w/2+left*u>=.02*w&&w/2+right*u<=.98*w,msg+' cropped sides')
    assert.ok(axisY*h-top*u>=.012*h,msg+' clipped ear tips')
    assert.ok(axisY*h-bottom*u<=.995*h,msg+' cropped paws or base')
    assert.ok(axisY*h-apex*u*fit.zoom>=.03*h,msg+' missing ear tips in detail view')
  }
}

test('all 48 sculptures have distinct, finite meshes, rest on the plinth and fit a full turn',()=>{
  const seen = new Set<string>()
  const plate=new Texture()
  for(const id of ids){
    const plain=sculptCat(coats[id])
    const unpainted=meshSignature(plain.cat,id)
    dispose(plain.cat)
    const figure=sculptCat(coats[id],1,plate)
    const {cat,head,tail,eyes,tufts,trunk,form,blink}=figure
    try {
      const fingerprint=meshSignature(cat,id)
      assert.equal(fingerprint,unpainted,id+' applying the texture must preserve the entire mesh')
      assert.ok(!seen.has(fingerprint),id+' duplicates another sculpture')
      seen.add(fingerprint)
      assert.equal(eyes.length,2,id)
      assert.equal(tufts.length,2,id)
      const floor=new Box3().setFromObject(cat,true).min.y
      assert.ok(floor>=0&&floor<.005,id+' floating above or clipping into the plinth at '+floor)
      checkOrbit(figure,id)
      const attr=trunk.geometry.attributes
      assert.ok(attr.position.count>0&&attr.uv&&attr.coat&&attr.ground&&attr.mantle,id+' missing coat channels')
      assert.equal(Boolean(attr.fibre),coats[id].fur!=='bare',id)
      for(let i=0;i<attr.position.count;i++){
        if(attr.fibre?.getW(i))continue
        const x=attr.position.getX(i),z=attr.position.getZ(i)
        if(Math.abs(x)>1.136||z< -1.54||z>1.444)assert.fail(id+' body escaped the field at '+x+', '+z)
      }
      // The visible pupil must belong to the convex eye rather than a
      // graphic baked onto the scalp, or an eyelid folded through the eye.
      cat.updateMatrixWorld(true)
      const rays=[startYaw,form.yaw].flatMap(yaw=>{
        const toward=new Vector3(0,Math.sin(startPitch),Math.cos(startPitch)).applyAxisAngle(new Vector3(0,1,0),-yaw)
        return [-1,1].map(k=>{
          const p=head.localToWorld(new Vector3(.5*k,0,form.feature.eye.z))
          return new Raycaster(p.addScaledVector(toward,6),toward.clone().negate())
        })
      })
      for(const open of [true,false,true]){
        blink(open?0:1)
        cat.updateMatrixWorld(true)
        for(const ray of rays){
          const first=ray.intersectObject(cat,true)[0]?.object.name
          if(open)assert.equal(first,'Cornea and iris',id+' obstructed eye')
          else assert.match(first||'',/eyelid$/,id+' blink failed to cover pupil')
        }
      }
      if(id==='manx')assert.equal(tail.children.length,0)
      else {
        assert.equal(tail.parent,cat,id)
        const end=new Box3().setFromObject(tail,true).max.z
        if(id==='american-bobtail'||id==='japanese-bobtail')assert.ok(end<0,id+' short tail should stay behind torso')
        else assert.ok(end>1,id+' plume should curl around to the paws')
      }
    }finally{dispose(cat)}
  }
  plate.dispose()
})
