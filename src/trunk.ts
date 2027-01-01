import type { Texture, Vector3 } from 'three/webgpu'
import { mini } from './platform.ts'
import { Sculpt, bell, clamp, layer, patch, ramp, v3, type Swatch } from './sculpt.ts'
import { scatteredSpots } from './rosettes.ts'
import { sections, skin } from './skin.ts'
import type { NeckJoint } from './nape.ts'
import type { Form } from './proportions.ts'
import type { paints } from './pigment.ts'

const {abs,exp,max,min,sin,cos,sqrt}=Math

// Polynomial smooth union. Broad at the shoulder girdle, much tighter near
// the elbows and toes so the silhouette retains their separate contours.
function join(a:number,b:number,k:number) {
  const d=max(0,k-abs(a-b))
  return min(a,b)-d*d/(4*k)
}
function ellipse(x:number,z:number,w:number,r:number) {
  return (sqrt(x*x/(w*w)+z*z/(r*r))-1)*min(w,r)
}

// Creases in a hairless coat follow different tension lines at the throat,
// shoulder and flexed knee. A narrow valley with a broad raised hem casts a
// soft asymmetric shadow. Derivatives below give the folds their own normals.
function relief(x:number,y:number,z:number){
  const a=abs(x)
  const fold=(t:number)=>{
    const ridge=cos(t)
    return .34*sin(t)-max(0,ridge)**3+.23
  }
  const neck=fold(34.6*(y-.411*x+.109*sin(6*x-2.4*z)+.22*z*z)+1.746*cos(8.36*y+1.11*x))
  const chest=fold(38*(a+.32*y-.24*z)+1.235*sin(7*a+6*y))
  const knee=fold(42*(.91*y+.611*z+.126*z*z+.26*a)+1.978*sin(6.148*y+1.99*z+1.04*a))
  const arm=fold(68*y+1.712*sin(7*y+2*z)+5.415*z+3.217*x)
  return .0092*neck*bell((y-2.119)/.309)*ramp(-.251,.328,z)
    +.0129*chest*bell((y-1.462)/.431)*ramp(.801,1.062,z)
    +.0119*knee*bell((y-.705)/.367)*bell((z-.191)/.452)*ramp(.431,.592,a)
    +.0023*arm*bell((y-.348)/.22)*ramp(.652,.826,z)
}
function parting(x:number,y:number,z:number){
  const angle=Math.atan2(x,z-.524)
  return 18*angle+1.156*sin(7.13*y+angle*3)+.757*sin(9*angle-1.247*y)+1.898*y
}

export function torso(f:Form,joint:NeckJoint,dye:ReturnType<typeof paints>,density:number,plate?:Texture){
  const {s,study,long,breadth:B,height:H,girth,headY,throat}=f
  const body=new Sculpt(s.fur,density)
  const R=girth*(long?1.126:1)
  const rump=B*f.hips
  const bare=s.fur==='bare'
  const curl=s.fur==='wool'||s.fur==='wire'||s.fur==='rex'
  const {spine,top,bib}=joint
  // The knee sits well in front of the hock in a resting cat. Keep a
  // distinct arch over the calf and a long, low support on the floor.
  const thigh=sections([
    [-.104,.082,-.804,-.334,.446],[.005,.254,-1.039,-.062,.481],
    [.151,.329,-1.146,.203,.493],[.352,.386,-1.172,.352,.487],
    [.636,.416,-1.142,.463,.472],[.83,.401,-1.081,.506,.479],
    [1.003,.371,-.985,.482,.483],[1.187,.321,-.874,.397,.461],
    [1.355,.251,-.763,.231,.417],[1.516,.158,-.604,-.048,.378],[1.686,.012,-.365,-.336,.306],
  ])
  const wrist=.157*R+.012
  const arm=sections([
    [.027,.066,.091,wrist,.901],[.184,.151,.163,wrist,.87],
    [.339,.149,.167,wrist+.009,.917],[.598,.175,.198,wrist+.031,.899],
    [.874,.218,.238,wrist+.083,.856],[1.087,.247,.255,wrist+.131,.817],
    [1.286,.249,.274,wrist+.151,.779],[1.516,.239,.269,wrist+.143,.733],
    [1.768,.178,.24,wrist+.127,.58],[1.985,.116,.159,wrist+.079,.496],
    [2.139,.009,.025,wrist+.028,.427]
  ])
  const paws=[-1,1].map(k=>v3(k*wrist,.116*R,.988-k*.035))
  function section(y:number) {
    const h=y/H
    const {waist,cz,depth,xc}=joint.section(y)
    const [,tw,tb,tf,tx]=thigh(h)
    const [,aw,ad,armX,az]=arm(h)
    const ax=armX+(f.stance-.126)*ramp(.12,1.316,h)*ramp(2.02,1.429,h)
    const merge=.073+.236*ramp(.979,1.762,h)
    const fold=.092+.195*ramp(.921,1.603,h)+.073*bell((h-1.19)/.309)
    const rocking=.035*ramp(1.669,.297,h)
    const seatReach=f.reveal*bell((h-.651)/.734)
    const padHeight=(y/R-.092)/.126
    const toeHeight=(y/R-.085)/.117
    const heelHeight=(y/R-.103)/.152
    const base=.001-y
    return (x:number,z:number)=>{
      if(y>top)return .027+y-top
      const X=abs(x)
      const A=x<0?-1:1
      let v=ellipse(x-xc,z-cz,waist,depth)
      if(h<1.686&&z<.774){
        const flank=(x<0?min(1.246,rump+.068*seatReach):rump)*(1-f.taper*bell((h-.43)/.796))
        const swing=x<0?.178*seatReach:0
        let haunch=ellipse(X-tx*flank,z-(tb+tf)*.5-swing,tw*flank,(tf-tb)*.5)
        if(y<.449*R){
          const xx=(X-.496*flank)/(.184*R),zz=(z-.115-swing)/(.436*R)
          const foot=(sqrt(xx*xx+heelHeight*heelHeight+zz*zz)-1)*.151*R
          haunch=join(haunch,foot,.071)
        }
        v=join(v,haunch,fold)
      }
      if(h<2.139&&z>-.033){
        let fore=ellipse(X-ax,z-az+A*rocking,aw*R,ad*R)
        if(y<.356*R&&z>.452){
          const xx=(X-wrist)/R
          const zz=(z-.936+A*.035)/R
          const palm=(sqrt((xx/.16)**2+padHeight*padHeight+(zz/.164)**2)-1)*.124
          let foot=palm
          if(zz>.019&&abs(xx)<.27&&y<.243*R){
            for(let i=0;i<4;i++){
              const side=i-1.5
              const ox=(xx-.087*side)/.063
              const oz=(zz-.143+.016*side*side)/.104
              const toe=(sqrt(ox*ox+toeHeight*toeHeight+oz*oz)-1)*.081
              foot=join(foot,toe,.019)
            }
          }
          fore=join(fore,foot*R,.116*R)
        }
        v=join(v,fore,merge)
      }
      return max(base,v)
    }
  }
  const mesh=skin(mini?.072:.022,top,section)
  mesh.points.forEach((p,i)=>joint.necks(p,mesh.normals[i]))
  const floor=study.shape[3]
  const eyeRow=(study.eyes[1]+study.eyes[3])*.5
  const elbow=.118+(headY-.118)*(floor-study.leg[1])/(floor-eyeRow)
  const sleeve=clamp((elbow/H-1.116)/.596)
  const foreleg=(p:Vector3)=>{
    const top=1.456+.211*sleeve-(long?.219:.112)*bell(p.x/.187)
    return ramp(top,top-.493,p.y/H)*ramp(.467,.692,p.z)*ramp(.763,.538,abs(p.x)/B)
  }
  const spotted=s.paint==='rosette'||s.paint==='mau'
  const smooth=s.paint==='solid'||s.paint==='point'
  const level=(q:number)=>smooth?.221+.611*q:q
  const markings=spotted?scatteredSpots(s,mesh.points,mesh.normals):undefined
  function paint(p:Vector3,n:Vector3){
    if(bare){
      const {x,y,z}=p
      const valley=relief(x,y,z)
      const mottling=sin(33*x+5*y)*sin(26*y-7*z)+.74*cos(79*x-41*z+37*y)
      const warm=.21+.093*sin(5*x-2*y+3*z)+.097*bell((z-.27)/.491)
      return dye.base.clone().lerp(dye.dark,warm)
        .multiplyScalar((.951+valley*11+.032*mottling)*(1-.335*exp(-10*y)))
    }
    const t=foreleg(p)
    if(t>=.999)return dye.body(p,'leg')
    const c=markings?markings(p,n):dye.body(p,'torso')
    if(t>0)c.lerp(dye.body(p,'leg'),t)
    return c
  }
  // Wrinkles and parted locks move along the surface normal after the
  // anatomical volumes have fused. Fibre roots follow the deformed skin.
  if(bare||long||curl){
    mesh.points.forEach((p,i)=>{
      const {x,y,z}=p
      const n=mesh.normals[i]
      const a=Math.atan2(x,z-.486)
      if(bare){
        const d=relief(x,y,z)
        const h=.003
        const grad=v3(relief(x+h,y,z)-d,relief(x,y+h,z)-d,relief(x,y,z+h)-d).multiplyScalar(1/h)
        grad.addScaledVector(n,-grad.dot(n))
        p.addScaledVector(n,d)
        n.addScaledVector(grad,-.733).normalize()
        return
      }
      const wave=31*y+2.551*sin(7*z+6*x)+1.831*sin(16*x-.9*y)+sin(y*6+4*x)
      const fleece=s.fur==='wool'?.021*sin(wave)+.007*cos(1.64*wave):
        .0065*sin(69*y+3*cos(5*a)+2*sin(13*a))
      const fringe=(.026*cos(parting(x,y,z))+.011*sin(38*a-3.25*y))*bib(y)
      p.addScaledVector(n,(curl?fleece:fringe)*ramp(.13,.48,y))
      if(s.fur==='wool'){
        const gradient=v3(cos(7*z+6*x)*.43+.711*cos(16*x-.9*y),1,.637*cos(7*z+6*x))
        gradient.addScaledVector(n,-gradient.dot(n))
        n.addScaledVector(gradient,-.373*cos(wave)*ramp(.17,.49,y)).normalize()
      }
    })
  }

  function dress(p:Vector3,n:Vector3) {
    const {x,y,z}=p
    const h=y/H
    const [,width,back,front]=spine(y)
    const [,w,r,armX,cz]=arm(h)
    const cx=armX+(f.stance-.126)*ramp(.12,1.316,h)*ramp(2.02,1.429,h)
    const sign=x<0?-1:1
    const leg=foreleg(p)
    const u=x/(width*B),v=(z*2-back-front)/(front-back)
    // On a seated figure the fronts of both stifles can share the same
    // depth as the chest. Stop the bib at the inside of the forelimbs.
    const sternum=ramp(1.312,.631,abs(u))+ramp(.969,1.55,h)
    const cover=ramp(.203,.907,v)*ramp(.568,1.154,h)*min(1,sternum)
    const topShade=ramp(throat-.246,headY-.093,y)
    const between=bell(x/.116)*bell((z-.853)/.371)*ramp(1.378,.68,h)
    const under=bell((z-.461)/.26)*bell((h-.596)/.612)
    const cleft=bell((z-.191+.861*(h-.764)**2)/.439)*bell((x-sign*.616*B)/.153)
    const shadow=(1-.294*topShade-.331*exp(-13*y)-.151*between-.216*under-.206*cleft)
      *(1-.164*ramp(-.21,-.812,n.y))
    const lock=long?(.061+.202*bib(y))*cos(parting(x,y,z))+.079*sin(43*x+sin(8*y)):
      .022*sin(34*x+1.02*sin(8*y)+.44*cos(18*y+8*x))
    const elevated=1.031+.078*x+.146*ramp(-.2,.92,n.x)
    const gain=(elevated+lock)*shadow
    // Use different charts for the sternum, sides and paws. Only coverage
    // is interpolated at the shoulder: averaging the UVs themselves would
    // drag the stripes of the forearm over the rib cage.
    // Use the lower jaw and elbow heights to place the first collar
    // stripe. Continue past each end so the pattern never stalls.
    const x0=.894*u+.173*(1-clamp(v))+.024*sin(y*6.4+sin(x*4.27))
    const start=study.chin+7
    const extent=study.leg[1]-start
    const shift=(start-study.chest[1])/study.chest[3]
    const factor=max(1.248,min(2.625,extent/study.chest[3]/max(.286,throat-max(1.12*H,elbow-.11))))
    const y0=min(-.58,max(-1.013,shift))+factor*(throat+.017-y)+.19*u*u+.043*sin(5*x)+.072*(1-v)
    const chestLight=long?1.184:1.286
    const primary=patch(study.chest,x0,y0,cover*.986,gain*chestLight)
    const [a,b,c,d,radius]=sign>0?study.leg:
      [study.far[0],study.leg[1],study.far[1],study.far[2],study.leg[4]*.78]
    const t=clamp((elbow-y)/(elbow-.185*R))
    const toes=ramp(.278,.106,y/R)*ramp(.84,1.045,z+sign*.035)
    const radial=(abs(x)-cx)/(max(w,.156)*R)
    const around=(z-cz)/(max(r,.172)*R)
    const toeX=(abs(x)-wrist)/R
    const ripples=bell(toeX/.013)+bell((abs(toeX)-.087)/.014)
    const grooves=ramp(.949,1.127,z)*ramp(.242,.124,y/R)*ripples
    const wx=sign*(.962*min(1.023,max(-1.023,radial))+.063*sin(around*2.73))
    const armGain=((long?1.463:1.489)-.031*sign-.294*ramp(.822,.466,z))*shadow*(1-.16*grooves)
    // Carry the wrist down over a rounded instep. The last few millimetres
    // of texture run from the carpus to the toes, not straight down the limb.
    const xArm=a+(c-a)*t+radius*wx
    const bend=-3.849*around+1.577*sin(3.85*radial+8.51*t)+3.183*min(1.314,radial*radial)
    const yArm=b+(d-b)*t+(bare?2.38*around:bend*ramp(0,.137,t)*ramp(1,.862,t))
    const xPaw=c+radius*sign*(4.719*toeX-.128*around)
    const yPaw=d+min(27,study.shape[3]-d-5)*(ramp(.222,.025,y/R)*.628+.315*ramp(.871,1.174,z))
    const socks=s.paint==='gloves'||s.paint==='shoe'?ramp(.261,.169,y+.009*sin(17*x)):0
    const armMap:Swatch=[
      xArm+(xPaw-xArm)*toes,yArm+(yPaw-yArm)*toes,
      (bare?.613:.964)*leg,armGain*(1+.162*toes+.208*socks),
    ]
    const mantle=y>headY-.743?joint.nape(p,joint.napeWeight(y)):armMap
    if(bare){
      // The bare flank has a single crease pattern running from the
      // shoulder to the hock. Repeating it produces impossible corners.
      const sat=(t:number)=>Math.tanh(t)
      const side:Swatch=[
        study.flank[0]+study.flank[2]*sat(-1.89*(z-.041)+.32*y+.254*sin(4*x))+7,
        study.flank[1]+study.flank[3]*1.776*sat(1.44*(1.23-h)-.29*z-.211*x),
        .686*ramp(2.07,1.288,h),1.051*gain,
      ]
      const frontSkin:Swatch=[
        study.chest[0]+1.26*study.chest[2]*sat((x-.144)*2.363-.281*z),
        study.chest[1]+1.36*study.chest[3]*sat(1.969*(1.765-h)-.15*x),
        .85*cover,1.163*gain,
      ]
      return layer(mantle,side,frontSkin)
    }
    const bodyDim=1.068-.201*exp(-y*5)-.136*under
    const variegated=dye.tabby&&!spotted
    const ripple=.123*sin(3.1*y+x*6.24)+.061*cos(9*y+2*z)
    // Smooth coats can have a bright rim at the top of the knee patch.
    // Keep the rim local to the thigh instead of tiling it across the ribs.
    const stifle=smooth?1+.237*bell((h-1.096+.397*(z-.201)**2)/.133)*ramp(.38,.76,abs(x)/B):1
    const side=patch(study.flank,(-z-.16)*1.613+y*.29+.45*x+ripple,
      level(1.82*(1.043-h)+.286*z+.087*sin(7.164*x+2*y)),spotted?.11:variegated?.871:.804,gain*bodyDim*1.146*stifle)
    if(v<.192){
      const dorsal=ramp(.121,-.826,v)*(spotted?.084:.752)
      const backMap=patch(study.flank,x*1.994+.448*y+.165*cos(5.16*y+3*x),
        level(1.72*(1.125-h)+.38*z+.129*sin(6.7*x+y)),dorsal,gain*bodyDim*1.091)
      // Front and back charts meet where neither has coverage.
      return layer(mantle,side,backMap)
    }
    return layer(mantle,side,primary)
  }
  body.skin(mesh,paint,(p,n)=>{
    if(p.y<.017||n.y<-.844)return v3(0,0,0)
    const ruff=bib(p.y)*(.85+.19*ramp(-.26,.82,p.z)),leg=foreleg(p)
    const rear=bell((p.y/H-.533)/.559)*bell((p.z+.25)/.713)
    const strength=(.899+(long?.538:.762)*ruff+(long?.551:.294)*rear-.208*leg)*ramp(headY,headY-.364,p.y)
    const toe=ramp(.284,.073,p.y/R)*leg
    const flow=v3(p.x*(.182+ruff*.282)+.093*sin(14*p.x+4*p.y),
      -.96+toe*.62,-.69*ramp(.87,-.18,p.z)-.042+leg*.096+.59*toe)
    if(long){
      const angle=Math.atan2(p.x,p.z-.524)
      const phase=parting(p.x,p.y,p.z)
      const converge=(.425*sin(phase)+.164*sin(phase*2))*ruff
      flow.x-=cos(angle)*converge+.644*p.x*ruff*ramp(.371,1.014,p.z)
      flow.z+=sin(angle)*converge
      flow.z+=.224*ruff*sin(7*p.y+cos(4*angle))
    }
    const locks=long?1+.232*ruff*cos(parting(p.x,p.y,p.z)):1
    return flow.normalize().multiplyScalar(strength*(1-.723*toe)*locks)
  },long?4810:3970,dress)
  body.positions.transform(1,y=>max(.001,y))
  const trunk=body.mesh(plate,{count:mesh.points.length,flow:(x,y,z,i)=>{
    if(y>headY-.655){
      const q=joint.local(mesh.points[i])
      const coords=joint.nap(q.x,q.y,q.z)
      coords[2]*=ramp(headY-.655,headY-.495,y)
      return coords
    }
    const a=x-.707*Math.tanh(5*x)*z+.084*y+.052*sin(5.916*y+6*x)
    return [.54*y-.127*z,1.146*a+.117*sin(3.081*y-2.045*z),.741*ramp(headY-.655,headY-.864,y)]
  }})
  trunk.name='Torso, mantle, haunches and paws'
  return {trunk,paws}
}
