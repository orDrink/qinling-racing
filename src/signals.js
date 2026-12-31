import {at as station,sampleAt,offset,clamp,mix} from './track.js'
import data from './avenueData.json'

// Geometry, AI and drawing all use race seconds, including during replay.
export const junctions=Array.from(new Set(data.roads.filter(r=>!r.ramp).map(r=>r.m)))
  .sort((a,b)=>a-b).map((m,index)=>{
    const arms=data.roads.filter(r=>r.m===m&&!r.ramp)
    return {m,index,half:Math.ceil(Math.max(...arms.map(a=>a.width))/2)+4,
      sides:arms.map(a=>a.side),phase:(32-Math.round(m/14)%32)%32}
  })
export const period=32
export function signalAt(node,time){
  const t=((time+node.phase)%period+period)%period
  return t<21?2:t<24?1:0
}

export const stopLine=(node,dir)=>Math.round((node.m-dir*(node.half+2))/2)*2
export const kerb=s=>s===1?8.7:-22.7
export const bikeLine=1.405,walkLine=3.60
// Exact half-width of the cut through the 2 m pavement sections.
export const mouth=r=>r.m-2*Math.floor((r.m-r.width/2-3)/2)

function crossingActor(node,road,dir,foot){
  const {side:s}=road.entry,id=230000+node.index*4+(s>0?2:0)+Number(foot)
  const u=kerb(s)+s*(foot?walkLine:-bikeLine),p=station(node.m)
  const [x,y,z]=offset(p,u,.035),limit=mouth(road.entry)+2.8
  const ramp=foot?.7:1.05
  const duration=2*limit/(foot?1.58:3.55)+ramp
  const launch=foot?.54+id%3*.42:1.3+(node.index%4)*2.1
  const speed=2*limit/(duration-ramp),kind=foot?'walk':'bike'
  const sample={}
  // Most look-ahead samples are waiting at the kerb. Keep the two fixed
  // endpoints on the same surveyed spline used by the walking animation.
  const ends=[station(node.m-limit),station(node.m+limit)]
  const pose=(t,out,i=0,positionOnly=false)=>{
    const clock=t+node.phase,leg=Math.floor(clock/period)
    const time=clock-leg*period-launch,sign=leg%2?-dir:dir
    const elapsed=clamp(time,0,duration),edge=Math.min(elapsed,duration-elapsed)
    const e=Math.min(1,edge/ramp)
    const travel=speed*e*(edge-.5*e*ramp)
    const d=sign*(elapsed<duration*.5?travel-limit:limit-travel)
    const q=d===limit?ends[1]:d===-limit?ends[0]:sampleAt(node.m+d,sample)
    out[i]=q.x+q.c*u
    out[i+2]=q.z+q.s*u
    if(positionOnly)return out
    // Come to a stop clear of the side road before facing the next green.
    const f=clamp((time-duration-1)/2,0,1)
    const angle=q.yaw+(sign<0?Math.PI:0)+Math.PI*f*f*(3-2*f)
    const h=foot?.033+.125*clamp((Math.abs(d)-mouth(road.entry))/2,0,1):.027
    out[i+1]=q.y+q.bank*u+h
    out[i+3]=Math.PI*2*(d*sign+limit)/(foot?1.16:4.15)
    out[i+4]=Math.cos(angle)
    out[i+5]=Math.sin(angle)
    out[i+6]=e
    out[i+7]=q.grade*Math.cos(angle-q.yaw)
    out[i+8]=-q.grade*Math.sin(angle-q.yaw)
    return out
  }
  return {id,kind,x,y,z,yaw:p.yaw,length:limit*2,grade:p.grade,bank:p.bank,
    variant:id%8,crossing:true,nodeM:node.m,dir,side:s,pose}
}

export function junctionActivity(space,roads){
  const orientation=space.orientation||1
  space.trafficRoads=roads
  for(const road of roads){
    if(road.entry.ramp)continue
    const node=junctions.find(n=>n.m===road.entry.m),dir=orientation*road.entry.side
    road.crossings=[false,true].map(foot=>{
      const actor=crossingActor(node,road,dir,foot)
      space.activity?.(actor)
      return {actor,kind:actor.kind}
    })
    turnPath(node,dir,roads,orientation)
  }
}

// Construct a quarter turn in road coordinates, then follow the offset
// lane of the graded side street. Store distance, not Bezier parameters,
// so turn speed and conflict distances remain in metres on curved streets.
export function turnPath(node,dir,network,orientation=1){
  const s=dir*orientation
  const road=network?.find(r=>r.entry.m===node.m&&r.entry.side===s&&!r.entry.ramp)
  if(!road)return null
  if(road.turn?.dir===dir)return road.turn
  const path=armPath(node,dir,road,orientation)
  for(const crossing of road.crossings||[])crossing.d=crossing.kind==='walk'?path.conflict:path.cycleConflict
  return road.turn=path
}

// Reversing both signs preserves the physical arm but puts the guide on
// its opposite lane. Reverse its arc length and tangent for joining traffic.
// Keep the same actors but never mutate the outgoing conflict distances.
export function enterPath(node,dir,network,orientation=1){
  const road=network?.find(r=>r.entry.m===node.m&&r.entry.side===dir*orientation&&!r.entry.ramp)
  if(!road)return null
  if(road.enter?.dir===dir)return road.enter
  const back=armPath(node,-dir,road,-orientation)
  const {start,length,radius}=back
  function at(d,out){
    const p=back.at(length-d,out)
    p.c=-p.c;p.s=-p.s;p.yaw=Math.atan2(p.s,p.c)
    p.grade=-p.grade;p.bank=-p.bank
    return p
  }
  const crossings=back.crossings.map(c=>({...c,d:length-c.d})).sort((a,b)=>a.d-b.d)
  return road.enter={dir,start,length,radius,at,crossings,
    conflict:length-back.conflict,cycleConflict:length-back.cycleConflict}
}

function armPath(node,dir,road,orientation){
  const s=dir*orientation
  const edge=kerb(s),lane=edge-s*5.2
  const exit=Math.min(3,road.entry.width/4),start=node.m-dir*(node.half+1.5)
  const radius=node.half+1.5-exit,points=[]
  let length=0,cycleConflict,conflict
  function point([x,y,z],lateral){
    const a=points.at(-1)
    if(a){
      const gap=Math.hypot(x-a.x,z-a.z)
      if(gap<.002)return
      if(lateral!=null&&a.lateral!=null){
        const cross=u=>length+gap*(u-a.lateral)/(lateral-a.lateral)
        if(a.lateral< -bikeLine&&lateral>=-bikeLine)cycleConflict=cross(-bikeLine)
        if(a.lateral<walkLine&&lateral>=walkLine)conflict=cross(walkLine)
      }
      length+=gap
    }
    points.push({x,y,z,d:length,lateral})
  }
  for(let j=0;j<=36;j++){
    const a=Math.PI*j/72,x=radius*(1-Math.cos(a))
    point(offset(station(start+dir*radius*Math.sin(a)),lane+s*x),x-5.2)
  }
  for(const p of road.positions){
    if(p.d<5.9)continue
    point(offset(p,orientation*exit),p.d)
    if(p.d>=88)break
  }
  const entry=station(start)
  for(let i=0;i<points.length;i++){
    const p=points[i],a=points[i-1]||p,b=points[i+1]||p
    // A dense circular arc meets coarser surveyed samples. Keep the exit
    // tangent perpendicular instead of biasing it toward the longer chord.
    if(i===0)p.yaw=entry.yaw+(dir<0?Math.PI:0)
    else if(i===36)p.yaw=station(node.m-dir*exit).yaw+s*Math.PI/2
    else p.yaw=Math.atan2(b.x-a.x,a.z-b.z)
    p.grade=i===0?entry.grade*dir:(b.y-a.y)/(b.d-a.d)
    p.s=Math.sin(p.yaw);p.c=Math.cos(p.yaw)
  }
  function at(distance,out={}){
    const d=clamp(distance,0,length)
    let i=0,j=points.length-1
    while(j-i>1){
      const k=(i+j)>>1
      if(points[k].d>d)j=k
      else i=k
    }
    const a=points[i],b=points[j],L=b.d-a.d,t=(d-a.d)/L
    const u=t*(1-t),v=t*t*(3-2*t)
    const curve=(x,y,h,k)=>mix(x,y,v)+L*u*((1-t)*h-t*k)
    const derivative=(x,y,h,k)=>6*u*(y-x)/L+(1-t)*(1-3*t)*h+t*(3*t-2)*k
    const dx=derivative(a.x,b.x,a.s,b.s),dz=derivative(a.z,b.z,-a.c,-b.c)
    const yaw=Math.atan2(dx,-dz)
    out.x=curve(a.x,b.x,a.s,b.s);out.z=curve(a.z,b.z,-a.c,-b.c)
    out.y=curve(a.y,b.y,a.grade,b.grade);out.grade=derivative(a.y,b.y,a.grade,b.grade)
    out.bank=0;out.yaw=yaw;out.s=Math.sin(yaw);out.c=Math.cos(yaw)
    return out
  }
  const crossings=(road.crossings||[]).map(c=>({...c,d:c.kind==='walk'?conflict:cycleConflict}))
  return {dir,start,length,at,conflict,cycleConflict,crossings,radius}
}
