import * as T from 'three'
import {current,at,offset,points} from './track.js'
import {Batch,cube,vertex,vc,col,roundedBlock} from './geometry.js'
import {intersections} from './avenue.js'
import {canvasMap} from './car.js'
import {distanceFade} from './transition.js'

const white=col(0xf5f4eb),gold=col(0xd6ac4a),stone=col(0xb5b2a9),dark=col(0x26313b),silver=col(0x9da6aa)
const green=col(0x118561),grass=[0x738849,0x51743a,0x827448,0xc3c9b9].map(col)
const nodes=[...new Set(intersections.filter(o=>!o.ramp).map(o=>o.m))].map(m=>({
  m,half:Math.ceil(Math.max(...intersections.filter(o=>o.m===m).map(o=>o.width))/2)+4
}))
const curbed=(b,ribbon,x,w,h,c)=>{
  ribbon(b,x,x,-.04,h,stone)
  ribbon(b,x,x+w,h,h,c)
  ribbon(b,x+w,x+w,h,-.04,stone)
}
function arrow(b,p,x,s,turn){
  const v=(u,d)=>vertex(p,x+s*u,.021+p.grade*d*s,d*s)
  b.quad(v(-.12,-2.1),v(.12,-2.1),v(.12,1),v(-.12,1),white)
  const tip=v(0,2.25)
  b.quad(v(-.52,.66),v(.52,.66),tip,tip,white)
  if(turn){
    b.quad(v(0,-.73),v(.81*turn,-.73),v(.81*turn,-.48),v(0,-.48),white)
    const t=v(1.24*turn,-.6)
    b.quad(v(.67*turn,-1.02),v(.67*turn,-.18),t,t,white)
  }
}
function crossing(b,p,side){
  // Broken white bars span only the carriageway. The separate cycle
  // crossing continues between the central refuge and the curb ramps.
  const v=(x,z)=>vertex(p,x,.022+z*p.grade,z)
  for(let j=0;j<14;j++){
    const x=(side===1?-5.12:-19.12)+j*.748
    b.quad(v(x,-1.8),v(x+.39,-1.8),v(x+.39,1.8),v(x,1.8),white)
  }
  const base=side===1?5.98:-22.59
  for(let i=0;i<4;i++){
    const x=base+i*.68
    b.quad(v(x,-1.8),v(x+.35,-1.8),v(x+.35,1.8),v(x,1.8),white)
  }
}
function signal(b,p,s){
  const post=s>0?8.43:-22.43,x=post-7.66*s
  cube(b,p,post,0,.19,6.44,.19,silver)
  cube(b,p,post-4*s,6.04,8,.145,.18,silver)
  cube(b,p,x,5.62,1.89,.69,.32,dark)
  cube(b,p,x,6.29,2.01,.058,.49,dark)
  for(let i=0;i<3;i++){
    const v=a=>vertex(p,x+s*((i-1)*.56+Math.cos(a)*.207),5.952+Math.sin(a)*.207,-s*.171)
    const tint=i===2?green.clone().multiplyScalar(5):col(i?0x57452b:0x642725)
    for(let j=0;j<5;j++)b.quad(v(j*1.257),v((j+.5)*1.257),v((j+1)*1.257),vertex(p,x+s*(i-1)*.56,5.952,-s*.171),tint)
  }
}
// A common root mass, irregular shoulders and individual flowering shoots.
// Keep each section on the same grade as the adjoining median.
function hedge(b,p,i,season,lite){
  const shade=season===3?grass[3]:col(i%12===0?0x456539:0x516c37)
  if(lite)return roundedBlock(b,p,-7,.21,1,2.26,.61,3.92,shade,.24,true)
  const point=(x,y,d)=>vertex(p,x-7,.21+y+p.grade*d,d)
  const wave=(n)=>Math.sin(n*104.21+i*19.34)
  let last
  for(let k=0;k<=4;k++){
    const d=k-1,h=.68+.073*wave(k)-(k===0||k===4?.12:0),w=1.15+.06*wave(k+7)
    const v=[point(-w*.89,0,d),point(-w,.39,d),point(-w*.78,h-.1,d),point(0,h+.04,d),
      point(w*.74,h-.07,d),point(w,.35,d),point(w*.89,0,d)]
    if(last)for(let j=0;j<6;j++)b.quad(last[j],last[j+1],v[j+1],v[j],
      shade.clone().multiplyScalar([.58,.84,1.16,1.12,.93,.62][j]+.13*wave(k+j)))
    if(k===0||k===4)for(let j=0;j<3;j++)b.quad(v[j],v[j+1],v[5-j],v[6-j],shade)
    last=v
  }
  if(i%8<4&&season!==3)for(let j=0;j<18;j++){
    const x=.79*wave(j+2),d=1+1.6*wave(j*13),y=.7+.08*wave(j+4)-Math.abs(x)*.11
    const c=col(season===0?(j%3?0xefadba:0xffe3cd):season===1?(j%3?0xc64038:0xea8b60):0xe5a63e)
    const a=point(x-.135,y,d),tip=point(x,y+.19,d+.09),e=point(x+.135,y,d)
    b.quad(a,point(x,y+.05,d-.24),e,tip,c)
    b.quad(e,point(x,y-.05,d+.26),a,tip,c)
  }
}
function lamp(b,p,s){
  const x=s>0?8.49:-22.49
  cube(b,p,x,0,.15,9.06,.15,silver)
  cube(b,p,x,-.06,.29,1.3,.29,dark)
  cube(b,p,x,1.14,.31,.087,.31,gold)
  const pt=(u,h)=>offset(p,x-s*u,h)
  b.quad(pt(0,7.8),pt(3.5,9.08),pt(3.5,9.19),pt(0,8.11),silver)
  cube(b,p,x-s*1.96,9,4.18,.11,.14,silver)
  cube(b,p,x-s*4.15,8.92,1.49,.18,.49,dark)
  cube(b,p,x-s*4.15,8.87,1.38,.066,.45,white.clone().multiplyScalar(1.85))
}
export function urbanSection(i,p,q,ribbon,road,marks,rail,space,season,stencil){
  const m=i*2+1,junction=nodes.find(n=>Math.abs(m-n.m)<n.half+1)
  const neutral=col(0xe1e3e6)
  ribbon(road,-19.25,-8.75,0,0,neutral)
  if(junction)ribbon(road,-8.75,-5.25,0,0,neutral)
  else{
    curbed(rail,ribbon,-8.75,3.5,.21,stone)
    ribbon(marks,-8.52,-5.48,.22,.22,grass[season])
    if(i%2===0&&!nodes.some(n=>Math.abs(m-n.m)<n.half+5)){
      hedge(rail,p,i,season,space.lite)
    }
    for(const x of [-8.96,-5.13])ribbon(marks,x,x+.105,.019,.019,gold)
  }
  for(const s of [1,-1]){
    const center=s===1?0:-14,edge=center+5.25*s,outer=center+8.7*s
    const close=intersections.some(a=>a.side===s&&Math.abs(m-a.m)<a.width/2+4)
    if(close||junction)ribbon(road,edge,outer,0,0,neutral)
    else {
      curbed(rail,ribbon,edge+.32*s,.32*s,.134,stone)
      ribbon(marks,edge,edge+.32*s,0,0,col(0x62666a))
      ribbon(marks,edge+.64*s,outer,0,0,col(0x657d75))
      ribbon(marks,edge+.84*s,edge+.95*s,.018,.018,white)
      ribbon(marks,outer-.45*s,outer-.34*s,.018,.018,white)
      if(i%24===4)stencil(marks,p,s,Math.abs(edge+1.92*s),white)
      if(i%7===0&&!space.lite)for(let j=0;j<8;j++)cube(marks,p,edge+.16*s,.01,.224,.014,.04,dark,j*.093)
    }
    if(!junction){
      if(i%5<2||nodes.some(n=>Math.abs(m-n.m)<n.half+29))
        for(const x of [-1.75,1.75])ribbon(marks,center+x-.072,center+x+.072,.018,.018,white)
      if(!close)ribbon(marks,edge-.21*s,edge-.073*s,.019,.019,white)
    }
    if(i%16===0&&space.lampAt.has(i*2))lamp(rail,p,s)
    for(const n of nodes){
      const paint=(station)=>i===Math.round(station/2)
      if(paint(n.m-s*(n.half-1)))crossing(marks,p,s)
      if(paint(n.m-s*(n.half+2)))cube(marks,p,center,.022,10.25,.009,.36,white)
      if(paint(n.m-s*(n.half+14)))for(const k of [-1,0,1])arrow(marks,p,center+3.5*k*s,s,k)
      if(paint(n.m+s*(n.half+3)))signal(rail,p,s)
    }
  }
}
function extend(scene,space,dir){
  const p=points[dir===1?points.length-1:0],b=new Batch(),road=col(0x56585d)
  const sample=d=>{
    const a=dir*d,yaw=p.yaw+dir*.0017*d
    const [x,y,z]=vertex(p,.00085*d*d,a*p.grade,a)
    return {...p,x,y,z,c:Math.cos(yaw),s:Math.sin(yaw)}
  }
  let prev=p
  for(let d=6;d<=498;d+=6){
    const q=sample(d)
    const strip=(u,v,h,k,c)=>b.quad(offset(prev,u,h),offset(prev,v,k),offset(q,v,k),offset(q,u,h),c)
    strip(-22.7,8.7,0,0,road)
    strip(-8.75,-5.25,.28,.28,grass[1])
    for(const side of [-1,1]){
      const x=side>0?8.7:-22.7
      strip(x,x,-6,.17,stone);strip(x,x+4*side,.17,.17,stone)
      strip(x+4*side,x+4*side,.17,-14,dark)
      if(d%12)for(const k of [-1.75,1.75]){
        const u=(side>0?0:-14)+k
        strip(u,u+.14,.026,.026,white)
      }
      if(d%36===0)lamp(b,q,side)
    }
    space.block({...q,x:q.x-7*q.c,z:q.z-7*q.s,y:q.y-1,city:true},40,9)
    prev=q
  }
  b.draw(scene,distanceFade(vc(),315,472)).name='Avenue continuation'
}
export function avenueEnds(scene,space){
  extend(scene,space,-1);extend(scene,space,1)
}
export function boulevard(scene,space,season,lamps){
  space.lampAt=new Set()
  for(let m=0;m<current.length;m+=32){
    if(Math.abs(m-3737)<22||intersections.some(a=>Math.abs(m-a.m)<a.width/2+5))continue
    space.lampAt.add(m)
    for(const side of [1,-1])lamps.push(new T.Vector3(...offset(at(m),side>0?4.34:-18.34,8.83)))
  }
  const boards=[[690,1,'丹江公园','丹江南岸'],[1404,1,'民主路','丹江公园'],[1554,-1,'民主路','构峪口'],
    [3410,1,'南秦路','龟山大道'],[4090,-1,'南秦路','构峪口'],[4844,1,'惠民一路','龟山大道'],[4974,-1,'惠民一路','丹江公园']]
  // Route-specific signs share a single atlas and mesh. The same ink
  // remains visible under the streetlights without an extra light per sign.
  const map=canvasMap(1024,1024,c=>{
    boards.forEach(([m,s,left,right],i)=>{
      const y=i*144
      c.fillStyle='#f3f7ef';c.fillRect(0,y,1024,144)
      c.fillStyle='#135293';c.fillRect(5,y+5,1014,134)
      c.fillStyle='#eef7ff';c.font='bold 72px Microsoft YaHei, sans-serif';c.textAlign='center'
      c.fillText('↰  '+left,238,y+99,435);c.fillText('↑  '+right,742,y+99,479)
      c.fillRect(485,y+17,3,110)
    })
  })
  const frames=new Batch(),signs=new Batch()
  for(const [i,[m,s]] of boards.entries()){
    const p=at(m),x=s>0?8.53:-22.53,u=x-s*5
    cube(frames,p,x,0,.23,7.08,.23,silver)
    cube(frames,p,u,6.84,10.2,.17,.17,silver)
    cube(frames,p,u,5.67,9.14,1.3,.16,dark)
    const v=(a,h)=>vertex(p,u+s*a,h,-s*.1)
    signs.quad(v(-4.55,5.68),v(4.55,5.68),v(4.55,6.96),v(-4.55,6.96),white,0,1-(i+1)*144/1024,1,1-i*144/1024)
  }
  frames.draw(scene,distanceFade(vc(),245,340),true)
  signs.draw(scene,distanceFade(new T.MeshBasicMaterial({map,side:T.DoubleSide}),235,324))
}
