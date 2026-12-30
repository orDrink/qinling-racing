import {createView} from '../src/view.js'
import {Car} from '../src/physics.js'
import {stages} from '../src/track.js'
import {conditions} from '../src/weather.js'
import {plan} from '../src/guide.js'
import {trafficFlow} from '../src/traffic.js'
const options={quality:location.search.includes("lite")?0:Math.max(1,Math.min(3,Number(new URLSearchParams(location.search).get("level"))||1))}
const renderer=createView(document.querySelector('canvas'),options,location.search.includes('mobile'))
window.shot=(m,dir=1,menu=true,lateral=1,stage=0,season=2,model=0,kph=0,weather=0,hour=0,time=0,camera=0)=>{
  Object.assign(options,{season,model,camera,guide:!location.search.includes('cover'),weather,hour})
  const a=new Car(stages[stage+(dir<0?1:0)],m,lateral,options)
  a.weather=conditions(options,time)
  a.u=kph/3.6
  a.guide=plan(a.stage,a.model,a.weather.traction)
  if(location.search.includes('split')){
    const b=new Car(a.stage,m+18,0,{...options,model:7})
    b.weather=a.weather;b.guide=a.guide
    a.other=b;b.other=a
  }
  renderer.draw(a,.016,menu)
  window.startTraffic=(density=2,time=0)=>{
    if(!a.streetNetwork)for(const step of renderer.prepare(a)){}
    const f=a.traffic=trafficFlow(a.stage,density,a.other?[a,a.other]:[a],a.streetNetwork)
    if(a.other)a.other.traffic=f
    for(let i=0;i<time*120;i++)f.step(1/120,i/120)
    renderer.draw(a,.016,menu)
    return {count:f.cars.length,turns:f.cars.filter(b=>b.turning).length,waiting:f.cars.filter(b=>b.u<.1).length}
  }
  window.advance=(ticks=0,key={up:true},dt=.016)=>{
    for(let i=0;i<ticks;i++){
      a.step(key,1/120)
      if(a.traffic)a.traffic.step(1/120,a.traffic.time+1/120)
    }
    renderer.draw(a,dt,menu)
    return renderer.stats()
  }
}
