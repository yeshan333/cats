import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import sharp from 'sharp'
import { anchor, marker } from '../src/anchors.ts'
import {
  breedOK, credits, families, filterBreeds, hair, ids, languages, neighbors, parts, partner,
  publicURL, records, references, resolveBreed, search, size, themesOf, translate, type Part
} from '../src/collection.ts'
import { canonical, choose, loadSaved, questions, readRoute, route } from '../src/navigation.ts'
import { emptyFilters } from '../src/pages.ts'

test('all accessions have a unique bilingual record, three traits and a working comparison target',()=>{
  assert.equal(ids.length,48)
  assert.deepEqual(Object.keys(records),ids)
  assert.deepEqual(Object.keys(credits),ids)
  const labels=new Set<string>()
  for(const id of ids){
    const r=records[id]
    assert.ok(breedOK(partner(id))&&partner(id)!==id,id)
    assert.ok(themesOf(id).length,id)
    assert.equal(r.marks.length,3)
    assert.equal(new Set(r.marks.map(x=>x[0])).size,3)
    assert.equal(labels.has(r.name),false)
    labels.add(r.name)
    for(const [part] of r.marks)assert.ok(Object.hasOwn(parts,part),id+' '+part)
    for(const pair of [r.name,r.origin,r.lead,r.mood,r.care,r.story,hair(id),size(id),...r.marks.flatMap(m=>m.slice(1))]){
      assert.equal(pair.split('|').filter(s=>s.trim()).length,2,pair)
      assert.ok(translate(pair,'zh-CN').match(/[\u3400-\u9fff]/u),pair)
      assert.doesNotMatch(translate(pair,'en'),/[\u3400-\u9fff]/u,pair)
      assert.ok(!/[<>]/.test(pair),pair)
    }
    for(const name of r.name.split('|'))assert.equal(resolveBreed(name),id)
    const links=references(id)
    assert.ok(links.length>=1)
    assert.ok(links.every(l=>new URL(l.url).protocol==='https:'))
  }
  assert.equal(Object.keys(languages).length,3)
  for(const id of ['scottish-fold','persian','manx','exotic'] as const){
    assert.ok(references(id).length>1,id+' needs a welfare source')
  }
})

test('atlas links are reversible, stay in one theme and never loop to the centre',()=>{
  for(const id of ids)for(const key of themesOf(id)){
    const related=neighbors(id,key)
    assert.ok(related.length>0&&related.length<10,families[key])
    assert.equal(new Set(related).size,related.length)
    assert.ok(!related.includes(id))
    for(const other of related){
      assert.ok(neighbors(other,key).includes(id))
      const state={...route(id),theme:key}
      choose(state,other)
      assert.equal(state.theme,key)
    }
  }
})
test('search ranks exact names and resolves aliases, traditional characters and pinyin',()=>{
  assert.equal(search('  英短  ')[0],'british-shorthair')
  assert.equal(search('布偶')[0],'ragdoll')
  assert.equal(search('buou')[0],'ragdoll')
  assert.equal(search('俄羅斯藍貓')[0],'russian-blue')
  assert.equal(search('MAINE coon')[0],'maine-coon')
  assert.equal(search('中国 狸花')[0],'li-hua')
  assert.deepEqual(search('thisisnobreed'),[])
  assert.deepEqual(search('布偶',['bengal']),[])
  assert.deepEqual(search(''),ids)
  const f={...emptyFilters(),saved:true,coat:'short'}
  const saved=loadSaved('["ragdoll","american-curl","siamese","not-a-cat","siamese","__proto__"]')
  assert.deepEqual(filterBreeds(f,saved),['siamese','american-curl'])
  assert.deepEqual(filterBreeds({...f,origin:records.siamese.origin},saved),['siamese'])
  assert.deepEqual(filterBreeds({...f,coat:'semi',size:'large'},saved),['ragdoll'])
  for(const bad of [null,'null','{}','[','"not an array"'])assert.equal(loadSaved(bad).size,0)
})
test('deep links survive a share, include the language and discard invalid or conflicting fields',()=>{
  const state={...route('manx'),lang:'zh-TW' as const,mode:'model' as const,detail:true}
  assert.deepEqual(readRoute(canonical(state)),state)
  const face={...state,face:true,detail:false}
  assert.equal(canonical(face),publicURL+'?cat=manx&mode=model&focus=face&lang=zh-TW')
  assert.deepEqual(readRoute(canonical(face)),face)
  for(const invalid of ['?focus=face','?view=compare&mode=model&focus=face','?mode=model&focus=fur']){
    assert.equal(readRoute(invalid).face,false)
  }
  assert.equal(readRoute('#英短').id,'british-shorthair')
  assert.equal(readRoute('?cat=Ragdoll#Bengal').id,'bengal')
  const match=readRoute('?cat=manx&view=compare&with=maine-coon&lang=en&profile=1')
  assert.equal(match.detail,false)
  assert.equal(match.other,'maine-coon')
  assert.deepEqual(readRoute(canonical(match)),match)
  match.crop='fur'
  assert.deepEqual(readRoute(canonical(match)),match)
  assert.equal(readRoute('?view=compare&focus=__proto__').crop,'full')
  const invalid=readRoute('?cat=__proto__&lang=xx&view=constructor&mode=__proto__&with=ragdoll&theme=blue#%zz')
  assert.deepEqual(invalid,route())
  assert.equal(canonical(route()),publicURL+'?cat=ragdoll')
  assert.equal(readRoute('?cat=siamese&view=map&theme=points').theme,'points')
})
test('quiz picks five distinct subjects with exactly one valid choice per question',()=>{
  let seed=54
  const next=()=>((seed=48271*seed%2147483647)/2147483647)
  const seen=new Set<string>()
  for(let i=0;i<160;i++){
    const round=questions(next)
    assert.equal(new Set(round.map(q=>q.id)).size,5)
    for(const {id,options} of round){
      seen.add(id)
      assert.equal(options.length,4)
      assert.equal(new Set(options).size,4)
      assert.ok(options.includes(id))
      assert.ok(!options.includes(partner(id)))
      for(const other of options.filter(o=>o!==id)){
        assert.ok(!themesOf(other).some(k=>themesOf(id).includes(k)))
      }
    }
  }
  assert.equal(seen.size,ids.length)
})
test('exhibit files, alpha, feature positions and real photo credit dimensions stay in sync',async()=>{
  const prompts=JSON.parse(readFileSync('docs/portraits.json','utf8'))
  assert.deepEqual(Object.keys(prompts.subjects),ids)
  const unique=new Set<string>()
  for(const id of ids){
    const c=credits[id]
    assert.ok(c.author&&c.license&&c.title)
    assert.equal(new URL(c.source).host,'commons.wikimedia.org')
    assert.equal(new URL(c.terms).protocol,'https:')
    unique.add(c.source)
    const photo=await sharp('assets/photos/'+id+'.webp').metadata()
    assert.equal(photo.width,c.width,id)
    assert.equal(photo.height,c.height,id)
    const image=sharp('assets/gallery/'+id+'.webp')
    const meta=await image.metadata()
    assert.ok(meta.hasAlpha&&meta.height>=1000,id)
    const reduced=await sharp('assets/gallery/'+id+'-sm.webp').metadata()
    assert.ok(reduced.hasAlpha&&reduced.height===320,id)
    const mask=await image.resize(400,500,{fit:'contain',background:'#00000000'}).extractChannel('alpha').raw().toBuffer()
    const corners=[0,399,mask.length-400,mask.length-1]
    for(const i of corners)assert.equal(mask[i],0,id+' must have a transparent background')
    assert.ok(mask.filter(alpha=>alpha===0).length>mask.length*.15,id+' needs negative space around the animal')
    assert.ok(mask.filter(alpha=>alpha>=250).length>mask.length*.2,id+' needs an opaque subject')
    records[id].marks.forEach(([part],i)=>{
      const [x,y]=anchor(id,i)
      const dot=marker(id,i,part as Part)
      assert.ok(mask[2000*dot.y+4*dot.x]>100,id+' '+part+' marker must land on the silhouette')
      assert.ok(mask[400*5*y+4*x]>100,`${id} ${part} must point to fur, not background`)
    })
    for(const suffix of ['-body','-face']){
      const image=await sharp('assets/portraits/'+id+suffix+'.webp').metadata()
      assert.ok(image.width>190&&image.hasAlpha,id)
    }
  }
  assert.equal(unique.size,ids.length)
})
