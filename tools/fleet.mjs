import {build} from 'esbuild'
import assert from 'node:assert/strict'
const code=(await build({stdin:{contents:`
  export {Car} from './src/physics.js'
  export {stages,wrap} from './src/track.js'
  export {models} from './src/models.js'
  export {plan} from './src/guide.js'
`,resolveDir:process.cwd()},platform:'node',bundle:true,write:false,loader:{'.bin':'binary'}})).outputFiles[0].text
const mod={}
new Function('module',code)(mod)
const {Car,stages,wrap,models,plan}=mod.exports
let cases=0,peak=0
for(const stage of stages){
  for(let model=6;model<models.length;model++){
    const car=new Car(stage,undefined,0,{model,steering:1,quality:0,weather:0,hour:0,season:1})
    const joint=()=>Math.abs(wrap(car.yaw-car.trailerYaw))
    for(let j=0;j<410;j++){
      car.step({up:true,right:j>310},1/120)
      if(car.model.trailer){
        assert(joint()<=.991)
        peak=Math.max(peak,joint())
      }
    }
    assert(car.progress>2&&car.speed>0&&Number.isFinite(car.offset),stage.id+' / '+model)
    car.reset(stage.from+stage.dir*32)
    assert.equal(joint(),0)
    for(let j=0;j<162;j++)car.step({down:true,left:j>65},1/120)
    assert(car.gear===-1&&car.u<0)
    if(stage.id===0){
      const guide=plan(stage,models[model],1)
      assert(guide.speed.every(v=>Number.isFinite(v)&&v<=car.model.top))
    }
    cases++
  }
}
assert(peak>.16)
console.log(cases,'launch, steering, reset and reverse checks, max trailer articulation',Math.round(peak*180/Math.PI),'deg')
