// Physical sweeps against the real kerb and the signed road normal, in metres.
import {build} from 'esbuild'
import assert from 'node:assert/strict'
const js=await build({stdin:{contents:`
  export {at,stages,activate,widthAt,locate} from './src/track.js'
  export {busStops,bayWidth} from './src/bus.js'
  export {trafficFlow,trafficSnapshot,readTraffic} from './src/traffic.js'
  export {Car} from './src/physics.js'
  export {contact} from './src/contact.js'
`,resolveDir:process.cwd()},platform:'node',bundle:true,format:'cjs',loader:{'.bin':'binary'},write:false})
const mod={exports:{}}
new Function('module',js.outputFiles[0].text)(mod)
const {stages,activate,widthAt,locate,busStops,bayWidth,trafficFlow,trafficSnapshot,readTraffic,Car,contact}=mod.exports
const dt=1/120
let stops=0,worst=Infinity
for(const stage of stages.filter(s=>s.dir===1&&!s.leg&&s.id!==10)){
  const c=stage.course
  for(const [m,s,name] of busStops(c.key)){
    const p=new Car(stage,m);p.flight={}
    const f=trafficFlow(stage,3,[p])
    const bus=f.cars.find(a=>a.bay===m)
    assert.equal(bus.modelIndex,8)
    let dwell=0,left=false,first=0,minimum=Infinity
    for(let j=0;j<120*60;j++){
      f.step(dt,j*dt)
      if(bus.doors){
        assert(bus.u<.1&&Math.abs(bus.m-m)<.03)
        if(!dwell){
          const r={cars:[]}
          assert(readTraffic(trafficSnapshot(f),r))
          assert(r.cars.some(b=>b.id===bus.id&&b.modelIndex===8&&b.doors))
          first=j*dt
        }
        dwell+=dt
      }
      if((bus.m-m)*s>45){left=true;break}
      if(j%2||Math.abs(bus.m-m)>40)continue
      for(const front of [-4.05,0,4.05]){
        const x=bus.x+Math.sin(bus.yaw)*front+Math.cos(bus.yaw)*1.195
        const z=bus.z-Math.cos(bus.yaw)*front+Math.sin(bus.yaw)*1.195
        const q=locate(x,z,bus.m)
        minimum=Math.min(minimum,widthAt(q.m)+bayWidth(q.m,s,c.key)-s*q.offset)
      }
      for(const b of f.cars)if(b!==bus&&Math.abs(b.m-bus.m)<11)assert(!contact(bus,b),name+' overlap')
    }
    console.log(c.key,name,m,s,'opens at',first.toFixed(1),'dwell',dwell.toFixed(1),'kerb',minimum.toFixed(3))
    assert(dwell>3.9&&left&&Math.abs(bus.offset)<widthAt(bus.m))
    worst=Math.min(minimum,worst);stops++
  }
}
assert(stops>=6&&worst>0)
// Controlled speed differential on a dual carriageway, then a blocked lane.
for(const blocked of [false,true]){
  const stage=stages[116],driver=new Car(stage,6200)
  driver.flight={}
  const f=trafficFlow(stage,3,[driver]),pair=f.cars.filter(a=>a.dir===1&&a.modelIndex<6)
  f.cars.splice(0,f.cars.length,...pair.slice(0,2))
  const [a,b]=f.cars
  for(const obj of f.cars)Object.assign(obj,{lane:1,m:6200+(obj===b?29:0),u:obj===a?24:16,pace:obj===a?1.08:.64})
  if(blocked){driver.flight=null;driver.reset(6201,-1.875);driver.u=24}
  let attempted=false
  for(let j=0;j<120*10;j++){
    if(blocked)driver.reset(a.m,-1.875)
    f.step(dt,j*dt)
    if(a.pass)attempted=true
    if(j>1)assert(!contact(a,b))
  }
  assert.equal(attempted,!blocked)
  if(!blocked)assert(a.m>b.m&&!a.pass)
}
console.log('Bus arrivals, doors, dwell, departure, lane checks and overtaking OK')
