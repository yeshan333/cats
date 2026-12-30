import type { Coat, Shape } from './coats.ts'
import { studyOf, type Study } from './specimens.ts'
import { bell, ramp, v3, type Swatch } from './sculpt.ts'

const {max,min,hypot,sin,abs}=Math
export const homeAngle=-.526
export const homePitch=.074
export function limit(x:number,a:number,b:number){return max(a,min(b,x))}

// skull half-breadth, eye aperture, eyelid height, muzzle projection,
// whisker-pad breadth, pinna base, rib cage breadth, height, foreleg girth.
const forms:Record<Shape,number[]>={
  doll:    [1.34,.218,.78,.60,.42,.505,1.09,1.00,1.03],
  round:   [1.39,.221,.82,.47,.45,.473,1.13,.945,1.10],
  forest:  [1.32,.218,.74,.69,.404,.542,1.05,1.036,1.05],
  wedge:   [1.13,.209,.68,.77,.336,.63,.79,1.028,.82],
  pixie:   [1.19,.218,.77,.47,.397,.68,.806,.956,.85],
  oriental:[1.10,.202,.66,.81,.309,.74,.762,1.054,.765],
  natural: [1.23,.212,.775,.594,.39,.535,.945,.985,.92],
  persian: [1.47,.217,.851,.275,.44,.403,1.174,.919,1.16],
  flat:    [1.41,.218,.84,.31,.462,.435,1.138,.921,1.135],
  lynx:    [1.36,.216,.723,.72,.509,.534,1.084,1.069,1.094],
  sport:   [1.195,.216,.741,.647,.409,.515,.922,1.002,.96],
}
export function frameOf(s:Coat,study:Study=studyOf(s)){
  const [skull,eye,aspect,reach,pad,earRoot,breadth,height,limb]=forms[s.shape]
  const [ax,ay,bx,by]=study.eyes
  const D=hypot(bx-ax,by-ay)
  const mx=(ax+bx)/2,my=(ay+by)/2
  const a=(bx-ax)/D,b=(by-ay)/D
  const unroll=(x:number,y:number)=>[((x-mx)*a+(y-my)*b)/D,((x-mx)*b-(y-my)*a)/D]
  const [shift,rise]=unroll(...study.nose)
  const flat=s.shape==='persian'||s.shape==='flat'
  const square=s.shape==='lynx'
  const pointed=['wedge','oriental','forest'].includes(s.shape)
  const long=['long','silky','wool'].includes(s.fur)
  const stocky=flat||s.shape==='round'
  const chin=limit((study.chin-my)/D,stocky?.891:.76,1.234)
  const drop=limit(-rise,flat?.07:.245,chin-.29)
  const crown=limit((my-study.crown)/D,.665,1.12)
  const roll=-limit(Math.atan2(b,a)*.705,-.189,.189)
  const headTurn=-homeAngle+limit(shift*.59,-.15,.16)-.03
  const tilt=-.062
  const size=limit(D/491*.78+.22*.111,.094,.139)*3.57*height*(long?1.159:1.09)
  const left=unroll(study.ear[0],study.ear[1]),right=unroll(study.ear[2],study.ear[3])
  const earY=limit((left[1]+right[1])*.5+.071,crown+(stocky?.266:.37),2.1)
  const earX=limit((right[0]-left[0])*.5,.65,1.98)
  const top=s.ears==='fold'?crown+.16:s.ears==='curl'?crown+.24:earY+(s.ears==='tips'?.33:0)
  const headY=3.52*height-size*(top+.064+abs(sin(roll))*earX)-(stocky?.14:long?.105:.031)
  const headZ=.832+(pointed||s.fur==='bare'?.056:0)
  const throat=headY-chin*size
  // Resolve the width of the bib, rise of the back, hip spread and the
  // foreleg stance from the measured outline. These modify the 3D volumes,
  // not a camera-space transformation of the completed figure.
  const [shoulderLeft,shoulderRight,rump,floor]=study.shape
  const units=(headY-.068)/(floor-my)
  const headX=limit(((mx-(study.far[1]+study.leg[2])*.5)*units-.067)*.91,.018,.174)
  const width=skull*(s.fur==='bare'?.838:stocky?.947:long?.986:.933)
  const girth=limb*limit(.783+2.32*study.leg[4]*units,.89,1.089)
  const arch=limit(((shoulderRight-mx)*units-.694)*1.207+.087,-.114,.609)
  const bibWidth=limit(.51+.488*(mx-shoulderLeft)*units/(breadth*.521),.922,1.223)
  const hips=limit(1+.552*((rump-mx)*units-1.223),.839,1.111)
  const stance=limit((study.leg[0]-study.far[0]-study.leg[2]+study.far[1])*units*.61,.041,.202)
  const rest:[number,number,number,'YXZ']=[tilt,headTurn,roll,'YXZ']
  function chart(x:number,y:number,amount=1,gain=1):Swatch{
    // The philtrum is the third constraint after the two orbits. Compensate
    // for head yaw in the portrait without skewing the orbital baseline.
    const delta=shift*ramp(0,-drop,y)*bell(x/.87)
    return [mx+D*(a*(x+delta)+b*y),my+D*(b*(x+delta)-a*y),amount,gain]
  }
  const head=v3(headX,headY,headZ)
  const paw=v3(.178*breadth,.12,.963)
  const tuft=earY*.80
  const feature={
    ear:v3(earX*.85,tuft,.08),
    eye:v3(.505,.05,.96),
    nose:v3(-.033,-drop,.98+reach),
  }
  const shoulder=height*1.89
  return {s,study,head,rest,roll,headX,headY,headZ,throat,shoulder,paw,feature,chart,eye,aspect,drop,chin,
    arch,bibWidth,hips,stance,
    width,crown,flat,stocky,square,pointed,long,reach,pad,earRoot,earX,earY,breadth,height,girth,size}
}
export type Form=ReturnType<typeof frameOf>
