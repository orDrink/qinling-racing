import {Batch,vc,col,cube} from './geometry.js'
import {offset,clamp} from './track.js'
import {distanceFade} from './transition.js'

// The surveyed feature is the Huiyu River. Its banks constrain the ride,
// but neither a surveyed cycle GPX nor an exact footbridge fix is available.
const crossing=160
const timber=col(0xa27b48),red=col(0xb33b26),steel=col(0x485655),pale=col(0xf0ede1)
function axis(x,z,y,dx,dz){
  const d=Math.hypot(dx,dz)||1
  return {x,z,y,bank:0,c:-dz/d,s:dx/d}
}

function footbridge(b,a,e){
  const len=Math.hypot(e.x-a.x,e.z-a.z),sag=Math.min(1.12,len*.035)
  const point=t=>{
    const y=a.y+(e.y-a.y)*t
    return axis(a.x+(e.x-a.x)*t,a.z+(e.z-a.z)*t,y-sag*4*t*(1-t),e.x-a.x,e.z-a.z)
  }
  for(const t of [0,1]){
    const p=point(t)
    for(const u of [-1.44,1.44]){
      cube(b,p,u,-7,.86,8.19,1.08,steel)
      cube(b,p,u,1.15,.39,5.76,.49,red)
      cube(b,p,u,6.9,.55,.23,.64,pale)
    }
    cube(b,p,0,5.81,3.34,.44,.41,red)
    cube(b,p,0,5.76,2.52,.09,.45,timber)
    cube(b,p,0,-.28,4.15,.28,3.46,timber)
  }
  for(let i=0;i<32;i++){
    const t=i/32,v=(i+1)/32,p=point(t),q=point(v)
    const cable=u=>6.66-4.47*4*u*(1-u)
    const strip=(u,h,w,H,c)=>b.quad(offset(p,u,h),offset(p,w,H),offset(q,w,H),offset(q,u,h),c)
    strip(-1.34,0,1.34,0,i%2?timber:col(0xae8a58))
    for(const s of [-1,1]){
      const u=s*1.31
      strip(u,-.26,u,.03,steel);strip(u,1.24,u,1.36,red)
      strip(u,.53,u,.58,pale)
      if(i%2===0)cube(b,p,u,0,.065,cable(t),.065,steel)
      b.quad(offset(p,u,cable(t)),offset(q,u,cable(v)),offset(q,u,cable(v)+.134),offset(p,u,cable(t)+.134),red)
    }
  }
}

export function greenway(scene,line,space,groundAt,lite){
  const start=34,end=line.length-25
  const redway=col(0xc14d38),linePaint=col(0xffdf9d),rail=col(0xa8784b)
  const span=(j,s)=>{
    const [x,z,y,u,v]=line[j],r=Math.hypot(u,v)
    const reach=r+3.8+2.1*Math.sin(j*.075)+1.7*Math.cos(j*.034)
    const X=x+u*s*reach/r,Z=z+v*s*reach/r
    const h=groundAt(X,Z)
    return {x:X,z:Z,y:Math.max(y+2.35,Math.min(y+5.7,(h??y)+.28))}
  }
  const ends=[]
  for(const [lo,hi,s] of [[start,crossing,-1],[crossing,end,1]]){
    const knots=[]
    for(let j=lo;j<=hi;j++)knots.push(span(j,s))
    const path=knots.map((v,i)=>{
      const a=knots[Math.max(0,i-1)],c=knots[Math.min(knots.length-1,i+1)]
      const avg=k=>(a[k]+2*v[k]+c[k])*.25
      const p=axis(avg('x'),avg('z'),avg('y'),c.x-a.x,c.z-a.z)
      space.clear(p,0,3,8)
      return p
    })
    ends.push(s<0?path[path.length-1]:path[0])
    const mat=distanceFade(vc(),lite?184:340,lite?265:450)
    for(let base=0;base<path.length-1;base+=42){
      const b=new Batch()
      for(let i=base;i<Math.min(path.length-1,base+42);i++){
        const p=path[i],q=path[i+1]
        const strip=(l,r,a,h,c)=>b.quad(offset(p,l,a),offset(p,r,h),offset(q,r,h),offset(q,l,a),c)
        strip(-1.36,1.36,0,0,redway)
        for(const d of [-1,1]){
          strip(d*1.35,d*1.35,0,-.46,steel)
          strip(d*1.18,d*1.27,.012,.012,linePaint)
        }
        if(!lite&&i%2===0)strip(-.045,.045,.014,.014,pale)
        const u=s*1.31
        strip(u,u,1.03,1.15,rail)
        if(!lite)strip(u,u,.45,.53,timber)
        cube(b,p,u,0,.087,1.2,.089,steel)
        cube(b,p,0,-6,.5,5.87,.54,steel)
        if(i%35===7){
          cube(b,p,-u,0,.12,2.4,.12,steel)
          cube(b,p,-u,2.35,.53,.13,.54,pale)
        }
      }
      b.draw(scene,mat).name='Huiyu greenway'
    }
  }
  const b=new Batch()
  footbridge(b,...ends)
  const bridge=b.draw(scene,distanceFade(vc(),435,560),true)
  bridge.name='Beikuanping footbridge'
  bridge.userData.anchors=ends
}
