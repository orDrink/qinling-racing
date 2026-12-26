import * as T from 'three'
import {at,offset,clamp,mix} from './track.js'
import {col,cube,vertex} from './geometry.js'
import {kerb} from './signals.js'
import {cone} from './markers.js'
import data from './avenueData.json'

const white=col(0xf1eee2),asphalt=col(0x535860),stone=col(0xb0aea9),metal=col(0x637584)
const ochre=col(0xffb216),black=col(0x282d2b)
export const flyWidth=12.6
const width=4.16
const ease=t=>t*t*(3-2*t)
const taper=d=>width*(1-ease(clamp(d/44,0,1)))

// Both tapers have a station on their parent deck and a signed direction.
// The ramp runs from the avenue out to the viaduct, irrespective of race
// direction. The race direction only changes the paint and approach signs.
export const slips=data.roads.filter(r=>r.ramp).map(entry=>{
  const {side,exit,path}=entry,branch=Math.sign(entry.m-3737)
  const inner=side===(exit?branch:-branch)
  const dir=side*(exit?1:-1)
  const m=2*Math.round(entry.m/2)-(inner?8:0)*dir,u=path.at(-1)[1]
  // Leave a full corner radius between the last mapped point and the
  // outside lane. Inner slips join towards the centre, outer slips away.
  const dock=4*Math.round(u/4)+(exit?-branch:branch)*(inner?12:16)
  return {entry,m,side,dir,branch,dock,out:branch*(exit?-1:1)}
})
const first=Math.min(...slips.map(r=>r.m))-44,last=Math.max(...slips.map(r=>r.m))+44
export const approachAt=(station,side,margin=0)=>station>=first-margin&&station<=last+margin&&slips.find(r=>{
  const d=(r.m-station)*r.dir
  return side===r.side&&d>=-14-margin&&d<=44+margin
})
export function flyPose(u){
  const rows=data.flyover
  const along=x=>{
    let i=1
    while(i<rows.length-1&&x>rows[i][0])i++
    const a=rows[i-1],b=rows[i]
    return mix(a[1],b[1],(x-a[0])/(b[0]-a[0]))
  }
  const p=at((along(u-9)+2*along(u)+along(u+9))*.25)
  const [x,,z]=offset(p,u)
  return {...p,x,z,y:at(3737).y+9.4,bank:0}
}
const landing=(r,u,pad)=>vertex(flyPose(u),0,0,r.branch*(flyWidth+pad))
const vec=([x,,z])=>new T.Vector3(x,0,z)
export function rampPath(entry,space){
  const r=slips.find(q=>q.entry===entry)
  const {m,side:s,dir,dock,out,branch}=r,e=kerb(s)
  const p=at(m),half=width/2
  const [x,y,z]=offset(p,e+s*half,-p.bank*s*half)
  const start={x,y,z}
  const handle=vec(landing(r,dock-out*10,half+.38))
  const end=vec(landing(r,dock,half))
  let pts=[vec([x,0,z]),vec(offset(at(m+dir*9),e+s*(half+.27)))]
  for(const [j,u] of entry.path.slice(0,-1)){
    const a=vec(offset(at(j),u))
    if((pts.length>2||(j-m)*dir>12)&&a.distanceTo(pts.at(-1))>5&&a.distanceTo(end)>19)pts.push(a)
  }
  pts.push(handle,end)
  // Round the surveyed vertices while holding the first and last tangents.
  for(let pass=0;pass<3;pass++){
    const row=[pts[0]]
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1],b=pts[i]
      if(i>1)row.push(a.clone().lerp(b,.26))
      if(i<pts.length-1)row.push(a.clone().lerp(b,.74))
    }
    row.push(end);pts=row
  }
  const raw=new T.CatmullRomCurve3(pts)
  // Fair the bends in metres rather than in map nodes. Fixed tangent
  // handles keep the short loops from kinking at the deck boundary.
  const count0=Math.ceil(raw.getLength()/2)
  pts=raw.getSpacedPoints(count0)
  const head=new T.Vector3(p.s*dir,0,-p.c*dir),f=flyPose(dock)
  const tail=new T.Vector3(out*f.c,0,out*f.s)
  for(let i=1;i<=3;i++){
    pts[i].copy(pts[0]).addScaledVector(head,i*2)
    pts[count0-i].copy(end).addScaledVector(tail,-i*2)
  }
  const old=new T.Vector3()
  for(let pass=0;pass<24;pass++){
    old.copy(pts[1])
    for(let i=2;i<count0-1;i++){
      const a=pts[i],b=pts[i+1],x=a.x,z=a.z
      a.x=(2*x+old.x+b.x)*.25;a.z=(2*z+old.z+b.z)*.25
      old.set(x,0,z)
    }
  }
  for(let i=1;i<=6;i++){
    const weight=1-ease(i/7)
    const align=(j,u,v)=>{
      const dx=pts[j].x-u.x,dz=pts[j].z-u.z
      const side=(dx*v.z-dz*v.x)*weight
      pts[j].x-=side*v.z;pts[j].z+=side*v.x
    }
    align(i,pts[0],head);align(count0-i,end,tail)
  }
  const curve=new T.CatmullRomCurve3(pts),length=curve.getLength()
  const count=Math.ceil(length/(space.lite?3.3:2.45)),positions=[]
  const rise=at(3737).y+9.4-y
  for(let i=0;i<=count;i++){
    const t=i/count,d=t*length,q=curve.getPointAt(t),v=curve.getTangentAt(t)
    const dist=Math.min(d,length-d),blend=ease(clamp(dist/23,0,1))
    const bias=(entry.exit?.53:-.53)*blend
    const curveEnd=16
    const run=(dist<curveEnd?dist*dist/(2*curveEnd):dist-curveEnd*.5)/(length-curveEnd)
    const point={x:q.x-bias*v.z,z:q.z+bias*v.x,y:y+rise*(t<.5?run:1-run),
      bank:0,w:mix(half,entry.width*.5,blend),d}
    positions.push(point)
  }
  for(const [i,q] of positions.entries()){
    const a=positions[Math.max(i-1,0)],b=positions[Math.min(i+1,count)]
    const l=Math.hypot(b.x-a.x,b.z-a.z)
    q.c=-(b.z-a.z)/l;q.s=(b.x-a.x)/l
    if(!i){q.c=p.c*dir;q.s=p.s*dir}
    if(i===count){const f=flyPose(dock);q.c=-out*f.s;q.s=out*f.c}
    if(q.d<12)space.block({...q,y:q.y-1},q.w*2+3,8)
    else space.clear(q,0,q.w*2+4,8)
  }
  return {entry,positions,start,length,branch,dock,slip:r}
}

// The auxiliary lane shares the actual edge of the parent ribbon. There is
// no overlapping asphalt polygon, kerb, bridge rail or lamp in its mouth.
function apron(b,p,q,width0,width1,side,upper,d){
  const point=(r,h,x)=>upper?vertex(r,0,h,side*(flyWidth+x)):
    offset(r,kerb(side)+side*x,h-r.bank*side*x)
  const A=(x,h=0)=>point(p,h,x),B=(x,h=0)=>point(q,h,x)
  const band=(x,y,a,c,h,color)=>b.quad(A(x,h),B(y,h),B(c,h),A(a,h),color)
  band(0,0,width0,width1,0,asphalt)
  const outer=(x,h,r,k)=>r(Math.max(0,k+x),h)
  const wall=(x,h,y,z,tint)=>b.quad(outer(x,h,A,width0),outer(x,h,B,width1),outer(y,z,B,width1),outer(y,z,A,width0),tint)
  if(d<39)wall(-.32,.019,-.19,.019,white)
  if(upper){
    band(0,0,width0,width1,-1.47,stone)
    wall(0,-1.47,0,.78,stone)
    wall(0,.78,.15,.78,white)
    wall(.05,.91,.05,1.06,metal)
  }else{
    wall(0,-1.3,0,.14,stone)
    wall(0,.14,.23,.15,white)
    wall(.23,.15,1.72,.14,stone)
    wall(1.72,.14,1.72,-1.3,stone)
  }
  if(d<34&&Math.floor(d/4)%2===0)band(0,0,.13,.13,.024,white)
}

// A short diagonal cone taper closes only the unplayable slip, leaving
// both through lanes and the cycle crossing readable from either direction.
function delineate(b,r,lite){
  const count=lite?4:6
  for(let j=0;j<=count;j++){
    const t=j/count,d=17-14*t,p=at(r.m-r.dir*d),e=kerb(r.side)
    const x=.35+(taper(d)-.73)*t
    cone(b,p,e+r.side*x,lite,.012-p.bank*r.side*x)
  }
  const p=at(r.m),e=kerb(r.side)
  const u=e+r.side*.29
  cube(b,p,u,.01,.47,.83,.47,ochre)
  for(const h of [.17,.49])cube(b,p,u,h,.48,.15,.48,black)
}
export function streetTaper(b,f,r,p,q,m,lite){
  const d=(r.m-m)*r.dir
  if(d<0)return
  apron(b,p,q,taper(d+r.dir),taper(d-r.dir),r.side,false,d)
  if(d===1)delineate(f,r,lite)
}
export function deckTaper(b,p,q,side){
  const mid=(p.u+q.u)*.5
  const r=slips.find(r=>r.branch===side&&(mid-r.dock)*r.out>0&&(mid-r.dock)*r.out<44)
  if(!r)return false
  apron(b,p,q,taper((p.u-r.dock)*r.out),taper((q.u-r.dock)*r.out),side,true,Math.abs(mid-r.dock))
  return true
}
