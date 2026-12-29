import { Color, Group, MeshBasicMaterial, Vector3 } from 'three/webgpu'
import type { Coat } from './coats.ts'
import { paints } from './pigment.ts'
import { Sculpt, TAU, ash, bell, clamp, ivory, mix, ramp, spline, v3 } from './sculpt.ts'

const { abs, exp, cos, sin, sqrt, max, min, hypot } = Math
type Palette = ReturnType<typeof paints>
const outline = new Color('#362129')
const out = new Color('#f6b5a5')
const whisker = new Color('#fff8e9')

// x/y/z radii, ear scale and splay, eye width, nose projection, muzzle length,
// chest breadth and shoulder height are independent of coat colour.
const builds = {
  doll:     [.846,.743,.690,1.00,.045,.187,.145,.232,1.02,1.00],
  round:    [.894,.780,.725, .83,.065,.195,.123,.203,1.10,.95],
  forest:   [.795,.743,.667,1.04,.045,.173,.178,.267,1.02,1.02],
  wedge:    [.744,.733,.660,1.23,.145,.171,.195,.268, .82,1.04],
  pixie:    [.800,.670,.660,1.32,.205,.207,.126,.192, .83,1.00],
  oriental: [.722,.747,.668,1.42,.218,.171,.217,.285, .76,1.05],
  natural:  [.807,.733,.682,1.01,.040,.180,.159,.239, .94,1.00],
  persian:  [.912,.770,.691, .77,.012,.202,.073,.121,1.11,.91],
  flat:     [.883,.780,.700, .82,.034,.201,.084,.133,1.08,.92],
  lynx:     [.808,.754,.701,1.15,.005,.168,.223,.285,1.04,1.06],
  sport:    [.758,.725,.687,1.09,.078,.177,.182,.252, .91,1.01],
}

function eye(s: Coat, sign: number, radius: number, x: number, at: (x:number,y:number) => number) {
  const iris = new Color(sign>0 && s.odd || s.iris)
  const g = new Group()
  const almond = ['forest','oriental','wedge','sport','lynx'].includes(s.shape)
  const scaleY = almond?.86:.96
  const eye = new Sculpt('bare')
  const height = radius*scaleY
  const depth = (r:number) => radius*(.056+.39*(1-r*r))
  const pos = (a:number,b:number,z:number) => {
    const u=x+a*radius, v=b*height + sign*a*(almond?.022:.003)
    return v3(u,v,at(u,v)+z)
  }
  const shape = (t:number,r:number) => pos(cos(t)*r,sin(t)*r*(almond?.79+.21*abs(sin(t)):1),depth(r))
  const pupil = new Color('#151219')
  const shadow = new Color('#241e26')
  const pearl=new Color('#deeff6')
  const reflected=new Color('#908481')
  eye.surface(200,54,(u,v)=>shape(u*TAU,1.1-.0001-v*1.0998),(_p,u,v)=>{
    const a=u*TAU,r=1.1*(1-v)
    const y=r*sin(a),x=r*cos(a)
    const ray=.12*sin(87*a+sin(53*a)+r*3)+.16*cos(41*a+sin(74*a))+.08*cos(27*a)
    const inner=hypot(x*1.142,y-.044)
    const c=iris.clone().multiplyScalar(max(.08,.77+.47*bell((y+.68)*2)-.7*ramp(-.38,.48,y)+ray))
    c.lerp(shadow,ramp(.80,1.0,r))
    c.lerp(ivory,.125*bell((inner-.745)/.038)*(1+ray*2))
    c.lerp(pupil,ramp(.719,.686,inner))
    // A cool window and soft reflected warm wall on the corneal dome.
    c.lerp(reflected,.12*ramp(-.04,.71,y))
    c.lerp(pearl,.18*bell((y-.41+.23*x*x+.125*x)/.25)*ramp(.95,.42,r))
    const glint=bell((x+.37)/.48)*bell((y-.38+.11*x)/.242)*ramp(.95,.42,r)
    c.lerp(pearl,.21*glint*(1-.87*bell((x+.214)/.034)))
    c.lerp(ivory,.31*bell((y+.784)/.072)*bell((x-.136)/.41))
    if(r>1) return mix(shadow,outline,.8).multiplyScalar(y>0?.38:1.4)
    return c
  })
  for(const [a,b,r] of [[-.381,.368,.165],[.347,-.453,.048],[-.114,.477,.066]]){
    const p = pos(a,b,depth(hypot(a,b))+.003)
    eye.ellipsoid(p,v3(r*radius,r*radius*.97,r*radius*.67),()=>new Color('#fffefa'),undefined,0,20)
  }
  const gem=eye.mesh()
  gem.material.dispose()
  const glass = new MeshBasicMaterial({vertexColors:true})
  g.add(Object.assign(gem,{material:glass}))
  g.position.x=x
  g.position.z=at(x,0)
  gem.position.x=-x
  gem.position.z=-g.position.z
  return g
}

function ears(s:Coat,sign:number,W:number,H:number,Z:number,scale:number,splay:number,dye:Palette,density:number) {
  const a = new Sculpt(s.fur,density)
  const fold = s.ears==='fold', curl = s.ears==='curl'
  const tilt=splay
  // A continuous closed shell folds back at the rim. The central patch sits
  // lower than the leading edge so the pink interior stays inside the ear.
  function shell(u:number,t:number) {
    const arc = u*TAU, dx=sin(arc), dz=cos(arc)
    // Fold the outer wall around a curved centre line. The top of the fold
    // points forward. In a Curl the open ear rolls away from the forehead.
    if(fold||curl){
      const sweep=fold?2.48*ramp(.18,.86,t):-2.21*ramp(.39,.98,t)
      const radius=(fold?.29:.319)*(1-.99992*t)**(fold?.67:.455)
      const x=(fold?.55-.042*t:.53+.087*t)*W/.846+dx*radius
      const d=(dz*.56-.215*dx)*radius*(1-.46*t)-.081*max(0,dz)**3*sin(Math.PI*t)
      const y0=fold?H*.44+.4*sin(2.68*t)-.174*t**3:H*.45+.463*sin(2.061*t)
      const z0=fold?.093+.48*ramp(.16,1,t):.044-.102*t-.309*ramp(.42,1,t)
      return v3(x*sign,y0-.124*dx*(1-t)-d*sin(sweep),z0+d*cos(sweep))
    }
    const width=(.333+.035*sin(t*Math.PI))*(1-.99997*t)**.68
    const x = (.514+(.16+tilt)*t)*W/.846 + dx*width*(.9+.1*scale)
    const y=H*.43+scale*.765*t-dx*.146*(1-t)+dz*.057*sin(.09*t)
    const hollow = .195*max(0,dz)**4*sin(Math.PI*t)**.84
    const z=.032-.116*t+(dz*.76-.29*dx)*width-hollow-.038*ramp(.19,1,t)
    return v3(x*sign,y,z)
  }
  const skin = s.fur==='bare'?new Color('#dc9589'):new Color('#e4a09c')
  const coat = s.paint==='calico' ? sign<0?ash:new Color('#c4773e') : dye.ear
  const pink = (u:number,t:number) => ramp(.39,.78,cos(u*TAU))*ramp(.89,.66,t)*ramp(.09,.29,t)
  a.surface(68,42,shell,(_p,u,t)=>{
    const c = mix(coat,skin,pink(u,t)*(fold?.24:1))
    const light=fold?.73+.32*bell((t-.43)/.23):.53+.43*t
    return c.multiplyScalar(light+.17*sin(u*TAU+1.1))
  },(_p,_n,u,t)=>v3(-sign*.09,.52,-.06).multiplyScalar(.71-.44*pink(u,t)),4400,sign<0)
  if(s.fur!=='bare'&&!fold){
    for(let i=0;i<41;i++){
      const t=.16+.44*(i/41)
      const p=shell(-.111+.032*sin(24*i),t)
      const w=.067+.182*(1-t)*(.54+.46*cos(i*14))
      a.tube([[p.x,p.y,p.z,.0036],[p.x+sign*w*.43,p.y+.04,p.z+.043,.0027],
        [p.x+sign*w*.96,p.y+.082+.063*cos(i),p.z+.026,.0004]],()=>mix(coat,ivory,.38+.17*cos(i)),undefined,0,5,4)
    }
    if(s.ears==='tips') {
      const p=shell(.2,.966)
      for(let i=0;i<18;i++) {
        const x=p.x+.04*cos(i*7), h=.08+.14*(.5+.5*sin(i*23))
        a.tube([[x,p.y-.082,p.z,.007],[x+sign*.01,p.y+.064,p.z-.016,.004],
          [x+sign*(.052+.041*sin(i*4)),p.y+h,p.z-.05,.0004]],()=>dye.dark,undefined,0,6,5)
      }
    }
  }
  const ear = new Group()
  ear.position.set(sign*.52*W/.846,H*.43,0)
  const shellMesh = a.mesh()
  shellMesh.position.copy(ear.position).negate()
  ear.add(shellMesh)
  return ear
}

function portrait(s: Coat,dye:Palette,density:number) {
  const [W,H,Z,scale,splay,R,depth,drop] = builds[s.shape]
  const face = new Sculpt(s.fur,density)
  const head = new Group()
  const X = W*(s.shape==='pixie'?.443:.411)
  const width = (h: number) => W*(1+.039*bell((h+.20)/.27)
    - (['wedge','oriental','forest','pixie'].includes(s.shape)?.21:.087)*ramp(-.02,-.77,h))
  const at = (x:number,y:number) => {
    const q = sqrt(max(0,1-(x/width(y))**2-(y/H)**2))
    const muzzle = bell((abs(x)-.11)/(s.shape==='lynx'?.226:.183))*bell((y+drop+.06)/.21)
    const bridge = bell(x/.129)*bell((y+drop*.47)/.29)
    const cheek = bell((abs(x)-.399)/.22)*bell((y+.207)/.16)
    const socket = bell((abs(x)-X)/.193)*bell(y/.139)
    return Z*q + (depth*muzzle+.068*bridge+.055*cheek-.017*socket)*ramp(.01,.58,q)
  }
  function length(p: Vector3) {
    if(p.z<.19)return .94
    const eye = hypot((abs(p.x)-X)/R,p.y/(R*.93))
    const near = ramp(.97,1.76,eye)
    return (.17+.98*ramp(.34,.89,hypot(p.x,p.y)))*near
  }
  face.surface(158,94,(u,v)=>{
    const b=(v-.5)*(Math.PI-.0002)
    const y=H*sin(b), x=width(y)*cos(b)*sin(u*TAU)
    return v3(x,y,cos(u*TAU)>0?at(x,y):Z*cos(b)*cos(u*TAU))
  },p=>dye.face(p),(p)=>{
    const f=ramp(-.13,.36,p.z)
    const y = .59*ramp(-.28,.33,p.y)-.452
    return v3(p.x*(1.16+.16*sin(p.y*42))*f,y*f-.42*(1-f),-.54).normalize().multiplyScalar(length(p))
  },6400)

  const nose = new Sculpt('bare')
  const tip = at(0,-drop)+.033
  const ncol = new Color(s.nose)
  nose.surface(40,28,(u,v)=>{
    const t=(v-.5)*(Math.PI-.0002), a=TAU*u
    const x=sin(a)*(.094+.04*sin(t))*cos(t)
    return v3(x,-drop+.062*sin(t)+.009*bell(x/.047),tip+.048*cos(a)*cos(t))
  },p=>ncol.clone().multiplyScalar(1-.52*ramp(-drop,-drop-.044,p.y)))
  nose.ellipsoid(v3(-.021,-drop+.031,tip+.045),v3(.021,.008,.007),()=>mix(ncol,ivory,.58))
  const line = new Color('#633d36')
  const smile = (x:number,y:number,w:number) => [x,y,at(x,y)+.017,w]
  nose.tube([[0,-drop-.024,tip,.012],smile(0,-drop-.09,.009),smile(0,-drop-.12,.008)],()=>line,undefined,0,10,7)
  const eyes=[], tufts=[]
  for(const sign of [-1,1]){
    nose.ellipsoid(v3(sign*.056,-drop-.007,tip+.032),v3(.014,.01,.007),()=>mix(ncol,line,.75))
    nose.tube([smile(0,-drop-.105,.009),smile(sign*.047,-drop-.146,.011),
      smile(sign*.115,-drop-.15,.009),smile(sign*.173,-drop-.112,.003)],()=>line,undefined,0,17,8)
    eyes.push(eye(s,sign,R,sign*X,at))
    tufts.push(ears(s,sign,W,H,Z,scale,splay,dye,density))
    if(s.fur==='bare')continue
    const hair = dye.mask&&s.paint!=='rag'||s.base==='#302c32'?whisker:new Color('#b59580')
    for(let i=0;i<8;i++) {
      const x=sign*(.192+.05*(i%3)), y=-drop+.052-.037*(i%4)-.015*(i%2)
      const z=at(x,y)+.008
      face.ellipsoid(v3(x,y,z),v3(.008,.007,.009),()=>mix(dye.base,ash,.47),undefined,0,8)
      const lift=.072-.04*i
      const end=(W+.19+.067*sin(17*i))*(s.fur==='rex'?.76:1)
      nose.tube([[x,y,z,.0032],[sign*.46,y+lift*.48+.025,z+.084,.0033],
        [sign*.8*end,y+lift*.81+.024,z+.099-.052*cos(13*i),.0022],
        [sign*end,y+lift-.063,z+.075-.188*cos(i*8),.0003]],(_p,_u,v)=>mix(hair,whisker,v),undefined,0,16,5)
    }
    for(let j=0;j<2;j++){
      const x=sign*(.26+.048*j), y=.215+.026*j, z=at(x,y)
      nose.tube([[x,y,z,.0025],[x+sign*.046,y+.099,z+.061,.0016],
        [x+sign*(.05+.049*j),y+.177-j*.041,z+.074,.0003]],()=>mix(whisker,dye.base,.48),undefined,0,10,4)
    }
  }
  head.add(face.mesh(),nose.mesh(),...eyes,...tufts)
  return {head,eyes,tufts}
}

export function sculptCat(s:Coat,density=1) {
  const dye=paints(s)
  const build=builds[s.shape]
  const [B,H]=build.slice(-2)
  const cat=new Group()
  const features=portrait(s,dye,density)
  const {head}=features
  head.position.set(0,2.235*H,.31)
  head.rotation.set(-.087,.216,-.083,'YXZ')
  cat.add(head)

  const body = new Sculpt(s.fur,density)
  const curly = ['rex','wire','wool'].includes(s.fur)
  const spine=[
    [.01,.14,.012,-.17],[.47,.11,.63,-.17],[.608,.32,.816,-.154],
    [.647,.71,.806,-.123],[.603,1.04,.716,-.017],[.548,1.35,.575,.137],
    [.498,1.58,.526,.211],[.47,1.82,.465,.246],[.28,2.03,.29,.26],[.01,2.11,.009,.26],
  ]
  body.surface(92,64,(u,v)=>{
    const [rx,y,rz,z]=spline(spine,v)
    const wave=curly?.013*sin(68*y+3*cos(30*u)):.006*sin(24*u*TAU+2*sin(y*7))
    const bib=dye.fluffy?.132*bell((y-1.38)/.342):0
    const r=1+wave+bib
    return v3(B*rx*sin(TAU*u)*r,y*H,z+rz*cos(TAU*u)*r)
  },p=>dye.body(p,'torso'),p=>{
    const bib = bell((p.y-1.36)/.37)
    return v3((.52+.45*bib)*p.x+.107*cos(21*p.x),-.93,-.26+.23*sin(11*p.x)).multiplyScalar(.72+1.05*bib)
  },3700)
  const paws: Vector3[]=[]
  for(const k of [-1,1]){
    const h = v3(.523*k*B,.54,-.288)
    body.ellipsoid(h,v3(.355*B,.54,.59),p=>dye.body(p,'haunch'),p=>v3(.11*k,-.78,.34*p.z),3000)
    const forward=k===1?.017:0
    body.ellipsoid(v3(k*.526*B,.132,.255),v3(.23*B,.125,.328),p=>dye.body(p,'foot'),()=>v3(.16*k,-.3,.43),2400)
    const leg=[
      [.006,.121,.009,.673],[.165,.208,.181,.665],[.165,.41,.171,.604],
      [.184,.716,.205,.553],[.212,1.05,.245,.434],[.183,1.25,.219,.313],[.009,1.464,.014,.23],
    ]
    const toeWidth=.227*B
    body.surface(48,38,(u,v)=>{
      const [rx,y,rz,z]=spline(leg,v)
      return v3(k*B*(.235+.084*y*y-.039*ramp(.91,1.32,y))+sin(TAU*u)*rx*B,y*H,z+rz*cos(TAU*u)+forward)
    },p=>dye.body(p,'leg'),()=>v3(.04*k,-.43,.09),3700)
    const pad=v3(k*.246*B,.151,.754+forward)
    paws.push(pad)
    body.surface(56,30,(u,v)=>{
      const a=u*TAU,b=(v-.5)*(Math.PI-.0005)
      const x=toeWidth*sin(a)*cos(b)
      const toes=.03*bell((abs(x)-toeWidth*.337)/.022)*ramp(.27,.85,cos(a))
      return v3(x,.157*sin(b)-toes*.46,.267*cos(a)*cos(b)-toes).add(pad)
    },p=>dye.body(p,'foot').multiplyScalar(1-.23*bell((abs(p.x-pad.x)-toeWidth*.337)/.018)*ramp(.784,.94,p.z)),
    ()=>v3(.055*k,-.24,.28),5200)
  }
  for(let i=1;i<body.positions.length;i+=3)body.positions[i]=max(.001,body.positions[i])
  const trunk=body.mesh()
  cat.add(trunk)
  const swish=new Sculpt(s.fur,density)
  const tail=new Group()
  const fluffy = dye.fluffy
  const w=fluffy?.202:s.fur==='bare'?.072:.145
  const arc = s.tail==='pom'||s.tail==='bob'
    ? [[.01,.44,-.83,.08],[.18,.36,-.984,.13],[.41,.323,-1.089,.14],
       [.54,.406,-1.126,.195],[.635,s.tail==='bob'?.57:.42,-1.11,.123],[.69,s.tail==='bob'?.67:.43,-1.08,.001]]
    : [[0,.435,-.747,.112],[.419,.322,-.937,w*.72],[.873,w+.06,-.815,w*.91],
      [1.169,w+.047,-.485,w],[1.253,w+.05,.051,w*1.05],[1.15,w+.055,.552,w*1.05],
      [.942,w+.065,.869,w],[.747,w+.077,1.023,w*.91],[.63,w+.079,1.069,w*.66],[.543,w+.081,1.083,.002]]
  if(s.tail!=='none'){
    swish.tube(arc,(p,_u,v)=>dye.tail(p,v),(_p,_n,_u,v)=>{
      const dir=new Vector3().fromArray(spline(arc,v+.006)).sub(new Vector3().fromArray(spline(arc,v-.006)))
      return dir.normalize().multiplyScalar(1.24)
    },4500,96,40)
    // Compress the underside of the plume as the fibres bend against the
    // ceramic. Match the slope of the uncompressed surface at the boundary.
    for(let i=1;i<swish.positions.length;i+=3){
      const y=swish.positions[i]
      if(y<.034)swish.positions[i]=.002+.032*Math.exp((y-.034)/.032)
    }
    const brush=swish.mesh()
    tail.position.set(0,.435,-.747)
    brush.position.copy(tail.position).negate()
    tail.add(brush)
    cat.add(tail)
  }
  return {cat, ...features, tail, trunk, paws}
}
export type Figure = ReturnType<typeof sculptCat>
