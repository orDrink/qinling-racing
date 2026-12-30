// Car and traffic compatibility checks without a GPU or native host.
import {build} from 'esbuild'
import assert from 'node:assert/strict'
const js=await build({stdin:{contents:`
  import {stages} from './src/track.js'
  import {Car} from './src/physics.js'
  import {readTraffic} from './src/traffic.js'
  import {trafficModel,trafficColor} from './src/trafficModels.js'
  import {models} from './src/models.js'
  globalThis.garage={models,trafficModel,trafficColor,readTraffic,stages,Car}
`,resolveDir:process.cwd()},platform:'node',bundle:true,loader:{'.bin':'binary'},write:false})
new Function(js.outputFiles[0].text)()
const {models,trafficModel,trafficColor,readTraffic,stages,Car}=globalThis.garage
assert.equal(models.length,19)
for(const [id,{swatches,paint}] of models.entries()){
  const colors=new Set(swatches.map(([,c])=>c))
  assert.equal(colors.size,swatches.length)
  assert.equal(paint,swatches[0][1])
  for(let i=0;i<16;i++)assert(colors.has(trafficColor(id,i).getHex()),'Unlisted paint for '+id)
}
const air=(id,i)=>[i+1,id*16+15,23,99,70,100,0,0,870,128,100,10,300]
const indices=[0,1,2,3,4,5,6,8,9,10,11,12,13,14,15,16,17,18,24]
for(const id of indices){
  const f={cars:[]}
  assert(readTraffic([air(id,0)],f))
  const [a]=f.cars
  assert.equal(a.modelIndex,id===24?8:id)
  assert.equal(a.doors,id===24)
  assert.equal(a.variant,15)
}
for(const id of [7,19,20,21,22,23,25])assert(!readTraffic([air(id,0)],{cars:[]}))
const stage=stages.find(s=>s.course.motorway)
function coast(model,offset){
  const car=new Car(stage,6200,offset,{model})
  car.u=20
  car.step({},1/120)
  return car.u
}
for(let model=0;model<models.length;model++){
  if(models[model].fleet)continue
  for(let lod=0;lod<3;lod++){
    const {attributes,count}=trafficModel(model,lod)
    assert(count>0&&count<=(lod===2?1440:960))
    assert(attributes.position.array.every(Number.isFinite))
    const {position:p,normal:n}=attributes
    for(let i=0;i<count;i++){
      if(p.getX(i)!==0||p.getY(i)<.6)continue
      assert(Math.abs(n.getX(i))<1e-5,'Traffic centreline '+model+' at LOD '+lod)
    }
  }
  if(model<10)continue
  const car=new Car(stage,6200,0,{model})
  for(let i=0;i<300;i++)car.step({up:true},1/120)
  const speed=car.speed
  for(let i=0;i<100;i++)car.step({down:true},1/120)
  assert(Number.isFinite(speed)&&speed>3&&car.speed<speed)
  assert(Math.abs(coast(model,0)-coast(model,4.91))<.0005,'Shoulder drag '+model)
  console.log(car.model.name,Math.round(speed*3.6),'km/h after 2.5 s')
}
console.log('All nine models, shoulders, traffic mesh budgets and packet tags OK')
