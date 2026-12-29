import { Color, type Vector3 } from 'three/webgpu'
import type { Coat } from './coats.ts'
import { ash, bell, clamp, ivory, mix, ramp } from './sculpt.ts'

const { abs, sin, cos, hypot, floor, exp } = Math
const russet = new Color('#c7743e')
const linen = new Color('#f9e6cd')
const stripe = (x: number, width=.25) => ramp(.35-width*.9,.75-width*.25,cos(x))
const flecks = (x:number,y:number,z:number) => sin(x*85+z*23)*cos(y*110-x*32)*sin(x*16+y*37+z*84)

function spot(x: number, y: number, ring: boolean) {
  let mask = 0, centre = 0
  for(let j=floor(y)-1;j<=floor(y)+1;j++)for(let i=floor(x)-1;i<=floor(x)+1;i++){
    const t = 39*i + 113*j
    const u = x-i-.5-.17*sin(t), v = y-j-.5-.17*cos(t*1.8)
    const r = hypot(u+.07*cos(t+6*v),v*(1.15+.2*cos(t))) + .04*sin(15*u+t)
    mask=Math.max(mask, ramp(ring?.46:.34,ring?.28:.14,r))
    if(ring)centre=Math.max(centre, ramp(.25,.08,hypot(u-.09*sin(t),v)))
  }
  return mask - .66*centre
}

export function paints(s: Coat) {
  const {paint} = s
  const base = new Color(s.base), dark = new Color(s.dark)
  const tabby = ['tabby','mackerel','rosette','mau'].includes(paint)
  const mask = ['rag','point','gloves','shoe'].includes(paint)
  const blaze = ['rag','shoe','tux'].includes(paint)
  const pale = s.shape==='round' && paint==='tabby' || paint==='mau' && s.base==='#d6d2c7'
  const white = pale ? ivory : linen
  const fluffy = s.fur==='silky'||s.fur==='long'||s.fur==='wool'
  function face(p: Vector3) {
    const x=abs(p.x),y=p.y,z=p.z
    const jitter = .015*flecks(p.x,y,z)
    let c=base.clone()
    const view = ramp(-.06,.37,z)
    const mouth = bell((y+.26)/.27)*bell(x/.41)*view
    if(mask){
      const v = paint==='point'||paint==='gloves'
        ? ramp(1.28,.63,hypot(x*1.12,(y+.14)*1.48)+jitter)
        : ramp(1.41,.54,hypot(x,(y+.08)*1.26)+jitter)
      c.lerp(dark,clamp((.19+.86*v)*ramp(-.54,.58,z)))
    }
    if(tabby||paint==='ticked') {
      const crown = stripe(26*(x-.28*y)+.8*sin(14*x+7*y),.3)*ramp(.08,.33,y)
      const brow = stripe(27*(x+.22*y)+2.3*sin(7*x))*ramp(.04,.2,y)
      const cheeks = stripe(32*(y-.26*x)+1.5*sin(x*5),.58)*ramp(.36,.71,x)*ramp(.18,-.02,y)
      c.lerp(dark,Math.max(crown*.94,brow*.58,cheeks*.86)*(paint==='ticked'?.31:1))
      c.lerp(white,clamp(mouth*.95+.59*bell((y-.16)/.069)*bell((x-.39)/.24)*view))
      c.lerp(dark,.6*bell((y+.06+.27*(x-.48))/.026)*ramp(.42,.62,x)*view)
      c.lerp(dark,bell((x-.195)/.021)*bell((y+.083)/.134)*view*.61)
    }
    if(blaze){
      const width = paint==='shoe'?.185:paint==='tux'?.135:.242
      const border = width-.63*y+.02*sin(y*7)+jitter-x
      c.lerp(ivory,clamp(ramp(-.035,.03,border)*ramp(.02,.46,z)+ramp(-.29,-.56,y)*ramp(-.48,.32,z)))
    }
    if(paint==='van'||paint==='calico'){
      c.lerp(p.x>0 || paint==='van' ? russet : dark,
        ramp(.02,.16,x+.07*sin(4*y+p.x))*ramp(-.18,.03,y+x*.24-.21+.05*cos(7*x)+jitter)*ramp(-.63,-.31,z))
    }
    if(paint==='wolf') c.lerp(new Color('#b6887b'),ramp(.73,.31,hypot(x,(y+.18)*1.6))*view)
    if(paint==='chinchilla')c.lerp(dark,.84*ramp(-.25,.49,y)*ramp(.85,.2,z))
    if(paint==='solid') c.lerp(ivory,mouth*(s.dark==='#130f17'?.01:.093))
    const orbit = bell((x-.34)/.22)*bell((y-.006)/.169)*view
    const chin = .24*ramp(-.36,-.72,y)
    c.lerp(russet,.108*bell((x-.445)/.176)*bell((y+.226)/.093)*view)
    if(s.fur==='bare')c.multiplyScalar(1-.15*stripe(58*y+sin(12*x))*bell((y-.34)/.18)*view)
    return c.multiplyScalar(1-.57*orbit-chin+.04*flecks(x,y,z))
  }
  function body(p: Vector3,part:'torso'|'leg'|'haunch'|'foot') {
    const x=abs(p.x), y=p.y, z=p.z
    const leg = part==='leg'||part==='foot'
    let c = base.clone()
    const n = flecks(p.x,y,z)
    const front = ramp(.05,.62,z)
    if(tabby) {
      const v = y+.083*Math.sin(3.1*z+1.3*x)+.02*n
      const u = z+.16*x+.07*cos(8*y)
      const marks = paint==='tabby'
        ? stripe(16*hypot(u*.97,(y-.92)*.74)+1.6*sin(5*u+y),.68)
        : paint==='mackerel'
        ? stripe(25*(u+y*.26)+1.1*sin(11*u+y*4)+.7*cos(y*13),.62)
        : spot(u*4,v*4.4,paint==='rosette')
      const shoulder=part==='leg'?ramp(.68,1.39,y):0
      const ring=stripe(y*23+5*x+5*z+.29*n,.44)*ramp(.15,.42,y)
      c.lerp(dark,(leg?ring*(1-shoulder)+marks*shoulder:marks)*.93)
      c.lerp(white,leg?.52*ramp(.42,.15,y)+.68*front*shoulder:.68*front)
    }
    if(paint==='ticked'||paint==='chinchilla') {
      c.lerp(dark, (.71-.62*front)*ramp(.1,1.05,y)*ramp(.03,-.8,z))
      c.lerp(white,leg?.12:.67*front)
    }
    if(paint==='van'||paint==='calico'){
      if(paint==='calico')c.lerp(p.x>0?dark:russet,ramp(.7,.6,hypot(z+.36,p.x-.23*cos(y*3),y-.79)))
      else c.lerp(russet,ramp(.35,.21,hypot(x,z+.75,y-.6)))
    }
    if(mask) {
      if(leg)c.lerp(dark,paint==='rag'?0:ramp(1.06,.32,y+.018*n))
      else c.lerp(dark,.29*ramp(.64,-.81,z))
    }
    if(blaze||paint==='gloves'){
      if(leg) c.lerp(ivory,ramp(.055,-.03,y+ .03*sin(9*x)+.016*n-(paint==='rag'?1.39:paint==='tux'?.47:.31)))
      else c.lerp(ivory,ramp(.25,.57,z+.14*y-.39*x+.03*n))
    }
    if(paint==='wolf')c.lerp(ash,.4*front)
    const under = part==='torso' ? ramp(1.05,1.68,y)*(.4+.24*front) : 0
    const seam=leg?.29*ramp(.21,0,x)+.21*ramp(.76,.34,z):
      .25*bell((y-.48)/.42)+.21*bell((y-.7)/.53)*bell((x-.207)/.23)*front
    const ao = Math.min(.78,.39*exp(-8*y)+under+seam)
    if(s.fur==='rex'||s.fur==='wool')c.multiplyScalar(1+.105*sin(77*y+4*sin(13*z+8*x)+3*sin(16*x)))
    return c.multiplyScalar(1-ao+.04*n)
  }
  function tail(p:Vector3,t:number) {
    let c=mask||paint==='van'?dark.clone():paint==='calico'?russet.clone():base.clone()
    if(tabby||paint==='van'){
      const ring = stripe(t*61+sin(p.x*6+p.y*7),.5)
      c.lerp(paint==='van'?new Color('#813e1e'):dark,Math.max(.91*ring,ramp(.81,.96,t)))
    }
    if(paint==='chinchilla'||paint==='ticked'||paint==='tux')c.lerp(dark,ramp(.18,.9,t))
    return c.multiplyScalar(.74+.26*ramp(.03,.31,p.y)+.04*flecks(p.x,p.y,p.z))
  }
  const ear = mask||paint==='van'?dark:base
  return { face, body, tail, base, dark, ear, fluffy, mask, tabby }
}
