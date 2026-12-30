import { Euler, Quaternion, type Vector3 } from 'three/webgpu'
import { sections } from './skin.ts'
import { bell, clamp, patch, ramp, v3 } from './sculpt.ts'
import type { Form } from './proportions.ts'

const {max,hypot,pow,sin,abs}=Math

// The head has its own pivot for posing. Match the two overlapping pieces
// at rest by taking a smooth union in world space on BOTH surfaces. Distance
// and normal are evaluated on the other shape, never on the plate.
export function neckJoint(f:Form){
  const {headY,headZ,throat,height:H,breadth:B,width:W,crown,chin,reach,square,long,stocky,pointed}=f
  const bare=f.s.fur==='bare'
  const rot=new Quaternion().setFromEuler(new Euler(...f.rest))
  const inverse=rot.clone().invert()
  const world=(p:Vector3)=>p.clone().multiplyScalar(f.size).applyQuaternion(rot).add(f.head)
  const local=(p:Vector3)=>p.clone().sub(f.head).applyQuaternion(inverse).multiplyScalar(1/f.size)
  // A transverse section has independently shaped temples, occiput and snout.
  // The mandible ends forward of the neck. The masseter widens below the eye.
  function profile(y:number){
    const x=clamp(y>=0?y/crown:-y/chin)
    const edge=pow(max(0,1-x**(y>0?2.25:2.11)),.488)
    const mid=-.114+(y>=0?-.111*x*x:(.879+.413*reach)*x**3.38)
    const cheek=f.cheek*bell((x-.546)/.54)*ramp(.45,-.346,y)
    const width=W*edge*(1+cheek+.014*bell((y+.208)/.313)-(y<0?(bare?.435:pointed?.342:square?.119:.155)*x*x:.082*x*x))
    return {width,mid,back:edge*(1.193+(y<0?.445*x**2:0)),front:1.132*edge}
  }
  const bib=(y:number)=>bell((y-throat+.531)/.637)*ramp(headY-.106,headY-.385,y)
  const neckWidth=bare?.312:stocky?.529:long?.489:f.pointed?.324:.401
  const neck=(t:number)=>1.655*H+(headY-1.655*H)*t
  // Each slice contains height, transverse radius and posterior/anterior
  // limits. The last value lets the nape follow the cat's turned head.
  const {arch,headX,bibWidth,barrel,apron}=f
  // A high back rounds into the pelvis. Ease the slope over the whole
  // lumbar curve, especially where a short tail leaves the outline exposed.
  const dome=ramp(.468,.916,arch)
  const pelvicTuck=f.s.tail==='none'?.146:f.s.tail==='bob'||f.s.tail==='pom'?.052:0
  const spine=sections([
    [-.09,.23,-1.046+pelvicTuck,-.52,0],[.064,.51,-1.212+1.429*pelvicTuck,-.157,0],
    [.275,.577,-1.281+.833*pelvicTuck,.083+apron*.632,0],[.604,.568,-1.286+.214*pelvicTuck,.359+apron*.741,0],
    [.846,.508,-1.213-.064*arch+.077*pelvicTuck,.496+apron*.583,0],[1.12,.526,-1.119-.126*arch+.062*dome,.684+apron*.391,0],
    [1.385,.567,-.942-.298*arch+.089*dome,.939+.234*apron,0],[1.655,.572,-.643-.565*arch+.147*dome,1.097+.19*apron+.056*dome,0],
  ].map(([y,w,a,b,x])=>[y*H,w,a,b,x]).concat([
    [neck(.244),.566,-.224-.704*arch-.032*dome,1.179+.235*barrel+.044*dome,-.007],
    [neck(.506),.312+neckWidth*.456,.046-.332*arch-.053*dome,1.168+.18*barrel+.024*dome,-.029],
    [neck(.764),neckWidth,.205,headZ+.229,-.064],
    [neck(.904),neckWidth*.896,.329,headZ+.138,-.093],
    [neck(1.014),neckWidth*.69,.483,headZ+.091,-.112],
    [neck(1.138),.018,.559,.612,-.111]
  ]))
  const top=neck(1.138)
  function section(y:number){
    const [,w,back,front,xc]=spine(y)
    const ruff=long?bib(y):0
    const cape=bell((y-1.638*H)/.697)
    const ribs=barrel*bell((y-1.494*H)/.609)+.091*f.ribExcess*bell((y-.982*H)/.472)
    const waist=w*B*(1+ribs+.098*ruff+(long?.022:0)+(bibWidth-1)*cape)*(bare?1-.106*ramp(1.69,2.36,y):1)
    const tuck=bare?.121*ramp(1.57,2.27,y)*ramp(headY,headY-.21,y):0
    const depth=max(.012,(front-back+.155*ruff-tuck)*.5)
    const cz=back+depth
    return {waist,cz,depth,xc:xc+headX*ramp(1.51*H,headY,y)}
  }
  function collar(p:Vector3){
    const {waist,cz,depth,xc}=section(p.y)
    return hypot((p.x-xc)/waist,(p.z-cz)/depth)-1
  }
  function cranium(p:Vector3){
    const h=local(p)
    const level=h.y<0?-h.y/chin:h.y/crown
    const {width,mid,front,back}=profile(h.y)
    const z=h.z-mid
    if(level>=1)return level-1+hypot(h.x,z)*.856
    const edge=(1-level**(h.y>0?2.25:2.11))**.488
    return hypot(h.x*edge/width,z*edge/(z>0?front:back),level)-1
  }
  function smooth(p:Vector3,n:Vector3,test:(q:Vector3)=>number){
    const k=long?.226:stocky?.184:.176
    const value=test(p)
    if(value>.586||value<-.6)return
    const q=p.clone(),eps=.00043
    const d=v3(test(q.set(p.x+eps,p.y,p.z))-value,test(q.set(p.x,p.y+eps,p.z))-value,
      test(q.set(p.x,p.y,p.z+eps))-value)
    const distance=value*eps/max(.000001,d.length())
    const t=1-abs(distance)/k
    if(t<=0)return
    d.normalize()
    const dot=d.dot(n)
    const weight=t*ramp(-.922,-.419,dot)*ramp(headY+.135,headY+.024,p.y)
    const amount=.244*k*weight*weight/max(.329,1+dot)
    p.addScaledVector(d,amount).addScaledVector(n,amount)
    n.lerp(d,.5*weight).normalize()
  }
  function head(p:Vector3,n:Vector3){
    if(p.y>.416||p.z>.818)return
    const q=world(p)
    if(q.y>top)return
    n.applyQuaternion(rot)
    smooth(q,n,collar)
    n.applyQuaternion(inverse)
    p.copy(local(q))
  }
  function necks(p:Vector3,n:Vector3){
    if(p.y<throat-.196)return
    smooth(p,n,cranium)
  }
  function overlap(p:Vector3,q:Vector3){
    if(q.y>top)return 0
    return ramp(.516,.114,collar(q))*ramp(.962,.567,p.z)*ramp(.667,.219,p.y)
  }
  const napeWeight=(y:number)=>.997*ramp(headY-.743,headY-.358,y)
  // A shared chart along the occiput keeps changes in fur direction and
  // colour independent of the split between the moving head and the neck.
  function nape(p:Vector3,weight:number){
    if(bare){
      const v=headY-p.y
      const u=p.x*1.43-.423*(p.z-.675)+.041*sin(7*v)
      return patch(f.study.chest,.936*u,.78*v-.783,weight*.692,1.157+.083*p.x)
    }
    const q=local(p)
    const spotted=f.s.paint==='rosette'||f.s.paint==='mau'
    if(f.s.paint==='solid'||f.s.paint==='point'||f.s.paint==='ticked'||f.s.paint==='wolf'){
      // Four mirror repeats around the neck keep the wrap continuous at
      // the throat. Avoid duplicating a specular band from the plate edge.
      const angle=Math.atan2(q.x,-q.z)
      const u=angle*(4/Math.PI)+.115*sin(q.y*5+sin(3*angle))
      const v=.682*sin(-1.103*q.y+.113*q.z+.143)
      return patch(f.study.flank,u,v,weight*.691,1.048+.066*p.x)
    }
    const a=-q.z+.253*q.x+.106*sin(3.61*q.y+.899*q.z)
    const b=-q.y+.122*q.z+.034*sin(3.724*q.z+q.y+.115*q.x)
    return patch(f.study.flank,1.242*a-.094,1.108*b-.513,weight*(spotted?.831:1),
      (1.043+.096*p.x)*(1-.178*bell((q.y+.78+.153*q.z)/.232)))
  }
  function nap(x:number,y:number,z:number):[number,number,number]{
    const t=.637-z
    const strength=ramp(.294,.836,abs(x)/W)*ramp(.861,.368,z)
    const r=.198+.087*sin(y*4.1+z*1.289)
    return [.587*z+.167*x+.018*Math.cos(18*y+9*x),.897*y+r*t*.52+.029*sin(7*y+1.32*z)+.017*sin(y*9+z*4+x*3),strength*.896]
  }
  return {neck,top,bib,spine,profile,section,head,necks,world,nape,overlap,napeWeight,nap,local}
}
export type NeckJoint=ReturnType<typeof neckJoint>
