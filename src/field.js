import {accessAt} from './turnouts.js'
import {Car,steeringLimit} from './physics.js'
import {at,surfaceGrip,driveLimit,looseResistance,onLoose,widthAt,clamp,mix,wrap} from './track.js'
import {models,steering} from './models.js'
import {pacePlan} from './guide.js'
import {resolvePair} from './contact.js'

export const difficulties=['新手','普通','高手','专家']
export const maxOpponents=6
const entries=[
  [1,'青岚',1],[13,'飞羽',3],[3,'星河',1],
  [2,'云舟',4],[4,'赤岩',0],[5,'松风',2]
]
// Both the host and guests build this grid before their first simulation
// tick. On wide, fast courses seed the longer-geared GT first and bring
// the quicker production cars from the garage into the chasing pack.
const fastEntries=[[0,'飞羽',3],[17,'星河',1],entries[0],[13,'赤岩',4],entries[3],[15,'松风',2]]
const fastRoad=c=>c.motorway||c.urban||c.key==='ring'
export function opponentGrid(stage,count,first=10){
  // Seed the quickest entries at the head of the field so a slow front
  // row cannot hold the entire pack on a single-track mountain pass.
  const grid=fastRoad(stage.course)?fastEntries:entries
  return grid.slice(0,count).map(([model,name,swatch],i)=>{
    const paint=models[model].swatches[swatch][1]
    const m=stage.from+stage.dir*(first+(count-1-i)*7)
    const lateral=stage.dir*(i%2?-1:1)*Math.min(1.45,widthAt(m,stage.course)-1.23)
    return {model,name,paint,m,lateral}
  })
}
const half=a=>a.model.size[1]*.5
const nose=a=>a.model.size[0]*.5
const tail=a=>a.model.trailer?a.model.trailer.pin+a.model.trailer.tail:nose(a)
const heading=a=>wrap(a.yaw-a.road.yaw-(a.stage.dir<0?Math.PI:0))
const longitudinal=a=>a.u*Math.cos(heading(a))-a.v*Math.sin(heading(a))
const span=a=>half(a)+Math.min(3,Math.abs(Math.sin(heading(a)))*tail(a))

// Offsets remain in the survey frame even on reverse stages. Distances
// between drivers are always measured along the stage in race order.
function traffic(a,cars,desired,pace,room,bend,grip){
  const ai=a.ai,speed=Math.max(0,a.u)
  let lead,gap=Infinity,min=-room,max=room,close=false
  for(const b of cars){
    if(b===a||b.done||b.flight)continue
    // A car wholly inside a parking area is no longer a lead vehicle.
    if(Math.abs(b.offset)>room+1&&accessAt(b.m,Math.sign(b.offset))&&
      Math.abs(b.offset)-span(b)>widthAt(b.m)+.35)continue
    const d=b.progress-a.progress
    if(d>65||d< -17)continue
    const clearance=d-nose(a)-tail(b)
    // Reserve room alongside until the rear bumper is clear. Also leave a
    // lane for a car approaching quickly from behind on the other line.
    if(d<0?-d<tail(a)+nose(b)+2+clamp(longitudinal(b)-speed,0,10):clearance<2+speed*.24){
      const width=half(a)+span(b)+.32
      if(Math.abs(a.offset-b.offset)>width*.65||d<=0){
        if(a.offset<b.offset)max=Math.min(max,b.offset-width)
        else min=Math.max(min,b.offset+width)
        close=true
      }
    }
    if(d>0&&clearance<gap){lead=b;gap=clearance}
  }
  let target=pace,following=false
  if(lead){
    const v=Math.max(0,longitudinal(lead)),closing=Math.max(0,speed-v)
    const separation=span(lead)+half(a)+.36
    const look=clamp(8+speed*.64+closing*1.35,10,56)
    const alongside=Math.abs(a.offset-lead.offset)>separation-.18
    const passing=ai.passing===lead
    if(gap<look&&(passing||alongside||pace>v+.6)){
      const left=lead.offset-separation,right=lead.offset+separation
      const openLeft=left>=min,openRight=right<=max
      const safe=bend<.028||v<3||alongside||passing
      let side=passing?ai.side:alongside?Math.sign(a.offset-lead.offset):lead.offset>0?-1:1
      if(!passing&&!alongside&&!(side<0?openLeft:openRight))side=-side
      if(safe&&(side<0?openLeft:openRight)){
        ai.passing=lead;ai.side=side
        desired=side<0?Math.min(desired,left-.18):Math.max(desired,right+.18)
        // Stay committed to the chosen side when the lead car moves.
        if(side<0)max=Math.min(max,left)
        else min=Math.max(min,right)
      }else ai.passing=null
    }else ai.passing=null
    const pass=ai.passing===lead
    const reserved=alongside&&(pass||close)
    if(!reserved){
      const buffer=pass?1.5+speed*.16:2.4+speed*ai.headway
      const free=gap-buffer
      // Relative braking envelope and a proportional headway controller.
      target=Math.min(target,Math.sqrt(v*v+Math.max(0,free)*12*grip),
        Math.max(0,v+free*.82))
      following=target<pace
    }
  }else ai.passing=null
  ai.waiting=following
  ai.engaged=!!ai.passing||close
  ai.lane=clamp(min<=max?clamp(desired,min,max):a.offset,-room,room)
  return target
}

function pilot(a,cars){
  const {stage,ai,guide,model}=a,dir=stage.dir,speed=Math.max(0,a.u)
  const grip=surfaceGrip(stage.course,a.weather.traction,a.m)
  const ahead=clamp(3.4+speed*(.51-.02*ai.attack),4,24)
  const m=clamp(a.m+dir*ahead,Math.min(stage.from,stage.to),Math.max(stage.from,stage.to))
  const q=at(a.m+dir*ahead),j=m*.5,i=Math.floor(j)
  const line=mix(guide.line[i],guide.line[i+1],j-i)
  let room=widthAt(a.m),bend=0
  const index=Math.round(a.m/2)
  const count=Math.min(Math.ceil(4+speed*.55),Math.abs(stage.to/2-index))
  let target=guide.speed[index]*ai.pace
  for(let k=0;k<=count;k++){
    const id=index+dir*k
    if(k%3===0)room=Math.min(room,widthAt(2*id))
    bend=Math.max(bend,Math.abs(stage.course.points[id].bend))
    // Preview the braking phase without applying future low speeds too early.
    const v=guide.speed[id]*ai.pace
    target=Math.min(target,Math.sqrt(v*v+Math.max(0,2*k-speed*(.18-.038*ai.attack))*(12+1.1*ai.attack)*grip))
  }
  room=Math.min(room,stage.course.key==='ring'?3.62:5)-half(a)-.24
  // The speed profile assumes a wide entry and a late apex. An expert
  // should actually use that room instead of hugging the centre line.
  let wanted=traffic(a,cars,line*(.86+.09*ai.attack),target,room,bend,grip)
  // A parallel route has less room to correct for slip than the racing
  // line. Keep a margin for lateral grip during the manoeuvre.
  if(ai.engaged&&bend>.009)wanted=Math.min(wanted,Math.sqrt((5.3+.74*ai.attack)*grip/bend))
  // Fade into the line from the staggered grid, ease back after a pass.
  const change=(ai.engaged?3.6:2.15)/30
  ai.offset+=clamp(ai.lane-ai.offset,-change,change)
  ai.offset=clamp(ai.offset,-room,room)
  const offset=ai.engaged?ai.lane:mix(ai.offset,ai.lane,.58)
  const dx=q.x+q.c*offset-a.x,dz=a.z-q.z-q.s*offset
  // Follow small slips. Once the rear swings out, retaining the full
  // correction would keep steering into the bend well past its exit.
  const slip=clamp(Math.atan2(a.v,Math.max(5,speed)),-.065,.065)
  const angle=wrap(Math.atan2(dx,dz)-a.yaw-ai.attack*slip*.95)
  const distance=Math.max(2,Math.hypot(dx,dz))
  const steer=Math.atan2(2*model.base*Math.sin(angle),distance)
  const limit=steeringLimit(model,Math.abs(a.u),steering[0])
  const key=ai.key
  // Straighten the front tyres before pulling away. At full lock the
  // lateral tyre force can otherwise stall a hill start indefinitely.
  const lock=clamp(.12+.28*speed,.12,1)
  const gain=(1+.08*ai.attack)*(1+Math.min(.31,speed*.011)+ai.attack*Math.min(.74,speed*.018))
  key.axis=clamp(steer*gain/limit,-lock,lock)
  // If steering saturates and the car is still sliding towards the
  // outside edge, give up some speed before the tyre meets the rail.
  // Velocity and offset must both be measured in the survey frame.
  const h=heading(a)
  if(speed>5&&Math.abs(key.axis)>.85){
    const drift=dir*(a.u*Math.sin(h)+a.v*Math.cos(h))
    if(a.offset*drift>0){
      const excess=Math.abs(a.offset+.69*drift)-room
      wanted-=clamp(3.5*excess,0,3)
    }
  }
  const delta=Math.min(wanted,Math.abs(h)>.65?6:Infinity)-speed
  // Keep enough tractive effort for a snowy uphill restart on all levels.
  const load=dir*a.road.grade*9.81+(onLoose(stage.course,a.m)?looseResistance:0)
  const climb=clamp(load/driveLimit(stage.course,model,grip,model.accel,a.m),0,1)
  const pullAway=speed<2&&wanted>1.5?clamp(climb+.39,0,1):0
  key.down=speed<.3?0:clamp(-delta*.55,0,1)
  key.up=key.down||wanted<.1?0:clamp(delta*.85+climb+ai.attack*.32,0,Math.min(1,Math.max(ai.gas,pullAway)))
}

export function standings(cars){
  return cars.slice().sort((a,b)=>Number(!!b.done)-Number(!!a.done)||
    (a.done?a.time-b.time:b.progress-a.progress))
}

export function startField(players,count,level,{firstRow,onContact}={}){
  const first=players[0],{stage}=first,dir=stage.dir
  const bots=[],cars=players.slice(),pairs=[],profiles=new Map()
  const settings={season:first.settings.season,weather:first.settings.weather,hour:first.settings.hour}
  const skill=difficulties[level]?level:1
  const attack=[0,.33,.76,1][skill]
  let ticks=0
  function profile(model,traction){
    const prev=profiles.get(model)
    if(prev&&Math.abs(prev.traction-traction)<.045)return prev
    const guide=pacePlan(first.guide,model,traction,attack)
    profiles.set(model,guide)
    return guide
  }
  for(const {model,name,paint,m,lateral} of opponentGrid(stage,count,firstRow)){
    const i=bots.length
    const a=new Car(stage,m,lateral,{...settings,model})
    a.name=name;a.paint=paint;a.penalty=0;a.damage=first.damage
    a.guide=profile(a.model,a.weather.traction)
    // The long straights on fast courses already reach the car's top speed.
    // These are pilot targets only. All cars still use normal pedal limits,
    // gear shifts, grip, aerodynamic drag and collisions in Car.step.
    const expert=fastRoad(stage.course)?1:1.025
    a.ai={offset:lateral,key:{},attack,pace:[.58,.825,.92,expert][skill]*(1-i*(.017-.014*attack)),
      gas:[.55,.86,.98,1][skill]*(1-i*(.028-.026*attack)),headway:[1.1,.83,.66,.53][skill],stalled:0}
    bots.push(a);cars.push(a)
  }
  for(let i=0;i<cars.length;i++){
    for(let j=0;j<i;j++)pairs.push({a:cars[i],b:cars[j]})
  }
  function protect(a){
    for(const p of pairs)if(p.a===a||p.b===a)p.clear=false
  }
  // Human cars have already advanced by the same fixed 1/120 s tick.
  function step(dt,elapsed,weather=first.weather){
    // The pilot sees road vehicles, but only the entrants appear in the
    // standings and the racing contact solver. Traffic owns its own impacts.
    const nearby=ticks%4===0&&bots.length&&api.traffic?
      cars.concat(api.traffic.cars.filter(b=>b.alpha>.55&&Math.abs(b.offset)<6&&!b.turning)):cars
    for(const a of bots){
      if(a.done)continue
      a.surface=first.surface
      a.weather=weather
      const prev=a.progress,ai=a.ai
      if(!a.flight&&ticks%4===0){
        a.guide=profile(a.model,weather.traction)
        pilot(a,nearby)
      }
      a.step(ai.key,dt)
      a.time=elapsed+a.penalty
      if(a.flight)ai.stalled=0
      else if(Math.abs(heading(a))>1.3||a.u<.18&&!ai.waiting)ai.stalled+=dt
      else ai.stalled=0
      if(a.needsReset||ai.stalled>2.8){
        a.reset(clamp(a.m,Math.min(stage.from,stage.to),Math.max(stage.from,stage.to)))
        a.penalty+=3;a.recoveries++;protect(a)
        ai.stalled=ai.offset=0;ai.passing=null;ai.key={}
      }
      if(a.progress>=stage.len&&!a.flight){
        a.time-=dt*clamp((a.progress-stage.len)/Math.max(.001,a.progress-prev),0,1)
        a.done=true
      }
    }
    for(const pair of pairs){
      const {a,b}=pair
      if(a.done||b.done)continue
      if(Math.abs(a.m-b.m)>24){pair.clear=true;continue}
      const hit=resolvePair(a,b,pair)
      if(hit&&onContact){onContact(a,hit[0]);onContact(b,hit[1])}
    }
    ticks++
  }
  const api={cars,bots,step,protect}
  return api
}
