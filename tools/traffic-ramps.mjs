// Run production paths over the same deck samples as the race, including
// the bridge links and both directions of the closed-course configuration.
import {build} from 'esbuild'
import assert from 'node:assert/strict'
const {outputFiles}=await build({stdin:{contents:`
  export * as T from 'three'
  export {at,stages,offset} from './src/track.js'
  export {worldSteps} from './src/world.js'
  export {Car} from './src/physics.js'
  export {trafficFlow,readTraffic,trafficSnapshot} from './src/traffic.js'
  export {rampPlan} from './src/rampTraffic.js'
  export {contact} from './src/contact.js'
`,resolveDir:process.cwd()},platform:'node',bundle:true,loader:{'.bin':'binary'},format:'cjs',write:false})
const module={exports:{}}
new Function('module',outputFiles[0].text)(module)
const {T,at,stages,offset,worldSteps,Car,trafficFlow,readTraffic,trafficSnapshot,rampPlan,contact}=module.exports
const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??(()=>ctx)})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const dt=1/120
for(const stage of [stages[110],stages[111],stages[116],stages[117]]){
  const driver=new Car(stage),scene=new T.Scene()
  const work=worldSteps(scene,{quality:0,season:1},stage)
  let entry
  do{entry=work.next()}while(!entry.done)
  const roads=entry.value.streetNetwork,city=!!stage.course.urban
  driver.flight={}
  const used=new Set()
  let entries=0,exits=0,changes=0,waits=0,transfers=0,checks=0,pickup=0
  for(const m of city?[3737]:[3880,11950]){
    driver.m=m
    assert.equal(trafficFlow(stage,0,[driver],roads).cars.length,0)
    const f=trafficFlow(stage,3,[driver],roads)
    const paths=roads.routes.paths
    assert.equal(paths.length,8)
    for(const p of paths){
      const pose=p.at(p.entering?p.length:0),edge=offset(at(p.start),p.lane)
      assert(Math.hypot(pose.x-edge[0],pose.y-edge[1],pose.z-edge[2])<.03)
      if(p.next){
        const a=p.at(p.length),b=p.next.at(0)
        assert(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<.03)
      }
      if(!p.entering)continue
      // A fast player arriving from behind has priority. An identical
      // approach in the inside lane is not a reason to stop.
      const travel=p.conflict-3.85,road=p.at(travel)
      const a={path:p,dir:p.dir,entering:true,travel,road,yaw:road.yaw,front:2,
        grip:1,pace:1,u:7,style:{launch:1.7,margin:1.8}}
      const b={model:driver.model,m:p.start-p.dir*(p.length-travel+17),offset:p.lane,yaw:a.yaw,u:31}
      rampPlan(a,[],[b])
      assert.equal(a.reason,'ramp-yield')
      assert(a.stop<.4&&!a.committed)
      b.offset=city?p.center:2*p.center-p.lane
      rampPlan(a,[],[b])
      assert(a.committed)
    }
    const last=new Map()
    for(let tick=0;tick<120*80;tick++){
      f.step(dt,tick*dt)
      if(tick%6)continue
      if(tick%120===0)assert(readTraffic(trafficSnapshot(f),{cars:[]}))
      assert(f.cars.length<=48)
      for(const a of f.cars){
        assert(Number.isFinite(a.x+a.y+a.z+a.yaw+a.grade+a.bank+a.u+a.steer+a.m+a.offset))
        const old=last.get(a.id)
        if(old){
          assert(Math.hypot(a.x-old.x,a.y-old.y,a.z-old.z)<1.74,'jump at '+a.m)
          if(a.pass?.permanent&&!old.shift)changes++
          if(a.turning&&a.path?.ramp&&!old.turn)exits++
          if(old.path?.ramp&&old.turn){
            if(!a.turning)entries++
            if(a.path===old.path.next&&a.turning)transfers++
          }
        }
        if(a.turning&&a.path.ramp){
          used.add(a.path.ramp.m)
          if(a.reason==='ramp-yield')waits++
          if(a.entering&&a.accel>.35&&a.travel>a.path.tip)pickup++
        }
        last.set(a.id,{x:a.x,y:a.y,z:a.z,path:a.path,turn:a.turning,shift:a.pass?.permanent})
        for(const b of f.cars){
          if(a.id>=b.id||Math.abs(a.m-b.m)>20)continue
          assert(!contact(a,b),'overlap at '+a.m+' between '+a.id+' and '+b.id)
          checks++
        }
      }
    }
  }
  console.log(stage.id,{ramps:used.size,entries,exits,changes,waits,transfers,pickup,checks})
  assert.equal(used.size,8)
  assert(entries&&exits&&changes&&waits&&pickup&&checks)
  if(city)assert(transfers)
}
