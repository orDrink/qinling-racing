import {at,clamp,mix,wrap,widthAt,locate} from './track.js'
import {contact,applyImpulse,contactLot} from './contact.js'
import {junctions,signalAt,turnPath,stopLine} from './signals.js'

const limit=48,pi=Math.PI,tau=2*pi
const fraction=n=>(Math.imul(n,0x9e3779b1)>>>0)/4294967296
const spec=Array.from({length:16},(_,i)=>({size:[4.43,1.91,1.57],mass:1260+((i*83)%520)}))
const front=2.23

// The survey axis of a divided road is the racing carriageway, including
// on the return stage. The ring's second deck also switches physical sides.
function lane(stage,m,dir,k){
  const c=stage.course,s=stage.dir
  if(c.urban||c.motorway)return (dir===s?0:-14)+dir*s*k*(c.urban?3.5:1.875)
  if(c.key==='ring')return (dir===s?0:-8.53*s)+dir*k*1.77
  const half=widthAt(m)
  return dir*clamp(half-1.075,1.11,half>5?half*.55:2.13)
}
function cruise(a,weather){
  const {course}=a.stage
  const v=course.motorway?24:course.urban?12.5:course.key==='ring'?16:
    course.loose?6.3:widthAt(a.m)<2.9?7.5:12
  const grip=clamp(weather?.traction??1,.45,1)
  let goal=v*a.pace*(.64+.36*grip)
  // Forward curvature envelope, including the distance available to slow.
  for(let i=0;i<=6;i++){
    const d=i*5,p=course.points[clamp(Math.round((a.m+a.dir*d)*.5),0,course.n-1)]
    if(Math.abs(p.bend)>.006)goal=Math.min(goal,Math.sqrt(2.35*grip/Math.abs(p.bend)+d*4.8))
  }
  return goal
}
function roadPose(a){
  const p=a.road=at(a.m),u=a.offset=lane(a.stage,a.m,a.dir,a.lane)
  a.x=p.x+u*p.c;a.z=p.z+u*p.s;a.y=p.y+u*p.bank+.012
  a.yaw=p.yaw+(a.dir<0?pi:0)
  a.grade=p.grade*a.dir;a.bank=p.bank*a.dir
  a.steer=clamp(Math.atan(2.65*p.bend*a.dir),-.47,.47)
  a.r=a.u*p.bend*a.dir
}
function turnPose(a){
  const p=a.path.at(a.travel)
  a.x=p.x;a.y=p.y+.012;a.z=p.z
  const dt=Math.max(.01,a.travel-a.lastTravel)
  const yawDelta=wrap(p.yaw-a.yaw)/dt
  a.steer=clamp(Math.atan(2.65*yawDelta),-.55,.55)
  a.r=yawDelta*a.u;a.yaw=p.yaw
  a.grade=p.grade??0;a.bank=p.bank??0
  a.lastTravel=a.travel
  a.road=locate(a.x,a.z,a.m);a.m=a.road.m;a.offset=a.road.offset
}

// Predict the crossing from the very same articulated poses as the renderer.
// Keep the whole car upstream of the first conflict until there is room to
// clear both the cycle lane and the sidewalk, even on a standing restart.
const scratch=new Float64Array(12)
function blocked(path,time){
  for(const {actor,d} of path.crossings){
    const q=path.at(d),r=actor.kind==='walk'?1.78:2.45
    // From a standing start: approach from the setback behind the line,
    // accelerate to turn speed, then clear the crossing with the rear axle.
    const horizon=1.4+(d+8)/3.9
    for(let dt=0;dt<horizon;dt+=.35){
      actor.pose(time+dt,scratch,0)
      if((q.x-scratch[0])**2+(q.z-scratch[2])**2<r*r)return true
    }
  }
  return false
}
function selectJunction(a,network){
  a.node=a.path=null;a.committed=false
  let nearest=Infinity
  for(const n of junctions){
    const d=(stopLine(n,a.dir)-a.m)*a.dir
    if(d>front&&d<nearest){nearest=d;a.node=n}
  }
  if(a.node&&a.lane===1&&fraction(a.id*37+a.node.m)<.68)
    a.path=turnPath(a.node,a.dir,network,a.stage.dir)
}
function approach(a,time){
  const n=a.node
  if(!n)return
  const d=(stopLine(n,a.dir)-a.m)*a.dir
  if(d< -1&&!a.path){
    selectJunction(a,a.network)
    return
  }
  if(d>88)return
  if(!a.committed){
    const light=signalAt(n,time)
    // Enter on yellow only if a comfortable stop is no longer possible.
    if(light===1&&d-front<a.u*a.u/8+.35&&a.u>1)a.committed=true
    else if(light!==2){
      a.stop=Math.min(a.stop,Math.max(0,d-front-.55))
      a.reason='signal'
    }else if(d<=front)a.committed=true
  }
  if(!a.path)return
  const toTurn=(a.path.start-a.m)*a.dir
  a.goal=Math.min(a.goal,Math.sqrt(3.9**2+Math.max(0,toTurn-3)*5.4))
  if(toTurn<24&&!a.committed&&blocked(a.path,time)){
    a.stop=Math.min(a.stop,Math.max(0,d-front-.55))
    a.reason='crossing'
  }
}
function follow(a,b,racer){
  if(a===b||b.flight||b.done||Math.abs(b.m-a.m)>105)return
  const length=b.model.size[0]*.5
  let distance,relative
  if(b.turning||a.turning||b.skid){
    if(a.turning&&b.turning&&a.path.start===b.path.start){
      distance=b.travel-a.travel;relative=0
    }else{
      const x=b.x-a.x,z=b.z-a.z,s=Math.sin(a.yaw),c=Math.cos(a.yaw)
      distance=x*s-z*c;relative=x*c+z*s
      if(distance>14)return
    }
  }else{
    distance=(b.m-a.m)*a.dir;relative=b.offset-a.offset
  }
  if(distance<=0||Math.abs(relative)>1.1+b.model.size[1]*.5)return
  const angle=wrap(b.yaw-a.yaw),v=Math.max(0,b.u*Math.cos(angle)-b.v*Math.sin(angle))
  const gap=distance-front-(b.model.trailer&&Math.cos(angle)>0?b.model.trailer.tail+b.model.trailer.pin:length)-1.65
  // Drivers hold their lane and brake if a racer enters it. They do not
  // teleport out of the player's way, so a late cut-in can still collide.
  const closing=Math.max(0,a.u-v)
  const goal=Math.min(Math.sqrt(v*v+6.2*Math.max(0,gap)),Math.max(0,v+(gap-.86*a.u-.33*closing)*.89))
  if(goal<a.goal){
    a.goal=goal
    a.reason=racer?'racer':'queue'
  }
  if(v<.5)a.stop=Math.min(a.stop,Math.max(0,gap))
}
function plan(a,cars,drivers,time){
  a.stop=Infinity;a.reason=''
  if(a.turning)a.goal=Math.min(8.7,3.9+Math.max(0,a.travel-a.path.conflict-3)*.36)
  else{
    a.goal=cruise(a,drivers[0].weather)
    if(a.stage.course.urban)approach(a,time)
  }
  for(const b of cars)follow(a,b,false)
  for(const b of drivers)follow(a,b,true)
}
function drive(a,dt){
  const goal=Math.min(a.goal,Math.sqrt(6.7*a.stop))
  const dv=clamp(goal-a.u,-dt*5.9,dt*2.15)
  a.brake=dv<-.55*dt||goal<.16?1:0
  const step=Math.min(a.stop,Math.max(0,(a.u+dv*.5)*dt))
  a.u=step>=a.stop?0:Math.max(0,a.u+dv)
  a.spin=(a.spin+step/.324)%tau
  a.stop-=step
  if(!a.turning){
    const p=a.road
    const advance=step/clamp(1-p.bend*a.offset,.55,1.55)
    a.m+=a.dir*advance
    if(a.path&&(a.m-a.path.start)*a.dir>=0){
      a.travel=(a.m-a.path.start)*a.dir;a.lastTravel=0
      a.turning=true;a.committed=true
    }else roadPose(a)
  }else a.travel+=step
  if(a.turning){
    if(a.travel>=a.path.length)return false
    turnPose(a)
  }
  return a.m>1&&a.m<a.stage.course.length-1
}

// After contact the centre of mass follows the transferred impulse instead
// of the lane path. Dissipate lateral slip, constrain the wreck to its
// original road deck, then clear it after a short, visible recovery period.
function slide(a,dt){
  a.skid+=dt;a.brake=1
  const s=Math.sin(a.yaw),c=Math.cos(a.yaw)
  a.x+=(s*a.u+c*a.v)*dt;a.z+=(s*a.v-c*a.u)*dt
  a.yaw+=a.r*dt;a.r*=Math.exp(-dt*2.4)
  a.u-=clamp(a.u,-dt*6.1,dt*6.1);a.v*=Math.exp(-dt*3.5)
  const p=a.road=locate(a.x,a.z,a.m),h=a.stage.course
  a.m=p.m
  const center=a.center,room=h.urban?5.25:h.motorway||h.key==='ring'?3.75:widthAt(a.m)
  const rel=a.yaw-p.yaw,edge=Math.max(0,room-.96*Math.abs(Math.cos(rel))-front*Math.abs(Math.sin(rel)))
  a.offset=clamp(p.offset,center-edge,center+edge)
  if(p.offset!==a.offset){
    a.x=p.x+p.c*a.offset;a.z=p.z+p.s*a.offset
    a.u*=.74;a.v*=.52;a.r*=.74
  }
  a.grade=p.grade*Math.cos(rel)+p.bank*Math.sin(rel)
  a.bank=p.bank*Math.cos(rel)-p.grade*Math.sin(rel)
  a.y=p.y+p.bank*a.offset+.015
  a.spin=(a.spin+a.u*dt/.324)%tau
  return a.skid<5.8
}
function impact(a,b,racer,onContact){
  if(a.alpha<.65||b.done||b.flight||Math.abs(a.m-b.m)>20||(!racer&&b.alpha<.65))return
  if((a.x-b.x)**2+(a.z-b.z)**2>(b.model.trailer?400:65))return
  const result=contact(a,b)
  if(!result)return
  applyImpulse(a,result[0]);applyImpulse(b,result[1])
  a.skid=a.skid||.001
  if(racer){contactLot(b);onContact?.(b,result[1])}
  else b.skid=b.skid||.001
}

export function trafficFlow(stage,density,drivers,network=[],onContact){
  const {course:c,dir}=stage,city=c.urban,divided=city||c.motorway||c.key==='ring'
  const enabled=[1,2,3].includes(density)
  const spacing=city?[0,144,83,49]:divided?[0,204,122,72]:[0,320,204,123]
  const interval=spacing[density]*(c.loose||c.halfWidth<2.6?1.55:1)
  const cars=[],protection=new Map(),zones=[]
  const flow={enabled,cars,time:0,step}
  let id=0,tick=0
  function spawn(m,side,initial){
    if(m<7||m>c.length-7||cars.length>=limit)return
    if(city&&junctions.some(n=>Math.abs(m-n.m)<n.half+7))return
    for(const p of drivers)if(Math.abs(p.m-m)<(initial?26:195))return
    for(const b of cars)if(b.dir===side&&!b.turning&&Math.abs(b.m-m)<interval*.72)return
    const k=++id
    const laneID=city?[1,0,1,-1,0,1,0][(k*3+1)%7]:divided?(fraction(k*9)<.63?1:-1):0
    const variant=Math.floor(fraction(k*47+stage.id)*16)
    const a={id:k,stage,m,dir:side,lane:laneID,variant,model:spec[variant],network,
      u:0,v:0,r:0,spin:0,brake:0,steer:0,pace:.87+.23*fraction(k*53),alpha:initial?1:0,
      center:!divided||side===dir?0:c.key==='ring'?-8.53*dir:-14,skid:0}
    roadPose(a)
    a.progress=(m-stage.from)*dir
    if(city)selectJunction(a,network)
    plan(a,cars,drivers,flow.time)
    a.u=Math.min(a.goal,Math.sqrt(5*a.stop))
    cars.push(a)
  }
  // Replenish only outside the camera range. Nearby drivers share the same
  // pool; separate parts of a multiplayer race get their own approaches.
  function fill(initial){
    zones.length=0
    for(const p of drivers){
      if(p.done||zones.some(m=>Math.abs(m-p.m)<280))continue
      zones.push(p.m)
    }
    const stride=initial?interval:34
    for(let dist=initial?67:273;dist<=445;dist+=stride){
      for(const m of zones)for(const sign of [1,-1]){
        const anchor=m+sign*dir*dist
        spawn(anchor+dir*sign*19,-dir,initial)
        if(divided)spawn(anchor,dir,initial)
      }
    }
  }
  function step(dt,time){
    if(!enabled)return
    flow.time=time
    if(tick%24===0)fill(false)
    for(const p of drivers){
      const state=protection.get(p)
      if(!state||state.count!==p.recoveries)
        protection.set(p,{count:p.recoveries,until:state?time+1.2:0})
    }
    for(let i=cars.length-1;i>=0;i--){
      const a=cars[i]
      if(!a.skid&&(tick+a.id)%8===0)plan(a,cars,drivers,time)
      if(!(a.skid?slide(a,dt):drive(a,dt))||tick%24===0&&drivers.every(p=>Math.abs(a.m-p.m)>495)){
        cars.splice(i,1);continue
      }
      a.progress=(a.m-stage.from)*dir
      const turning=a.path&&(a.turning?a.travel<18:(a.path.start-a.m)*a.dir<41)
      // 1 right, 2 left, 3 hazards. Apply the same blink clock to the
      // network snapshots and the local view, even at a full stop.
      a.blink=(time+.13*a.id)%.78<.39?(a.skid?3:turning?(dir===1?1:2):0):0
      a.alpha=clamp(Math.min(a.alpha+dt*1.7,a.m/22,(c.length-a.m)/22,
        a.turning?(a.path.length-a.travel)/19:1,a.skid?5.8-a.skid:1),0,1)
      for(const p of drivers)if(time>=protection.get(p).until)impact(a,p,true,onContact)
    }
    for(let i=0;i<cars.length;i++){
      const a=cars[i]
      if(!a.skid)continue
      for(let j=0;j<cars.length;j++){
        const b=cars[j]
        if(i!==j&&(j<i||!b.skid))impact(a,b,false)
      }
    }
    tick++
  }
  if(enabled)fill(true)
  return flow
}

// Only the authority simulates road users. These compact rows are independent
// of the ranked driver frames so reception cannot affect a guest's physics.
export function trafficSnapshot(flow){
  return flow.cars.map(a=>[a.id,a.variant,a.x*100,a.y*100,a.z*100,wrap(a.yaw)*1000,
    a.grade*1000,a.bank*1000,a.u*100,a.brake*100+(a.blink||0)*128,a.alpha*100,a.steer*1000,a.spin*100].map(Math.round))
}
const bounds=[1e8,15,1e7,1e6,1e7,3142,1600,1600,16000,484,100,650,629]
export function readTraffic(rows,flow,stamp=performance.now()){
  if(!Array.isArray(rows)||rows.length>limit||!Number.isFinite(stamp))return false
  const seen=new Set()
  for(const r of rows){
    if(!Array.isArray(r)||r.length!==bounds.length||r.some((v,i)=>!Number.isSafeInteger(v)||Math.abs(v)>bounds[i])||
        r[0]<1||r[1]<0||r[9]<0||r[9]%128>100||r[10]<0||seen.has(r[0]))return false
    seen.add(r[0])
  }
  const previous=new Map(flow.cars.map(a=>[a.id,a]))
  flow.cars=rows.map(r=>{
    const [id,variant,x,y,z,yaw,grade,bank,u,brake,alpha,steer,spin]=r
    const a={id,variant,x:x/100,y:y/100,z:z/100,yaw:yaw/1000,grade:grade/1000,bank:bank/1000,
      u:u/100,brake:(brake%128)/100,blink:brake>>7,alpha:alpha/100,steer:steer/1000,spin:spin/100}
    const last=previous.get(id)?.target
    const from=last&&Math.hypot(a.x-last.x,a.z-last.z)<13?last:a
    return {...from,target:a,from,stamp}
  })
  return true
}
export function sampleTraffic(flow,stamp=performance.now()){
  for(const a of flow.cars){
    const t=clamp((stamp-a.stamp)/100,0,1),p=a.from,q=a.target
    a.x=mix(p.x,q.x,t);a.y=mix(p.y,q.y,t);a.z=mix(p.z,q.z,t)
    a.yaw=p.yaw+wrap(q.yaw-p.yaw)*t
    a.spin=p.spin+wrap(q.spin-p.spin)*t
    a.alpha=mix(p.alpha,q.alpha,t);a.brake=q.brake;a.blink=q.blink;a.steer=q.steer
    a.grade=q.grade;a.bank=q.bank;a.u=q.u
  }
}
