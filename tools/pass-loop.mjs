// Regression checks for saved stage numbers, the shared junction and the
// timed lap. Run with node tools/pass-loop.mjs before packaging.
import {build} from 'esbuild'
import assert from 'node:assert/strict'
const js=await build({stdin:{contents:`
  export {activate,at,offset,locate,stages,groups,loop,wrap} from './src/track.js'
  export {registration,confluence} from './src/passLoop.js'
  export {pavementIndex} from './src/pavement.js'
  export {finishRun} from './src/roadLimits.js'
  export {models} from './src/models.js'
`,resolveDir:process.cwd()},bundle:true,platform:'node',loader:{'.bin':'binary'},write:false})
const mod={}
new Function('module',js.outputFiles[0].text)(mod)
const {activate,at,offset,locate,stages,groups,loop,wrap,registration,confluence}=mod.exports
for(const [id,key] of [[0,'lake'],[6,'ring'],[8,'xiane'],[34,'lake'],[36,'lake'],[86,'jin'],[110,'shang'],[116,'danning'],[124,'hsloop']])
  assert.equal(stages[id].course.key,key)
assert.deepEqual(groups[0],[0,34,36])
assert.equal(stages[36].from,5794)
assert.equal(stages[0].to,confluence)
const finish=id=>stages[id].course.points[stages[id].to/2]
const lake=finish(0),shore=finish(8)
assert(Math.hypot(lake.x+registration[0]-shore.x,lake.z+registration[1]-shore.z,lake.y-shore.y)<.001)
// The 24 m survey tail would put the finish camera across the opposite
// S307 railing. Check even the longest coach at a full tick of overshoot.
const {finishRun,models}=mod.exports
for(const model of models)for(const speed of [0,4,23,64,90]){
  const stage=stages[8],m=stage.to+speed/120
  const car=Object.freeze({stage,m,model,speed})
  const run=finishRun(car)
  assert(run>=0&&run<=Math.min(11,speed*.71))
  assert(m-stage.to+run<=3.051)
  assert(m-stage.to+run+Math.hypot(...model.size.slice(0,2))*.5<=6.101)
  for(const id of [0,9,124]){
    const other=stages[id]
    assert.equal(finishRun({...car,stage:other,m:other.to}),Math.min(11,speed*.71))
  }
}
console.log(models.length,'models, lakeside camera stays within landing, reverse and through stages unchanged')
// A skew side road must not leave a transverse bar or a gap in either
// margin. Test both draw orders, including a banked major road.
for(const flip of [false,true]){
  const net=mod.exports.pavementIndex(),lines=[],gates=new Set()
  const rows=[[],[]]
  for(let m=-12;m<=12;m+=2){
    rows[0].push({m,x:0,z:-m,s:0,c:1,y:0,width:3.6,bank:.028})
    if(m>=0)rows[1].push({m,x:.8*m,z:.6*m,s:.8,c:-.6,y:.1,width:2.8,bank:0})
    gates.add(m);gates.add(m+1)
  }
  if(flip)rows.reverse()
  rows.forEach((row,i)=>net.add(row,i))
  const center=(a,b)=>a.map((n,i)=>(n+b[i])*.5)
  net.margins({quad:(a,b,c,d)=>lines.push([center(a,b),center(c,d)])},null,gates)
  const ends=lines.flat()
  const single=ends.filter(a=>!ends.some(b=>a!==b&&Math.hypot(a[0]-b[0],a[2]-b[2])<1e-5))
  assert.equal(single.length,6,'Only the three free ends may have unpaired edge markings')
  for(const [x,y,z] of single)assert(Number.isFinite(y)&&(Math.abs(z)>11.99||x>7.9))
  for(const [a,b] of lines){
    const [x,,z]=center(a,b)
    assert(Math.abs(x)>=3.46-1e-6&&(x<0||Math.abs(.8*z-.6*x)>=2.66-1e-6))
  }
}
activate(loop)
const [a,b]=loop.tunnel[0]
assert(b-a>2900&&a>loop.peak&&b<loop.length)
for(const stage of stages.filter(s=>s.course===loop)){
  assert.equal(stage.len,12780)
  const {from,to,dir}=stage,start=at(from),end=at(to)
  assert(Math.hypot(start.x-end.x,start.y-end.y,start.z-end.z)<.001)
  assert(Math.abs(wrap(start.yaw-end.yaw))<.001)
  let last=from
  for(let step=0;step<=stage.len;step+=1.5){
    const m=from+dir*step,p=at(m),u=dir*1.25
    const [x,,z]=offset(p,u),q=locate(x,z,last)
    assert(Math.abs(p.bend)<.11&&Math.abs(p.grade)<.11,'spline at '+m)
    assert(Math.abs(q.m-m)<.02&&Math.abs(q.offset-u)<.01,'projection at '+m)
    last=q.m
  }
  console.log('stage',stage.id,'closed lap',stage.len,'m, tunnel',b-a,'m')
}
