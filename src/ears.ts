import { Color, Group, type Texture } from 'three/webgpu'
import { mini } from './platform.ts'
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
      const lip=sin(PI*t)**.517
      const theta=1.576-.596*t+dx*.556*lip*(1.265-.591*t)
      const arc=1.194-.926*t-.086*dx*lip
      const rim=bell((t-.61)/.326)*bell((dx+.648)/.175)
      const crease=bell((t-.392+.109*dx)/.115)
      const depth=1.026+(.04+.107*dz+.079*rim+.062*crease)*lip-.18*(1-t)**2.764
      const x=width*depth*cos(arc)*sin(theta)
      const y=crown*depth*sin(arc)
      const z=-.112+1.208*depth*cos(arc)*cos(theta)
      return v3(sign*x,y,z)
    }
    if(curl){
      // A straight section continues into a bent blade with constant arc
      // length. Both sides of the rim rotate with the tangent of the blade.
      const length=1.615,bend=2.113,base=.344
      const curve=max(0,(t-base)/(1-base))*bend
      const radius=length*(1-base)/bend
      const y=baseY+length*Math.min(t,base)+radius*sin(curve)
      const z=.165-radius*(1-cos(curve))
      const w=earRoot*1.005*(1-.99998*t**2)**.466*ramp(-.036,.351,t)
      const x=baseX-.194*bell((t-.144)/.232)+.368*t+w*dx
      const rolled=bell((abs(dx)-.863)/.136)*.104
      const d=w*(.334*dz-.381*(1-dx*dx)-.271*dx+rolled)
      return v3(sign*x,y-.182*dx*(1-t)+d*sin(curve),z+d*cos(curve))
    }
    const rounded=f.stocky||s.shape==='pixie'||s.paint==='rosette'
    const breadth=earRoot*(1-.99996*t)**(rounded?.488:.604)
      *(1+.058*sin(PI*t))*ramp(-.069,.364,t)
    const excursion=earX-baseX
    const tuck=.282*bell((t-.216)/.221)
    const x=baseX+excursion*(.73*t+.27*t*t)-.048*sin(t*PI)+dx*breadth-tuck
    const height=earY-baseY
    const y=baseY+height*t
    const incline=-.174
    const z=-.127-.209*t+.094*sin(t*PI)
    // The rim rolls toward the viewer on the medial side, around an open
    // concha. The antitragus forms a smaller ridge near the outer base.
    const hollow=max(0,dz)**3.16*sin(PI*t)**.62
    const ridge=bell((dx-.569)/.153)*bell((t-.283)/.158)*max(0,dz)
    const lip=bell((abs(dx)-.832)/.106)*bell((t-.528)/.443)*max(0,dz)
    const d=breadth*((dz<0?1.172:1.031)*dz-.456*dx-.90*hollow+.301*ridge+.123*lip)
    const root=bell((t-.365)/.119)
    const edge=bell((dx-.858)/.142)*root
    const rim=bell((dz-.498)/.188)*bell((t-.441)/.113)*max(0,dx)
    return v3(sign*(x-.063*root+.039*edge+.056*rim),y-.159*dx*(1-t)-d*sin(incline)+.056*dz*root-.03*rim,
      z+d*cos(incline)+.05*root+.11*edge*dz+.078*rim)
  }
  const rosy=new Color(s.fur==='bare'?'#dc9880':'#c68c81')
  const coat=s.paint==='calico'?sign<0?ash:new Color('#c8773b'):dye.ear
  const inside=(u:number,t:number)=>ramp(.37,.89,cos(TAU*u))*ramp(.94,.71,t)*ramp(.02,.24,t)
  const [tipX,tipY]=sign<0?study.ear.slice(0,2):study.ear.slice(2)
  const base=f.chart(baseX*sign,baseY)
  const around=mini?32:72,up=mini?20:49
  shell.surface(around,up,shape,(_p,u,t)=>{
    const fleck=.059*sin(68*t+7.2*cos(3*TAU*u))+.043*cos(17*TAU*u)
    const c=mix(coat,rosy,inside(u,t)*(fold?.11:1))
    if(!fold&&dye.tabby)c.lerp(dye.dark,.475*ramp(.29,.972,t))
    c.multiplyScalar(1+fleck)
    return c.multiplyScalar(.464+.31*t+.19*cos(TAU*u+1.21)+.297*bell((t-.85)/.25))
  },(_p,_n,u,t)=>{
    if(fold)return v3(.136*sign,-.234,.203)
    const lift=ramp(.62,.251,t)*ramp(.822,.129,cos(TAU*u))
    const d=v3(.242*sign,.797-.441*lift,-.37-.532*lift)
    return d.normalize().multiplyScalar((curl?.49:1)*(.536+.043*t-.394*inside(u,t)+.459*lift)/size)
  },8230*size*size,fold?sign>0:sign<0,(p,u,t)=>{
    const dx=sin(TAU*u),dz=cos(TAU*u)
    const gain=.831+.344*t+.139*cos(TAU*u+1.2)
    if(fold){
      const shade=(1.093+.31*dz-.242*t)*(1-.338*ramp(.78,1,t))
      return layer(f.chart(p.x*.931,p.y*.974,.868,shade),patch(study.flank,dx*.543,.443-t,.93,shade))
    }
    const end=ramp(.627,.331,t)*ramp(.809,.221,dz)
    const amount=(ramp(-.233,.463,dz)*(curl?.83:.954)+.16*ramp(.61,.902,t)*ramp(.03,-.91,dz))*(1-end)
    const w=earRoot*(1-t)**.713*sign*dx*.915
    const a=f.chart(w,-.145*dx*(1-t))
    const o=f.chart(0,0)
    const back=dye.mask?
      patch(study.tail,dx*.489,.731-1.386*t,.726-.19*end,1):
      joint.nape(joint.world(p),end+(s.fur==='bare'?.143:dye.tabby?.404:.493)*(1-end))
    back[3]*=.793+.228*end
    const front:[number,number,number,number]=[base[0]*(1-t)+tipX*t+a[0]-o[0],base[1]*(1-t)+tipY*t+a[1]-o[1],amount,gain]
    return layer(front,back,dye.mask?joint.nape(joint.world(p),.719*end):undefined)
  })
  if(s.fur!=='bare'&&!fold){
    for(const k of [-1,1])for(let i=0;i<(mini?(tuft?10:5):tuft?47:19);i++){
      const t=.138+.48*(.5+.5*cos(i*14.03))
      const p=shape(k*(.128+.061*sin(2.71*i)),t)
      const length=(curl?.251:tuft?.46:.226)*(.56+.44*cos(i*15.1))+.063
      const x=sign*k*length,up=.118+length*(.299+.26*cos(i*15))
      const tint=mix(coat,ivory,.082+.247*bell((i%19-8)/5))
      shell.tube([[p.x,p.y,p.z,.0043],[p.x-.42*x,p.y+.071,p.z+.091,.0036],
        [p.x-x,p.y+up,p.z+.075,.0003]],()=>tint,undefined,0,5,4)
    }
    if(outer){
      const strands=mini?10:31
      for(let i=0;i<strands;i++){
        const p=shape(i/strands,.916+.056*sin(71*i))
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
  const mesh=shell.mesh(plate,{count:(around+1)*(up+1),flow:(x,y,z,i)=>{
    const u=i%(around+1)/around
    return [y*.621+.056*z,u*2+.143*x-.038*sin(4*y),.843-.466*ramp(.031,.79,cos(u*TAU))]
  }})
  mesh.name=fold?'Folded ear':curl?'Recurved ear':'Pinna, rim and ear furnishings'
  mesh.position.copy(ear.position).negate()
  ear.add(mesh)
  return ear
}
