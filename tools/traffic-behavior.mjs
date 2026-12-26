import {build} from 'esbuild'
import assert from 'node:assert/strict'

const js=await build({stdin:{contents:`
  export {stages} from './src/track.js'
  export {Car} from './src/physics.js'
  export {trafficFlow,trafficSnapshot,readTraffic,sampleTraffic} from './src/traffic.js'
`,resolveDir:process.cwd()},platform:'node',bundle:true,format:'cjs',loader:{'.bin':'binary'},write:false})
const mod={exports:{}}
new Function('module',js.outputFiles[0].text)(mod)
const {stages,Car,trafficFlow,trafficSnapshot,readTraffic,sampleTraffic}=mod.exports
const dt=1/120,stage=stages[116]
function scenario(){
  const driver=new Car(stage,6200),flow=trafficFlow(stage,3,[driver])
  const follower=flow.cars.find(a=>a.dir===1&&a.modelIndex<6)
  flow.cars.splice(0,flow.cars.length,follower)
  Object.assign(follower,{lane:1,m:6100,u:16})
  return {driver,flow,follower}
}

// The lead car slows to a stop and moves off again. A follower should
// brake smoothly rather than alternating throttle and brake between plans.
function queue(){
  const {driver,flow,follower:a}=scenario()
  let v=13,m=6144,minGap=Infinity,peak=0,switches=0,brake=0,stop=0
  const samples=[]
  for(let i=0;i<=32*120;i++){
    const t=i*dt
    if(t>6&&t<12)v=Math.max(0,v-dt*2.5)
    if(t>=17)v=Math.min(14,v+dt*2.5)
    m+=v*dt
    driver.reset(m,1.85);driver.u=v
    const start=a.u
    flow.step(dt,t)
    if(a.brake!==brake){switches++;brake=a.brake}
    if(t>11&&t<17&&a.u<.08)stop+=dt
    peak=Math.max(peak,Math.abs(a.u-start)/dt)
    minGap=Math.min(minGap,m-a.m-a.front-driver.model.size[0]/2)
    if(i%60===0)samples.push([a.u,a.offset])
    assert(!a.skid&&Math.abs(a.offset-1.875)<.35)
  }
  assert(minGap>1&&minGap<3.5)
  assert(stop>.35&&a.u>12)
  assert(switches>0&&switches<9)
  assert(peak<4.5)
  return {minGap,peak,switches,stop,samples}
}
const result=queue()
assert.deepEqual(queue(),result)
const {samples,...metrics}=result
console.log('Repeatable following, stops and restarts',metrics)

// Nudge the rear bumper, then lift off. The same driver resumes control
// without being deleted or snapping sideways to the original lane.
{
  const {driver,flow,follower:a}=scenario()
  driver.flight={}
  for(let i=0;i<120;i++)flow.step(dt,i*dt)
  driver.reset(a.m-a.front-driver.model.size[0]*.5+.25,a.offset)
  driver.u=a.u+1.85
  flow.step(dt,1)
  assert(a.skid>0&&driver.hit>0)
  driver.flight={}
  let jump=0
  for(let i=1;i<=120*7;i++){
    const offset=a.offset
    flow.step(dt,1+i*dt)
    jump=Math.max(jump,Math.abs(a.offset-offset))
  }
  assert(flow.cars.includes(a)&&!a.skid&&a.u>8&&jump<.05)
  console.log('Light contact recovery OK')
}

// Check that wheel interpolation preserves forward rotation even when
// the tyre travels more than half a revolution between snapshots.
{
  const {follower:a}=scenario(),remote={cars:[]}
  const send=stamp=>readTraffic(trafficSnapshot({cars:[a]}),remote,stamp)
  a.u=21;a.spin=1;a.steer=.15
  assert(send(0))
  a.x+=2.1;a.spin=(a.spin+2.1/a.radius)%(Math.PI*2);a.steer=-.15
  assert(send(100))
  sampleTraffic(remote,150)
  const b=remote.cars[0]
  assert(Math.abs(b.spin-1-1.05/a.radius)<.015&&Math.abs(b.steer)<.002)
  console.log('Guest wheel rotation and steering interpolation OK')
}
