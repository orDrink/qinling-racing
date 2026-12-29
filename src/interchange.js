import * as T from 'three'
import {at,offset,clamp,mix} from './track.js'
import {col,cube,vertex} from './geometry.js'
import {kerb} from './signals.js'
import {cone} from './markers.js'
import data from './avenueData.json'

const white=col(0xf1eee2),asphalt=col(0x42474b),stone=col(0xb0aea9),metal=col(0x637584)
const ochre=col(0xffb216),black=col(0x282d2b)
export const flyWidth=12.6
const width=4.92,parallel=8,runout=52
const ease=t=>t*t*(3-2*t)
// Constant lateral rate through the middle with eased 9 m end tangents.
export function taper(d){
  const length=runout-parallel,t=clamp(d-parallel,0,length),r=9
  const integral=t<r?t*t/(2*r):t>length-r?length-r-(length-t)**2/(2*r):t-r/2
  return width*(1-integral/(length-r))
}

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
const first=Math.min(...slips.map(r=>r.m))-runout,last=Math.max(...slips.map(r=>r.m))+runout
export const approachAt=(station,side,margin=0)=>station>=first-margin&&station<=last+margin&&slips.find(r=>{
  const d=(r.m-station)*r.dir
  return side===r.side&&d>=-14-margin&&d<=runout+margin
})
function flyCentre(u){
  const rows=data.flyover
  const along=x=>{
    let i=1
    while(i<rows.length-1&&x>rows[i][0])i++
    const a=rows[i-1],b=rows[i]
    return mix(a[1],b[1],(x-a[0])/(b[0]-a[0]))
  }
  return offset(at((along(u-9)+2*along(u)+along(u+9))*.25),u)
}
export function flyPose(u){
  // G242 is oblique to the avenue. Use the chord through the adjacent
  // deck samples for its tangent, even at the short northbound slips.
  const [x,,z]=flyCentre(u),a=flyCentre(u-4),b=flyCentre(u+4)
  const dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz)
  return {x,z,c:dx/l,s:dz/l,y:at(3737).y+9.4,bank:0}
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
    const bias=(entry.exit?1:-1)*(.53*blend+.5*ease(clamp((dist-3)/20,0,1)))
    const setback=s*ease(clamp((d-3)/13,0,1))*ease(clamp((40-d)/22,0,1))*.63
    const curveEnd=16
    const run=(dist<curveEnd?dist*dist/(2*curveEnd):dist-curveEnd*.5)/(length-curveEnd)
    const point={x:q.x-bias*v.z+p.c*setback,z:q.z+bias*v.x+p.s*setback,y:y+rise*(t<.5?run:1-run),
      bank:0,w:mix(half,Math.max(2.36,entry.width*.5),blend),d}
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
  const headEnd=Math.round(14*count/length),tailStart=count-Math.round(8*count/length)
  return {entry,positions,start,length,branch,dock,slip:r,headEnd,tailStart}
}

// Clip the returning pavement to the actual inside parapet. A full-width
// sidewalk would project into the short parallel leg of the shallow slips.
export function walkWidths(streets){
  const widths=new Map()
  for(const {slip:r,positions} of streets){
    if(!r)continue
    let i=1
    for(let d=14;d<66;d+=2){
      const m=r.m+r.dir*d,p=at(m)
      const project=q=>{
        const [x,,z]=offset(q,-r.dir*r.side*q.w)
        return {along:((x-p.x)*p.s-(z-p.z)*p.c)*r.dir,
          gap:((x-p.x)*p.c+(z-p.z)*p.s-kerb(r.side))*r.side}
      }
      while(i<positions.length-1&&project(positions[i]).along<0)i++
      const a=project(positions[i-1]),b=project(positions[i])
      if(b.along<=a.along)break
      const width=mix(a.gap,b.gap,-a.along/(b.along-a.along))-.4
      if(width>=6.04)break
      widths.set(m*r.side,width)
    }
  }
  return widths
}

// Stitch the triangular gore to both parent polylines. The bridge uses a
// 4 m grid, the avenue a 2 m grid, and the ramp uses a different LOD step.
// Preserve every boundary vertex instead of covering a gap with a flat decal.
export function trafficIslands(b,road){
  const {positions:line,slip:r,headEnd,tailStart}=road
  for(const upper of [false,true]){
    const count=upper?line.length-1-tailStart:headEnd,steps=upper?2:7
    const main=[],ramp=[]
    for(let j=0;j<=steps;j++)main.push(upper?
      landing(r,r.dock-r.out*j*4,0):offset(at(r.m+r.dir*j*2),kerb(r.side)))
    for(let j=0;j<=count;j++){
      const p=upper?line[line.length-1-j]:line[j]
      ramp.push(offset(p,p.w*(upper?r.branch*r.out:-r.side*r.dir)))
    }
    const lerp=(a,c,t,h=0)=>[mix(a[0],c[0],t),mix(a[1],c[1],t)+h,mix(a[2],c[2],t)]
    const point=(row,t)=>{
      const d=(row.length-1)*t,i=Math.min(row.length-2,Math.floor(d))
      return lerp(row[i],row[i+1],d-i)
    }
    let a=main[0],c=ramp[0]
    for(let i=1,j=1;i<=steps||j<=count;){
      const t=Math.min(i/steps,j/count)
      if(i/steps<=t)i++
      if(j/count<=t)j++
      const u=point(main,t),v=point(ramp,t)
      b.quad(a,u,v,c,asphalt)
      if(upper)b.quad(...[a,u,v,c].map(p=>[p[0],p[1]-1.05,p[2]]),stone)
      a=u;c=v
    }
    const marker=(t,x)=>lerp(point(main,t),point(ramp,t),x,.032)
    for(const t of (upper?[.72]:[.42,.60,.78]))for(const x of [.04,.96]){
      b.quad(marker(t,x),marker(t+.08,.5),marker(t+.11,.5),marker(t+.03,x),white)
    }
    const base=lerp(a,c,.5),axis=upper?flyPose(r.dock-r.out*8):at(r.m+r.dir*14)
    const post={x:base[0],y:base[1],z:base[2],bank:0,c:axis.c,s:axis.s}
    const end=h=>[a[0],a[1]+h,a[2]],side=h=>[c[0],c[1]+h,c[2]]
    b.quad(end(-1.05),side(-1.05),side(0),end(0),stone)
    cube(b,post,0,-.08,.52,.96,.52,ochre)
    for(const h of [.16,.51])cube(b,post,0,h,.53,.15,.53,black)
  }
}

// The auxiliary lane shares the actual edge of the parent ribbon. There is
// no overlapping asphalt polygon, kerb, bridge rail or lamp in its mouth.
function apron(b,p,q,d0,d1,side,upper){
  const width0=taper(d0),width1=taper(d1),d=(d0+d1)*.5
  const point=(r,h,x)=>upper?vertex(r,0,h,side*(flyWidth+x)):
    offset(r,kerb(side)+side*x,h-r.bank*side*x)
  const A=(x,h=0)=>point(p,h,x),B=(x,h=0)=>point(q,h,x)
  const band=(x,y,a,c,h,color)=>b.quad(A(x,h),B(y,h),B(c,h),A(a,h),color)
  band(0,0,width0,width1,0,asphalt)
  const outer=(x,h,r,k)=>r(Math.max(0,k+x),h)
  const wall=(x,h,y,z,tint)=>b.quad(outer(x,h,A,width0),outer(x,h,B,width1),outer(y,z,B,width1),outer(y,z,A,width0),tint)
  if(d<46)wall(-.32,.019,-.19,.019,white)
  if(upper){
    band(0,0,width0,width1,-1.47,stone)
    wall(0,-1.47,0,.75,stone)
    wall(0,.75,.23,.75,white)
    wall(.13,.91,.13,1.02,metal)
    if(p.u%8===0)cube(b,p,0,.75,.09,.23,.09,metal,side*(flyWidth+width0+.13))
  }else{
    // The outer parapet runs down into a kerb, not an exposed vertical
    // end face. Tie the walk back to the normal pavement at the other end.
    const top=t=>.15+.6*(1-ease(clamp(t/16,0,1)))
    const edge=t=>.23+1.49*ease(clamp(t/8,0,1))+4.32*ease(clamp((t-38)/14,0,1))
    const a=top(d0),z=top(d1),u=edge(d0),v=edge(d1)
    b.quad(A(width0,-1.3),B(width1,-1.3),B(width1,z),A(width0,a),stone)
    b.quad(A(width0,a),B(width1,z),B(width1+.23,z),A(width0+.23,a),white)
    b.quad(A(width0+.23,a),B(width1+.23,z),B(width1+v,.14),A(width0+u,.14),stone)
    b.quad(A(width0+u,.14),B(width1+v,.14),B(width1+v,-1.3),A(width0+u,-1.3),stone)
    if(d<8){
      const rail=(f,w,t,h)=>f(w+.13,top(t)+h*(1-t/8))
      b.quad(rail(A,width0,d0,.16),rail(B,width1,d1,.16),rail(B,width1,d1,.27),rail(A,width0,d0,.27),metal)
    }
  }
  if(d<parallel||d<46&&Math.floor(d/4)%2===0)band(0,0,.13,.13,.024,white)
}

// A separate batch closes the slip only for races without road traffic.
function delineate(b,r,lite){
  const count=lite?4:6
  for(let j=0;j<=count;j++){
    const t=j/count,d=5,p=at(r.m-r.dir*d),e=kerb(r.side)
    const x=.35+(taper(d)-.73)*t
    cone(b,p,e+r.side*x,lite,.012-p.bank*r.side*x)
  }
}
export function streetTaper(b,f,r,p,q,m,lite){
  const d=(r.m-m)*r.dir
  if(d<0)return
  apron(b,p,q,d+r.dir,d-r.dir,r.side,false)
  if(d===1)delineate(f,r,lite)
}
export function deckTaper(b,p,q,side,orientation=1){
  const mid=(p.u+q.u)*.5
  const r=slips.find(r=>r.branch===side&&(mid-r.dock)*r.out> -8&&(mid-r.dock)*r.out<runout)
  if(!r)return false
  if((mid-r.dock)*r.out<0){
    const pt=(a,x)=>vertex(a,0,.019,side*(flyWidth-x))
    b.quad(pt(p,.41),pt(q,.41),pt(q,.26),pt(p,.26),white)
    return true
  }
  apron(b,p,q,(p.u-r.dock)*r.out,(q.u-r.dock)*r.out,side,true)
  if(Math.abs(mid-r.dock)===14){
    // Both the fore/aft and the merge direction change on the return race.
    const travel=(r.entry.exit?1:-1)*orientation
    const v=(x,d)=>{
      const rel=side*(flyWidth+1.98+x-.24*travel*d)
      const a=vertex(p,0,.026,rel),c=vertex(q,0,.026,rel)
      return a.map((value,i)=>mix(value,c[i],.5+d*travel*r.out/4))
    }
    const tip=v(0,1.8)
    b.quad(v(-.1,-1.8),v(.1,-1.8),v(.1,.65),v(-.1,.65),white)
    b.quad(v(-.53,.54),v(.53,.54),tip,tip,white)
  }
  return true
}
