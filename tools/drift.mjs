import {build} from 'esbuild'
import assert from 'node:assert/strict'
const {outputFiles}=await build({stdin:{resolveDir:process.cwd()+'/src',contents:`
export {Car} from './physics.js'
export {stages} from './track.js'
export {models} from './models.js'
`},write:false,bundle:true,format:'cjs',loader:{'.bin':'binary'}})
const module={exports:{}}
new Function('module',outputFiles[0].text)(module)
const {Car,stages,models}=module.exports
const dt=1/120
function drive(c,ticks,keys){
  for(let i=0;i<ticks;i++){
    c.step(keys,dt)
    assert(!c.hit&&!c.flight&&Number.isFinite(c.speed))
  }
}
// Repeat the same entry on nearly straight sections of Shangyang Avenue
// and the Ta'erping gravel stage. Use speed over ground during sideslip.
function entry(id,m,model,weather){
  const c=new Car(stages[id],m,0,{model,weather})
  c.u=15;c.gear=2
  return c
}
for(const [id,m] of [[110,4520],[112,910]])for(const model of models.keys()){
  let previousGain=Infinity
  for(const weather of [0,1,2]){
    const [coast,partial,full]=[0,.5,1].map(up=>{
      const c=entry(id,m,model,weather)
      drive(c,24,{axis:.45,hand:true})
      drive(c,48,{axis:.45,hand:true,up})
      return c.speed
    })
    const label=[id,models[model].name,weather].join(' ')
    assert(coast<15&&partial>coast+.3&&full>partial+.3,label)
    assert(full-coast<previousGain,label)
    previousGain=full-coast
  }
  const stopped=entry(id,m,model,0)
  stopped.u=0
  drive(stopped,60,{hand:true,up:1})
  assert(stopped.speed<.05)
  drive(stopped,60,{hand:true,down:1})
  assert(stopped.speed<.05)
  drive(stopped,90,{down:1})
  assert(stopped.gear===-1&&stopped.u<0)
}
const slip=c=>Math.abs(Math.atan2(c.v,c.u))
const angles=[]
for(const model of [0,10,4]){
  const c=entry(110,4520,model,0)
  c.u=20
  drive(c,30,{axis:.8,hand:true})
  const speed=c.speed
  drive(c,30,{axis:.8,hand:true,up:1})
  drive(c,12,{axis:-.65,hand:true,up:1})
  const angle=slip(c),held=c.speed
  angles.push(angle)
  assert(angle>.09&&held>speed&&c.hand===1)
  drive(c,15,{axis:-.65,up:1})
  assert(c.hand===0&&c.speed>held)
  drive(c,33,{axis:-.65,up:1})
  assert(slip(c)<angle*.3)
  console.log(c.model.name,'entry / powered slide / exit (km/h)',[speed,held,c.speed].map(v=>(v*3.6).toFixed(1)))
  drive(c,24,{hand:true,up:1,down:1})
  assert(c.brake===1&&c.throttle===0&&c.speed<held)
}
assert(angles[0]>angles[1]&&angles[1]>angles[2])
console.log('Drift throttle, grip, steering recovery, parking and pedal priority OK')
