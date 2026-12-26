import {build} from 'esbuild'
import assert from 'node:assert/strict'

const {outputFiles}=await build({stdin:{resolveDir:process.cwd()+'/src',contents:`
import {Car} from './physics.js'
import {stages} from './track.js'
import {plan} from './guide.js'
import {contact} from './contact.js'
import {roomGrid,receivePose,applyContact,authority,validFrame,snapshot} from './networkRace.js'
export function test(assert){
  const roster=[0,1,2,3].map(id=>({id,model:7}))
  for(const stage of stages){
    const grid=roomGrid(stage,roster,6)
    const all=grid.humans.concat(grid.bots)
    assert.equal(new Set(all.map(p=>p.id)).size,10)
    const cars=all.map(p=>new Car(stage,p.m,p.lateral,{model:p.model}))
    for(const [i,a] of cars.entries())for(const b of cars.slice(0,i))assert(!contact(a,b),'grid '+stage.id)
  }
  console.log(stages.length,'directions, four semi-trailers and six AI, no starting overlaps')
  for(const stage of [stages[0],stages[7]]){
    const grid=roomGrid(stage,roster.map(p=>({...p,model:0})),6)
    const [host,guest,other,late]=grid.humans
    const human=p=>new Car(stage,p.m,p.lateral,{model:p.model})
    const a=human(host),b=human(guest)
    a.guide=plan(stage,a.model,1)
    const rails=[]
    const server=authority(a,grid,2,key=>rails.push(key))
    const {bots}=server.field
    const dt=1/120
    for(const p of grid.humans)receivePose(p,snapshot(human(p),0,false),0)
    const at=pos=>stage.from+stage.dir*pos
    a.reset(at(110));b.reset(at(104));b.u=21
    const incoming=snapshot(b,0,false)
    server.ingest(guest,incoming,0,0)
    server.step(.095,.095,95,false)
    server.collect(95)
    assert(guest.impact&&a.u>4,'human contact')
    const ack=applyContact(b,guest.impact,0),slowed=b.u
    assert(slowed<17&&ack===1)
    applyContact(b,guest.impact,ack)
    assert.equal(b.u,slowed,'duplicate impact')
    server.ingest(guest,incoming,0,103)
    assert(guest.body.u<17,'stale pose overrode impact')
    const rev=b.recoveries
    b.reset(at(180));b.recoveries++
    applyContact(b,{...guest.impact,seq:2},ack)
    assert.equal(b.u,0,'stale recovery impact')
    server.ingest(guest,snapshot(b,0,false),ack,116)
    assert.equal(guest.body.recoveries,rev+1)
    guest.impact=null
    const bot=bots[0];bot.reset(at(172));bot.u=24
    for(let i=0;i<25;i++)server.step(dt,.116+(i+1)*dt,116+i*dt*1000,false)
    server.collect(325)
    assert(guest.impact&&bot.u<20,'AI hits guest')
    const ack2=applyContact(b,guest.impact,ack)
    assert(ack2===2&&b.u>4)
    // A finished host still advances bots and a disconnected driver cannot block them.
    other.left=true
    const old=bots[1].progress
    bots[2].breach=97
    server.step(.2,.69,690,true)
    server.collect(690)
    assert(other.body.done&&late.body.done&&bots[1].progress>old)
    assert.deepEqual(rails,[97])
    const list=grid.humans.concat(grid.bots).map(p=>[p.id,p.frame])
    for(const [,f] of list)assert(validFrame(f,stage))
    assert(!validFrame([...incoming.slice(0,18),NaN],stage))
    const bytes=JSON.stringify({t:'cars',list,impact:guest.impact,seq:9911}).length
    assert(bytes<3000)
    bots[3].reset(stage.to-stage.dir*.1);bots[3].u=20
    server.step(.025,.715,715,true);server.collect(715)
    assert(grid.bots[3].done&&grid.bots[3].frame[4]>0)
    console.log('Stage',stage.id,'host/guest + AI/guest impulses, ACK, recovery, disconnect, rail and finish OK, packet bytes',bytes)
  }
}
`},format:'cjs',write:false,bundle:true,loader:{'.bin':'binary'}})
const m={}
new Function('module',outputFiles[0].text)(m)
m.exports.test(assert)
