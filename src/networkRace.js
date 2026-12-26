import {turnout,insideLot} from './turnouts.js'
import {Car} from './physics.js'
import {opponentGrid,startField} from './field.js'
import {gridOffset,contactLot,locateCar,applyImpulse,proxy,raceFrame} from './contact.js'
import {conditions} from './weather.js'
import {widthAt,at,current,clamp} from './track.js'
import {trafficFlow,trafficSnapshot,readTraffic} from './traffic.js'

export const interval=50
const round=x=>Math.round(x*1000)/1000
export const snapshot=(car,time,done)=>raceFrame(car,time,done).map(round)

// link.js allows 3,000 plaintext bytes. Keep contact acknowledgements on
// the original fast channel, with bounded, independently sequenced traffic
// fragments immediately after that frame. Sixteen rows of thirteen signed
// integer fields fit even at the maximum permitted decimal width.
const rowsPerPart=16,maxParts=3
const validRow=row=>Array.isArray(row)&&row.length===13&&row.every(x=>Number.isInteger(x)&&Math.abs(x)<=0xffffffff)
export function roadPackets(flow,seq,at){
  const data=trafficSnapshot(flow)
  if(data.length>rowsPerPart*maxParts||!data.every(validRow))return []
  const parts=Math.max(1,Math.ceil(data.length/rowsPerPart))
  return Array.from({length:parts},(_,part)=>({t:'traffic',seq,at,part,parts,
    rows:data.slice(part*rowsPerPart,(part+1)*rowsPerPart)}))
}

export function roadReceiver(flow){
  let frame=0,expected=0,total=0,rows=[],last=-Infinity
  return ({seq,part,parts,rows:chunk},stamp)=>{
    if(!Number.isSafeInteger(seq)||seq<1||!Number.isInteger(parts)||parts<1||parts>maxParts||
      !Number.isInteger(part)||part<0||part>=parts||!Array.isArray(chunk)||!Number.isFinite(stamp)||
      chunk.length>rowsPerPart||part+1<parts&&chunk.length!==rowsPerPart||
      parts>1&&!chunk.length||!chunk.every(validRow))return false
    if(seq>frame&&part===0){frame=seq;expected=0;total=parts;rows=[]}
    if(seq!==frame||parts!==total||part!==expected)return false
    rows.push(...chunk)
    if(++expected<parts)return false
    // Never publish a partial set, or interpolate backwards on a late frame.
    stamp=Math.max(stamp,last+1)
    if(!readTraffic(rows,flow,stamp))return false
    last=stamp
    return true
  }
}

function validOffset(f,stage){
  if(Math.abs(f[1])<9)return true
  if(stage.course!==current||Math.abs(f[1])>62)return false
  const m=stage.from+stage.dir*f[0],lot=turnout(m,2)
  if(!lot||lot.s*f[1]<0)return false
  const q=at(m)
  return insideLot(lot,q.x+q.c*f[1],q.z+q.s*f[1],1)
}
export function validFrame(f,stage){
  return Array.isArray(f)&&f.length===19&&f.every(Number.isFinite)&&f[0]>=-6&&f[0]<=stage.len+2&&
    validOffset(f,stage)&&Math.abs(f[2])<=3.15&&Math.abs(f[3])<=140&&f[4]>=0&&f[4]<=86400&&
    (f[5]===0||f[5]===1)&&Math.abs(f[7])<160&&Math.abs(f[8])<3&&Math.abs(f[9])<=3.15&&
    f[10]>=0&&f[10]<4&&Math.abs(f[11])<80&&Math.abs(f[12])<30&&Math.abs(f[13])<2&&
    Number.isSafeInteger(f[14])&&f[14]>=0&&Math.abs(f[15])<50&&Math.abs(f[16])<50&&
    Math.abs(f[17])<=.6&&f[18]>=0&&f[18]<=1
}

// The host and every guest construct the same starting poses before loading
// completes. Fourteen metres leaves space behind an articulated lorry.
export function roomGrid(stage,people,count){
  const spots=widthAt(stage.from,stage.course)<2.85?1:2
  const row=i=>Math.floor(i/spots)*14
  const humans=people.map((p,i)=>({...p,m:stage.from+stage.dir*row(i),lateral:spots===1?0:gridOffset(stage,i)}))
  const firstRow=row(people.length-1)+10
  const bots=opponentGrid(stage,count,firstRow).map((p,i)=>({...p,id:-1-i,bot:true}))
  return {humans,bots,firstRow}
}

export function receivePose(p,frame,stamp){
  p.previousStamp=p.poseStamp;p.poseStamp=stamp
  p.prev=p.frame;p.frame=frame;p.stamp=stamp
  p.done=frame[5]===1
}

export function applyContact(car,impact,ack){
  if(!impact||!Number.isSafeInteger(impact.seq)||impact.seq<=ack)return ack
  if(car.recoveries===impact.rev){applyImpulse(car,impact.delta);contactLot(car)}
  return impact.seq
}

function extrapolate(a,dt){
  const s=Math.sin(a.yaw),c=Math.cos(a.yaw)
  a.x+=dt*(s*a.u+c*a.v);a.z+=dt*(s*a.v-c*a.u)
  a.yaw+=dt*a.r
  locateCar(a);contactLot(a)
}

// Only the host runs bots and the contact solver. A guest owns its input and
// driving physics. Its host-side body is dead-reckoned between input samples.
export function authority(car,grid,skill,onBreach,density=0){
  const {stage}=car
  const others=grid.humans.slice(1)
  const bodies=others.map(p=>{
    const body=p.body=new Car(stage,p.m,p.lateral,{model:p.model})
    body.owner=p;p.serial=0
    return body
  })
  function onContact(body,d){
    const p=body.owner
    if(!p||!d.some(v=>Math.abs(v)>.00001))return
    const sum=p.pending??=[0,0,0,0,0]
    for(let j=0;j<5;j++)sum[j]+=d[j]
  }
  const field=startField([car,...bodies],grid.bots.length,skill,{firstRow:grid.firstRow,onContact})
  let clock=0,acc=0
  function ingest(p,f,ack,stamp){
    const b=p.body
    if(!b||p.done||!validFrame(f,stage)||f[14]<b.recoveries||!Number.isSafeInteger(ack)||ack<0||ack>p.serial)return
    const reset=f[14]!==b.recoveries
    if(reset){field.protect(b);p.pending=null}
    // Until the guest acknowledges the impulse, an earlier in-flight pose
    // would put the colliders back into the same impact on the next tick.
    if(!reset&&!f[5]&&(p.pending||ack<p.serial&&stamp-p.sent<300))return
    if(f[5]&&f[0]<stage.len-.5)return
    receivePose(p,f,stamp)
    Object.assign(b,proxy(stage,p),{recoveries:f[14],time:f[4],brake:f[6],steer:f[17],hit:f[18],done:p.done})
    locateCar(b)
    if(b.flight)b.flight={age:f[10]-.001,lift:f[11],roll:f[12],pitch:f[13]}
  }
  // Authority exists before the scene has baked its side streets. Bind the
  // shared human/AI bodies at load completion, with a late-network fallback.
  function prepareTraffic(){
    if(density&&!field.traffic&&car.streetNetwork)
      car.traffic=field.traffic=trafficFlow(stage,density,field.cars,car.streetNetwork,onContact)
  }
  function step(delta,time,stamp,finished){
    if(time<=0)return
    prepareTraffic()
    car.done=finished
    for(const p of others){
      p.body.done=!!(p.left||p.done||stamp-p.stamp>350)
      if(p.body.done){
        field.protect(p.body)
        p.pending=null
      }
    }
    const dt=1/120
    acc+=clamp(delta,0,.25)
    // Suspension must not subtract elapsed room time from an AI finish.
    clock=Math.max(clock,time-acc)
    const weather=car.settings.hour===3||car.settings.weather===3?conditions(car.settings,time):car.weather
    while(acc>=dt){
      clock+=dt;acc-=dt
      for(const p of others){
        const b=p.body
        if(!b.done&&!b.flight&&stamp-p.stamp<125)extrapolate(b,dt)
      }
      field.step(dt,clock,weather)
      field.traffic?.step(dt,clock)
    }
    for(const a of field.bots)if(a.breach){onBreach(a.breach);a.breach=0}
  }
  function collect(stamp){
    for(const [i,b] of field.bots.entries()){
      const p=grid.bots[i]
      if(!p.done)receivePose(p,snapshot(b,b.time,!!b.done),stamp)
    }
    for(const p of others){
      const b=p.body
      if(b.done||b.flight)continue
      // Always relay the corrected pose used for the next host collision.
      p.prev=p.frame;p.frame=snapshot(b,b.time,false);p.previousStamp=p.poseStamp;p.poseStamp=stamp
      if(!p.pending)continue
      const delta=p.pending
      const scale=Math.max(1,Math.hypot(delta[3],delta[4])/.99)
      delta[3]/=scale;delta[4]/=scale
      p.impact={seq:++p.serial,rev:b.recoveries,delta:delta.map(round)}
      p.pending=null;p.sent=stamp
    }
  }
  return {ingest,step,collect,field,prepareTraffic}
}
