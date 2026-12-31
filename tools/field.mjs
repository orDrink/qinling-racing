import {build} from 'esbuild'
import assert from 'node:assert/strict'

const {outputFiles}=await build({stdin:{resolveDir:process.cwd()+'/src',contents:`
import {Car} from './physics.js'
import {groups,stages,at} from './track.js'
import {plan} from './guide.js'
import {startField,standings} from './field.js'
import {conditions} from './weather.js'

export function run(assert,all,compare){
  const dt=1/120
  function race(id=0,count=1,skill=2,weather=0,model=0){
    const s=stages[id],p=new Car(s,s.from,0,{weather,model})
    p.guide=plan(s,p.model,p.weather.traction)
    const group=startField([p],count,skill)
    return {p,s,a:group.bots[0],...group}
  }
  function drive(group,seconds,move){
    let contacts=0,passes=0
    for(let i=1;i<=seconds*120;i++){
      move?.(i)
      group.step(dt,i*dt)
      contacts+=Number(group.a.hit>.05)
      passes+=Number(!!group.a.ai.passing)
      if(i%120===0)for(const a of group.bots)assert(Number.isFinite(a.progress+a.speed))
      if(group.bots.every(a=>a.done))break
    }
    return {contacts,passes}
  }
  if(compare){
    // v2.13.2, one expert driving forward in dry weather, no traffic.
    // Compare the actual grid leader: the GT now starts first on wide roads.
    const reference=new Map([[0,365.6],[2,205.5],[4,523.5],[6,137.7],[8,311.1],[10,165.9],[12,265.5],
      [14,360.6],[16,323.5],[18,716.6],[20,500.6],[22,456.6],[24,745.9],[26,535.1],[28,629.2],
      [30,604.7],[32,236.3],[86,409.4],[88,519.6],[90,583.8],[92,368.4],[110,106.6],[112,387.2],
      [114,474.5],[116,319.2]])
    const reductions=[]
    for(const [id] of groups){
      if(!reference.has(id))continue
      const g=race(id,1,3),old=reference.get(id)
      g.p.done=true
      let impacts=0
      drive(g,2400,()=>{
        if(g.a.hit>.025&&!g.wasHit)impacts++
        g.wasHit=g.a.hit>.025
        const key=g.a.ai.key
        if(key.axis!==undefined)assert(Math.abs(key.axis)<=1&&key.up>=0&&key.up<=1&&key.down>=0&&key.down<=1)
      })
      assert(g.a.done&&!g.a.recoveries&&g.a.time<old,'Expert regression on '+id)
      assert(impacts<5,'Repeated impacts on '+id)
      reductions.push(100*(1-Number(g.a.time.toFixed(1))/old))
      console.log(id,g.s.course.name,old,g.a.time.toFixed(1))
    }
    assert.equal(reductions.length,reference.size)
    reductions.sort((a,b)=>a-b)
    assert(reductions[Math.floor(reductions.length/2)]>2)
    console.log('Median time reduction (%)',reductions[Math.floor(reductions.length/2)].toFixed(1))
    return
  }
  const pace=[]
  for(let skill=0;skill<4;skill++){
    const g=race(6,1,skill)
    drive(g,17)
    pace.push(Math.round(g.a.progress))
    if(skill)assert(pace[skill]>pace[skill-1])
    assert.equal(g.a.guide.line,g.p.guide.line)
  }
  console.log('Four difficulty levels, progress in metres',pace)
  // The expert should beat both the previous dry reference and a lower
  // difficulty with the same car and grid slot. Include a narrow lake road.
  for(const [id,reference] of [[6,149.7],[8,385.5]]){
    let previous=Infinity
    for(const level of [2,3]){
      const g=race(id,1,level)
      drive(g,700)
      assert(g.a.done&&g.a.time<previous*.96&&!g.a.recoveries)
      if(level===3)assert(g.a.time<reference*.95)
      previous=g.a.time
    }
  }
  for(const side of [-1,1]){
    const g=race(),{a,p}=g
    a.reset(50,side);a.u=15
    const {contacts,passes}=drive(g,7,i=>{p.reset(84+i*dt*6,side);p.u=6})
    assert(passes>0&&a.progress>p.progress+12&&!contacts,'clean pass on side '+side)
  }
  const narrow=race(8),{p,a}=narrow
  a.reset(160);a.u=9;p.reset(190)
  const hold=drive(narrow,8)
  assert(a.speed<.5&&a.progress<p.progress-4&&!hold.contacts,'stop behind blocked lane')
  p.reset(350)
  drive(narrow,4)
  assert(a.speed>4&&a.progress>190,'move when lane frees up')
  console.log('Overtaking to both sides, yielding and restart OK')
  const impact=race(0,2),[front,rear]=impact.bots
  impact.step(dt,0)
  front.reset(90);rear.reset(84.9);rear.u=24
  drive(impact,.04)
  assert(front.u>6&&rear.u<19,'opponent to opponent impact')
  impact.p.reset(95);impact.p.u=0
  front.u=22
  drive(impact,.04)
  assert(impact.p.u>5&&front.u<20,'opponent to human impact')
  impact.protect(impact.p);impact.p.reset(front.m,front.offset)
  impact.step(dt,.1)
  assert(Math.abs(impact.p.u)<.001,'spawn protection')
  const dynamic=race(7,3,1,3,7)
  dynamic.p.weather=conditions({weather:3},60)
  drive(dynamic,5)
  for(const a of dynamic.bots)assert.equal(a.guide.traction,dynamic.p.weather.traction)
  console.log('Shared contacts, reset protection and grip update OK')
  for(const id of all?stages.map(s=>s.id):[0,7,8,51,86,110,112,114,116]){
    for(const [skill,weather] of all||id>=110?[[3,0],[2,2]]:[[2,id===0?0:2]]){
      const g=race(id,6,skill,weather)
      drive(g,2800)
      for(const a of g.bots)assert(a.done&&a.time>0&&a.recoveries<8,'stuck '+[id,weather,a.name,a.progress,a.recoveries])
      const order=standings(g.cars)
      assert.equal(order.at(-1),g.p)
      assert(order.slice(0,6).every((a,i)=>!i||order[i-1].time<=a.time))
      console.log('Finish',id,g.s.course.key,weather,order.slice(0,6).map(a=>a.time.toFixed(1)).join(' '))
    }
  }
}
`},format:'cjs',write:false,bundle:true,loader:{'.bin':'binary'}})
const m={}
new Function('module',outputFiles[0].text)(m)
m.exports.run(assert,process.argv.includes('--all'),process.argv.includes('--pace'))
