import {widthAt,at,stages,wrap,clamp} from '../src/track.js'
import {Car} from '../src/physics.js'
import {plan,guideHint} from '../src/guide.js'
import {models,steering} from '../src/models.js'
function assert(v,msg){if(!v)throw Error(msg)}
for(const s of stages){
  let a=new Car(s),t=0,hit=0,maximum=0,off=0
  a.guide=plan(s,a.model)
  for(let i=0;i<a.guide.line.length;i++){
    assert(Math.abs(a.guide.line[i])<widthAt(i*2,s.course)-1.43&&a.guide.speed[i]>0,'invalid racing line')
  }
  const profile=a.guide
  a.guide={speed:new Float32Array(s.course.n).fill(20)}
  for(let action=0;action<3;action++){
    a.u=20+(action-1)*5
    assert(guideHint(a).action===action,'speed cue mismatch')
  }
  a.guide=profile;a.u=0
  while(t<120*1400&&a.progress<s.len){
    const ahead=Math.max(4,a.speed*.55+1.75)
    const p=at(a.m+s.dir*ahead)
    const angle=wrap(Math.atan2(p.x-a.x,a.z-p.z)-a.yaw)
    const command=Math.atan2(5.22*Math.sin(angle),ahead)
    let target=Math.min(30,s.course.limitAt?.(a.m)??s.course.guideCeiling??Infinity)
    for(let d=0;d<130;d+=3){
      const bend=Math.abs(at(a.m+d*s.dir).bend)
      target=Math.min(target,Math.sqrt(5.3/Math.max(.001,bend)+2*5.3*Math.max(0,d-5)))
    }
    const control={up:a.u<target,down:a.u>target+.46,right:command>a.steer+.0005,left:command<a.steer-.0005}
    const old=a.progress
    a.step(control,1/120)
    assert(Number.isFinite(a.speed)&&Math.abs(a.progress-old)<1,'instability at '+old)
    if(a.hit>.1)hit++
    off=Math.max(off,Math.abs(a.offset))
    maximum=Math.max(maximum,a.speed)
    t++
  }
  console.log('stage',s.id,'time',Math.round(t/120),'peak km/h',Math.round(maximum*3.6),'max lateral',off.toFixed(2),'wall time',hit/120,'pos',a.progress.toFixed(1))
  assert(a.progress>=s.len,'timeout near '+a.m)
}
const drift=hand=>{
  const a=new Car(stages[0])
  for(let i=0;i<300;i++)a.step({up:true},1/120)
  for(let i=0;i<50;i++)a.step({right:true,hand},1/120)
  console.log({hand,u:a.u,v:a.v,slip:Math.atan2(a.v,a.u),yawRate:a.r})
  return Math.abs(a.v)
}
assert(drift(true)>drift(false),'no drift')
let a=new Car(stages[0])
for(let i=0;i<250;i++)a.step({up:true},1/120)
for(let i=0;i<285;i++)a.step({down:true},1/120)
assert(a.u<0,'reverse')
console.log('reverse OK')
for(let model=0;model<models.length;model++){
  const response=steering.map((tune,steering)=>{
    const car=new Car(stages[0],260,0,{model,steering})
    car.u=60/3.6
    for(let i=0;i<12;i++)car.step({right:true},1/120)
    return Number((car.r*180/Math.PI).toFixed(2))
  })
  console.log(models[model].name,'yaw deg/s at 60 km/h after 100ms',response)
  assert(response[0]>response[1]&&response[1]>response[2],'steering response order')
}
