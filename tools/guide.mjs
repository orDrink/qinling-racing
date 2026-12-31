import {build} from 'esbuild'
import assert from 'node:assert/strict'
const {outputFiles}=await build({stdin:{resolveDir:process.cwd()+'/src',contents:`
export {Car} from './physics.js'
export {stages,groups} from './track.js'
export {plan,guideHint,guideVisible,makeGuide} from './guide.js'
export {Scene,Color} from 'three'
`},bundle:true,write:false,format:'cjs',loader:{'.bin':'binary'}})
const mod={}
new Function('module',outputFiles[0].text)(mod)
const {Car,stages,groups,plan,guideHint,guideVisible,makeGuide,Scene,Color}=mod.exports
const rgb=[0x088fff,0x42edac,0xff3121].map(c=>new Color(c))
function sample(id,m,kmh,offset=0){
  const a=new Car(stages[id],m,offset,{guide:true})
  a.guide=plan(a.stage,a.model)
  a.u=kmh/3.6
  return a
}
function checkArrows(a){
  const scene=new Scene(),draw=makeGuide(scene)
  draw(a,true)
  const {action}=guideHint(a)
  for(const {geometry} of scene.children){
    assert(geometry.drawRange.count>0)
    const color=new Color().fromBufferAttribute(geometry.attributes.color,0)
    for(const c of ['r','g','b'])assert(Math.abs(color[c]-rgb[action][c])<1e-5)
  }
}
// Previously, leaving the preferred lane turned the HUD red on both of
// these straights while the arrow at the player's wheels stayed green.
for(const [id,m,kmh] of [[18,4402,98.6],[110,236,162],[24,84,120]]){
  const a=sample(id,m,kmh,1.45)
  assert.equal(guideHint(a).action,0)
  checkArrows(a)
  a.offset=-1.45
  assert.equal(guideHint(a).action,0)
  assert(guideVisible(a))
  assert(!guideVisible(a,true))
  a.gear=-1
  assert(!guideVisible(a))
  a.gear=1;a.yaw+=Math.PI
  assert(!guideVisible(a))
}
const exit=sample(18,308,99)
assert(exit.speed>exit.guide.speed[154]+1.3)
assert.equal(guideHint(exit).action,0)
checkArrows(exit)
// Walk toward the same turn in each weather preset at a constant 100 km/h.
// Braking should start earlier with less grip, including in reverse.
for(const [id,from,to] of [[0,2210,2330],[1,10000,9870]]){
  const a=sample(id,from,100),d=a.stage.dir
  const onset=[1,.765,.56].map(mu=>{
    a.guide=plan(a.stage,a.model,mu,a.guide)
    for(let m=from;(to-m)*d>=0;m+=2*d){
      a.m=m;a.offset=a.guide.line[m/2]
      if(guideHint(a).action===2){
        checkArrows(a)
        return m
      }
    }
    assert.fail('missing braking cue '+id+' '+mu)
  })
  assert((onset[0]-onset[1])*d>0&&(onset[1]-onset[2])*d>0)
  console.log('Dry, rain, snow brake markers at 100 km/h, stage',id,onset)
}
// A dry GT can carry 120 km/h here even with a reaction allowance.
// Exclude stations with a bend or braking zone within the next 160 m.
let samples=0
for(const [id] of [...groups,[stages.find(s=>s.course.circuit).id]]){
  const a=sample(id,stages[id].from,120)
  const {stage:s}=a
  for(let i=s.from/2+30;i<s.to/2-85;i+=2){
    let straight=true
    for(let j=i-3;j<i+80;j++)if(Math.abs(s.course.points[j].bend)>.0028){straight=false;break}
    if(!straight)continue
    a.m=i*2
    assert.notEqual(guideHint(a).action,2,'straight braking '+id+' at '+a.m)
    samples++
  }
}
assert(samples>15000)
console.log(samples,'dry straight and gentle bend samples OK')
