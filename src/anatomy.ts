import { Group, Vector3, type Texture } from 'three/webgpu'
import type { Coat } from './coats.ts'
import { paints } from './pigment.ts'
import { Sculpt, TAU, patch, ramp, spline } from './sculpt.ts'
import { frameOf } from './proportions.ts'
import { skull } from './skull.ts'
import { neckJoint } from './nape.ts'
import { mini } from './platform.ts'
import { torso } from './trunk.ts'

const { sin }=Math

export function sculptCat(s:Coat,density=1,plate?:Texture) {
  const dye=paints(s)
  const form=frameOf(s)
  const {study,long}=form
  const cat=new Group()
  const joint=neckJoint(form)
  const features=skull(form,joint,dye,density,plate)
  cat.add(features.head)
  const bare=s.fur==='bare'
  const {trunk,paws}=torso(form,joint,dye,density,plate)
  cat.add(trunk)
  const tail=new Group()
  const plume=Math.min(1,study.tail[3]/39)
  const width=long?.159+.072*plume:bare?.063:s.shape==='round'?.155:s.fur==='rex'?.099:.099+.057*plume
  const pom=s.tail==='pom'
  const bob=s.tail==='bob'||s.tail==='pom'
  const arc=pom?
    [[.021,.539,-1.068,.061],[.11,.552,-1.222,.092],[.307,.621,-1.245,.11],
      [.478,.734,-1.172,.12],[.574,.807,-1.171,.168],[.631,.854,-1.17,.18],
      [.703,.901,-1.161,.148],[.735,.94,-1.155,.101],[.765,.966,-1.151,.003]]:
    bob?[[.021,.478,-1.081,.088],[.158,.478,-1.276,.132],[.33,.519,-1.318,.166],
      [.487,.59,-1.221,.181],[.581,.804,-1.169,.122],[.639,.973,-1.142,.002]]:
    [[.002,.622,-1.031,width*1.24],[.046,.455,-1.235,width*1.176],
      [.172,.272,-1.312,width*1.083],[.44,width+.043,-1.252,width*.997],
      [.754,width-.005,-.983,width*.982],[.904,width-.007,-.553,width],
      [.957,width-.009,-.083,width*1.017],[.947,width-.008,.336,width*1.033],
      [.881,width+.01,.722,width*1.094],[.777,width+.025,.93,width*1.161],
      [.678,width+.029,1.071,width*1.15],[.577,width+.027,1.119,width*.927],
      [.511,width+.031,1.128,width*.658],[.475,width+.037,1.126,.005]]
  if(!bob&&long){
    // The plume rises over the hock, then curls back onto the forefeet.
    // Vary its spread and the reach of the tip with the observed brush.
    const reach=Math.min(.083,Math.max(-.071,(study.tail[2]-69)*.0042))
    for(let i=4;i<arc.length;i++){
      const t=(i-4)/(arc.length-5)
      const crown=Math.sin(Math.PI*t)**1.764
      arc[i][0]+=.048*crown-reach*ramp(.57,1,t)
      arc[i][1]+=.117*crown*plume-.113*ramp(.628,1,t)
      arc[i][2]+=.033*ramp(.636,1,t)
      arc[i][3]*=1+.261*crown*plume
    }
  }
  if(!bob){
    const spread=Math.min(.146,Math.max(-.042,.843*form.hips*form.breadth-.857))
    for(let i=4;i<arc.length;i++){
      const t=(i-4)/(arc.length-5)
      arc[i][0]+=spread*Math.exp(-((t-.224)**2)/.083)
      arc[i][2]+=.048*Math.sin(t*1.82)
      arc[i][3]*=1+(form.stocky?.08:.033)
    }
  }
  if(s.tail!=='none'){
    const swish=new Sculpt(s.fur,density)
    swish.tube(arc,(p,_u,v)=>pom?dye.dark.clone():dye.tail(p,v),(_p,n,_u,v)=>{
      const dir=new Vector3().fromArray(spline(arc,v+.006)).sub(new Vector3().fromArray(spline(arc,v-.006)))
      if(pom)return dir.normalize().addScaledVector(n,.41).multiplyScalar(1.867)
      const tuck=1-.704*ramp(.785,1,v)
      dir.normalize()
      if(long){
        const cross=n.clone().cross(dir).normalize()
        const twirl=.313*sin(7*TAU*_u+8*v+1.436*sin(v*TAU*2))+.101*sin(19*TAU*_u-21*v)
        dir.addScaledVector(cross,twirl).normalize()
      }
      return dir.multiplyScalar((long?1.487:1.294)*(.71+.378*ramp(.06,.74,v))*tuck)
    },5340,mini?55:116,mini?18:46,(p,u,v)=>{
      const height=p.y/(width+.011)-1
      const shade=(.574+.491*ramp(.003,width*1.141,p.y))*(long?1+.122*sin(u*TAU*9+v*7+.97*sin(v*7)):1)
      return patch(study.tail,(1-v)*(dye.tabby?4.14:3.867)-1+.063*sin(TAU*u),
        -.765*height+.198*sin(u*TAU),bare?.236:pom?.821:bob?.529:dye.tabby?.89:.929,pom?.979:shade)
    })
    swish.positions.transform(1,y=>y<.034?.002+.032*Math.exp((y-.034)/.032):y)
    const brush=swish.mesh(plate)
    brush.name='Tail and plume'
    tail.position.set(arc[0][0],arc[0][1],arc[0][2])
    brush.position.copy(tail.position).negate()
    tail.add(brush)
    cat.add(tail)
  }
  return {cat,form,...features,tail,trunk,paws,arc}
}
export type Figure=ReturnType<typeof sculptCat>
