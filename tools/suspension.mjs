import {build} from 'esbuild'
import assert from 'node:assert/strict'
const {outputFiles}=await build({stdin:{resolveDir:process.cwd()+'/src',contents:`
  export {Car} from './physics.js'
  export {at,stages} from './track.js'
  export {models} from './models.js'
  export {footprint,poseBody,trafficPose} from './suspension.js'
  export {trafficFlow,trafficSnapshot,readTraffic} from './traffic.js'
`},write:false,bundle:true,format:'cjs',loader:{'.bin':'binary'}})
const bundle={exports:{}}
new Function('module',outputFiles[0].text)(bundle)
const {Car,stages,models,at,footprint,poseBody,trafficFlow,trafficSnapshot,readTraffic,trafficPose}=bundle.exports
const dt=1/120
const tyres=()=>({wheels:new Float32Array(4)})
const mock={radius:.34,body:{rotation:{},position:{}},uprights:Array.from({length:4},()=>({rotation:{},position:{}}))}

for(const key of ['taer','jiang']){
  const stage=stages.find(s=>s.course.key===key&&s.dir===1)
  const {course}=stage
  const a=new Car(stage,12)
  const state=a.suspension
  let depth=0,roll=0,lift=0,loss=0,lightest=1
  for(let i=0;i<4200;i++){
    const m=12+i*dt*15
    a.m=m;a.road=at(m);a.yaw=a.road.yaw;a.u=15
    state.step(a,dt)
    poseBody(mock,a)
    for(const [j,hub] of mock.uprights.entries()){
      depth=Math.max(depth,-state.wheels[j])
      assert(Math.abs(hub.position.y-mock.radius-state.wheels[j])<1e-6)
    }
    lift=Math.max(lift,Math.abs(state.lift))
    roll=Math.max(roll,Math.abs(state.roll))
    loss+=state.drag*dt
    lightest=Math.min(lightest,state.frontLoad,state.rearLoad)
    assert(state.frontLoad>0&&state.rearLoad>0&&state.drag>=0)
  }
  assert(depth>.035&&lift>.005&&lift<depth&&roll>.002&&roll<.09)
  assert(lightest<.95&&loss>.05)
  console.log(key,{depth,lift,roll,loss,lightest})
  for(const model of models){
    const first=footprint(tyres(),model,course,75,-.5,.2,.001)
    assert(first.wheels.every(Number.isFinite))
    // Mirroring a car over the midpoint between axles swaps both sides.
    const centre=(model.base*(model.front-.5))
    if(model.fleet){
      const reverse=footprint(tyres(),model,course,75+2*centre*Math.cos(.2),-.5+2*centre*Math.sin(.2),Math.PI+.2,0)
      const forward=footprint(tyres(),model,course,75,-.5,.2,0)
      for(let i=0;i<4;i++)assert(Math.abs(forward.wheels[i]-reverse.wheels[3-i])<1e-5)
    }
  }
  const [begin,end]=course.pavedLink
  a.reset((begin+end)*.5)
  assert(state.wheels.every(h=>h===0)&&!state.pitch&&!state.lift&&!state.roll)
  state.impact(-6,3)
  for(let j=0;j<5;j++)state.step(a,dt)
  assert(state.pitch<0&&state.roll>0)
  for(let j=0;j<230;j++)state.step(a,dt)
  assert(Math.abs(state.pitch)+Math.abs(state.roll)<.0001)
  a.reset(580)
  const flow=trafficFlow(stage,3,[a]),received={cars:[]}
  assert(flow.cars.length&&readTraffic(trafficSnapshot(flow),received,0))
  for(let i=0;i<flow.cars.length;i++){
    const local=trafficPose(flow.cars[i]),remote=trafficPose(received.cars[i])
    assert(Math.abs(local.y-remote.y)<.0051&&Math.abs(local.grade-remote.grade)<.00051&&Math.abs(local.bank-remote.bank)<.00051)
  }
}
console.log('Four-wheel travel, grip changes, recovery and traffic pose replication OK')
