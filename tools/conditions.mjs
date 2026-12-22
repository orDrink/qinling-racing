import {build} from 'esbuild'
import assert from 'node:assert/strict'
const bundle=await build({stdin:{resolveDir:process.cwd(),contents:`
import {stages,at} from './src/track.js'
import {Car} from './src/physics.js'
import {plan} from './src/guide.js'
import {conditions} from './src/weather.js'
import {sample,encode,decode,pose} from './src/ghost.js'
export function test(assert){
  const d=[]
  for(let weather=0;weather<3;weather++){
    const car=new Car(stages[0],90,0,{weather})
    car.u=22.2222
    for(let i=0;i<2000&&car.speed>.1;i++)car.step({down:true},1/120)
    d.push(car.m-90)
  }
  console.log('80 km/h simulated braking, dry/rain/snow (m)',d.map(m=>m.toFixed(1)))
  assert(d[0]<d[1]&&d[1]<d[2])
  const opt={weather:3,hour:3,season:3}
  assert(conditions(opt,60).snow===1&&conditions(opt,360).daylight===0&&conditions(opt,720).daylight===1)
  for(const stage of stages){
    const a=new Car(stage),frames=[]
    const dry=plan(stage,a.model)
    const snow=plan(stage,a.model,.56,dry)
    assert(snow.speed.every((v,i)=>Number.isFinite(v)&&v>0&&v<=dry.speed[i]+.01))
    const station=stage.from+stage.dir*300
    a.reset(station,-.428);sample(frames,a,0)
    a.reset(station+stage.dir*4,.428);sample(frames,a,1/6)
    const g=pose(decode(encode(frames)),1/12),p=at(station+stage.dir*2)
    assert(Math.hypot(p.x-g.road.x,p.z-g.road.z)<.01&&Math.abs(g.l)<.001)
  }
  console.log('Dynamic weather, speed profiles and ghost interpolation OK')
}
`},bundle:true,loader:{'.bin':'binary'},platform:'node',write:false,format:'cjs'})
const out={}
new Function('module','exports',bundle.outputFiles[0].text)(out,out)
out.exports.test(assert)
