import {build} from 'esbuild'
import assert from 'node:assert/strict'
const code=(await build({stdin:{contents:`
export {Car} from './src/physics.js'
export {at,stages,widthAt,offset,wrap} from './src/track.js'
export {busStops,bayWidth} from './src/bus.js'`,resolveDir:process.cwd()},platform:'node',bundle:true,write:false,loader:{'.bin':'binary'}})).outputFiles[0].text
const mod={}
new Function('module',code)(mod)
const {Car,stages,at,widthAt,offset,wrap,busStops,bayWidth}=mod.exports
let count=0
for(const [id,stage] of stages.entries()){
  if(![0,1,4,5,16,17,24,25,90,91].includes(id))continue
  for(const [station,s,name] of busStops(stage.course.key)){
    if(s!==stage.dir)continue
    const start=station-s*65
    const bus=new Car(stage,start,s*1.64,{model:8,steering:1})
    let stopped=false,hit=0
    for(let i=0;i<5000&&(bus.m-station)*s<60;i++){
      const lead=5.1,m=bus.m+s*lead,dist=(station-bus.m)*s
      const p=at(m),w=bayWidth(m+Math.sign(m-station)*5,s,stage.course.key)
      const [x,,z]=offset(p,s*(1.64+w*(1+(widthAt(m)-3.4)/4.18)))
      const angle=wrap(Math.atan2(x-bus.x,bus.z-z)-bus.yaw)
      const command=Math.atan2(bus.model.base*2*Math.sin(angle),lead)
      const speed=stopped?6:Math.min(6,Math.sqrt(Math.max(0,5.5*(dist-.5))))
      bus.step({up:bus.u<speed,down:bus.u>speed+.11,right:command>bus.steer+.001,left:command<bus.steer-.001},1/120)
      if(!stopped&&Math.abs(dist)<1&&bus.speed<.22){
        assert(s*bus.offset-widthAt(bus.m)>1.22,name+' did not clear through lane')
        stopped=true
      }
      hit=Math.max(hit,bus.hit)
    }
    console.log(name,stage.id,stopped,hit,bus.m.toFixed(1))
    assert(stopped&&hit===0&&s*(bus.m-station)>58&&Math.abs(bus.offset)<2.1,name)
    count++
  }
}
assert(count>=6)
