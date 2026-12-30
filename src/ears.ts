import { Color, Group, type Texture } from 'three/webgpu'
import type { paints } from './pigment.ts'
import { Sculpt, TAU, ash, bell, ivory, mix, ramp, v3, patch, layer } from './sculpt.ts'
import type { NeckJoint } from './nape.ts'
import type { Form } from './proportions.ts'

const {sin,cos,max,abs,PI}=Math
type Dye=ReturnType<typeof paints>

export function pinna(f:Form,joint:NeckJoint,sign:number,dye:Dye,density:number,plate?:Texture){
  const {s,size,earX,earY,crown,width,earRoot,long,study}=f
  const shell=new Sculpt(s.fur,density)
  const fold=s.ears==='fold',curl=s.ears==='curl'
  const baseX=width*(f.pointed?.708:.658),baseY=crown*.087
  const outer=s.ears==='tips'
  const tuft=long||outer
  const shape=(u:number,t:number)=>{
    const a=TAU*u,dx=sin(a),dz=cos(a)
    if(fold){
      // A fold follows the dome of the skull, rolls forward at the break
      // and finishes below the crown with the rim resting against the temple.
      const lip=sin(PI*t)**.565
      const theta=1.635-.758*t+dx*.486*lip*(1.25-.561*t)
      const arc=1.196-.93*t+.055*dx*lip
      const rim=bell((t-.67)/.258)*bell((dx+.687)/.256)
      const depth=1.031+(.035+.098*dz+.064*rim)*lip-.124*(1-t)**3
      const x=width*depth*cos(arc)*sin(theta)
      const y=crown*depth*sin(arc)
      const z=-.112+1.208*depth*cos(arc)*cos(theta)
      return v3(sign*x,y,z)
    }
    const rounded=f.stocky||s.shape==='pixie'||s.paint==='rosette'
    const breadth=earRoot*(1-.99996*t)**(curl?.513:rounded?.488:.604)
      *(1+.058*sin(PI*t))*ramp(-.069,.364,t)
    const excursion=curl?.299:earX-baseX
    const tuck=(curl?.049:.121)*bell((t-.159)/.241)
    const x=baseX+excursion*(.73*t+.27*t*t)-.048*sin(t*PI)+dx*breadth-tuck
    const height=earY-baseY
    const y=curl?baseY+1.041*sin(2.124*t):baseY+height*t
    const incline=curl?-2.37*ramp(.421,.944,t):-.174
    const z=curl?.117-.131*t-.635*ramp(.441,1,t):-.127-.209*t+.094*sin(t*PI)
    // The rim rolls toward the viewer on the medial side, around an open
    // concha. The antitragus forms a smaller ridge near the outer base.
    const hollow=max(0,dz)**3.16*sin(PI*t)**.62
    const ridge=bell((dx-.569)/.153)*bell((t-.283)/.158)*max(0,dz)
    const lip=bell((abs(dx)-.832)/.106)*bell((t-.528)/.443)*max(0,dz)
    const d=breadth*((dz<0?.921:1.014)*dz-.421*dx-.94*hollow+.333*ridge+.123*lip)
    return v3(sign*x,y-.187*dx*(1-t)-d*sin(incline),z+d*cos(incline))
  }
  const rosy=new Color(s.fur==='bare'?'#dc9880':'#c68c81')
  const coat=s.paint==='calico'?sign<0?ash:new Color('#c8773b'):dye.ear
  const inside=(u:number,t:number)=>ramp(.37,.89,cos(TAU*u))*ramp(.94,.71,t)*ramp(.02,.24,t)
  const [tipX,tipY]=sign<0?study.ear.slice(0,2):study.ear.slice(2)
  const base=f.chart(baseX*sign,baseY)
  shell.surface(72,49,shape,(_p,u,t)=>{
    const fleck=.059*sin(68*t+7.2*cos(3*TAU*u))+.043*cos(17*TAU*u)
    const c=mix(coat,rosy,inside(u,t)*(fold?.11:1))
    if(!fold&&dye.tabby)c.lerp(dye.dark,.475*ramp(.29,.972,t))
    c.multiplyScalar(1+fleck)
    return c.multiplyScalar(.464+.31*t+.19*cos(TAU*u+1.21)+.297*bell((t-.85)/.25))
  },(_p,_n,u,t)=>fold?v3(.136*sign,-.234,.203):v3(.242*sign,.797,-.37)
    .multiplyScalar((curl?.49:1)*(.59+.043*t-.444*inside(u,t))/size),
  6320*size*size,fold?sign>0:sign<0,(p,u,t)=>{
    const dx=sin(TAU*u),dz=cos(TAU*u)
    const gain=.831+.344*t+.139*cos(TAU*u+1.2)
    if(fold){
      const shade=(1.093+.31*dz-.242*t)*(1-.338*ramp(.78,1,t))
      return layer(f.chart(p.x*.931,p.y*.974,.868,shade),patch(study.flank,dx*.543,.443-t,.93,shade))
    }
    const end=ramp(.549,.197,t)*ramp(.736,-.15,dz)
    const amount=(ramp(-.233,.463,dz)*(curl?.83:.954)+.16*ramp(.61,.902,t)*ramp(.03,-.91,dz))*(1-end)
    const w=earRoot*(1-t)**.718*sign*dx*.91
    const a=f.chart(w,-.145*dx*(1-t))
    const o=f.chart(0,0)
    const back=dye.mask?
      patch(study.tail,dx*.489,.731-1.386*t,.741-.19*end,1):
      joint.nape(joint.world(p),end+(s.fur==='bare'?.143:dye.tabby?.404:.493)*(1-end))
    back[3]*=.714+.277*end
    return layer([base[0]*(1-t)+tipX*t+a[0]-o[0],base[1]*(1-t)+tipY*t+a[1]-o[1],amount,gain],back)
  })
  if(s.fur!=='bare'&&!fold){
    for(const k of [-1,1])for(let i=0;i<(tuft?47:19);i++){
      const t=.138+.48*(.5+.5*cos(i*14.03))
      const p=shape(k*(.128+.061*sin(2.71*i)),t)
      const length=(curl?.251:tuft?.46:.226)*(.56+.44*cos(i*15.1))+.063
      const x=sign*k*length,up=.118+length*(.299+.26*cos(i*15))
      const tint=mix(coat,ivory,.082+.247*bell((i%19-8)/5))
      shell.tube([[p.x,p.y,p.z,.0043],[p.x-.42*x,p.y+.071,p.z+.091,.0036],
        [p.x-x,p.y+up,p.z+.075,.0003]],()=>tint,undefined,0,5,4)
    }
    if(outer){
      for(let i=0;i<31;i++){
        const p=shape(i/31,.916+.056*sin(71*i))
        const h=.183+.299*(.5+.5*sin(i*23))
        const splay=sign*(.078+.123*cos(i*7))
        shell.tube([[p.x,p.y-.031,p.z,.0062],[p.x+splay*.29,p.y+.165,p.z-.042,.0039],
          [p.x+splay,p.y+h,p.z-.111,.00018]],()=>mix(ash,dye.dark,.72),undefined,0,7,4)
      }
    }
  }
  const ear=new Group()
  if(sign>0)f.feature.ear.copy(shape(.106,fold?.57:curl?.59:.651))
  ear.position.set(sign*baseX,baseY,0)
  const mesh=shell.mesh(plate)
  mesh.name=fold?'Folded ear':curl?'Recurved ear':'Pinna, rim and ear furnishings'
  mesh.position.copy(ear.position).negate()
  ear.add(mesh)
  return ear
}
