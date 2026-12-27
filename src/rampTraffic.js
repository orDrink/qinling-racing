import {at,offset,locate,clamp,mix,wrap} from './track.js'
import {kerb} from './signals.js'

const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z)
const halfLength=a=>a.model.trailer?a.model.trailer.pin+a.model.trailer.tail:a.model.size[0]/2
const laneOffset=(a,k)=>a.center+a.stage.dir*a.dir*k*(a.stage.course.urban?3.5:1.875)

// Follow the deck samples used to build this particular world. The host
// keeps the same routes if a guest renders at a different level of detail.
// Each row holds arc length and a projection onto the through road. Even
// on an overpass the car still has its own 3D position, tangent and bank.
function route(r,line,tail,orientation,city){
  const dir=r.side*orientation,entering=r.dir!==dir,span=city?52:146
  const center=r.side===1?0:-14,start=r.m-span*r.dir
  const lane=center+r.side*(city?3.5:1.875),rows=[]
  let station=start
  function add(x,y,z,bank=0,m){
    const p=rows.at(-1)
    if(p&&Math.hypot(p.x-x,p.z-z)<.1)return
    const road=m==null?locate(x,z,station):at(m)
    station=m??road.m
    const u=(x-road.x)*road.c+(z-road.z)*road.s
    rows.push({x,y,z,bank,m:station,offset:u})
  }
  for(let d=span;d>0;d-=2){
    const m=r.m-r.dir*d,p=at(m)
    const shift=city?7.28*ease((52-d)/44):3.75*ease((146-d)/98)+4.175*ease((48-d)/48)
    const u=lane+r.side*shift,e=city?kerb(r.side):u
    add(...offset(p,u,p.bank*(e-u)),p.bank*dir,m)
  }
  const nose=rows.length
  for(const p of line)add(p.x,p.y,p.z,p.bank*(entering?-1:1))
  const top=rows.length-1
  if(city){
    // Inner slips connect across the bridge. The two 52 m tapers meet
    // at u=0. Outer slips continue into the corresponding G242 lane.
    const end=Math.abs(r.dock)<=56?0:r.dock+172*r.out
    for(let u=r.dock+r.out*4;(u-end)*r.out<=0;u+=4*r.out){
      const p=tail[(u-tail[0].u)/4]
      const lateral=r.branch*(10.1+4.58*ease((52-Math.abs(u-r.dock))/44))
      add(p.x+p.s*lateral,p.y,p.z-p.c*lateral)
    }
  }else{
    // Keep each slip in its own lane through the collector's 4-to-2
    // transition. A through traffic trip never teleports across the gore.
    const end=line.at(-1),p=tail[0]
    const slot=((end.x-p.x)*p.c+(end.z-p.z)*p.s)/13
    for(let j=1,d=0;j<tail.length&&d<145;j++){
      d+=distance(tail[j],tail[j-1])
      add(...offset(tail[j],slot*(13-5*ease(d/115))))
    }
  }
  const n=rows.length-1
  if(entering)rows.reverse()
  const tip=entering?n-nose:nose
  let length=0,conflict=0
  for(let i=0;i<=n;i++){
    const p=rows[i],a=rows[Math.max(0,i-1)],b=rows[Math.min(n,i+1)]
    p.d=length+=distance(a,p)
    p.yaw=Math.atan2(b.x-a.x,a.z-b.z)
    p.grade=(b.y-a.y)/distance(a,b)
    if(entering&&i>=tip&&Math.abs(p.offset-lane)>3.15)conflict=length
  }
  const main=at(start),end=rows[entering?n:0]
  end.yaw=main.yaw+(dir<0?Math.PI:0);end.grade=main.grade*dir
  // Conservative speed envelope, integrating available braking distance
  // backwards from each bend. Do this once rather than on each AI tick.
  for(let i=n;i>=0;i--){
    const p=rows[i],a=rows[Math.max(0,i-1)],b=rows[Math.min(n,i+1)]
    const curvature=Math.abs(wrap(b.yaw-a.yaw))/(b.d-a.d)
    const main=(entering?i>=tip:i<=tip)
    p.speed=Math.min(city?12.8:main?24.5:18.6,Math.sqrt(2.3/Math.max(.001,curvature)))
    if(i<n)p.speed=Math.min(p.speed,Math.sqrt(b.speed*b.speed+4.25*(b.d-p.d)))
  }
  function sample(d){
    let lo=0,hi=n
    while(hi>lo+1){
      const k=(lo+hi)>>1
      if(rows[k].d<=d)lo=k
      else hi=k
    }
    const a=rows[lo],b=rows[hi],t=clamp((d-a.d)/(b.d-a.d),0,1)
    return {x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t),
      m:mix(a.m,b.m,t),offset:mix(a.offset,b.offset,t),
      yaw:a.yaw+wrap(b.yaw-a.yaw)*t,grade:mix(a.grade,b.grade,t),
      bank:mix(a.bank,b.bank,t),speed:mix(a.speed,b.speed,t)}
  }
  return {ramp:r,dir,entering,start,center,length,lane,conflict,at:sample,crossings:[],
    tip:rows[tip].d,top:rows[entering?n-top:top].d,approach:rows[0].speed}
}

export function rampRoutes(network,orientation){
  if(!network?.flyover&&!network?.interchanges)return []
  if(network.routes?.orientation===orientation)return network.routes.paths
  const paths=[]
  if(network.flyover){
    for(const road of network)if(road.slip)
      paths.push(route(road.slip,road.positions,network.flyover,orientation,true))
    for(const p of paths){
      if(Math.abs(p.ramp.dock)>56||p.entering)continue
      p.next=paths.find(q=>q.entering&&q.ramp.branch===p.ramp.branch&&Math.abs(q.ramp.dock)<=56)
    }
  }
  for(const interchange of network.interchanges??[])
    for(const arm of interchange.paths)paths.push(route(arm,arm.line,interchange.trunk,orientation,false))
  network.routes={orientation,paths}
  return paths
}

export function nearMouth(a){
  return a.path?.ramp&&a.turning&&(a.entering?a.travel>=a.path.tip:a.travel<=a.path.tip)
}

// Predict the full lane change, including a fast racer approaching from
// the rear. Passing vehicles reserve both lanes during the transition.
function shift(a,target,cars,drivers){
  const x=laneOffset(a,target),duration=2.4+a.style.reaction
  for(const list of [cars,drivers])for(const b of list){
    if(b===a||b.done||b.flight||b.turning&&!nearMouth(b))continue
    const d=(b.m-a.m)*a.dir
    if(Math.abs(d)>230)continue
    if(Math.abs(x-b.offset)>2.65&&(!b.pass||Math.abs(laneOffset(b,b.pass.target)-x)>2.65))continue
    const v=b.u*Math.cos(b.yaw-a.yaw),end=d+(v-a.u)*duration
    const gap=a.front+halfLength(b)+2.4
    if(Math.max(d,end)>-gap-.75*Math.max(0,v)&&Math.min(d,end)<gap+.85*a.u)return false
  }
  a.pass={target,t:0,rate:1/duration,permanent:true}
  return true
}

export function approachRamp(a,paths,cars,drivers,time,roll){
  if(!paths.length||a.model.fleet||a.bay!=null||a.path?.ramp||a.pass||time<a.checkSlip)return
  a.checkSlip=time+.35
  const city=a.stage.course.urban
  let selected,dist=city?164:285
  for(const p of paths){
    if(p.entering||p.dir!==a.dir)continue
    const d=(p.start-a.m)*a.dir
    if(d<7||d>=dist||roll(a.id*17+p.ramp.m*23)>.48)continue
    // Don't divert a car through an intervening signal or a side turn.
    if(a.node&&(a.node.m-a.m)*a.dir<d+15)continue
    selected=p;dist=d
  }
  if(selected){
    if(a.lane===1){
      a.path=selected;a.node=null;a.committed=false
    }else if(dist>(a.u*3.1+6)*(city?1-a.lane:1)){
      shift(a,city?a.lane+1:1,cars,drivers)
    }
    return
  }
  if(a.lane!==1||a.u<4||a.path)return
  // Courtesy move to the inside if it is clear. Otherwise the entrant
  // must wait for a safe opening instead of forcing the mainline to stop.
  for(const b of cars){
    if(!b.entering||!b.path.ramp||b.dir!==a.dir||b.skid)continue
    const gap=(b.path.start-a.m)*a.dir
    if(gap>0&&gap<a.u*5+14&&b.path.length-b.travel<b.u*5+8){
      shift(a,city?0:-1,cars,drivers)
      return
    }
  }
}

export function rampPlan(a,cars,drivers){
  const p=a.path
  a.goal=a.road.speed*(.93+.07*a.pace)*(.7+.3*a.grip)
  if(!a.entering||a.committed)return
  const room=p.conflict-a.travel-a.front-1.65
  if(room>Math.max(52,a.u*5.2))return
  // Compare predicted clearances at both the first overlap with the
  // running lane and the end of the merge. Never wait on the through lane.
  const left=p.length-a.travel
  const arrival=d=>2*d/(a.u+Math.max(.1,Math.sqrt(a.u*a.u+2*d*a.style.launch*a.grip)))
  const eta=Math.min(5,arrival(Math.max(0,room))),finish=arrival(left)
  let blocked=false,pace=a.goal
  for(const list of [cars,drivers])for(const b of list){
    if(b===a||b.done||b.flight||b.turning&&!nearMouth(b))continue
    const d=(b.m-p.start)*a.dir
    if(d>100||d< -420)continue
    const side=Math.abs(b.offset-p.lane)
    if(side>b.model.size[1]*.5+1.56&&(!b.pass||Math.abs(laneOffset(b,b.pass.target)-p.lane)>2.4))continue
    const v=b.u*Math.cos(b.yaw-a.yaw)
    const gap=a.front+halfLength(b)+a.style.margin
    const first=d+v*eta+left-Math.max(0,room),last=d+v*finish
    if(Math.min(first,last)>gap+Math.max(3,a.u*.64)){
      pace=Math.min(pace,Math.max(0,v+(last-gap)*.48))
    }else if(Math.max(first,last)>-gap-Math.max(3,v*.56)-Math.max(0,v-a.u)*.84){
      blocked=true
    }
  }
  if(blocked){
    a.reason='ramp-yield'
    a.stop=Math.max(0,room)
  }else{
    a.goal=pace
    if(room<=.42)a.committed=true
  }
}
