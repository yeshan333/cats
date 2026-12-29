import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { Box3, Mesh } from 'three/webgpu'
import { sculptCat } from '../src/anatomy.ts'
import { coats, ids } from '../src/coats.ts'
import { dispose } from '../src/display.ts'

test('all 48 sculptures have distinct, finite meshes and rest on the ceramic surface',()=>{
  const seen = new Set<string>()
  for(const id of ids){
    const {cat,tail,eyes,tufts,trunk}=sculptCat(coats[id])
    try {
      const digest=createHash('sha256')
      cat.traverse(obj=>{
        if(!(obj instanceof Mesh))return
        const {attributes,index}=obj.geometry
        for(const name of ['position','normal','color']){
          const data=attributes[name]
          if(!data && name==='color')continue
          assert.equal(data.count,attributes.position.count,id+' '+name)
          const values=data.array as Float32Array
          for(let i=0;i<values.length;i++){
            if(!Number.isFinite(values[i]))assert.fail(id+' non-finite '+name+' '+i)
          }
          if(name!=='normal')digest.update(values)
        }
        if(index){
          const limit=attributes.position.count
          for(let i=0;i<index.count;i++){
            if(index.array[i]>=limit)assert.fail(id+' invalid vertex reference '+index.array[i])
          }
        }
      })
      const fingerprint=digest.digest('hex')
      assert.ok(!seen.has(fingerprint),id+' duplicates another sculpture')
      seen.add(fingerprint)
      assert.equal(eyes.length,2,id)
      assert.equal(tufts.length,2,id)
      const floor=new Box3().setFromObject(cat,true).min.y
      assert.ok(floor>=0&&floor<.005,id+' floating above or clipping into the plinth at '+floor)
      assert.ok(trunk.geometry.attributes.position.count>0,id)
      if(id==='manx')assert.equal(tail.children.length,0)
      else {
        assert.equal(tail.parent,cat,id)
        const end=new Box3().setFromObject(tail,true).max.z
        if(id==='american-bobtail'||id==='japanese-bobtail')assert.ok(end<0,id+' short tail should stay behind torso')
        else assert.ok(end>1,id+' plume should curl around to the paws')
      }
    }finally{dispose(cat)}
  }
})
