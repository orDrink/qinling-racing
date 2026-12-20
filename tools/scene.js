import {createView} from '../src/view.js'
import {Car} from '../src/physics.js'
import {stages} from '../src/track.js'
import {plan} from '../src/guide.js'
const options={quality:1}
const renderer=createView(document.querySelector('canvas'),options)
window.shot=(m,dir=1,menu=true,lateral=1,stage=0,season=2,model=0,kph=0)=>{
  Object.assign(options,{season,model,guide:true})
  const a=new Car(stages[stage+(dir<0?1:0)],m,lateral,options)
  a.u=kph/3.6
  a.guide=plan(a.stage,a.model)
  renderer.draw(a,.016,menu)
}
