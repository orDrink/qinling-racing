import {build} from 'esbuild'
import assert from 'node:assert/strict'
const bundle=await build({stdin:{resolveDir:process.cwd(),contents:`
import {stages,at} from './src/track.js'
import {Car} from './src/physics.js'
import {plan} from './src/guide.js'
import {conditions} from './src/weather.js'
import {tunnels,tunnelDepth,exposure} from './src/tunnels.js'
import {sample,encode,decode,pose,referenceClock} from './src/ghost.js'
import {groundSampler} from './src/ground.js'
import {elevation} from './src/selector.js'
export function test(assert){
  for(const [id,count] of [[0,0],[26,2],[27,2],[6,1],[7,1]]){
    const bores=tunnels(stages[id].course)
    assert.equal(bores.length,count)
    for(const [a,b] of bores){
      assert(tunnelDepth(bores,(a+b)/2)>0)
      for(const [m,dir] of [[a,1],[b,-1]]){
        const mask=exposure({count:7,getY:i=>(m+dir*(i*2-2))/10},bores)
        assert.equal(mask[0],255)
        assert.equal(mask[6],0)
        assert(mask.slice(1).every((v,i)=>v<mask[i]))
      }
    }
  }
  const ground=groundSampler({index:{array:[0,1,2, 3,4,5]},attributes:{position:{array:[
    -4,1,-4, 4,5,-4, -4,9,4, 80,0,0, 880,80,0, 80,0,800
  ]}}})
  assert.equal(ground(-2,-2),4)
  assert.equal(ground(480,200),40)
  assert.equal(ground(40,0),undefined)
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
    const outward=elevation(stage),inward=elevation(stages[stage.id^1])
    assert(Math.abs(outward.ascent-inward.descent)<1e-5)
    assert.equal(outward.heights[0],inward.heights.at(-1))
    const checkpoints=[]
    for(const m of [0,2,4,3,4,6,stage.len-1]){
      const station=Math.round((stage.from+m*stage.dir)*1000)
      checkpoints.push(station>>>16,station&65535,0,0)
    }
    const reference=referenceClock(new Int16Array(checkpoints),stage,1.15)
    assert(Math.abs(reference(3)-.25)<1e-6)
    assert(Math.abs(reference(5)-.75)<1e-6)
    assert.equal(reference(stage.len),1.15)
    assert.equal(referenceClock(new Int16Array(4),stages[0],600),undefined)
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
