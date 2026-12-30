import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { Box3, Mesh, Raycaster, Texture, Vector3 } from 'three/webgpu'
import { sculptCat } from '../src/anatomy.ts'
import { coats, ids } from '../src/coats.ts'
import { dispose, startPitch, startYaw } from '../src/display.ts'

function meshSignature(cat:import('three/webgpu').Object3D,id:string){
  const digest=createHash('sha256')
  cat.traverse(obj=>{
    if(!(obj instanceof Mesh))return
    const {attributes,index}=obj.geometry
    assert.ok(attributes.position&&attributes.normal&&attributes.color,id+' missing primary attribute')
    for(const name of Object.keys(attributes)){
      const data=attributes[name]
      assert.equal(data.count,attributes.position.count,id+' '+name)
      const values=data.array as Float32Array
      for(let i=0;i<values.length;i++){
        if(!Number.isFinite(values[i]))assert.fail(id+' non-finite '+name+' '+i)
      }
      if(name==='position')digest.update(values)
    }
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

test('all 48 sculptures have distinct, finite meshes and rest on the ceramic surface',()=>{
  const seen = new Set<string>()
  const toward=new Vector3(0,Math.sin(startPitch),Math.cos(startPitch)).applyAxisAngle(new Vector3(0,1,0),-startYaw)
  const plate=new Texture()
  for(const id of ids){
    const plain=sculptCat(coats[id])
    const unpainted=meshSignature(plain.cat,id)
    dispose(plain.cat)
    const {cat,head,tail,eyes,tufts,trunk,form,blink}=sculptCat(coats[id],1,plate)
    try {
      const fingerprint=meshSignature(cat,id)
      assert.equal(fingerprint,unpainted,id+' applying the texture must preserve the entire mesh')
      assert.ok(!seen.has(fingerprint),id+' duplicates another sculpture')
      seen.add(fingerprint)
      assert.equal(eyes.length,2,id)
      assert.equal(tufts.length,2,id)
      const floor=new Box3().setFromObject(cat,true).min.y
      assert.ok(floor>=0&&floor<.005,id+' floating above or clipping into the plinth at '+floor)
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
      const rays=[-1,1].map(k=>{
        const p=head.localToWorld(new Vector3(.5*k,0,form.feature.eye.z))
        return new Raycaster(p.addScaledVector(toward,6),toward.clone().negate())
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
