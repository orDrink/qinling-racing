import {fairLine,tangents} from './alignment.js'
import {alignShore,makePass,confluence} from './passLoop.js'
import {expansion} from './expansion.js'
import lake from './data/lake/road.bin'
import qin from './data/qin/road.bin'
import ring from './data/ring/road.bin'
import xiane from './data/xiane/road.bin'
import junction from './data/song/junction.json'
import song from './data/song/road.bin'
import ma from './data/ma/road.bin'
import arrow from './data/arrow/road.bin'
export const clamp=(x,l,h)=>Math.max(l,Math.min(h,x)), mix=(a,b,t)=>a+(b-a)*t
export function wrap(a){return Math.atan2(Math.sin(a),Math.cos(a))}
export const {fork,summit:passStation}=junction
export function onHuangsha(course=current){return course.key==='lake'||course.key==='song'}
export function onConcrete(m,course=current){return course.key==='xiong'||course.key==='song'&&m>=fork+14}
export function onPavedLink(m,course=current){
  const link=course.pavedLink
  return !!link&&m>=link[0]&&m<link[1]
}
export function onLoose(course,m){return course.loose&&!onPavedLink(m,course)}
// On loose climbs grip caps the tractive force at the tyre contact patch.
// Multiplying the engine output by grip again can leave low-power vehicles
// unable to start on an otherwise passable snowy grade. Units are m/s².
export const looseResistance=.34
export function driveLimit(course,spec,grip,accel,m){
  if(!onLoose(course,m))return accel*grip
  const limit=9.81*spec.grip*grip*(spec.split?.94:.73)
  return clamp(accel,-limit,limit)
}
export function surfaceGrip(course,traction,m){
  if(!onLoose(course,m))return traction
  const dry=course.key==='jiang'?.71:.78
  return traction*(dry-.31*(1-traction))
}
// Distances from the surveyed spline to the median and outer kerb.
export function dividedEdge(course,side){
  if(course.urban)return side<0?5.38:5.56
  if(course.motorway)return side<0?4.55:6.10
}
export function widthAt(m,course=current){
  if(course.circuit){
    // The pass has no paved shoulders. Flare the new alignment into
    // 3.75 m lanes plus a 2.30 m emergency strip along each side.
    const t=clamp(Math.min((m-course.northTurn+14)/46,(course.southTurn-16-m)/57),0,1)
    return 3.6+2.45*t*t*(3-2*t)
  }
  if(course.pavedLink){
    // G211 broadens to two lanes. Hanbu Road is six metres wide before
    // the last 208 m spur. Keep a playable minimum on the narrow links.
    const [a,b]=course.pavedLink,highway=course.key==='taer'
    const t=clamp(Math.min(m-a,b-(highway?0:208)-m)/38,0,1)
    return mix(course.halfWidth,highway?3.64:3,t*t*(3-2*t))
  }
  if(course.key==='song'){
    const f=clamp((m-fork)/20,0,1)
    if(m>=fork)return 3.6-1.35*f*f*(3-2*f)
    return widthAt(m,courses[0])
  }
  if(course.widen){
    const t=clamp(m/2,0,course.n-1),i=Math.floor(t)
    return course.halfWidth+mix(course.widen[i],course.widen[Math.min(i+1,course.n-1)],t-i)
  }
  if(course.key!=='lake')return course.halfWidth
  const t=clamp((m-306)/144,0,1)
  return 7-3.4*t*t*(3-2*t)
}
function decode(bytes,width=7.2){
const a=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4)
const n=a.length/6, length=2*(n-1), points=[]
for(let i=0;i<n;i++){
  const j=i*6, b=Math.max(0,j-6), c=Math.min(a.length-6,j+6)
  const yaw=Math.atan2(a[c]-a[b],a[b+1]-a[c+1])
  points.push({x:a[j],z:a[j+1],y:a[j+2]-800,dx:0,dz:0,bank:a[j+3],bend:a[j+4],side:a[j+5],
    grade:(a[c+2]-a[b+2])*3/(c-b),yaw,s:Math.sin(yaw),c:Math.cos(yaw)})
}
// Smooth the surveyed polyline in metres, retaining fixed timing stations.
const old=new Float64Array(n*2),weights=[20,15,6,1]
for(let pass=0;pass<2;pass++){
  for(let j=0;j<n;j++){old[j*2]=points[j].x;old[j*2+1]=points[j].z}
  for(let i=3;i<n-3;i++){
    let x=0,z=0
    for(let j=-3;j<=3;j++){
      const w=weights[Math.abs(j)]/64
      x+=w*old[(i+j)*2];z+=w*old[(i+j)*2+1]
    }
    points[i].x=x;points[i].z=z
  }
}
for(let i=1;i<n-1;i++){
  const a=points[i-1],b=points[i+1],yaw=Math.atan2(b.x-a.x,a.z-b.z)
  points[i].yaw=yaw;points[i].c=Math.cos(yaw);points[i].s=Math.sin(yaw)
}
for(let i=1;i<n-1;i++)points[i].bend=wrap(points[i+1].yaw-points[i-1].yaw)/4
const peak=points.reduce((best,p,i)=>p.y>points[best].y?i:best,0)*2
return {points,n,length,peak,halfWidth:width/2}
}
export const courses=[
 {key:'lake',name:'黄沙岭',ref:'S307',start:'黄沙桥',end:'二龙山水库',photo:6667,...decode(lake)},
 {key:'qin',name:'老秦岭',ref:'S101',start:'小商塬',end:'秦岭头',photo:14220,...decode(qin,7.28)},
 {key:'ring',name:'北环路',ref:'G312',start:'丹江西岸',end:'东段匝道',photo:3300,...decode(ring,7.46)},
 {key:'xiane',name:'仙娥湖',ref:'沿湖路',start:'水库坝底',end:'黄沙岭底',photo:5750,guideCeiling:23,...decode(xiane,4.5)},
 {key:'song',name:'松朵峰',ref:'戴云山',start:'黄沙桥',end:'松朵峰电视塔',photo:song.byteLength/12-72,limitAt:m=>m>=fork?19:41,...decode(song,4.5)},
 {key:'ma',name:'麻街岭',ref:'老 G312',start:'隧道南口',end:'麻街镇',photo:2220,guideCeiling:26,...decode(ma,6.72)},
 {key:'arrow',name:'箭杆岭',ref:'G344',start:'高耀镇',end:'铁锁关东坡',photo:10400,guideCeiling:26,...decode(arrow,7.28)}
]
export const stages=[]
export const climbing=courses.find(c=>c.key==='song')
export const huangsha=courses[0]
const roster=[...courses,climbing],extra=[],variety=[]
const v110=new Set(['jin','ji','mang','dan'])
for(const route of expansion){
  const course={...route,...decode(route.road,route.width)}
  courses.push(course)
  const target=course.urban||course.motorway||course.loose?variety:v110.has(course.key)?extra:roster
  target.push(course)
}
// Ease the extra pavement into tight turns, including the approaches.
for(const c of courses.filter(c=>c.key==='xiane'||c.key==='qin'||c.key==='jin')){
  c.widen=new Float32Array(c.n)
  // Include the run-out beyond each of the two constricted bends.
  const exit=c.key==='qin'?15164:1918
  if(c.key!=='jin')for(let m=exit-60;m<=exit+60;m+=2)c.widen[m/2]=.22*(1+Math.cos((m-exit)*Math.PI/60))
  for(let i=0;i<c.n;i++){
    const width=clamp((Math.abs(c.points[i].bend)-.009)*28,0,c.key==='qin'?.29:.47)
    if(!width)continue
    for(let j=Math.max(0,i-22);j<=Math.min(c.n-1,i+22);j++)
      c.widen[j]=Math.max(c.widen[j],width*(.5+.5*Math.cos((i-j)*Math.PI/22)))
  }
}
// Append the combination after the original eight pairs to preserve IDs.
export const groups=[]
function addCourses(list){
  const first=stages.length
  for(const [index,course] of list.entries()){
    const pairs=[[24,course.length-24,course.start,course.end]]
    if(course===climbing&&index===courses.indexOf(climbing))pairs[0]=[fork-48,course.length-24,'黄沙岭岔口',course.end]
    if(course===huangsha){
      pairs[0][1]=confluence
      pairs.push([course.peak,confluence,'垭口',course.end])
    }
    for(const [from,to,start,end] of pairs)for(const dir of [1,-1]){
      const id=stages.length,name=['全程越岭','反向越岭','北坡下山','北坡爬山','老国道上山','老国道下山','北环东行','北环西行','沿湖往岭底','沿湖回坝底','岔口登峰','回黄沙岭岔口','旧道往麻街','旧道回南口','东越铁锁关','西返高耀','黄沙岭—松朵峰','松朵峰—黄沙岭'][id]??(dir>0?course.outward:course.inward)
      stages.push({course,id,name,dir,from:dir>0?from:to,to:dir>0?to:from,len:to-from,
        route:dir>0?start+' → '+end:end+' → '+start})
    }
  }
  // Preserve all original IDs. Split at a straight outside bridges and portals.
  for(const base of stages.slice(first).filter(s=>s.dir>0)){
    const {course,len,from,to,id}=base,group=groups.length
    const list=groups[group]=[id]
    Object.assign(base,{group,leg:0});Object.assign(stages[id+1],{group,leg:0})
    // Preserve the historic split and the IDs of all subsequent stages
    // when the timed finish moves back to the lakeside intersection.
    const splitLength=course===huangsha&&from===24?course.length-48:len
    if(splitLength<11000)continue
    const count=len>=16500?3:2
    let a=from
    for(let j=1;j<=count;j++){
      let b=to
      if(j<count){
        const target=course.motorway?[0,4510,10024][j]:from+splitLength*j/count
        let score=Infinity
        for(let m=Math.round(target/2)*2-550;m<=target+550;m+=2){
          if((course.key==='lake'&&Math.abs(m-fork)<160)||[...course.bridge??[],...course.tunnel??[]].some(([l,r])=>m>l-60&&m<r+60))continue
          const cost=Math.abs(m-target)/600+Math.max(...course.points.slice(m/2-10,m/2+11).map(p=>Math.abs(p.bend)*55+Math.abs(p.grade)*3))
          if(cost<score){b=m;score=cost}
        }
      }
      if(b<=a||j<count&&b===to)throw Error('Invalid course split: '+course.key)
      const km=m=>((m-24)/1000).toFixed(2)+' km'
      const left=j===1?course.start:km(a),right=j===count?course.end:km(b)
      list.push(stages.length)
      for(const dir of [1,-1])stages.push({course,group,leg:j,id:stages.length,dir,len:b-a,
        from:dir===1?a:b,to:dir===1?b:a,name:'第 '+j+' 段 · '+(dir===1?'正向':'反向'),
        route:dir===1?left+' → '+right:right+' → '+left})
      a=b
    }
  }
}
// Existing ghosts and stage-specific settings keep their original indices.
addCourses(roster)
addCourses(extra)
addCourses(variety)
alignShore(huangsha,courses[3])
// Freeze split decisions and local widening from the surveyed road before
// fairing. Both routes through Huangshaling share the same pinned approach.
for(const course of courses){
  const {points,n,key}=course
  if(key!=='ring'){
    const fixed=new Uint8Array(n)
    const pin=(lo,hi)=>fixed.fill(1,Math.max(0,Math.floor(lo/2)),Math.ceil(hi/2)+1)
    pin(0,34);pin(course.length-34,course.length)
    for(const s of stages)if(s.course===course)pin(s.from-8,s.from+8)
    for(const [a,b] of course.tunnel??[])pin(a-8,b+8)
    if(onHuangsha(course))pin(fork-60,fork+68)
    // The short blends in bake.py leave the largest jumps in curvature.
    // Use a shorter correction where the source already has long easements.
    const valley=key==='man'||key==='tian'
    fairLine(points,fixed,onHuangsha(course)||key==='jin'||key==='xiong'?14:valley?11:8)
    if(valley){
      // Ease the run-in and run-out of the bank on both sides of a
      // hairpin. Keep the river alignment, heights and gate frames fixed.
      // The cosine window covers 60 m and preserves constant crossfall.
      const bank=Float64Array.from(points,p=>p.bank)
      const weights=Float64Array.from({length:31},(_,j)=>(1-Math.cos(j*Math.PI/15))/30)
      for(let i=15;i<n-15;i++){
        if(fixed[i])continue
        let sum=0,fade=1
        for(let j=-15;j<=15;j++){
          sum+=weights[j+15]*bank[i+j]
          if(fixed[i+j])fade=Math.min(fade,Math.abs(j)/15)
        }
        points[i].bank=mix(bank[i],sum,fade*fade*(3-2*fade))
      }
    }
  }
  tangents(points)
  for(let i=1;i<n-1;i++){
    const p=points[i]
    p.bend=wrap(points[i+1].yaw-points[i-1].yaw)/(4*Math.sqrt(p.dx*p.dx+p.dz*p.dz))
  }
}
// Keep all existing network / save IDs. The loop is another choice on
// the Huangshaling card and streams the same terrain as the open pass.
export const loop=makePass(huangsha)
for(const dir of [1,-1]){
  const from=24,to=loop.length-24
  stages.push({course:loop,id:stages.length,dir,group:0,leg:0,
    name:dir>0?'翻山穿隧环线':'穿隧翻山环线',len:to-from,from:dir>0?from:to,to:dir>0?to:from,
    route:dir>0?'草庙沟 → 黄沙岭垭口 → 黄沙岭隧道 → 草庙沟':'草庙沟 → 黄沙岭隧道 → 黄沙岭垭口 → 草庙沟'})
}
export let points,n,length,peak,current
export function activate(course){
  current=course
  ;({points,n,length,peak}=course)
}
activate(courses[0])
export function at(m){
  return sampleAt(m,{})
}
// Traffic steps many cars at 120 Hz. Reuse a private result per car while
// preserving at()'s independent snapshots for callers that retain them.
export function sampleAt(m,out){
  const d=clamp(m/2,0,n-1),i=Math.min(n-2,Math.floor(d)),t=d-i,p=points[i],q=points[i+1]
  const a=t*(1-t)*(1-t)*2,b=-t*t*(1-t)*2,v=t*t*(3-2*t)
  const da=(1-t)*(1-3*t),db=t*(3*t-2),dv=3*t*(1-t)
  const dx=(q.x-p.x)*dv+da*p.dx+db*q.dx,dz=(q.z-p.z)*dv+da*p.dz+db*q.dz
  const scale=1/Math.sqrt(dx*dx+dz*dz)
  out.x=mix(p.x,q.x,v)+a*p.dx+b*q.dx
  out.y=mix(p.y,q.y,v)+a*p.grade+b*q.grade
  out.z=mix(p.z,q.z,v)+a*p.dz+b*q.dz
  out.s=dx*scale;out.c=-dz*scale;out.yaw=Math.atan2(dx,-dz)
  out.grade=mix(p.grade,q.grade,t);out.bank=mix(p.bank,q.bank,t);out.bend=mix(p.bend,q.bend,t)
  return out
}
export function locate(x,z,m,out={}){
  // A local search prevents shortcuts between parallel legs of a hairpin.
  let k=Math.round(m/2),best=Infinity,next=m
  for(let j=Math.max(0,k-4);j<=Math.min(n-2,k+4);j++){
    let p=points[j],q=points[j+1],dx=q.x-p.x,dz=q.z-p.z
    let u=clamp(((x-p.x)*dx+(z-p.z)*dz)/(dx*dx+dz*dz),0,1)
    let dd=(x-p.x-u*dx)**2+(z-p.z-u*dz)**2
    if(dd<best){best=dd;next=(j+u)*2}
  }
  // Project onto the spline, not just its chord. Off-centre vehicles would
  // otherwise stick to a sample or skip ahead when crossing its normal.
  const p=sampleAt(next,out)
  const along=(x-p.x)*p.s-(z-p.z)*p.c
  if(Math.abs(along)>.0001){
    const side=(x-p.x)*p.c+(z-p.z)*p.s
    const j=Math.min(n-2,Math.floor(next/2)),a=points[j],b=points[j+1]
    const speed=((b.x-a.x)*p.s-(b.z-a.z)*p.c)*.5
    next=clamp(next+clamp(along/Math.max(.4,speed*(1-side*p.bend)),-.75,.75),0,length)
    sampleAt(next,p)
  }
  p.m=next;p.offset=(x-p.x)*p.c+(z-p.z)*p.s
  return p
}
export function offset(p,lateral,up=0){
  return [p.x+lateral*p.c,p.y+p.bank*lateral+up,p.z+lateral*p.s]
}
