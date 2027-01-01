import {
  Color, DirectionalLight, Float32BufferAttribute, Group, HemisphereLight, LatheGeometry,
  Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, OrthographicCamera,
  RingGeometry, Scene, Vector2, Vector3, WebGPURenderer, type Texture,
} from 'three/webgpu'
import { sculptCat, type Figure } from './anatomy.ts'
import { coats, type BreedId } from './coats.ts'
import { homeAngle,homePitch } from './proportions.ts'
import { mini } from './platform.ts'

export const paper = '#faf6ee'
export const startYaw = homeAngle
export const startPitch = homePitch
export const facePitch=.049
export const axisY=.485
const baseRadius=1.475,baseDepth=.234,rimRadius=1.568

// Fit the full turntable once in the resting pose. At pitch p the highest
// projection of a vertex over a full revolution is y*cos(p)+r*sin(p).
// Evaluate the actual fur, ears and whiskers, including asymmetric tufts.
// A fixed frame then keeps the plinth still throughout the orbit.
export function fitSculpture(figure:Figure){
  const {cat,form}=figure
  const {head}=form
  const cs=Math.cos(startPitch),sn=Math.sin(startPitch)
  const c=Math.cos(facePitch),s=Math.sin(facePitch)
  let radius2=rimRadius**2,high=0,crown=0
  const p=new Vector3()
  cat.updateMatrixWorld(true)
  cat.traverse(node=>{
    if(!(node instanceof Mesh))return
    const vertices=node.geometry.getAttribute('position')
    for(let i=0;i<vertices.count;i++){
      p.fromBufferAttribute(vertices,i).applyMatrix4(node.matrixWorld)
      const r2=p.x*p.x+p.z*p.z
      radius2=Math.max(radius2,r2)
      if(p.y<head.y)continue
      high=Math.max(high,p.y*cs+Math.sqrt(r2)*sn)
      const dx=p.x-head.x,dz=p.z-head.z
      crown=Math.max(crown,(p.y-head.y)*c+Math.sqrt(dx*dx+dz*dz)*s)
    }
  })
  // The base projects farther down at the near edge. Reserve that actual
  // distance so even short-legged cats can use the full opening above it.
  const below=baseDepth*cs+baseRadius*sn
  const top=.018
  const height=Math.max(high/(.905-top),(high+below)/(1-top-.009))
  const floor=top+high/height
  const middle=(floor-axisY)*height/cs
  const width=2*Math.sqrt(radius2)/.942
  const {lift,span}=portraitFrame(form)
  const closeHeight=Math.max(span/.894,(crown-lift*c)/(axisY-.041))
  const zoom=Math.min(3.14,height/closeHeight)
  const unit=(w:number,h:number)=>Math.min(h/height,w/width)
  return {unit,height,middle,width,lift,zoom}
}
// Share the same crop with the stills and turntable. An ear tuft and the
// tilt of a head both affect the space required above the eyes.
export function portraitFrame(f:Figure['form']){
  const tip=f.s.ears==='fold'?f.crown+.086:f.s.ears==='curl'?f.crown+.241:f.earY+(f.s.ears==='tips'?.428:.013)
  const apex=tip+Math.abs(Math.sin(f.roll))*f.earX
  const lift=Math.max(.049,Math.min(.609,(apex-f.chin)*.43))
  const span=f.size*Math.max(2.34*f.width,2.15*f.earX,2.08*(apex-lift),f.chin+apex+.11)
  return {lift:lift*f.size,span}
}
export function dispose(obj:Object3D) {
  obj.traverse(node=>{
    if(node instanceof Mesh) {
      node.geometry.dispose()
      for(const mat of Array.isArray(node.material)?node.material:[node.material]) mat.dispose()
    }
  })
}

function shade(x:number,y:number,z:number,rx:number,rz:number,alpha:number,k=3) {
  const g = new RingGeometry(.0001,1,mini?20:68,mini?5:24)
  const p = g.getAttribute('position')
  const c = new Color('#4a2418')
  const rgba = []
  for(let i=0;i<p.count;i++){
    const r = Math.hypot(p.getX(i),p.getY(i))
    rgba.push(c.r,c.g,c.b,alpha*Math.max(0,Math.exp(-k*r*r)-Math.exp(-k)))
  }
  g.setAttribute('color',new Float32BufferAttribute(rgba,4))
  g.rotateX(-Math.PI/2)
  const mesh = new Mesh(g,new MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false}))
  mesh.scale.set(rx,1,rz)
  mesh.position.set(x,y,z)
  mesh.renderOrder=-1
  return mesh
}
function plinth() {
  const group = new Group()
  const clay=(rows:number[][],hex:string) => {
    const surface=new LatheGeometry(rows.map(([x,y])=>new Vector2(x,y)),mini?56:180)
    const body=new Mesh(surface,new MeshLambertMaterial({color:hex}))
    group.add(body)
  }
  clay([[.001,-baseDepth],[baseRadius,-baseDepth],[1.516,-.218],[1.528,-.197],[1.528,-.146],[1.508,-.126]],'#d6b18a')
  clay([[1.508,-.146],[1.536,-.136],[1.542,-.119],[1.524,-.111]],'#b87b48')
  clay([[1.51,-.124],[1.556,-.111],[rimRadius,-.095],[rimRadius,-.041],[1.557,-.023],[1.523,-.009],
    [1.48,0],[.001,0]],'#ffe9cc')
  group.add(shade(.128,-.279,.01,2.08,2.13,.24,2.35),shade(0,-.245,.02,1.76,1.76,.53,1.84))
  return group
}

function contact(f:Figure,id:BreedId) {
  const g=new Group()
  g.add(shade(.112,.002,-.168,1.44,1.34,.36),shade(.005,.004,-.19,1.15,1.18,.73))
  for(const p of f.paws){
    g.add(shade(p.x,.006,p.z,.398,.451,.82),shade(p.x,.007,p.z+.063,.269,.313,.62))
    g.add(shade(Math.sign(p.x)*.492*f.form.breadth,.005,-.238,.691,1.127,.63))
  }
  if(!mini&&(!coats[id].tail || coats[id].tail==='normal')){
    for(let i=2;i<f.arc.length-1;i++){
      const [x,,z,r]=f.arc[i],[x2,,z2]=f.arc[i+1]
      const spread=r+.197
      g.add(shade(x,.006,z,spread,spread,.51,3.3))
      g.add(shade((x+x2)*.5,.005,(z+z2)*.5,spread,spread,.48,3.3))
    }
  }
  return g
}
export interface Frame { width:number; height:number; x:number; y:number; unit:number }
export class Display {
  scene = new Scene()
  camera = new OrthographicCamera(-2,2,2,-2,.1,90)
  turn = new Group()
  pedestal = plinth()
  renderer: WebGPURenderer
  current?: Figure & {fit:ReturnType<typeof fitSculpture>}
  id?: BreedId
  plate?:Texture
  pitch = startPitch
  yaw = startYaw
  zoom = 1
  center = new Vector3(0,1.49,0)
  frame?: Frame
  constructor(canvas: HTMLCanvasElement, transparent=false, gl=false) {
    this.renderer = new WebGPURenderer({canvas,alpha:transparent,antialias:true,forceWebGL:mini||gl})
    if(!transparent)this.scene.background=new Color(paper)
    const sun=new DirectionalLight('#ffefd4',2.26)
    sun.position.set(-5,5,4)
    sun.castShadow=true
    sun.shadow.radius=2.8
    this.pedestal.traverse(n=>{if(n instanceof Mesh&&!n.material.transparent)n.receiveShadow=true})
    const edge=new DirectionalLight('#ffebd5',2.56)
    edge.position.set(3,4,-4.2)
    const fill=new DirectionalLight('#e6f1ff',.509)
    fill.position.set(4,1,2)
    const sky=new HemisphereLight('#e0e8ff','#f9ede2',1.488)
    this.scene.add(this.turn,this.pedestal,sun,edge,sky,fill,this.camera)
  }
  async init(){
    await this.renderer.init()
  }
  model(id: BreedId,density=1,plate?:Texture) {
    if(id===this.id){if(plate&&this.plate!==plate)plate.dispose();return}
    const f=sculptCat(coats[id],density,plate)
    this.id=id
    this.plate?.dispose()
    this.plate=plate
    dispose(this.turn)
    this.turn.clear()
    this.current={...f,fit:fitSculpture(f)}
    // A full-resolution cast onto the porcelain keeps each fibre legible.
    // Self-occlusion within the coat is already baked into the hair roots.
    f.cat.traverse(n=>{if(n instanceof Mesh)n.castShadow=true})
    this.turn.add(f.cat,contact(f,id))
  }
  resize(frame:Frame,ratio:number) {
    this.frame=frame
    const {width,height}=frame
    const r=this.renderer
    if(r.getPixelRatio()!==ratio)r.setPixelRatio(ratio)
    const size=r.getSize(new Vector2())
    if(size.x!==width||size.y!==height)r.setSize(width,height,false)
  }
  project(){
    if(!this.frame)return
    const {width,height,x,y,unit}=this.frame
    const scale=unit*this.zoom
    const cam=this.camera
    Object.assign(cam,{left:-x/scale, right:(width-x)/scale, top:y/scale, bottom:(y-height)/scale})
    cam.position.set(0,16*Math.sin(this.pitch),16*Math.cos(this.pitch)).add(this.center)
    cam.lookAt(this.center)
    cam.updateProjectionMatrix()
    this.turn.rotation.y=this.yaw
    this.turn.updateMatrixWorld(true)
    cam.updateMatrixWorld(true)
  }
  draw(){
    this.project()
    this.renderer.render(this.scene,this.camera)
  }
}
