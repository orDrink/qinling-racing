import {at,sampleAt,clamp,mix,wrap,widthAt,locate} from './track.js'
import {contact,applyImpulse,contactLot} from './contact.js'
import {trafficPose} from './suspension.js'
import {junctions,signalAt,enterPath,turnPath,stopLine} from './signals.js'

import {models} from './models.js'
import {profiles} from './coachwork.js'
import {busStops,bayWidth} from './bus.js'
import {tunnels} from './tunnels.js'
import {rampRoutes,approachRamp,rampPlan,nearMouth} from './rampTraffic.js'

const limit=48,pi=Math.PI,tau=2*pi
const fraction=n=>(Math.imul(n,0x9e3779b1)>>>0)/4294967296
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
const halfLength=a=>a.model.size[0]*.5
const halfWidth=a=>a.model.size[1]*.5
const wheelRadius=i=>profiles[i]?.radius??(i===6?.37:i===9?.464:.42)
// Keep the commercial mix and existing traffic counts unchanged. Do not
// spawn the 100 km/h city car on an expressway or wide SUVs on narrow lanes.
const passenger=[0,1,2,3,4,5,10,11,12,13,14,15,16,17,18]
function passengerCar(seed,motorway,narrow){
  const id=passenger[Math.floor(fraction(seed)*passenger.length)]
  if(motorway&&id===12)return 15
  return narrow&&models[id].size[1]>1.91?(seed%2?12:16):id
}
function vehicle(stage,m,k,side){
  const c=stage.course
  const roll=fraction(1237*k+17*stage.id+(side>0?20:0))
  if(!c.loose&&widthAt(m)>3.16){
    if(roll<.15)return 6
    if(roll<.22&&c.key!=='song')return 9
    if(roll<.32&&(c.urban||c.key==='ring'))return 8
  }
  return passengerCar(k*67+13*stage.id,c.motorway,widthAt(m)<2.85)
}


// The survey axis of a divided road is the racing carriageway, including
// on the return stage. The ring's second deck also switches physical sides.
function lane(stage,m,dir,k){
  const c=stage.course,s=stage.dir
  if(c.urban||c.motorway)return (dir===s?0:-14)+dir*s*k*(c.urban?3.5:1.875)
  if(c.key==='ring')return (dir===s?0:-8.53*s)+dir*k*1.77
  const half=widthAt(m)
  return dir*clamp(half-1.075,1.11,Math.max(2.13,half*.55))
}
// One repeatable driving style per vehicle. Do not draw random numbers per
// frame or restart a noise cycle at every section of road.
function style(id,stage,fleet){
  const k=id*253+stage.id*7
  return {
    bias:(fraction(k*19)-.5)*(fleet?.19:.32),
    headway:(fleet?1.45:1.07)+.48*fraction(k*13),
    margin:1.34+.79*fraction(k*17),
    launch:(fleet?1.1:1.63)+fraction(k*43)*.61,
    reaction:.22+.39*fraction(k*29),
    bend:(fleet?1.68:2.12)+.55*fraction(k*5),
    braking:(fleet?1.95:2.34)+.42*fraction(k*59)
  }
}
function cruise(a){
  const {course}=a.stage,driver=a.style,grip=a.grip
  const v=course.motorway?24:course.urban?12.5:course.key==='ring'?16:
    course.loose?6.3:widthAt(a.m)<2.9?7.5:12
  const grade=a.road.grade*a.dir
  let goal=v*a.pace*(.64+.36*grip)*(1-clamp(grade*(a.model.fleet?1.35:.5),-.035,.18))
  // Include braking distance and look a little through the apex. A lagging
  // steering response below keeps the body heading continuous on curve exit.
  const decel=driver.braking*grip,lead=a.u*(.65+driver.reaction)
  const stride=clamp((lead+goal*goal/(2*decel))*.11,3,13)
  let preview=0
  for(let i=0;i<=10;i++){
    const d=i*stride,p=course.points[clamp(Math.round((a.m+a.dir*d)*.5),0,course.n-1)]
    if(i<=3)preview+=p.bend
    const bend=Math.abs(p.bend)/clamp(1-p.bend*a.offset,.6,1.4)
    if(bend>.002)goal=Math.min(goal,Math.sqrt(driver.bend*grip/bend+Math.max(0,d-lead)*2*decel))
  }
  a.aim=driver.bias*a.dir+clamp(.89*preview,-.19,.19)
  if(a.path)a.aim*=ease(((a.path.start-a.m)*a.dir-12)/26)
  return Math.min(goal,a.model.top*.94)
}
function roadPose(a,dt=0){
  const p=a.road=sampleAt(a.m,a.laneSample??={})
  const home=lane(a.stage,a.m,a.dir,a.lane),course=a.stage.course
  let u=home,sideSpeed=0
  if(a.bay!=null){
    // Sweep the bus into the full-width part of the actual paved bay.
    // The nose and tail also have to fit inside the two 23 m tapers.
    const d=(a.bay-a.m)*a.dir,t=clamp((34-Math.abs(d))/25,0,1)
    const shift=a.dir*(widthAt(a.m)+1.91)-home
    u+=shift*ease(t)-a.dir*.21*ease((54-Math.abs(d))/18)*(1-ease(t))
    sideSpeed=(shift+a.dir*.21)*6*t*(1-t)*Math.sign(d)*a.u/25
  }else{
    const divided=course.urban||course.motorway||course.key==='ring'
    // A damped correction rather than a prescribed oscillation. Stay in the
    // lane on narrow roads and never let a stopped car slide sideways.
    let target=a.aim
    if(!divided){
      const w=widthAt(a.m),pad=Math.min(w*.5,Math.max(1.015,halfWidth(a)+.12))
      target=clamp((home+target)*a.dir,pad,w-pad)*a.dir-home
    }
    const scale=Math.min(1,a.u*.32),h=dt*scale
    a.adjust+=h*clamp(4.84*(target-a.drift)-4.4*a.adjust,-1.4,1.4)
    a.drift+=h*a.adjust
    u+=a.drift
    if(!divided){
      const edge=widthAt(a.m)-Math.max(.98,halfWidth(a)+.04)
      u=clamp(u,-edge,edge)
    }
    sideSpeed=a.adjust*scale
    if(a.pass){
      const other=divided?lane(a.stage,a.m,a.dir,a.pass.target):-home
      const {t,rate}=a.pass
      u+=(other-home)*ease(t)
      sideSpeed+=(other-home)*6*t*(1-t)*rate*Math.min(1,a.u*.2)
    }
  }
  a.offset=u
  a.x=p.x+u*p.c;a.z=p.z+u*p.s;a.y=p.y+u*p.bank+.012
  const slip=Math.atan2(sideSpeed*a.dir,Math.max(.1,a.u))
  const yaw=p.yaw+(a.dir<0?pi:0)+slip
  const cs=Math.cos(slip),sn=Math.sin(slip)
  a.grade=(p.grade*cs+p.bank*sn)*a.dir
  a.bank=(p.bank*cs-p.grade*sn)*a.dir
  const curvature=p.bend*a.dir/clamp(1-p.bend*u,.55,1.55)+(slip-(a.slip||0))/Math.max(.04,a.step||0)
  a.steer=clamp(Math.atan(a.model.base*curvature),-.55,.55)
  a.r=a.u*curvature;a.yaw=yaw;a.slip=slip
}
function turnPose(a){
  const p=a.path.at(a.travel,a.turnSample??={})
  a.x=p.x;a.y=p.y+.012;a.z=p.z
  const dt=Math.max(.01,a.travel-a.lastTravel)
  const yawDelta=wrap(p.yaw-a.yaw)/dt
  a.steer=clamp(Math.atan(a.model.base*yawDelta),-.55,.55)
  a.r=yawDelta*a.u;a.yaw=p.yaw
  a.grade=p.grade??0;a.bank=p.bank??0
  a.lastTravel=a.travel
  a.road=a.path.ramp?p:locate(a.x,a.z,a.m,a.projected??={})
  a.m=a.road.m;a.offset=a.road.offset
}

// Predict the crossing from the very same articulated poses as the renderer.
// Keep the whole car upstream of the first conflict until there is room to
// clear both the cycle lane and the sidewalk, even on a standing restart.
const scratch=new Float64Array(12)
function blocked(path,time,from=0){
  for(const crossing of path.crossings){
    const {actor,d}=crossing
    const q=crossing.point??=path.at(d),r=actor.kind==='walk'?1.78:2.45
    // From a standing start: approach from the setback behind the line,
    // accelerate to turn speed, then clear the crossing with the rear axle.
    const horizon=1.4+(d-from+8)/3.9
    for(let dt=0;dt<horizon;dt+=.35){
      actor.pose(time+dt,scratch,0,true)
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
    if(d>a.front&&d<nearest){nearest=d;a.node=n}
  }
  if(a.node&&!a.model.fleet&&!a.pass&&a.lane===1&&fraction(a.id*37+a.node.m)<.68)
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
    if(light===1&&d-a.front<a.u*a.u/8+.35&&a.u>1)a.committed=true
    else if(light!==2){
      a.stop=Math.min(a.stop,Math.max(0,d-a.front-.55))
      a.reason='signal'
    }else if(d<=a.front)a.committed=true
  }
  if(!a.path)return
  const toTurn=(a.path.start-a.m)*a.dir
  a.goal=Math.min(a.goal,Math.sqrt(3.9**2+Math.max(0,toTurn-3)*5.4))
  if(toTurn<24&&!a.committed&&blocked(a.path,time)){
    a.stop=Math.min(a.stop,Math.max(0,d-a.front-.55))
    a.reason='crossing'
  }
}
function follow(a,b,racer){
  if(a===b||b.flight||b.done)return
  const joining=!a.turning&&b.entering&&b.path?.ramp&&b.committed&&b.dir===a.dir
  if(Math.abs(b.m-a.m)>(joining?175:105))return
  const length=b.model.size[0]*.5
  let distance,relative
  const same=a.turning&&b.turning&&a.path===b.path
  if(same||b.turning&&!nearMouth(b)||a.turning&&!nearMouth(a)||b.skid){
    if(a.turning&&b.y!=null&&Math.abs(a.y-b.y)>3)return
    if(a.turning&&b.turning&&a.path===b.path){
      distance=b.travel-a.travel;relative=0
    }else{
      const x=b.x-a.x,z=b.z-a.z,s=Math.sin(a.yaw),c=Math.cos(a.yaw)
      distance=x*s-z*c;relative=x*c+z*s
      if(distance>14)return
    }
  }else{
    distance=(b.m-a.m)*a.dir;relative=b.offset-a.offset
    // Account for a committed car before it occupies the through lane,
    // especially if it had to stop at the yield point and is still slow.
    if(joining&&Math.abs(b.path.lane-a.offset)<Math.abs(relative))relative=b.path.lane-a.offset
  }
  if(distance<=0)return
  const clearance=Math.abs(relative)-halfWidth(a)-halfWidth(b)
  if(!a.turning&&!b.turning&&!a.path&&!a.pass&&a.bay==null&&
     distance<46&&clearance<1.25&&clearance>-.32&&a.dir*relative<0){
    // Make a little room for an approaching vehicle near the centre line.
    // The normal kerb clamp still wins when there is no room to move over.
    const c=a.stage.course
    if(!c.urban&&!c.motorway&&c.key!=='ring'&&
       (racer?Math.cos(a.yaw-b.yaw)<0:a.dir!==b.dir))
      a.aim=a.dir*Math.max(a.aim*a.dir,.16*ease((46-distance)/28)*ease((1.25-clearance)/.93))
  }
  if(clearance>.14)return
  if(!racer&&!a.turning&&!b.turning&&a.dir!==b.dir&&!a.pass&&!b.pass&&!b.skid)return
  // Measure closing speed along the lane. On a hairpin a lead vehicle
  // around the apex may already be pointing in the opposite world direction.
  const angle=b.yaw-(a.turning||b.turning?a.yaw:(b.road?.yaw??a.road.yaw)+(a.dir<0?pi:0))
  const v=Math.max(0,b.u*Math.cos(angle)-b.v*Math.sin(angle))
  const gap=distance-a.front-(b.model.trailer&&Math.cos(angle)>0?b.model.trailer.tail+b.model.trailer.pin:length)-a.style.margin
  const closing=Math.max(0,a.u-v),reserve=closing*(.32+a.style.reaction)
  // Follow the lead car until there is enough clearance to complete the
  // outward lane change, then carry speed alongside it. If the lead brakes
  // or the manoeuvre is aborted, immediately use the normal following rule.
  if(a.pass?.lead===b&&a.pass.rate>0&&a.u>4){
    const overlapTime=Math.max(.16,(.69-a.pass.t)/a.pass.rate)
    const safeClosing=(gap-2.8)/overlapTime
    if(safeClosing>closing){a.goal=Math.min(a.goal,v+safeClosing);return}
  }
  const followTime=a.style.headway*(1+.5*(1-a.grip))
  const room=Math.max(0,gap-reserve)
  const rolling=Math.max(0,v+(room-followTime*a.u)*.66)
  // Blend into a distance-controlled stop behind a stationary queue.
  // Do not deduct reaction distance twice when already braking.
  const stopping=Math.sqrt(v*v+2*a.style.braking*Math.max(0,gap))
  const goal=Math.min(stopping,mix(v+.5*Math.max(0,gap),rolling,ease((v-.2)/1.5)))
  if(closing>0)a.urgent=Math.max(a.urgent,closing*closing/(2*Math.max(.05,gap)))
  if(goal<a.goal){
    a.goal=goal
    a.reason=racer?'racer':'queue'
  }
  if(v<.5)a.stop=Math.min(a.stop,Math.max(0,gap))
}
// A through driver has priority over both a bus leaving a lay-by and
// cars turning out of a side street. Include fast players in the lookahead.
function clearLane(a,atM,offset,cars,drivers,seconds,front=13){
  const heading=at(atM).yaw
  for(const list of [cars,drivers])for(const b of list){
    if(b===a||b.flight||b.done||b.turning&&!b.skid)continue
    const d=(b.m-atM)*a.dir
    if(Math.abs(b.offset-offset)>halfWidth(b)+halfWidth(a)+.68)continue
    const v=b.u*Math.cos(b.yaw-heading)*a.dir
    const future=d+seconds*v
    const gap=halfLength(a)+halfLength(b)+2.5
    if(Math.max(d,future)>-gap&&Math.min(d,future)<gap+front)return false
  }
  return true
}

function serve(a,time,cars,drivers){
  const d=(a.bay-a.m)*a.dir
  if(d< -36){a.bay=null;return}
  if(!a.until){
    a.stop=Math.min(a.stop,Math.max(0,d))
    a.goal=Math.min(a.goal,Math.sqrt(4*Math.max(0,d-26)+6.8**2))
    if(d<=.02&&a.u<.4)a.until=time+5+a.id%4
  }
  if(!a.until)return
  a.doors=time<a.until-.9
  if(!a.departing&&(time<a.until||!clearLane(a,a.bay,lane(a.stage,a.m,a.dir,0),cars,drivers,4.4,22))){
    a.stop=0;a.reason='station'
  }else a.departing=true
}
function join(a,time,cars,drivers){
  const path=a.path
  const line=path.conflict-a.front-2.45-a.travel
  a.goal=Math.min(8.2,Math.sqrt(3.9**2+Math.max(0,line-1)*5))
  if(a.committed||line>40)return
  // A red through phase releases side streets. Wait behind the footpath
  // until both crossings and the receiving traffic lane can be cleared.
  const lateral=lane(a.stage,path.start,a.dir,1)
  if(signalAt(a.node,time)!==0||blocked(path,time,path.conflict-a.front-2.45)||
     !clearLane(a,path.start,lateral,cars,drivers,5)){
    a.stop=Math.max(0,line);a.reason='yield'
  }else if(line<.3)a.committed=true
}

// Only use the next lane. On undivided roads the entire manoeuvre needs
// a straight, wide, clear sight line in both directions and a safe return.
function passing(a,cars,drivers,time){
  if(a.bay!=null||a.path||a.model.fleet||a.stage.course.loose||a.pass?.permanent)return
  const c=a.stage.course,divided=c.motorway||c.key==='ring'||c.urban
  const gap=b=>(b.m-a.m)*a.dir
  if(a.pass){
    const p=a.pass
    if(p.rate<0)return
    const b=p.lead
    const behind=gap(b)<-a.front-halfLength(b)-5
    const abort=time>p.expires||b.skid||b.turning||(!divided&&
      (cars.some(o=>o.dir!==a.dir&&gap(o)>0&&gap(o)<95)||
       drivers.some(o=>!o.flight&&!o.done&&o.stage.dir!==a.dir&&gap(o)>0&&gap(o)<Math.max(95,4*o.u))))
    const home=lane(a.stage,a.m,a.dir,a.lane)
    if((behind||abort||!cars.includes(b))&&clearLane(a,a.m,home,cars,drivers,.5,1)){
      if(a.routes&&p.t<.97)p.reversing=true
      else p.rate=-p.speed
    }else if(abort&&!behind)a.goal=Math.min(a.goal,Math.max(0,b.u-2))
    else if(p.t===1)p.rate=0
    return
  }
  if(a.u<4||a.nextPass>time||a.lane<0||drivers[0].weather?.traction<.76)return
  a.nextPass=time+.42
  let lead,dist=36
  for(const b of cars){
    const d=gap(b)
    if(b.dir===a.dir&&!b.turning&&!b.skid&&!b.pass&&d>0&&d<dist&&
        b.bay==null&&Math.abs(a.offset-b.offset)<1.25){lead=b;dist=d}
  }
  if(!lead||lead.u<3||dist<11||a.goal-lead.u<2.3)return
  const target=c.urban?a.lane-1:-1
  const other=divided?lane(a.stage,a.m,a.dir,target):-a.offset
  const duration=(dist+14)/(a.goal-lead.u)+2
  if(duration>12)return
  const reach=a.goal*duration+25
  if(c.urban&&junctions.some(n=>Math.abs(n.m-a.m)<reach+45))return
  if(!divided){
    if(widthAt(a.m)<3.25||a.m<460||a.m+a.dir*reach>c.length-35||a.m+a.dir*reach<460)return
    if(tunnels(c).some(([s,e])=>a.m>s-reach&&a.m<e+reach)||
       busStops(c.key).some(([m])=>Math.abs(m-a.m)<reach+45))return
    for(let j=0;j<reach+40;j+=6){
      const p=c.points[Math.round((a.m+a.dir*j)/2)]
      if(!p||Math.abs(p.bend)>.005||Math.abs(p.grade-a.road.grade)>.035)return
    }
  }
  for(const list of [cars,drivers])for(const b of list){
    if(b===a||b===lead||b.done||b.flight)continue
    const d=gap(b),v=b.u*Math.cos(b.yaw-a.yaw)
    if(d> -Math.max(26,(v-a.u)*4+15)&&d<reach+(divided?0:70)+Math.max(0,-v*duration)&&
       (!divided||Math.abs(b.offset-other)<2.8||Math.abs(b.offset-a.offset)<2.5))return
  }
  const speed=1/(2.18+a.style.reaction)
  a.pass={t:0,rate:speed,speed,lead,target,expires:time+duration+2,
    clearTo:a.m+a.dir*(reach+70+14*duration)}
  a.nextPass=time+duration+8
}
function plan(a,cars,drivers,time){
  a.stop=Infinity;a.reason='';a.urgent=0
  a.grip=clamp(drivers[0].weather?.traction??1,.45,1)
  if(a.turning&&a.path.ramp)rampPlan(a,cars,drivers)
  else if(a.entering)join(a,time,cars,drivers)
  else if(a.turning)a.goal=Math.min(8.7,3.9+Math.max(0,a.travel-a.path.conflict-3)*.36)
  else{
    a.goal=cruise(a)
    if(a.routes)approachRamp(a,a.routes,cars,drivers,time,fraction)
    if(a.path?.ramp){
      const d=(a.path.start-a.m)*a.dir
      a.goal=Math.min(a.goal,Math.sqrt(a.path.approach**2+4.4*Math.max(0,d-5)))
    }else if(a.stage.course.urban)approach(a,time)
    if(a.bay!=null)serve(a,time,cars,drivers)
    passing(a,cars,drivers,time)
  }
  // Keep the same encounter order and the longer merge look-ahead.
  for(let i=0;i<cars.length;i++){
    const b=cars[i],d=Math.abs(b.m-a.m)
    if(d<=105||d<=175&&b.entering&&b.path?.ramp)follow(a,b,false)
  }
  for(const b of drivers)follow(a,b,true)
}
function drive(a,dt){
  const style=a.style,decel=style.braking*(.55+.45*a.grip)
  // React to a queue moving off, without delaying a committed crossing.
  if(a.u<.08&&a.stop<.2&&!a.turning&&!a.path&&a.bay==null)a.wait=style.reaction
  a.wait=Math.max(0,a.wait-dt)
  let desired=a.wait?-a.u/dt:clamp((a.goal-a.u)*1.47,-4.8,style.launch*a.grip)
  const required=a.u*a.u/(2*Math.max(.002,a.stop))
  if(a.stop<a.u*Math.max(1.88,.46+a.u/(2*decel))+.04)desired=Math.min(desired,-required)
  // Limit pedal slew in normal driving. A late cut-in or amber signal can
  // still demand immediate braking, preserving the hard stop-line limit.
  const slew=(a.model.fleet?3.45:4.9)*dt
  a.accel+=clamp(desired-a.accel,-slew,slew)
  const urgent=Math.max(a.urgent,required)
  if(urgent>decel+.32)a.accel=Math.min(a.accel,-Math.min(6.2,urgent))
  a.brake=a.accel<-(a.brake?.21:.58)||a.stop<.13||a.wait?1:0
  const dv=Math.max(-a.u,a.accel*dt)
  const step=Math.min(a.stop,Math.max(0,(a.u+dv*.5)*dt))
  a.u=step>=a.stop?0:Math.max(0,a.u+dv)
  if(!a.u)a.accel=0
  a.spin=(a.spin+step/a.radius)%tau
  a.stop-=step;a.step=step
  if(a.pass){
    if(a.pass.reversing)a.pass.rate=Math.max(-a.pass.speed,a.pass.rate-dt*1.5)
    a.pass.t=clamp(a.pass.t+a.pass.rate*dt*Math.min(1,a.u*.2),0,1)
    if(a.pass.t===1&&a.pass.permanent){a.lane=a.pass.target;a.pass=null}
    else if(a.pass.t===0&&a.pass.rate<0)a.pass=null
  }
  if(!a.turning){
    const p=a.road
    const advance=step*Math.cos(a.slip)/clamp(1-p.bend*a.offset,.55,1.55)
    a.m+=a.dir*advance
    if(a.path&&(a.m-a.path.start)*a.dir>=0){
      a.travel=(a.m-a.path.start)*a.dir;a.lastTravel=0
      a.turning=true;a.committed=true
    }else roadPose(a,dt)
  }else a.travel+=step
  if(a.turning){
    // A pair of inner slips is one continuous trip over G242.
    if(a.path.next&&a.travel>=a.path.length){
      a.travel-=a.path.length;a.lastTravel=0
      a.path=a.path.next;a.dir=a.path.dir;a.center=a.path.center
      a.entering=true;a.committed=false
    }
    if(a.travel>=a.path.length){
      if(!a.entering)return false
      a.m=a.path.start+(a.travel-a.path.length)*a.dir
      a.turning=a.entering=false
      a.path=null;a.committed=false;a.adjust=a.drift=a.aim=a.slip=0
      roadPose(a)
      if(a.stage.course.urban)selectJunction(a,a.network)
    }else turnPose(a)
  }
  return a.m>1&&a.m<trafficEnd(a.stage.course)-1
}

// Integrate the transferred momentum in world space. Rotating the body
// alone must not rotate the trajectory. Grip limits lateral damping.
function slide(a,dt,cars,drivers,time){
  a.skid+=dt;a.brake=1
  const s=Math.sin(a.yaw),c=Math.cos(a.yaw)
  const vx=s*a.u+c*a.v,vz=s*a.v-c*a.u
  a.x+=vx*dt;a.z+=vz*dt
  a.yaw+=a.r*dt
  const p=a.road=locate(a.x,a.z,a.m,a.projected??={}),h=a.stage.course
  a.m=p.m
  const center=a.turning?a.impactCenter:a.center,room=a.turning?3.7:h.urban?5.25:h.motorway||h.key==='ring'?3.75:widthAt(a.m)+bayWidth(a.m,Math.sign(p.offset),h.key)
  const rel=a.yaw-p.yaw,sr=Math.sin(rel),cr=Math.cos(rel)
  const edge=Math.max(0,room-halfWidth(a)*Math.abs(cr)-a.front*Math.abs(sr))
  let normal=vx*p.c+vz*p.s,along=vx*p.s-vz*p.c
  a.offset=clamp(p.offset,center-edge,center+edge)
  if(p.offset!==a.offset){
    a.x=p.x+p.c*a.offset;a.z=p.z+p.s*a.offset
    if((p.offset-center)*normal>0){
      along-=clamp(along,-.24*Math.abs(normal),.24*Math.abs(normal))
      normal*=-.08;a.r*=.74
    }
  }
  const u=along*cr+normal*sr,v=normal*cr-along*sr
  const speed=Math.hypot(u,v)
  const yawError=wrap(rel-(a.dir<0?pi:0))
  if(Math.abs(yawError)>.8||u< -1.6)a.wreck=true
  const brake=(a.wreck?5.4:2.35)*a.grip,side=6.8*a.grip
  a.u=u-clamp(u,-brake*dt,brake*dt)
  a.v=v-clamp(v*4,-side,side)*dt
  a.r*=Math.exp(-dt*2.1)
  if(!a.wreck&&a.skid>.16&&speed>.18){
    const target=clamp(a.dir*p.bend*a.u-3*yawError,-.85,.85)
    a.r+=clamp(7*(target-a.r),-2.8,2.8)*dt
  }
  a.grade=p.grade*cr+p.bank*sr
  a.bank=p.bank*cr-p.grade*sr
  a.y=p.y+p.bank*a.offset+.015
  a.spin=(a.spin+a.u*dt/a.radius)%tau
  // A light nudge should not cause a five-second spin and despawn. Restore
  // control when stable, using the actual displaced position as the starting
  // point of a damped return. Never pull across an occupied lane.
  if(!a.wreck&&a.skid>.38&&a.skid<4.65&&a.u>=0&&Math.abs(a.v)<.36&&
     Math.abs(yawError)<.058&&Math.abs(a.r-a.dir*p.bend*a.u)<.18){
    const home=lane(a.stage,a.m,a.dir,a.lane),shift=a.offset-home
    if(Math.abs(shift)<.43||Math.abs(shift)<2&&clearLane(a,a.m,home,cars,drivers,.9,2)){
      a.skid=0;a.v=0;a.drift=shift;a.adjust=clamp(normal,-.38,.38);a.slip=yawError
      a.accel=-.56;a.wait=a.u<.2?a.style.reaction:0
      a.nextPass=time+3
      plan(a,cars,drivers,time)
    }
  }
  return a.skid<5.8
}
function struck(a,delta){
  if(!a.skid)a.impactCenter=a.offset
  if(a.turning||a.bay!=null||a.pass||Math.hypot(delta[0],delta[1])+.6*Math.abs(delta[2])>4.5)a.wreck=true
  a.skid=a.skid||.001
}
function impact(a,b,racer,onContact){
  if(a.alpha<.65||b.done||b.flight||Math.abs(a.m-b.m)>20||(!racer&&b.alpha<.65))return
  if((a.x-b.x)**2+(a.z-b.z)**2>(b.model.trailer?400:(a.front+halfLength(b)+1.5)**2))return
  const result=contact(a,b)
  if(!result)return
  applyImpulse(a,result[0]);applyImpulse(b,result[1])
  struck(a,result[0])
  if(racer){contactLot(b);onContact?.(b,result[1])}
  else struck(b,result[1])
}

function trafficEnd(c){return c.key==='xiane'?c.length-24:c.length}

export function trafficFlow(stage,density,drivers,network=[],onContact){
  const {course:c,dir}=stage,city=c.urban,divided=city||c.motorway||c.key==='ring'
  const enabled=[1,2,3].includes(density)
  const spacing=city?[0,144,83,49]:divided?[0,204,122,72]:[0,320,204,123]
  const interval=spacing[density]*(c.loose||c.halfWidth<2.6?1.55:1)
  const cars=[],protection=new Map(),zones=[]
  const routes=enabled?rampRoutes(network,dir):[]
  const flow={enabled,cars,time:0,step}
  let id=0,tick=0
  const arrivals=new Map()
  function spawn(m,side,initial,bay=null,entry=null,travel=0){
    if(m<7||m>trafficEnd(c)-7||cars.length>=limit)return
    if(!entry){
      if(city&&junctions.some(n=>Math.abs(m-n.m)<n.half+11))return
      for(const p of drivers)if(Math.abs(p.m-m)<(initial?26:bay!=null?145:195))return
      const gap=bay!=null?24:interval*(divided||side!==dir?.72:1.16)
      for(const b of cars){
        if(b.dir===side&&(!b.turning||nearMouth(b))&&Math.abs(b.m-m)<gap)return
        if(!divided&&b.pass&&(m-b.m)*b.dir>0&&(b.pass.clearTo-m)*b.dir>0)return
      }
    }
    const k=++id
    const laneID=entry?1:city?[1,0,1,-1,0,1,0][(k*3+1)%7]:divided?(fraction(k*9)<.63?1:-1):0
    const variant=Math.floor(fraction(k*47+stage.id)*16)
    const modelIndex=bay!=null?8:entry?passengerCar(k*13,stage.course.motorway,false):vehicle(stage,m,k,side)
    const model=models[modelIndex]
    const radius=wheelRadius(modelIndex)
    const a={id:k,stage,m,dir:side,lane:laneID,variant,modelIndex,model,front:model.size[0]*.5,radius,network,bay,
      u:0,v:0,r:0,spin:0,brake:0,steer:0,pace:(.83+.31*fraction(k*53))*(model.fleet?.76:1),alpha:initial&&!entry?1:0,
      center:!divided||side===dir?0:c.key==='ring'?-8.53*dir:-14,skid:0,
      style:style(k,stage,model.fleet),accel:0,wait:0,drift:0,aim:0,adjust:0,slip:0,
      routes:routes.length?routes:null,checkSlip:0}
    if(entry?.ramp){
      a.turning=true;a.entering=entry.entering;a.path=entry
      a.travel=a.lastTravel=travel;a.yaw=entry.at(travel).yaw
      turnPose(a)
    }else if(entry){
      a.turning=a.entering=true;a.node=entry;a.path=enterPath(entry,side,network,dir)
      a.travel=a.lastTravel=0;a.yaw=a.path.at(0).yaw
      turnPose(a)
    }else{
      roadPose(a)
      if(city)selectJunction(a,network)
    }
    a.progress=(m-stage.from)*dir
    plan(a,cars,drivers,flow.time)
    a.u=Math.min(a.goal,Math.sqrt(5*a.stop))
    cars.push(a)
    return a
  }
  function services(m,initial){
    for(const [station,side] of busStops(c.key)){
      if(Math.abs(station-m)>400||(arrivals.get(station)||0)>flow.time)continue
      // Start beyond the camera in live play. Reserve service slots first.
      const d=initial?clamp(175-(station-m)*side,55,235):112
      for(const approach of [d,d+55,85,245]){
        const start=station-side*approach
        if(Math.abs(start-m)<445&&spawn(start,side,initial,station)){
          arrivals.set(station,flow.time+85-10*density);break
        }
      }
    }
    for(const route of routes){
      if(Math.abs(m-route.ramp.m)>421||(arrivals.get(route)||0)>flow.time)continue
      // Seed the portions already visible at race start. Subsequent exits
      // originate on the through lane and incoming cars on the feeder.
      if(!route.entering&&!initial)continue
      const travel=route.entering?Math.max(0,route.tip-(initial?69:191)):route.tip+24
      if(cars.some(a=>a.path===route&&a.travel<travel+65))continue
      if(spawn(route.start,route.dir,initial,null,route,travel))
        arrivals.set(route,flow.time+[0,48,28,18][density])
    }
    if(!city)return
    for(const n of junctions){
      if(Math.abs(n.m-m)>340)continue
      for(const s of n.sides){
        const path=enterPath(n,s*dir,network,dir)
        if(!path||(arrivals.get(path)||0)>flow.time||cars.some(a=>a.path===path))continue
        if(spawn(n.m,s*dir,initial,null,n))arrivals.set(path,flow.time+[0,76,46,28][density])
      }
    }
  }
  // Replenish only outside the camera range. Nearby drivers share the same
  // pool; separate parts of a multiplayer race get their own approaches.
  function fill(initial){
    zones.length=0
    for(const p of drivers){
      if(p.done||zones.some(m=>Math.abs(m-p.m)<280))continue
      zones.push(p.m);services(p.m,initial)
    }
    const stride=initial?interval:34
    for(let dist=initial?67:273;dist<=445;dist+=stride){
      for(const m of zones)for(const sign of [1,-1]){
        const anchor=m+sign*dir*dist
        spawn(anchor+dir*sign*19,-dir,initial)
        spawn(anchor+dir*sign*(divided?0:37),dir,initial)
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
      if(!(a.skid?slide(a,dt,cars,drivers,time):drive(a,dt))||tick%24===0&&drivers.every(p=>Math.abs(a.m-p.m)>495)){
        cars.splice(i,1);continue
      }
      a.progress=(a.m-stage.from)*dir
      const turning=a.entering?a.travel>a.path.conflict-22:a.path&&(a.turning?a.travel<18:(a.path.start-a.m)*a.dir<41)
      // 1 right, 2 left, 3 hazards. Apply the same blink clock to the
      // network snapshots and the local view, even at a full stop.
      const bay=a.bay!=null&&(a.bay-a.m)*a.dir<55
      const left=a.pass?.rate>0
      const ramp=a.path?.ramp
      const change=ramp&&(a.entering?a.travel>a.path.tip-19:(a.turning?a.travel<a.path.tip-4:(a.path.start-a.m)*a.dir<a.u*3+8))
      const signal=ramp?(change?((dir>0)!==!!a.entering?1:2):0):turning?(dir===1?1:2):bay?(a.departing?2:1):
        a.pass?.rate?(left===(dir>0||c.key==='ring'||!divided)?2:1):0
      a.blink=(time+.13*a.id)%.78<.39?(a.skid?3:signal):0
      a.alpha=clamp(Math.min(a.alpha+dt*1.7,a.m/22,(trafficEnd(c)-a.m)/22,
        ramp&&(a.path.next||a.entering)?1:a.entering?a.travel/16:a.turning?(a.path.length-a.travel)/19:1,a.skid?5.8-a.skid:1),0,1)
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
  return flow.cars.map(a=>{
    const pose=trafficPose(a)
    return [a.id,a.variant+a.modelIndex*16+(a.doors&&a.modelIndex===8?256:0),a.x*100,pose.y*100,a.z*100,wrap(a.yaw)*1000,
      pose.grade*1000,pose.bank*1000,a.u*100,a.brake*100+(a.blink||0)*128,a.alpha*100,a.steer*1000,a.spin*100].map(Math.round)
  })
}
const bounds=[1e8,399,1e7,1e6,1e7,3142,1600,1600,16000,484,100,650,629]
export function readTraffic(rows,flow,stamp=performance.now()){
  if(!Array.isArray(rows)||rows.length>limit||!Number.isFinite(stamp))return false
  const seen=new Set()
  for(const r of rows){
    if(!Array.isArray(r)||r.length!==bounds.length||r.some((v,i)=>!Number.isSafeInteger(v)||Math.abs(v)>bounds[i])||
        r[0]<1||r[1]<0||(r[1]>>4)===7||(!models[r[1]>>4]&&(r[1]>>4)!==24)||r[9]<0||r[9]%128>100||r[10]<0||seen.has(r[0]))return false
    seen.add(r[0])
  }
  const previous=new Map(flow.cars.map(a=>[a.id,a]))
  flow.cars=rows.map(r=>{
    const [id,code,x,y,z,yaw,grade,bank,u,brake,alpha,steer,spin]=r
    const a={id,variant:code&15,modelIndex:(code>>4)===24?8:code>>4,doors:(code>>4)===24,x:x/100,y:y/100,z:z/100,yaw:yaw/1000,grade:grade/1000,bank:bank/1000,
      u:u/100,brake:(brake%128)/100,blink:brake>>7,alpha:alpha/100,steer:steer/1000,spin:spin/100}
    const last=previous.get(id)?.target
    const from=last&&Math.hypot(a.x-last.x,a.z-last.z)<13?last:a
    // Derive whole wheel revolutions from the distance between snapshots.
    // Otherwise a fast wheel can appear to reverse every other packet.
    const travel=Math.hypot(a.x-from.x,a.z-from.z)*Math.sign(a.u+from.u)
    const angle=a.spin-from.spin
    const spinStep=angle+tau*Math.round((travel/wheelRadius(a.modelIndex)-angle)/tau)
    return {...from,target:a,from,stamp,spinStep}
  })
  return true
}
export function sampleTraffic(flow,stamp=performance.now()){
  for(const a of flow.cars){
    const t=clamp((stamp-a.stamp)/100,0,1),p=a.from,q=a.target
    a.x=mix(p.x,q.x,t);a.y=mix(p.y,q.y,t);a.z=mix(p.z,q.z,t)
    a.yaw=p.yaw+wrap(q.yaw-p.yaw)*t
    a.spin=p.spin+a.spinStep*t
    a.alpha=mix(p.alpha,q.alpha,t);a.brake=q.brake;a.blink=q.blink;a.doors=q.doors
    a.steer=mix(p.steer,q.steer,t)
    a.grade=mix(p.grade,q.grade,t);a.bank=mix(p.bank,q.bank,t);a.u=mix(p.u,q.u,t)
  }
}
