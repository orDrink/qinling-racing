import {createView} from '../src/view.js'
import {Car} from '../src/physics.js'
import {stages} from '../src/track.js'
import {conditions} from '../src/weather.js'
import {plan} from '../src/guide.js'
const options={quality:location.search.includes("lite")?0:1}
const renderer=createView(document.querySelector('canvas'),options)
window.shot=(m,dir=1,menu=true,lateral=1,stage=0,season=2,model=0,kph=0,weather=0,hour=0,time=0)=>{
  Object.assign(options,{season,model,guide:true,weather,hour})
  const a=new Car(stages[stage+(dir<0?1:0)],m,lateral,options)
  a.weather=conditions(options,time)
  a.u=kph/3.6
  a.guide=plan(a.stage,a.model,a.weather.traction)
  renderer.draw(a,.016,menu)
  window.advance=()=>{renderer.draw(a,.016,menu);return renderer.stats()}
}
