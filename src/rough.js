import {roadSteps} from './alignment.js'

// A strip is two survey metres long. Only strips next to washouts need
// fine longitudinal samples. All players, wheels and graphics tiers share
// the same millimetre heights, independent of tile order and race direction.
export const bands=12
const row=bands+1
const fields=new WeakMap()
const fade=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
function mixBits(x){
  x=Math.imul(x^x>>>16,0x7feb352d)
  x=Math.imul(x^x>>>15,0x846ca68b)
  return ((x^x>>>16)>>>0)/4294967296
}
function clearance(course,m){
  let d=Math.min(m-9,course.length-m-9)
  const link=course.pavedLink
  if(link)d=Math.min(d,Math.max(link[0]-m,m-link[1]))
  for(const [a,b] of course.bridge)d=Math.min(d,Math.max(a-m,m-b))
  return fade(d/5)
}

// Independent runs of eroded road. The hollow and the low displaced lip
// form a single profile with zero slope at the outer edge. Adjacent pits
// can be paired or staggered without stacking into an impassable trench.
function eroded(course,slot){
  const earth=course.key==='jiang',key=slot*31+(earth?193:971)
  const r=i=>mixBits(key+i)
  if(r(0)>(earth?.83:.67))return
  const m=slot*14+2+10*r(1),side=r(2)<.5?-1:1
  const u=side*(r(3)<.64?.58+.54*r(4):1.69*r(4))
  const depth=(earth?49:36)+(earth?44:40)*r(5)
  const rx=.53+.47*r(6),rz=.62+.84*r(7)
  const slope=(r(8)-.5)*.75
  const other=r(9)
  return {m,u,rx,rz,depth,slope,other}
}
function shape(x,z,rx,rz){
  const q=x*x/(rx*rx)+z*z/(rz*rz)
  if(q>=1.85)return 0
  const bed=Math.max(0,1-q),lip=Math.max(0,1-Math.abs(q-1)*1.18)
  return .17*lip*lip-bed*bed
}
function fill(profile,course,i){
  const m=i*2,earth=course.key==='jiang'
  const p=course.points[i],q=course.points[i+1]
  const width=course.halfWidth
  let steps=roadSteps(p,q,width)
  const slot=Math.floor(m/14)
  const pits=[]
  for(let k=slot-1;k<=slot+1;k++){
    const f=profile.pits[k]
    if(f&&Math.abs(f.m-m-1)<(f.other<.32?5.4:3.65)){
      pits.push(f)
      if(Math.abs(f.m-m-1)<1.12+f.rz||f.other<.32&&Math.abs(f.m+1-m)<2.2)
        steps=Math.max(steps,f.depth<66&&f.rz>1?3:f.rz<.84?5:4)
    }
  }
  // A few broader crosswise humps interrupt the longitudinal wheel ruts.
  const seed=earth?23:71
  const values=new Int8Array(row*(steps+1))
  const gravel=pits.length?new Uint8Array(values.length):null
  for(let j=0;j<=steps;j++){
    const t=m+2*j/steps,weight=clearance(course,t)
    if(!weight)continue
    const drift=.116*Math.sin(t*.203)+.054*Math.sin(t*.64)
    const roll=(earth?6:4)*Math.sin(t*.95+seed)+4*Math.sin(t*.294)
    const crowd=1+.34*Math.sin(t*.094)+.29*Math.sin(t*.48)
    const ripple=Math.sin(t*.26+seed)+.55*Math.sin(t*.79)
    for(let l=1;l<bands;l++){
      const u=width*(l*2/bands-1)
      const worn=(Math.abs(u-drift)-.82)/.48
      const tread=Math.max(0,1-worn*worn)
      let h=roll+(earth?6:4)*ripple*Math.sin(u*1.62+t*.16)
        -(earth?18:12)*crowd*tread*tread+4*Math.cos(u*3.6+t*.94)
      let loose=0
      for(const f of pits){
        const x=u-f.u,z=t-f.m-f.slope*x
        let wear=shape(x,z,f.rx,f.rz)
        if(f.other<.32)wear+=.67*shape(u+f.u,z-1.73,.74,.93)
        else if(f.other>.82)h+=34*Math.max(0,1-z*z*.27-u*u*.17)**2
        h+=f.depth*wear
        loose=Math.max(loose,wear*f.depth)
      }
      const edge=weight*fade((width-Math.abs(u))/.97)
      values[j*row+l]=Math.round(edge*Math.max(-105,Math.min(42,h)))
      if(gravel)gravel[j*row+l]=Math.round(edge*loose*15)
    }
  }
  return {steps,values,gravel}
}
export function roughStrip(course,i){
  let profile=fields.get(course)
  if(!profile){
    const pits=Array.from({length:Math.ceil(course.length/14)},(_,k)=>eroded(course,k))
    profile={strips:new Array(course.n-1),pits}
    fields.set(course,profile)
  }
  return profile.strips[i]??=fill(profile,course,i)
}

// Interpolate on exactly the same two triangles as the visible surface.
export function roughHeight(course,m,offset){
  if(!course.loose||m<=0||m>=course.length||Math.abs(offset)>=course.halfWidth)return 0
  const link=course.pavedLink
  if(link&&m>=link[0]&&m<=link[1])return 0
  const i=Math.floor(m*.5),{steps,values}=roughStrip(course,i)
  const x=(offset/course.halfWidth+1)*(bands/2),y=(m*.5-i)*steps
  const l=Math.min(bands-1,Math.floor(x)),j=Math.min(steps-1,Math.floor(y))
  const k=j*row+l,u=x-l,v=y-j
  const a=values[k],b=values[k+1],c=values[k+row+1],d=values[k+row]
  return .001*(a+(u>=v?(b-a)*u+(c-b)*v:(c-d)*u+(d-a)*v))
}
