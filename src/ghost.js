import {pavement} from './turnouts.js'
import {footprint} from './suspension.js'
import {trailerPose} from './trailer.js'
import * as T from 'three'
import {at,offset,wrap,mix,clamp} from './track.js'
import {makeCar} from './car.js'

// Eight bytes per sample. Record on the simulation clock so slower devices
// and pause/resume play at the same speed. A reset holds the previous pose.
// Existing ghosts use millimetres within the road corridor. Use four
// millimetres per count beyond 12 m so the forest lot fits signed int16.
const packOffset=u=>Math.round(Math.abs(u)<=12?u*1000:Math.sign(u)*(12000+(Math.abs(u)-12)*250))
const unpackOffset=n=>Math.abs(n)<=12000?n*.001:Math.sign(n)*(12+(Math.abs(n)-12000)*.004)
export function sample(frames,a,time){
  while(frames.length/4<=time*6){
    if(frames.length>=6*3600*4)return
    frames.push(Math.round(a.m*1000)>>>16,Math.round(a.m*1000)&65535,packOffset(a.offset),Math.round(wrap(a.yaw-a.road.yaw)*10000))
  }
}
export function encode(frames){
  const bytes=new Uint8Array(new Int16Array(frames).buffer)
  let data=''
  for(let i=0;i<bytes.length;i+=8192)data+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return btoa(data)
}
export function decode(text){
  if(!text)return
  try{return new Int16Array(Uint8Array.from(atob(text),c=>c.charCodeAt(0)).buffer)}catch{}
}
// First passage through each station. Ignore reversing and use the last
// waiting sample before the car moves again (including a reset penalty).
export function referenceClock(data,stage,finish){
  if(!data?.length||data.length%4||!Number.isFinite(finish))return
  const metres=[0],times=[0],depart=[0]
  for(let i=0;i<data.length;i+=4){
    const m=((data[i]<<16)+(data[i+1]&65535))*.001
    const s=(m-stage.from)*stage.dir,t=i/24
    if(t>=finish||s>=stage.len)break
    if(s>metres.at(-1)){
      metres.push(s);times.push(t);depart.push(t)
    }else depart[depart.length-1]=t
  }
  if(stage.len-metres.at(-1)>14)return
  metres.push(stage.len);times.push(finish)
  return distance=>{
    const s=clamp(distance,0,stage.len)
    let lo=0,hi=metres.length-1
    while(hi-lo>1){
      const mid=(lo+hi)>>1
      if(metres[mid]<s)lo=mid
      else hi=mid
    }
    if(!s)return 0
    return mix(depart[lo],times[hi],(s-metres[lo])/(metres[hi]-metres[lo]))
  }
}
export function pose(data,t){
  if(!data||t<0||t*6>=data.length/4-1)return
  const i=Math.floor(t*6)*4,f=t*6-i/4
  const m=k=>((data[k]<<16)+(data[k+1]&65535))*.001
  const jump=Math.abs(m(i+4)-m(i))>11
  const station=mix(m(i),m(i+4),jump?0:f)
  const l=mix(unpackOffset(data[i+2]),unpackOffset(data[i+6]),jump?0:f)
  const road=pavement(at(station),station,l)
  const angle=data[i+3]*.0001
  return {road,l,station,yaw:road.yaw+angle+wrap(data[i+7]*.0001-angle)*f}
}
export function ghostView(scene,release){
  let obj,model
  const ride={wheels:new Float32Array(4),lift:0,pitch:0,roll:0}
  return (a,show)=>{
    const g=show&&pose(a.ghost,a.time)
    if(obj)obj.visible=false
    if(!g)return
    const [x,y,z]=offset(g.road,g.l,.018),distance=Math.hypot(x-a.x,z-a.z)
    if(distance<(a.model.trailer?10:a.model.fleet?6:3.8)||distance>190)return
    if(model!==a.settings.model||!obj){
      if(obj)release(obj)
      model=a.settings.model
      obj=makeCar(model).root
      const tint=new T.MeshBasicMaterial({color:0x7beeff,transparent:true,opacity:.26,depthWrite:true})
      obj.traverse(o=>{
        if(!o.isMesh)return
        if(o.material.transparent)o.visible=false
        o.material=tint;o.castShadow=o.receiveShadow=false
      })
      scene.add(obj)
    }
    if(a.stage.course.loose)footprint(ride,a.model,a.stage.course,g.station,g.l,g.yaw-g.road.yaw,g.road.bend)
    else ride.lift=ride.pitch=ride.roll=0
    obj.visible=true;obj.position.set(x,y+ride.lift,z)
    const hitch=obj.getObjectByName('hitch')
    if(hitch)trailerPose(hitch,g.road,g.station,a.stage.dir,g.yaw,undefined,g.l)
    const c=Math.cos(g.yaw-g.road.yaw),s=Math.sin(g.yaw-g.road.yaw)
    obj.rotation.set(g.road.grade*c+g.road.bank*s+ride.pitch,-g.yaw,g.road.bank*c-g.road.grade*s+ride.roll,'YXZ')
  }
}
