import {at,offset,widthAt,clamp,mix} from './track.js'
import {vertex,col} from './geometry.js'
import {closure} from './markers.js'

// The bridge approach is shared by Huangshaling and Songduofeng. Side roads
// use their own formation levels, independent of the triangles below them.
const cross=207,walk=4.18,kerb=3.1
export const townAsphalt=col(0x4b4f53)
const paint=col(0xede7d6),edge=col(0xbeb9ad),stone=col(0x868077)
const ease=t=>t*t*(3-2*t)
const key=(x,z)=>Math.floor(x/16)+4096*Math.floor(z/16)

function parallel(from,to,u){
  const line=[],q=at(cross)
  const join=u===42||u===-37
  const row=m=>{
    const r=at(m),[x,,z]=offset(r,u)
    const d=m-cross,t=join?ease(clamp((Math.abs(d)-walk)/16,0,1)):1
    const locked=join&&Math.abs(d)<walk+.01
    const yaw=mix(q.yaw,r.yaw,t)
    line.push({x:mix(q.x+u*q.c+d*q.s,x,t),z:mix(q.z+u*q.s-d*q.c,z,t),
      c:Math.cos(yaw),s:Math.sin(yaw),bank:0,y:r.y,join:locked?u:0,near:Math.abs(u)<=15})
  }
  for(let m=from;m<to;m+=4){
    if(join&&Math.abs(m-cross)<walk+1.5){
      if(!line.at(-1)?.join){
        row(cross-walk)
        if(u>0)row(cross+walk)
      }
    }else row(m)
  }
  return line
}

function transverse(s){
  const line=[],p=at(cross),join=s<0?-37:42
  const row=u=>{
    const [x,,z]=offset(p,s*u)
    line.push({x,z,c:p.s,s:-p.c,bank:0,y:p.y,side:s,throat:Math.abs(s*u-join)<=kerb+.01,
      join:Math.abs(s*u-join)<walk+.01?join:0})
  }
  // A square patch from kerb to kerb, with the crossing cut out of the
  // longitudinal street. The east arm ends at the courtyard, before the
  // first row of homes instead of passing through their foundations.
  for(let u=12;u<Math.abs(join)-walk-1.5;u+=3)row(u)
  for(const d of [-walk,-kerb,0,kerb,walk])row(Math.abs(join)+d)
  for(let u=Math.abs(join)+walk+3;u<=(s<0?109:80);u+=3)row(u)
  return line
}

function smooth(line,ground,junctions){
  // Fit the profile against a strip of terrain, then constrain the
  // actual rise per metre. Distances vary on offset curves and junctions.
  for(let i=0;i<line.length;i++){
    const p=line[i],q=line[i-1]
    p.run=q?Math.hypot(p.x-q.x,p.z-q.z):0
    p.d=(q?.d??0)+p.run
    const sample=u=>{
      const [x,,z]=offset(p,u)
      return ground(x,z)??p.y
    }
    p.level=(sample(-2.6)+2*sample(0)+sample(2.6))*.25+.16
    if(p.join)p.fixed=junctions.get(p.join)
    else if(!i&&p.side){
      const stop=at(cross)
      p.fixed=stop.y+p.side*stop.bank*widthAt(cross)
    }
    p.y=p.fixed??p.level
  }
  // Relax a smooth curve against the original profile. Diffusion is
  // stronger near the stop line, preserving the level crossing platform.
  const next=new Float64Array(line.length)
  const approaches=line.filter(p=>p.join)
  for(let i=1;i<line.length;i++){
    const p=line[i],q=line[i-1]
    let reach=20
    for(const x of approaches)reach=Math.min(reach,Math.abs(p.d-x.d),Math.abs(q.d-x.d))
    p.limit=p.run*Math.min(.058,.014+reach*.0034)
  }
  for(let k=0;k<54;k++){
    for(let i=0;i<line.length;i++){
      const p=line[i],a=line[i-1],b=line[i+1]
      if(p.fixed!=null){next[i]=p.fixed;continue}
      const y=a&&b?mix(a.y,b.y,p.run/(p.run+b.run)):(a??b).y
      next[i]=mix(mix(p.y,y,.66),p.level,.018)
    }
    for(let i=0;i<line.length;i++)line[i].y=next[i]
    for(const step of [1,-1]){
      for(let i=step>0?1:line.length-2;line[i];i+=step){
        const p=line[i],q=line[i-step]
        if(p.fixed!=null)continue
        const dh=(step>0?p:q).limit
        p.y=clamp(p.y,q.y-dh,q.y+dh)
      }
    }
  }
  if(line[0].side){
    // The short approach between the race and the first cross street has
    // fixed levels at both ends. Ease the grade in and out at both kerbs.
    const a=line[0],b=line.find(p=>p.join)
    for(const p of line){
      if(p.join)break
      p.y=mix(a.y,b.y,ease(p.d/b.d))
    }
  }
}

export function townStreets(space){
  const lanes=[[74,293,42],[80,207,-37],[303,541,15],[574,653,59],[685,915,11]]
    .map(([a,b,u])=>[a,parallel(a,b,u)])
  for(const s of [-1,1]){
    lanes.push([cross,transverse(s)])
    // The cycle strips already taper to zero here. Open the footway only
    // within the five two-metre segments occupied by the flared mouth.
    for(let j=202;j<212;j+=2){
      const gate=j+(s>0)
      space.gates.add(gate)
      space.junctions?.add(gate)
    }
  }
  const bins=new Map()
  for(const [,line] of lanes)for(const p of line){
    space.clear(p,0,14,7)
    const k=key(p.x,p.z)
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const cell=k+i+j*4096
      if(!bins.has(cell))bins.set(cell,[])
      bins.get(cell).push(p)
    }
  }
  const refine=space.refineStreet,grade=space.gradeRoads
  space.refineStreet=(x,z,l2)=>{
    if(refine?.(x,z,l2))return true
    if(l2<=36)return false
    const list=bins.get(key(x,z))
    if(!list)return false
    return l2>196||list.some(p=>(x-p.x)**2+(z-p.z)**2<(7+.5*Math.sqrt(l2))**2)
  }
  space.gradeRoads=(ground,cut,positions)=>{
    grade?.(ground,cut,positions)
    const p=at(cross),junctions=new Map()
    for(const u of [-37,42]){
      const [x,,z]=offset(p,u),limit=.036*(Math.abs(u)-12-walk)
      junctions.set(u,clamp((ground(x,z)??p.y)+.16,p.y-limit,p.y+limit))
    }
    for(const [,line] of lanes)smooth(line,ground,junctions)
    // The same edge splitter and cut/fill operation serve the mapped side
    // roads. Taper under the verge, keeping the nearest race shoulder clear.
    for(const [,line] of lanes)for(const p of line){
      const shoulder=p.near||p.side&&p.d<10
      cut(p,5.1,3.5,p.y-.29,3.1,shoulder?Infinity:.09)
    }
  }
  return lanes
}

export function townMouth(b,q,lite){
  const s=q.side
  // Snap every inner vertex to the actual banked road edge. The outer
  // section agrees with the flat side-street pavement and its raised kerbs.
  const inside=d=>offset(at(cross+d),s*widthAt(cross+d))
  const outside=(d,h=0)=>offset(q,d,h)
  const split=[-walk,-kerb,-1,1,kerb,walk]
  for(let i=0;i<5;i++){
    const a=2*i-5,c=a+2,x=split[i],z=split[i+1]
    b.quad(inside(a),inside(c),outside(z),outside(x),townAsphalt)
    if(i===0||i===4){
      const k=i===0?-1:1
      b.quad(inside(a),inside(c),outside(z,.1),outside(x,.1),edge)
      b.quad(inside(3*k),outside(kerb*k),outside(kerb*k,.1),outside(kerb*k,.1),stone)
    }
  }
  const v=(u,d)=>vertex(q,u,.026,s*d)
  b.quad(v(-2.95,.74),v(2.95,.74),v(2.95,.98),v(-2.95,.98),paint)
  closure(b,q,kerb,lite)
}
