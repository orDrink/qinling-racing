import {build} from 'esbuild'
import assert from 'node:assert/strict'
const {outputFiles}=await build({stdin:{resolveDir:process.cwd()+'/src',contents:`
import {Car} from './physics.js'
import {models} from './models.js'
import {activate,stages,courses,at,widthAt,offset} from './track.js'
import {plan} from './guide.js'
import {applyImpulse,contact,resolvePair} from './contact.js'
import {controls,controllers,drivingKeys} from './drivers.js'
export function test(assert){
  const keys=drivingKeys()
  for(const [one,two,name] of [['KeyW','ArrowUp','up'],['KeyS','ArrowDown','down'],['KeyA','ArrowLeft','left'],['KeyD','ArrowRight','right'],['Space','ShiftRight','hand']]){
    for(const [first,second] of [[one,two],[two,one]]){
      keys.down(first,true);keys.down(second,true);keys.down(first,true)
      assert(keys.seats[0][name]&&keys.seats[1][name])
      keys.release(second)
      assert(keys.seats[first===one?0:1][name]&&!keys.seats[second===one?0:1][name])
      keys.release(first)
      assert(!keys.seats[0][name]&&!keys.seats[1][name])
    }
  }
  keys.down('KeyW',false);keys.down('ArrowUp',false);keys.release('KeyW')
  assert(keys.seats[0].up&&!keys.seats[1].up)
  keys.touch(7,'up');keys.release('ArrowUp')
  assert(keys.seats[0].up);keys.release(7);assert(!keys.seats[0].up)
  keys.down('ArrowUp',true);keys.down('KeyW',true);keys.clear()
  assert(!keys.seats[0].up&&!keys.seats[1].up)
  const fake=index=>({index,id:'standard',mapping:'standard',connected:true,buttons:[],axes:[0]})
  const pads=[fake(0)],events=[],options={pad2:true},label={}
  const poll=controllers(()=>label,options,(...args)=>events.push(args),()=>pads)
  assert.equal(poll(true)[1],pads[0])
  pads.push(fake(1))
  assert.deepEqual(poll(true),[pads[1],pads[0]])
  for(const p of pads)p.buttons[9]={pressed:true}
  poll(true);poll(true)
  assert.deepEqual(events.splice(0),[[9,0]])
  pads.pop();pads[0].buttons[0]={pressed:true}
  assert.deepEqual(poll(true),[null,pads[0]])
  assert.deepEqual(events.splice(0),[['lost']])
  pads[0].buttons[3]={pressed:true}
  poll(true);poll(true)
  assert.deepEqual(events.splice(0),[[3,1]])
  options.pad2=false
  assert.deepEqual(poll(true),[pads[0],null])
  pads.push(fake(1));poll(true);pads[0]=null
  assert.deepEqual(poll(true),[null,pads[1]])
  assert.deepEqual(poll(false),[pads[1],null])
  console.log('Independent keys, overlapping sources, controller seats and pause edges OK')
  const stage=stages[0],a=new Car(stage,1600),b=new Car(stage,1600)
  a.yaw=b.yaw=0;a.z=0;b.z=-4.5;a.u=22;b.u=4
  const impulse=contact(a,b)
  assert(impulse&&impulse[0][1]>0)
  applyImpulse(a,impulse[0]);applyImpulse(b,impulse[1])
  assert(Math.abs(a.u+b.u-26)<1e-6&&a.u<b.u&&Math.abs(a.r)<.0001)
  a.u=17;b.u=2;a.x=b.x+.8
  const angled=contact(a,b)
  assert(Math.abs(angled[0][2])>.01)
  assert.equal(resolvePair(a,b,{}),undefined)
  const roadTest=(speed,steel)=>{
    const a=new Car(stage,1600,widthAt(1600)+.39-models[0].size[0]/2)
    a.surface={railAt:(m,side)=>steel?(1+Math.floor(m/2))*side:0,ground:()=>a.road.y-2}
    a.yaw+=Math.PI/2;a.u=speed;a.step({},1/120)
    return a
  }
  for(const [v,steel] of [[6,true],[28,false]]){
    const a=roadTest(v,steel)
    assert(!a.flight&&a.hit>.1&&a.speed<v)
  }
  const crashed=roadTest(27,true),station=crashed.m
  assert(crashed.flight&&crashed.damage.size===5)
  for(let i=0;i<321&&!crashed.needsReset;i++)crashed.step({up:true},1/120)
  assert(crashed.needsReset&&crashed.m===station&&Math.abs(crashed.flight.roll)>Math.PI)
  crashed.reset(station)
  assert(!crashed.flight&&!crashed.needsReset&&crashed.damage.size===5)
  const pad={buttons:Array.from({length:16},()=>({value:0})),axes:[.55]}
  pad.buttons[7].value=.5175
  const input=controls(pad,{})
  assert(Math.abs(input.axis-.5)<.0001&&Math.abs(input.up-.5)<.0001)
  const c=new Car(stage,1600)
  for(let i=0;i<20;i++)c.step(input,1/120)
  assert(Math.abs(c.throttle-.5)<.001)
  pad.buttons[6].value=.27625
  for(let i=0;i<20;i++)c.step(controls(pad,{}),1/120)
  assert(Math.abs(c.brake-.25)<.001)
  console.log('Impulses, crash, recovery, analog steering, throttle and brake OK')
  let used=0,improved=0,baseline=0,best=0,stations=0
  for(const course of courses){
    activate(course)
    let low=Infinity,high=0
    for(let m=0;m<=course.length;m+=2){
      const w=widthAt(m),p=at(m),l=offset(p,-w),r=offset(p,w)
      assert(Math.abs(Math.hypot(l[0]-r[0],l[2]-r[2])-2*w)<1e-5)
      low=Math.min(low,w*2);high=Math.max(high,w*2);stations++
    }
    console.log(course.key,low.toFixed(2),high.toFixed(2))
  }
  for(const s of stages){
    const line=plan(s,models[0]);if(line.line.some(v=>Math.abs(v)>.12))used++
    assert(line.seconds<=line.baseline&&Number.isFinite(line.seconds))
    if(line.seconds<line.baseline-.001)improved++
    best+=line.seconds;baseline+=line.baseline
    for(let j=0;j<line.line.length;j++)assert(Math.abs(line.line[j])<=widthAt(j*2,s.course)-line.margin+.0001)
  }
  assert(improved>stages.length/2)
  console.log({stations,used,improved,total:stages.length,baseline,best})
}
`},write:false,bundle:true,format:'cjs',loader:{'.bin':'binary'}})
const module={exports:{}}
new Function('module',outputFiles[0].text)(module)
module.exports.test(assert)
