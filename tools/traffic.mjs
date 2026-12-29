// Run the production paths against the graded road network and the actual
// crossing animations in both directions, without requiring WebGL.
import {build} from 'esbuild'
import assert from 'node:assert/strict'
const js=await build({stdin:{contents:`
  import * as T from 'three'
  import {at,stages,activate,widthAt,offset} from './src/track.js'
  import {worldSteps} from './src/world.js'
  import {Car} from './src/physics.js'
  import {junctions,signalAt,stopLine} from './src/signals.js'
  import {trafficFlow,readTraffic,trafficSnapshot,sampleTraffic} from './src/traffic.js'
  import {roadPackets,roadReceiver} from './src/networkRace.js'
  import {contact} from './src/contact.js'
  globalThis.trafficTest={T,at,stages,activate,widthAt,offset,worldSteps,Car,junctions,signalAt,stopLine,
    trafficFlow,readTraffic,trafficSnapshot,sampleTraffic,roadPackets,roadReceiver,contact}
`,resolveDir:process.cwd()},platform:'node',bundle:true,loader:{'.bin':'binary'},write:false})
new Function(js.outputFiles[0].text)()
const {T,at,stages,widthAt,worldSteps,Car,junctions,signalAt,stopLine,trafficFlow,readTraffic,
  trafficSnapshot,sampleTraffic,roadPackets,roadReceiver,contact}=globalThis.trafficTest
const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??(()=>ctx)})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const dt=1/120,pose=new Float64Array(12)
for(const stage of [stages[110],stages[111]]){
  const {dir}=stage,driver=new Car(stage)
  // Stationary camera, without a physical racer obstructing the queue.
  driver.flight={}
  const work=worldSteps(new T.Scene(),{quality:0,season:1},stage)
  let entry
  do{entry=work.next()}while(!entry.done)
  const roads=entry.value.streetNetwork
  assert.equal(roads.filter(r=>r.turn).length,14)
  let entries=0,stops=0,yields=0,exits=0,green=0,closest=Infinity,errors=0,checked=0
  const hit=(...args)=>{if(errors++<5)console.log('conflict',...args)}
  for(const m of [732,1120,1489,2410,4910]){
    driver.m=m
    const f=trafficFlow(stage,3,[driver],roads)
    const ids=new Set(),queue=new Set(),pause=new Set()
    for(let step=0;step<120*64;step++){
      f.step(dt,step*dt)
      if(step%6)continue
      assert(f.cars.length<=48)
      for(const a of f.cars){
        if(!Number.isFinite(a.x+a.y+a.z+a.yaw+a.steer+a.u+a.bank+a.grade))throw Error('non-finite pose')
        if(!a.turning){
          if(a.joined){entries++;a.joined=false}
          if(a.skid)hit('unprovoked crash',a.id)
          const line=a.node?stopLine(a.node,a.dir):0
          const distance=(line-a.m)*a.dir-a.front
          if(a.node&&a.lastNode===a.node&&a.lastDistance>0&&distance<=0&&signalAt(a.node,f.time)===0)
            hit('red',a.id,a.node.m,f.time)
          a.lastNode=a.node;a.lastDistance=distance
          if(a.reason==='signal'&&a.u<.07&&!queue.has(a.id)){queue.add(a.id);stops++}
          if(a.reason==='crossing'&&a.u<.15&&!pause.has(a.id)){pause.add(a.id);yields++}
          if(queue.has(a.id)&&a.u>2){green++;queue.delete(a.id)}
        }else{
          if(a.entering)a.joined=true
          else if(a.travel>20&&!ids.has(a.id)){ids.add(a.id);exits++}
          if(a.entering?a.travel>a.path.conflict-9:a.travel<21)for(const cross of a.path.crossings){
            cross.actor.pose(f.time,pose)
            const x=pose[0]-a.x,z=pose[2]-a.z
            const along=Math.abs(x*Math.sin(a.yaw)-z*Math.cos(a.yaw))
            const side=Math.abs(x*Math.cos(a.yaw)+z*Math.sin(a.yaw))
            const clearance=Math.hypot(Math.max(0,side-a.model.size[1]/2),Math.max(0,along-a.front))
            closest=Math.min(closest,clearance)
            if(clearance<(cross.kind==='walk'?.32:.94))hit('crossing',a.node.m,cross.kind,a.id,f.time,a.travel,clearance)
          }
        }
        if(step%60===0)for(const b of f.cars){
          if(a.id>=b.id||Math.abs(a.m-b.m)>12)continue
          if(contact(a,b))hit('overlap',a.id,b.id,a.m,b.m,f.time)
        }
        checked++
      }
    }
    const remote={cars:[]},receive=roadReceiver(remote)
    const packets=roadPackets(f,1,64000)
    for(const p of packets){
      assert(Buffer.byteLength(JSON.stringify(p))<3000)
      receive(p,1000)
    }
    assert.equal(remote.cars.length,f.cars.length)
    f.step(dt,64+dt)
    assert(readTraffic(trafficSnapshot(f),remote,1100))
    sampleTraffic(remote,1200)
    for(const [i,a] of f.cars.entries())assert(Math.abs(a.x-remote.cars[i].x)<.006&&a.modelIndex===remote.cars[i].modelIndex)
    assert(!readTraffic([[1,NaN]],remote))
    assert(readTraffic([],remote)&&!remote.cars.length)
  }
  console.log({dir,entries,stops,yields,green,exits,closest,checked,errors})
  assert(entries&&stops&&yields&&exits&&green)
  assert.equal(errors,0)
}
for(const stage of stages.filter(s=>!s.leg&&!s.course.urban)){
  const driver=new Car(stage,(stage.from+stage.to)/2)
  const amounts=[]
  for(const density of [0,1,2,3]){
    const f=trafficFlow(stage,density,[driver])
    amounts.push(f.cars.length)
    if(!density)continue
    assert(f.cars.some(a=>a.dir===-stage.dir)&&f.cars.some(a=>a.dir===stage.dir))
    for(let i=0;i<240;i++)f.step(dt,i*dt)
    for(const a of f.cars){
      const deck=a.dir===stage.dir?0:stage.course.motorway?-14:stage.course.key==='ring'?-8.53*stage.dir:0
      assert(Math.abs(a.offset-deck)+.96<widthAt(a.m),stage.name)
      assert(Math.abs(a.y-at(a.m).y-at(a.m).bank*a.offset)<.02)
    }
  }
  assert(amounts[0]===0&&amounts[1]<=amounts[2]&&amounts[2]<=amounts[3])
}
const stage=stages[4],p=new Car(stage,2030),f=trafficFlow(stage,2,[p])
const incoming=f.cars.find(a=>a.dir<0&&a.m>p.m)
p.reset(incoming.m-(incoming.front+p.model.size[0]*.5-.29),incoming.offset);p.u=21
f.step(dt,dt)
assert(p.hit>.1&&incoming.skid>0&&p.u<21)
for(let j=0;j<770;j++)f.step(dt,dt*j)
assert(!f.cars.includes(incoming))
console.log('Oncoming traffic, deck alignment, density, impact and recovery OK')
