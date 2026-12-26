import * as T from 'three'
import {surfaceGrip,driveLimit,looseResistance,onLoose,onPavedLink,widthAt,clamp,offset,wrap,at} from './track.js'

// Relax a path inside the pavement envelope at successively finer scales.
// Long spans set up the entry and exit; short spans smooth the apex.
function chord(stage,spec){
  const {points:p,n}=stage.course
  const margin=spec.trailer?2.04:spec.fleet?1.81:1.44
  const line=new Float32Array(n)
  const dir=stage.dir,start=stage.from/2,end=stage.to/2
  const boundary=p.map((q,i)=>Math.max(0,widthAt(i*2,stage.course)-margin))
  const prev=new Float32Array(n)
  for(const span of [26,18,12,8,6,4,3,2])for(let pass=0;pass<10;pass++){
    prev.set(line)
    for(let i=span;i<n-span;i++){
      const q=p[i],a=p[i-span],b=p[i+span]
      const x=(a.x+a.c*prev[i-span]+b.x+b.c*prev[i+span])*.5-q.x
      const z=(a.z+a.s*prev[i-span]+b.z+b.s*prev[i+span])*.5-q.z
      const margin=boundary[i]
      line[i]=clamp(prev[i]*.62+.38*(x*q.c+z*q.s),-margin,margin)
    }
  }
  for(let j=0;j<4;j++){
    prev.set(line)
    for(let i=2;i<n-2;i++)line[i]=(prev[i-2]+prev[i-1]+prev[i]*2+prev[i+1]+prev[i+2])/6
  }
  // Keep smoothing from carrying a wide-road offset into a narrowing turn.
  for(let i=0;i<n;i++)line[i]=clamp(line[i],-boundary[i],boundary[i])*clamp(Math.min((i-start)*dir,(end-i)*dir)/16,0,1)
  return {line,boundary,margin}
}

// Minimise changes of heading over several length scales. The second
// difference of the normal error pushes the approach and exit outwards.
// A soft barrier near the tape avoids sharp kinks at saturated offsets.
function smoothTurns(stage,bounds){
  const p=stage.course.points,n=p.length
  const line=new Float32Array(n),error=new Float32Array(n)
  const lo=Math.min(stage.from,stage.to)/2,hi=Math.max(stage.from,stage.to)/2
  for(const d of [19,13,9,6,4,3,2,1]){
    for(let pass=0;pass<9;pass++){
      for(let i=lo+d;i<=hi-d;i++){
        const q=p[i],a=p[i-d],b=p[i+d]
        error[i]=.5*((a.x+b.x-2*q.x+a.c*line[i-d]+b.c*line[i+d])*q.c+
          (a.z+b.z-2*q.z+a.s*line[i-d]+b.s*line[i+d])*q.s)-line[i]
      }
      for(let i=lo+d;i<=hi-d;i++){
        const limit=bounds[i]*Math.min(1,(i-lo)/15,(hi-i)/15)
        const delta=error[i]-.5*(error[i-d]+error[i+d])
        line[i]=clamp(line[i]+.41*delta,-limit,limit)
      }
    }
  }
  for(let j=0;j<7;j++){
    error.set(line)
    for(let i=lo+2;i<=hi-2;i++)line[i]=clamp((error[i-2]+error[i-1]+2*error[i]+error[i+1]+error[i+2])/6,-bounds[i],bounds[i])
  }
  return line
}
export function plan(stage,spec,traction=1,previous){
  if(previous?.stage===stage&&previous.spec===spec)
    return timeProfile(stage,spec,traction,previous.line,previous.margin,previous)
  const {line,boundary,margin}=chord(stage,spec)
  let best=timeProfile(stage,spec,traction,line,margin)
  const baseline=best.seconds
  const turns=smoothTurns(stage,boundary)
  // Rank candidates by estimated travel time, including a delayed apex
  // for direction-sensitive exits. Retain the chord as a feasible fallback.
  for(const [blend,delay] of [[1,0],[.7,0],[.9,2],[.9,-2],[0,0]]){
    const candidate=new Float32Array(line.length)
    if(blend)for(let i=0;i<candidate.length;i++){
      const near=turns[i-stage.dir*delay]??0
      const fade=clamp(Math.min((i-stage.from/2)*stage.dir,(stage.to/2-i)*stage.dir)/12,0,1)
      candidate[i]=clamp(blend*near+(1-blend)*line[i],-boundary[i],boundary[i])*fade
    }
    const result=timeProfile(stage,spec,traction,candidate,margin)
    if(result.seconds<best.seconds)best=result
  }
  best.baseline=baseline
  return best
}
// The field shares a chosen route, with its own speed profile per car type.
export function pacePlan(route,spec,traction,attack=0){
  return timeProfile(route.stage,spec,traction,route.line,route.margin,route,attack)
}
function timeProfile(stage,spec,baseTraction,line,margin,previous,attack=0){
  const gripAt=i=>surfaceGrip(stage.course,baseTraction,2*i)
  const {points:p,n}=stage.course,dir=stage.dir,start=stage.from/2,end=stage.to/2
  const path=previous?.path||p.map((q,i)=>offset(q,line[i],.047))
  const speed=new Float32Array(n),turns=previous?.turns||new Float32Array(n)
  const bank=previous?.bank||new Float32Array(n),steps=previous?.steps||new Float32Array(n)
  // Geometry is invariant when the weather changes. Only re-run the grip
  // calculation and braking/acceleration passes on the existing route.
  if(!previous)for(let j=0;j<n;j++){
    const a=path[Math.max(0,j-3)],b=path[j],c=path[Math.min(n-1,j+3)]
    const heading=Math.atan2(c[0]-b[0],b[2]-c[2])-Math.atan2(b[0]-a[0],a[2]-b[2])
    const turn=wrap(heading)/Math.max(3,.5*(Math.hypot(c[0]-b[0],c[2]-b[2])+Math.hypot(a[0]-b[0],a[2]-b[2])))
    turns[j]=Math.max(Math.abs(turn),.0005)
    bank[j]=p[j].bank*Math.sign(turn)
    const q=path[j+dir]
    if(q)steps[j]=Math.hypot(b[0]-q[0],b[1]-q[1],b[2]-q[2])
  }
  // Road recommendations still govern the player's display. A racing driver
  // uses more of the car's grip and speed on clear stretches of closed road.
  const lateral=spec.fleet?5.82:7.1+attack*.43
  const ceiling=spec.top*(.93+.06*attack)
  for(let j=0;j<n;j++){
    const bend=turns[j],grip=lateral*spec.grip*gripAt(j)-9.81*bank[j]
    const advisory=onPavedLink(j*2,stage.course)?(stage.course.key==='taer'?26:18):stage.course.limitAt?.(j*2)??stage.course.guideCeiling??(stage.course.key==='ring'?55:41)
    speed[j]=Math.min(advisory*(1+.66*attack),ceiling,Math.sqrt(grip/bend))
  }
  // Work backwards from each apex so braking starts before the corner,
  // then constrain corner exits by the selected car's available acceleration.
  for(let i=end-dir;i*dir>=start*dir;i-=dir){
    const traction=gripAt(i)
    const v=speed[i+dir],load=clamp(v*v*turns[i]/(9.81*spec.grip*traction),0,.95)
    const braking=spec.brake*(.69+.064*attack)*traction*Math.sqrt(1-load**2)+9.81*p[i].grade*dir
    speed[i]=Math.min(speed[i],Math.sqrt(Math.max(1,v*v+2*steps[i]*braking)))
  }
  let seconds=0
  // Standing start for timing only. Keep a nonzero target at the start line.
  let entry=0
  for(let i=start+dir;i*dir<=end*dir;i+=dir){
    const traction=gripAt(i),m=2*i
    const v=speed[i-dir],acc=driveLimit(stage.course,spec,traction,Math.min(spec.accel,spec.power/Math.max(1,v)),m)-(onLoose(stage.course,m)?looseResistance:0)-9.81*p[i].grade*dir
    const ds=steps[i-dir]
    const available=Math.sqrt(1-clamp(v*v*turns[i-dir]/(9.81*spec.grip*traction),0,.95)**2)
    speed[i]=Math.min(speed[i],Math.sqrt(Math.max(1,v*v+2*ds*acc*available)))
    const exit=Math.min(speed[i],Math.sqrt(Math.max(1,entry*entry+2*ds*acc*available)))
    seconds+=2*ds/(entry+exit)
    entry=exit
  }
  return {line,speed,traction:baseTraction,path,turns,bank,steps,margin,stage,spec,seconds,baseline:previous?.baseline}
}

export function guideHint(a){
  const {stage}=a,d=stage.dir
  const i=clamp(Math.round(a.m/2)+d*Math.round(.148*a.speed),Math.min(stage.from,stage.to)/2,Math.max(stage.from,stage.to)/2)
  const err=Math.abs(a.offset-(a.guide.line?.[i]??a.offset))
  const speed=a.guide.speed[i]*(1-clamp(err-.8,0,2)*.045)
  const delta=a.speed-speed
  return {speed,action:delta>1.3?2:delta< -1.9?0:1}
}

export function makeGuide(scene){
  const count=45
  const geo=new T.BufferGeometry(), buffer=new Float32Array(12*count*3), colors=new Float32Array(buffer.length)
  const pos=new T.BufferAttribute(buffer,3),tint=new T.BufferAttribute(colors,3)
  geo.setAttribute('position',pos);geo.setAttribute('color',tint)
  const m=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.85,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}))
  m.frustumCulled=false;m.renderOrder=2;scene.add(m)
  const ribbon=new T.BufferGeometry()
  // Four one-metre spans per arrow. Reuse endpoints within each coloured
  // section, keeping the band and arrow in the same 12 colour slots.
  const edge=new T.BufferAttribute(new Float32Array(count*36),3),indices=[]
  for(let j=0;j<count;j++)for(let k=0;k<4;k++){
    const i=j*12+k*2
    indices.push(i,i+1,i+3,i,i+3,i+2)
  }
  ribbon.setIndex(indices)
  for(const attr of [pos,edge,tint])attr.setUsage(T.DynamicDrawUsage)
  ribbon.setAttribute('position',edge);ribbon.setAttribute('color',tint)
  const band=new T.Mesh(ribbon,new T.MeshBasicMaterial({vertexColors:true,opacity:.24,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}))
  band.frustumCulled=false;band.renderOrder=1;scene.add(band)
  const palette=[0x088fff,0x42edac,0xff3121].map(v=>new T.Color(v))
  const actions=new Int8Array(count).fill(-1),color=new T.Color()
  let previous,station
  return (a,visible)=>{
    band.visible=m.visible=visible
    if(!visible)return
    const {stage,guide}=a,d=stage.dir,points=stage.course.points
    let index=0,spans=0
    const first=Math.round(a.m/4)*2
    const moved=previous!==guide.line||station!==first
    previous=guide.line;station=first
    let lo=count,hi=0
    for(let j=0;j<count;j++){
      const i=first+j*2*d
      if((i+d-stage.to/2)*d>0||i<2||i>=points.length-2)break
      const delta=a.speed-guide.speed[i],action=delta>1.3?2:delta< -1.9?0:1
      if(actions[j]!==action){
        actions[j]=action;lo=Math.min(lo,j);hi=j+1
        color.copy(palette[action]).multiplyScalar(1-j*.014)
        for(let p=j*36;p<(j+1)*36;p+=3)color.toArray(colors,p)
      }
      if(!moved)continue
      const q=points[i],t=guide.line[i]
      let ptr=j*12
      const pair=(p,u)=>{
        edge.setXYZ(ptr++,...offset(p,u-.21,.043))
        edge.setXYZ(ptr++,...offset(p,u+.21,.043))
      }
      pair(q,t)
      for(let k=0;k<2;k++){
        const l=i+d*k,r=l+d
        if(!points[r]||(r-stage.to/2)*d>0)break
        const line=guide.line
        pair(at(l+r),(9*(line[l]+line[r])-line[l-d]-line[r+d])/16)
        pair(points[r],line[r])
        spans+=2
      }
      const ahead=points[i+d],width=.44,base=offset(q,t,.055)
      const top=offset(ahead,guide.line[i+d],.055)
      for(let side of [-1,1]){
        const wing=offset(q,t+side*width,.052)
        const v=(f,r)=>[0,1,2].map(k=>base[k]+f*(top[k]-base[k])+r*(wing[k]-base[k]))
        const A=v(.04,1),B=v(.27,1),C=v(.75,0),D=v(.5,0)
        for(const xyz of [A,B,C,A,C,D]){
          buffer.set(xyz,index);index+=3
        }
      }
    }
    if(hi>lo){
      tint.clearUpdateRanges();tint.addUpdateRange(lo*36,(hi-lo)*36);tint.needsUpdate=true
    }
    if(moved){
      ribbon.setDrawRange(0,spans*6);edge.needsUpdate=true
      geo.setDrawRange(0,index/3);pos.needsUpdate=true
    }
  }
}
