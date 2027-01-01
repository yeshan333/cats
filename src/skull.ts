import { Color, Group, MeshPhongNodeMaterial, type Texture, type Vector3 } from 'three/webgpu'
import { mini } from './platform.ts'
import type { paints } from './pigment.ts'
import { Sculpt, TAU, ash, bell, clamp, ivory, layer, mix, patch, ramp, v3, type Texel } from './sculpt.ts'
import type { Form } from './proportions.ts'
import type { NeckJoint } from './nape.ts'
import { pinna } from './ears.ts'

const {abs,sin,cos,sqrt,max,hypot}=Math
type Dye=ReturnType<typeof paints>

export function skull(f:Form,joint:NeckJoint,dye:Dye,density:number,plate?:Texture) {
  const {width:W,chin,crown,drop,pad,reach,flat,pointed,square,s,size,study,chart}=f
  const bare=s.fur==='bare'
  const face=new Sculpt(s.fur,density)
  const head=new Group()
  head.position.copy(f.head)
  head.scale.setScalar(size)
  head.rotation.set(...f.rest)

  const {profile}=joint
  function at(x:number,y:number){
    const {mid,width,front}=profile(y)
    const q=sqrt(max(0,1-(x/max(.0001,width))**2))
    const k=abs(x),h=-y
    const base=mid+front*q
    const cheek=.129*bell((k-.633)/.417)*bell((y+.336)/.327)
    const brow=.139*bell((y-.249-.085*(k-.43))/.193)*bell((k-.401)/.412)
    const orb=bell((k-.485)/.292)*bell((y-.013)/.254)
    const skull=base+(cheek+brow-.025*orb)*ramp(.11,.68,q)
    // Follow the dorsum nasi to the nose, then round back under the chin.
    // Keep the transition into the whisker pads continuous in profile.
    const t=clamp((h-drop)/(chin-drop))
    const p=clamp((h+.11)/(drop+.11))
    const slope=pointed?.34:flat?.9:.74
    const bridge=p*(1-slope)+slope*p*p*(3-2*p)
    const end=.973+reach*.91-.041*t-.189*t**2.35
    const ridge=1.096+(end-1.096)*bridge
    const fullness=pad*(.685+.701*ramp(drop-.217,drop+.142,h))+.06
    const nose=bell((h-drop)/.1)*bell(k/.182)*.052
    const chinArch=ramp(chin,chin*.872,h)
    const mask=Math.exp(-((k/fullness)**(square?3.18:2.367)))*ramp(.247,.021,y)
    const pads=.081*bell((k-.618*pad)/(.49*pad))*bell((h-drop-.143)/.169)
    const philtrum=.022*bell(k/.038)*bell((h-drop-.126)/.108)
    const mouth=.034*bell((h-drop-.217-.063*bell(k/.12))/.037)*bell(k/.33)
    const z=skull+((ridge-skull)*mask+pads+nose-mouth-philtrum)*chinArch*ramp(0,.358,q)
    const inEye=1-ramp(.67,1.779,hypot((k-.5)/.224,y/.186))
    const lid=.917-.428*(k-.5)+.023*y-.911*(k-.5)**2-.629*y*y
    const line=bare?.022*bell((y-.367)/.223)*bell(x/.414)*sin(43*x+1.825*sin(12*y)+6*k):0
    return z+(lid-z)*inEye+line*(1-inEye)
  }
  const almond=pointed||s.shape==='sport'||square
  const lidSlope=almond?.159:s.shape==='pixie'?.085:.075
  function ring(x:number,y:number){
    const dx=abs(x)-.5
    return hypot(dx/f.eye,(y-lidSlope*dx)/(f.eye*f.aspect))
  }
  // Continue the eye stripes around the cheek in skull coordinates.
  // A planar projection here turns them into long horizontal streaks.
  const temple=({x,y,z}:Vector3)=>ramp(.858,.358,z)*ramp(.357,.738,abs(x)/W)
    *ramp(-1.148,-.451,z)*ramp(-chin*.974,-chin*.584,y)*ramp(crown*.906,crown*.491,y)
  const root=({x,y,z}:Vector3)=>bell((z+.19)/.392)*bell((y-.306)/.217)*ramp(.421,.813,abs(x)/W)
  const hue=(p:Vector3)=>{
    const {x,y,z}=p
    const c=dye.face(v3(x*.636,y*.61,z*.6))
    if(!dye.tabby)return c
    const a=temple(p)
    if(!a)return c
    const t=.781-z
    const phase=sin(21.8*y+6.32*x+3.267*z)
    const height=y+.016*phase+.011*sin(41.21*x+31.6*y+26.2*z)
    const top=.017-.232*t+.157*t*t+.039*sin(6.17*t+.371*x)
    const mid=-.152-.423*t+.245*t*t+.026*sin(8.76*t+.44*x)
    const bottom=-.263-.483*t+.19*t*t+.059*cos(6.16*t+.167*x)
    const stripe=(level:number,w:number,end:number)=>bell((height-level)/(w*max(.08,.55+.58*sin(2.512*t+.143))))
      *ramp(end+.148,end-.184,t)
    const dark=max(stripe(top,.052,.822),stripe(mid,.074,1.259),stripe(bottom,.043,.886)*.82,
      .876*stripe(.327-.104*t+.158*sin(t*3.14),.047,.953))
    const under=bell((height+.40+.351*t)/.205)*ramp(1.48,.181,t)
    const ridge=bell((height-top+.094)/.077)*ramp(1.157,.667,t)
    const tint=dye.base.clone().lerp(ivory,.327*under+.162*ridge)
      .lerp(dye.dark,Math.min(1,dark*1.25)).multiplyScalar(.858+.071*phase+.056*sin(47*y+37*z))
    return c.lerp(tint,a)
  }
  const path=(u:number,v:number)=>{
    const y=(v-.5)*2
    const yy=sin(y*(Math.PI*.5-.00005))*(y>0?crown:chin)
    const cross=profile(yy),a=TAU*u
    const x=cross.width*sin(a),z=cos(a)
    return v3(x,yy,z>0?at(x,yy):cross.mid+cross.back*z)
  }
  const chartFace=(p:Vector3):Texel=>{
    const {x,y,z}=p
    const dx=abs(x)
    const near=ring(x,y)
    const side=ramp(.113,.665,z)*ramp(1.022,.753,dx/W)
    const earZone=ramp(.49,.921,dx/W)*ramp(-.14,.294,y)
    const strength=side*(1-earZone)*ramp(crown*1.01,crown*.81,y)
    const lid=1-(1-ramp(.62,1.009,near))*ramp(.12,.47,z)
    const gain=(1.073+.115*x)*(1.023-.263*ramp(-chin*.777,-chin,y))
    const shade=root(p)
    const occlusion=(1.064-.28*ramp(-chin*.42,-chin,y))*(1-.34*shade)
    const fur=bare?patch(study.chest,.671*z-.308*x+.166*y,-.60-.49*y+.22*x,.68*lid,occlusion*1.122):patch(study.flank,.845*z-.034*x+.187*y+.082*sin(y*4),-.765*y+.167*x-.122*z,
      (.871-.229*(dye.tabby||dye.mask?1:0))*lid,occlusion)
    const world=joint.world(p)
    const meeting=joint.overlap(p,world)
    const nape=max(meeting,ramp(.681,-.363,z)*ramp(.796,.45,y))
    const t=temple(p)*(dye.tabby?.828:dye.mask?.561:0)*ramp(.864,.071,meeting)
    fur[2]*=1-t
    return layer(chart(x,y,strength*lid*(1-meeting),gain),fur,
      joint.nape(world,nape*joint.napeWeight(world.y)*(1-t)))
  }
  const across=mini?68:162,down=mini?42:106
  face.surface(across,down,path,p=>{
    const c=hue(p)
    c.multiplyScalar(1-.29*root(p))
    const lid=ramp(1.04,.69,ring(p.x,p.y))*ramp(.03,.4,p.z)
    return c.lerp(ash,lid*.75).multiplyScalar(1-.26*ramp(-chin*.70,-chin,p.y))
  },p=>{
    const {x,y,z}=p
    const front=ramp(-.46,.471,z)
    const cut=ramp(.92,1.6,ring(x,y))*ramp(.36,.81,hypot(x,y+drop))
    const cheek=ramp(.54,1.27,abs(x))*bell((y+.286)/.417)
    const bib=ramp(-.187,-.724,y)*ramp(.143,.88,abs(x))
    const lips=.49*ramp(-chin*.768,-chin*.992,y)
    const volume=f.long?1.71:.91
    const w=front*(cut*(.183+.59*cheek+.29*ramp(.24,crown,y)+volume*bib)+lips)+(.64+.48*bib)*(1-front)
    const direction=v3(x*(.792+.112*sin(y*24))*front,(.96*ramp(-.25,.35,y)-.57-bib*.85)*front-.77*(1-front),-.346)
    const t=temple(p)
    direction.z-=.705*t
    const fringe=root(p)
    direction.y+=t*(.334+.211*sin(8*y+2.736*z))+1.586*fringe
    return direction.normalize().multiplyScalar((w+.204*t+(f.long?.346:1.194)*fringe)/size)
  },5800*size*size,false,chartFace,joint.head)
  const cranium=face.mesh(plate,{count:(across+1)*(down+1),flow:joint.nap})
  cranium.name='Skull, jaw and whisker pads'
  head.add(cranium)
  const eyes:Group[]=[],tufts:Group[]=[]
  const eyelids:((fraction:number)=>void)[]=[]
  const details=new Sculpt('bare')
  const white=new Color('#fdf9ed')
  const dark=new Color('#433837')
  const nose=new Sculpt('bare')
  const leather=new Color(s.nose)
  const noseWidth=flat?.183:square?.195:.179
  const tip=at(0,-drop)
  // The nasal planum has swept wings, two recessed nostrils and a central cleft.
  nose.surface(mini?23:51,mini?10:22,(u,v)=>{
    const t=2*u-1
    const x=t*noseWidth
    const lo=-.11+.122*abs(t)**1.32
    const hi=.076-.053*t*t
    const y=lo*(1-v)+hi*v
    const nostril=.038*bell((abs(t)-.576)/.189)*bell((y-.058*(abs(t)-.675))/.029)
    const crest=.052*max(0,1-t*t)*sin(v*Math.PI)-nostril
    return v3(x,y-drop,at(x,y-drop)+crest+.005)
  },p=>leather.clone().multiplyScalar(.78+.25*bell((p.y+drop-.04)/.028)),undefined,0,false,
  p=>chart(p.x,p.y,.90,1.07))
  const noseMesh=nose.mesh(plate)
  noseMesh.name='Nose leather'
  head.add(noseMesh)
  f.feature.nose.z=tip+.061
  for(const k of [-1,1]){
    const x0=k*.5
    const socket=at(x0,0)
    f.feature.eye.z=socket+.109
    const eye=new Group()
    const cornea=new Sculpt('bare')
    const iris=new Color(k>0&&s.odd||s.iris)
    const pupil=new Color('#0f0e14')
    // Two lid margins meet at the canthi. The convex lens projects between
    // them, so the silhouette is visible even at a strongly oblique angle.
    function eyePoint(u:number,b:number,edge=0){
      const a=2*u-1,r=max(.00002,1-a*a)
      const x=a*f.eye
      const mid=lidSlope*x*k
      const y=mid+b*f.eye*f.aspect*r**(almond?.68:.544)*(.97+.042*b)
      const dome=.11*r*max(0,1-b*b)
      return v3(x0+x,y,at(x+x0,y)+.011+dome+edge)
    }
    cornea.surface(mini?25:65,mini?15:37,(u,v)=>eyePoint(u,2*v-1),(_p,u,v)=>{
      const a=(u-.5)*2,b=(v-.5)*2
      const dist=hypot(a,b*sqrt(max(0,1-a*a)))
      const radial=1+.16*cos(84*Math.atan2(b,a)+dist*3)
      const c=iris.clone().multiplyScalar((.39+.28*bell((b+.45)/.37))*radial)
      c.lerp(pupil,ramp(.46,.333,hypot(a,b*.65)))
      return c.lerp(ash,ramp(.81,1,dist))
    },undefined,0,false,(p,u,v)=>{
      // Keep the pupil dark behind the specular surface. The iris retains
      // its individual radial pattern and the limbus falls under the lid.
      const a=2*u-1,b=(2*v-1)*sqrt(max(0,1-a*a))
      const pupil=hypot(a/(almond?.223:.267),b/.534)
      const open=ramp(.691,1.14,pupil)
      const catchLight=ramp(.076,.387,b)
      const shade=(1.068-.32*ramp(.68,1,v))*(1-.851*(1-open)*(1-catchLight))
      return chart(p.x,p.y,.955,shade)
    })
    const lens=cornea.mesh(plate)
    const glass=new MeshPhongNodeMaterial({shininess:194,specular:0x4a494e,vertexColors:!plate})
    glass.colorNode=lens.material.colorNode
    lens.material.dispose()
    Object.assign(lens,{material:glass})
    lens.name='Cornea and iris'
    eye.position.set(x0,0,socket)
    lens.position.copy(eye.position).negate()
    eye.add(lens)
    eyelids.push(fraction=>{lens.position.z=-socket-.057*fraction**3})
    // Eyelids slide over the same curved cornea. The pupil never changes
    // its proportions. Each pair of margins meets just below the equator.
    for(const dir of [-1,1]){
      const skin=new Sculpt('bare')
      const cols=mini?20:48,rows=mini?7:17
      function margin(u:number,v:number,blink:number){
        const a=2*u-1
        const start=dir*.984*(1-blink)+(-.238*(1-a*a)-dir*.019)*blink
        const prev=eyePoint(u,start)
        const x=x0+f.eye*a*(1+.314*v)
        const r=max(.00002,1-a*a)
        const extent=f.eye*f.aspect
        const boundary=lidSlope*(x-x0)*k+dir*extent*1.972*sqrt(r)
        const y=prev.y+(boundary-prev.y)*v
        const t=(y-lidSlope*(x-x0)*k)/(extent*r**(almond?.68:.544))
        const dome=.11*r*max(0,1-(t/(.97+.042*t))**2)
        const rim=.022+dir*.002+.007*bell(v/.264)
        const envelope=ramp(.61,.047,v)*(1-.862*blink)+.194*blink
        const arc=.052*blink*r*bell(t/1.061)
        const hem=.021*blink*bell((t-dir*.82)/.754)*r
        const z=at(x,y)+max(.012+dome-.054*blink**3,rim+envelope*dome+arc+hem)*ramp(.979,.425,v)
          -.082*(1-blink)*ramp(.024,.481,v)-.002*ramp(.837,.985,v)
        return v3(x,y,z)
      }
      skin.surface(cols,rows,(u,v)=>margin(u,v,0),
        (p,_u,v)=>mix(ash,hue(p),ramp(.026,.152,v)).multiplyScalar(.728+.265*v),
        undefined,0,dir<0,(p,u,v)=>{
          const x=p.x-x0
          const y=dir*f.eye*f.aspect*(1.239+.689*v)*(1-.25*(2*u-1)**2)+lidSlope*x*k
          return layer(chart(p.x,y,ramp(.008,.083,v)*ramp(.934,.561,v),.88+.223*v+.07*dir),
            chart(p.x,lidSlope*x*k+dir*f.eye*f.aspect*1.904*v*sqrt(1-(2*u-1)**2),ramp(.437,.744,v),1.073+.115*p.x))
        })
      const lid=skin.mesh(plate)
      lid.name=dir>0?'Upper eyelid':'Lower eyelid'
      lid.position.copy(lens.position)
      eye.add(lid)
      const positions=lid.geometry.getAttribute('position')
      let last=0
      eyelids.push(fraction=>{
        if(fraction===last)return
        last=fraction
        for(let j=0,index=0;j<=rows;j++)for(let i=0;i<=cols;i++){
          const p=margin(i/cols,j/rows,fraction)
          positions.setXYZ(index++,p.x,p.y,p.z)
        }
        positions.needsUpdate=true
        lid.geometry.computeVertexNormals()
      })
    }
    eyes.push(eye)
    const ear=pinna(f,joint,k,dye,density,plate)
    tufts.push(ear)
    if(s.fur==='bare')continue
    for(let j=0;j<14;j++){
      const x=k*(.21+.066*(j%4)+.024*sin(j*5)),y=-drop-.043-.049*Math.floor(j/3)-.023*(j%2)
      const z=at(x,y)+.004
      const h=.21-.067*j+.093*cos(j*33)
      const span=(W+.48+.25*sin(j*7.32))*(s.fur==='rex'?.65:1)
      const c=mix(white,dark,j%6===0?.77:.19+.18*sin(15*j))
      const curve=(t:number):number[]=>[x+(k*span-x)*t,y+.79*t*(h+.237)-.34*t*t,
        z+.2*sin(Math.PI*t)-(.33+.34*sin(j*16))*t*t,(.0036+.0009*cos(j))*(1-.948*t)]
      details.tube([0,.24,.57,.82,1].map(curve),(_p,_u,t)=>mix(c,white,t*.53),undefined,0,14,4)
    }
    for(let j=0;j<4;j++){
      const x=k*(.467+.057*j),y=.254+.024*sin(j*3.2),z=at(x,y)+.013
      details.tube([[x,y,z,.0029],[x+.085*k,y+.171,z+.087,.0022],
        [x+(.16+.061*j)*k,y+.363-.054*j,z+.133,.0002]],()=>mix(dye.base,ivory,.59),undefined,0,9,4)
    }
  }
  if(details.indices.length)head.add(details.mesh())
  head.add(...eyes,...tufts)
  const blink=(fraction:number)=>eyelids.forEach(update=>update(clamp(fraction)))
  return {head,eyes,tufts,blink}
}
