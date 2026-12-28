import {build} from 'esbuild'
import assert from 'node:assert/strict'
const code=(await build({stdin:{contents:`
import {Car,steeringLimit} from './src/physics.js'
import {steering} from './src/models.js'
import {stages,groups,activate,at,offset,wrap,widthAt,clamp} from './src/track.js'
import {snapshot,validFrame} from './src/networkRace.js'
import {lotOverlap,locateCar} from './src/contact.js'
import {sample,encode,decode,pose} from './src/ghost.js'
import {stops,turnout,local,point,insideLot} from './src/turnouts.js'

export function run(assert){
  const dt=1/120
  let merges=0,spaces=0,contacts=0
  const checked=new Set()
  function step(a,key){
    a.step(key,dt)
    assert(!a.flight&&Number.isFinite(a.speed+a.m+a.yaw))
    const h=lotOverlap(a)
    assert(!h||h.depth<.016,'penetration '+JSON.stringify(h))
  }
  function carAt(stage,lot,u,d,yaw,model=0){
    const a=new Car(stage,lot.m,0,{model})
    ;[a.x,a.z]=point(lot,u,d)
    a.yaw=a.trailerYaw=lot.p.yaw+yaw
    locateCar(a)
    return a
  }
  function checkReplay(a){
    const frames=[]
    sample(frames,a,1)
    const g=pose(decode(encode(frames)),.1)
    assert(Math.abs(g.l-a.offset)<.003&&Math.abs(g.station-a.m)<.001)
    const frame=snapshot(a,1,false)
    assert(validFrame(frame,a.stage),'LAN position rejected '+a.m+' '+a.offset)
    frame[1]=Math.sign(a.offset)*72
    assert(!validFrame(frame,a.stage),'invalid lateral pose accepted')
  }
  function merge(stage,lot,model){
    const {m,s}=lot,dir=stage.dir,tag=[stage.course.key,m,dir,model].join(' ')
    const a=new Car(stage,m-58*dir,s*1.32,{model})
    let stopped=false,hit=0,prev,steep=0
    const cruise=model?4.1:5.3,lead=model?5.2:4.2
    for(let i=0;i<7000&&(a.m-m)*dir<56;i++){
      const aim=a.m+dir*lead,q=at(aim)
      const t=clamp((38-Math.abs(aim-m))/30,0,1)
      const [x,,z]=offset(q,s*(1.32+(widthAt(aim)+5.6-1.32)*t*t*(3-2*t)))
      const angle=wrap(Math.atan2(x-a.x,a.z-z)-a.yaw)
      const axis=Math.atan2(2*a.model.base*Math.sin(angle),lead)/steeringLimit(a.model,a.speed,steering[0])
      const v=stopped?cruise:Math.min(cruise,Math.sqrt(Math.max(0,4.3*((m-a.m)*dir-.42))))
      if(!stopped&&a.speed<.24&&Math.abs(m-a.m)<1.6){
        assert(s*a.offset-widthAt(a.m)>3.5,tag+' did not clear the lane')
        const before=a.progress
        checkReplay(a)
        for(let j=0;j<180;j++)step(a,{hand:true})
        assert(Math.abs(a.progress-before)<.12,tag+' rolled away')
        stopped=true
      }
      step(a,{axis:clamp(axis,-1,1),up:clamp((v-a.u)*.95+.08,0,1),down:a.u>v+.15?clamp((a.u-v)*.46,0,1):0})
      hit=Math.max(hit,a.hit)
      const y=a.road.y+a.road.bank*a.offset
      if(prev!=null)steep=Math.max(steep,Math.abs(y-prev))
      prev=y
    }
    assert(stopped&&hit===0&&(a.m-m)*dir>54&&Math.abs(a.offset)<2&&steep<.016,tag+' merge '+[a.m,a.offset,stopped,hit,steep])
    merges++
  }
  function stall(stage,lot,stall){
    const forest=lot.kind==='forest'||lot.kind==='visitor',sign=forest?Math.sign(stall.d):lot.s
    const u=forest?stall.u:-5.1,d=forest?0:stall.d
    const yaw=forest?(sign<0?Math.PI:0):lot.s*Math.PI/2
    const a=carAt(stage,lot,u,d,yaw)
    const depth=forest?Math.abs(stall.d):stall.u-u
    const travelled=()=>{const q=local(lot,a.x,a.z);return forest?q.d*sign:q.u-u}
    assert(!lotOverlap(a),'blocked aisle '+[lot.m,stall.d])
    for(let i=0;i<1500&&travelled()<depth-.42;i++)step(a,{up:a.u<1.55?.39:0})
    for(let i=0;i<160;i++)step(a,{hand:true})
    assert(Math.abs(travelled()-depth)<.61&&a.speed<.06,'stall '+[lot.m,depth,travelled(),a.speed])
    checkReplay(a)
    for(let i=0;i<1500&&travelled()>.25;i++)step(a,{down:a.u> -1.7?.62:.09})
    assert(travelled()<.35,'reverse '+[lot.m,stall.d,travelled()])
    spaces++
  }
  // One continuous manoeuvre with just steering and pedals. Drive from
  // the road into a marked stall, back out along the turn, then rejoin.
  function roundTrip(stage,lot,model){
    const {m,s}=lot,dir=stage.dir,tag=[stage.course.key,m,dir,model].join(' ')
    const a=new Car(stage,m-37*dir,s*(model===7?-.68:1.36),{model})
    const radius=model===7?15:model?12:9.5,base=-lot.centre+(model===7?-.68:1.36)
    const stall=lot.plaza?{u:6,d:0}:lot.stalls.find(v=>Math.abs(v.d)<1.6)
    const d=!model&&stall?stall.d:model===7?2.2*dir:0,goal=!model&&stall?stall.u:-7.8
    const entry=[],exit=[]
    const line=(v,u)=>point(lot,u,v*dir)
    for(let v=-37;v<=d*dir-radius;v+=.2){
      const [x,,z]=offset(at(m+dir*v),s*(model===7?-.68:1.36))
      const [tx,tz]=line(v,base),t=clamp((v+26)/10,0,1)
      entry.push([x+(tx-x)*t,z+(tz-z)*t])
    }
    for(let angle=0;angle<Math.PI/2;angle+=.025)
      entry.push(line(d*dir-radius+radius*Math.sin(angle),base+radius*(1-Math.cos(angle))))
    for(let u=base+radius;u<goal;u+=.18)entry.push(line(d*dir,u))
    entry.push(line(d*dir,goal))
    const back=entry.filter(([x,z])=>local(lot,x,z).d*dir> -20).reverse()
    for(let v=-20;v<46;v+=.2){
      const [x,,z]=offset(at(m+dir*v),s*1.36)
      exit.push([x,z])
    }
    const p=point(lot,-15.4,10)
    assert(!insideLot(lot,...p),tag+' island accepted as parking')
    assert(lotOverlap(carAt(stage,lot,-15,5.45,0))?.type==='island')
    function follow(path,reverse=false){
      const dir=reverse?-1:1
      const dist=i=>Math.hypot(path[i][0]-a.x,path[i][1]-a.z)
      let i=0
      for(let tick=0;tick<6200;tick++){
        while(i<path.length-1&&dist(i+1)<=dist(i))i++
        const left=dist(path.length-1)
        if(left<.37||reverse&&i===path.length-1)break
        let j=i
        while(j<path.length-1&&dist(j)<2.65)j++
        const [x,z]=path[j],angle=wrap(Math.atan2(x-a.x,a.z-z)-a.yaw-(reverse?Math.PI:0))
        const axis=dir*Math.atan2(2*a.model.base*Math.sin(angle),Math.max(1,dist(j)))/steeringLimit(a.model,a.speed,steering[0])
        const target=Math.min(reverse?1.8:2.7,Math.sqrt(left*2.55))
        const drive=clamp((target-dir*a.u)*.81+.065,0,1)
        step(a,{axis:clamp(axis,-1,1),up:reverse?0:drive,down:reverse?Math.max(.05,drive):clamp((a.u-target-.06)*.42,0,1)})
        assert(!a.hit,tag+' contact '+JSON.stringify(local(lot,a.x,a.z)))
      }
      for(let k=0;k<130;k++)step(a,{hand:true})
      assert(dist(path.length-1)<(reverse?1.3:.7)&&a.speed<.06,tag+' missed stop '+[dist(path.length-1),reverse,a.m,a.speed])
    }
    follow(entry);checkReplay(a)
    assert(s*a.offset>widthAt(m)+9,tag+' did not turn')
    if(model===0){
      follow(back,true)
      follow(exit)
      assert(dir*(a.m-m)>42&&Math.abs(a.offset)<widthAt(a.m))
    }
    merges++
  }
  function collide(stage,lot,u,d,yaw,type,model=0){
    const a=carAt(stage,lot,u,d,yaw,model)
    a.u=7
    assert(!lotOverlap(a),'test starts inside '+[lot.m,type])
    let hit=false
    for(let j=0;j<220;j++){
      step(a,{})
      if(a.hit>.08){hit=true;break}
    }
    assert(hit&&a.u<6,'no impulse '+[lot.m,type,a.u])
    const impact=local(lot,a.x,a.z)
    for(let j=0;j<100;j++)step(a,{up:.25})
    const after=local(lot,a.x,a.z)
    assert(Math.hypot(after.u-impact.u,after.d-impact.d)<1.4,'push through '+[lot.m,type])
    contacts++
  }
  for(const [id] of groups){
    const stage=stages[id],key=stage.course.key
    if(checked.has(key))continue
    checked.add(key)
    activate(stage.course)
    for(const [m,s] of stops(key)){
      const lot=turnout(m)
      // Sweep a full sedan body through the shared throat and a forward
      // U-turn. The parking manoeuvre below also exercises reversing.
      if(lot.beds.length){
        const radius=4.24
        const check=(u,d,yaw)=>{
          const a=carAt(stage,lot,u,s*d,Math.atan2(s*Math.cos(yaw),s*Math.sin(yaw)))
          const hit=lotOverlap(a,lot)
          assert(!hit&&insideLot(lot,a.x,a.z),[key,m,u,d,hit?.type,hit?.depth])
        }
        for(let i=0;i<=90;i++){
          const t=Math.PI*i/90
          check(-10.2+radius*Math.sin(t),-radius*Math.cos(t),t)
          if(i<=40){
            check(-10.2-i*.21,-radius,0)
            check(-10.2-i*.21,radius,Math.PI)
          }
        }
      }
      for(const dir of [1,-1])for(const model of [0,8,7])(lot.branch?roundTrip:merge)(stages[dir>0?id:id+1],lot,model)
      for(const bay of lot.stalls)stall(stage,lot,bay)
      const yaw=s*Math.PI/2
      if(lot.plaza){
        for(const c of lot.cars)collide(stage,lot,c.u,0,c.d>0?0:Math.PI,'vehicle')
        collide(stage,lot,10,0,yaw,'curb')
        collide(stage,lot,-8.84,-s*6, s>0?Math.PI:0,'sign')
      }else if(lot.kind==='forest'){
        for(const c of lot.cars)collide(stage,lot,c.u,0,c.d>0?0:Math.PI,'vehicle')
        collide(stage,lot,40-lot.centre+10,0,yaw,'outer curb')
        const obstacle=lot.cars.find(c=>c.d>0&&c.u>40-lot.centre)
        const rig=carAt(stage,lot,obstacle.u,-4,Math.PI,7)
        rig.u=-3.8
        let touched=false
        for(let j=0;j<320;j++){
          step(rig,{down:.78})
          if(rig.hit>.1){touched=true;break}
        }
        assert(touched&&local(lot,rig.x,rig.z).d<1.6,'trailer reversed through parked car')
        contacts++
      }else{
        for(const c of lot.cars)collide(stage,lot,-7,c.d,yaw,'vehicle')
        if(lot.kind==='fuel')collide(stage,lot,-6,4.75,yaw,'pump')
        if(lot.kind==='service'){
          collide(stage,lot,-6,0,yaw,'lounge')
          collide(stage,lot,-6,-6.2,yaw,'charger')
        }
        if(m===1768){
          const c=lot.cars[0]
          const a=carAt(stage,lot,-8,c.d+.83,yaw)
          a.u=24
          let impact=0,spin=0
          for(let j=0;j<60;j++){
            step(a,{})
            impact=Math.max(impact,a.hit);spin=Math.max(spin,Math.abs(a.r))
          }
          assert(impact>.5&&spin>.1&&local(lot,a.x,a.z).u<0,'glancing impact')
          contacts++
        }
        if(lot.kind==='camp')collide(stage,lot,-6,0,yaw,'bikes')
        collide(stage,lot,-8.55,-s*11.67,yaw,'sign')
      }
      console.log(key,m,lot.kind,lot.stalls.length,'free spaces')
    }
  }
  assert.equal(merges,120)
  assert(spaces>=75&&contacts>=68)
  console.log({merges,spaces,contacts})
}
`,resolveDir:process.cwd()},bundle:true,loader:{'.bin':'binary'},platform:'node',format:'cjs',write:false})).outputFiles[0].text
const m={}
new Function('module',code)(m)
m.exports.run(assert)
