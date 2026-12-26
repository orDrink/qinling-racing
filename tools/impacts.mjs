import {build} from 'esbuild'
import assert from 'node:assert/strict'

// Compare local motion in a fixed frame before taking a physics step.
// Relative energy excludes the translation of the pair's centre of mass.
const {outputFiles}=await build({stdin:{resolveDir:process.cwd()+'/src',contents:`
export {Car} from './physics.js'
export {models} from './models.js'
export {stages} from './track.js'
export {contact,applyImpulse,barrierHit} from './contact.js'
`},write:false,bundle:true,format:'cjs',loader:{'.bin':'binary'}})
const bundle={exports:{}}
new Function('module',outputFiles[0].text)(bundle)
const {Car,models,stages,contact,applyImpulse,barrierHit}=bundle.exports
const stage=stages[0]
const car=(model=0,x=0,z=0,yaw=0,u=0,v=0)=>{
  const a=new Car(stage,1600,0,{model})
  const {c,s}=a.road
  a.offset=x
  a.road={...a.road,m:a.m,offset:x}
  a.x+=c*x-s*z
  a.z+=s*x+c*z
  a.yaw+=yaw;a.trailerYaw=a.yaw
  a.u=u;a.v=v
  return a
}
const deg=Math.PI/180
const [length,width]=models[0].size
const velocity=a=>[Math.sin(a.yaw)*a.u+Math.cos(a.yaw)*a.v,Math.sin(a.yaw)*a.v-Math.cos(a.yaw)*a.u]
function kinetic(a){
  const {mass,size,trailer}=a.model
  const radius2=(size[0]**2+size[1]**2)/12+(trailer?trailer.base**2*.32:0)
  return .5*mass*(a.u**2+a.v**2+a.r**2*radius2)
}
function state(a,b){
  const [x,z]=velocity(a),[u,v]=velocity(b),m=a.model.mass,n=b.model.mass
  const px=m*x+n*u,pz=m*z+n*v
  return {px,pz,k:kinetic(a)+kinetic(b)-.5*(px*px+pz*pz)/(m+n)}
}
function collide(a,b){
  const before=state(a,b),delta=contact(a,b)
  assert(delta,'missing vehicle contact')
  for(const [i,c] of [a,b].entries()){
    const hit=delta[i]
    assert(hit.every(Number.isFinite)&&Math.hypot(hit[3],hit[4])<=1)
    applyImpulse(c,hit)
    assert(Number.isFinite(c.speed+c.r+c.yaw+c.x+c.z))
  }
  const after=state(a,b)
  assert(Math.hypot(after.px-before.px,after.pz-before.pz)<1e-5,'net linear impulse')
  assert(after.k<=before.k+1e-5,'vehicle impact added energy')
}

const gap=.04-length
// A symmetric head-on crash must dissipate speed without turning either car.
{
  const a=car(0,0,0,0,22),b=car(0,0,gap,Math.PI,22)
  collide(a,b)
  assert(Math.abs(a.r)+Math.abs(b.r)<1e-5)
  assert(Math.max(a.speed,b.speed)<5)
}
// A slight nudge must not trigger a different rebound regime at 1 m/s.
function nudge(speed){
  const a=car(0,0,0,0,6+speed),b=car(0,0,gap,0,6)
  collide(a,b)
  assert(a.u<6+speed&&b.u>6)
  return b.u-a.u
}
assert(Math.abs(nudge(.999)-nudge(1.001))<.04,'abrupt rebound threshold')
for(const u of [0,8]){
  const a=car(),b=car(0,0,gap,0,u)
  const hit=contact(a,b)
  if(hit)for(const impulse of hit)assert(Math.hypot(...impulse.slice(0,3))<1e-5,'impulse without closing motion')
}
// The same plan-view coordinates can also lie on two separate decks.
{
  const a=car(),b=car(0,0,gap)
  b.road={...b.road,y:b.road.y+5}
  assert(!contact(a,b)&&!contact(b,a),'phantom collision at an overpass')
}
// A fast, nearly parallel rub should not send either driver spinning.
{
  const a=car(0,0,0,0,25,.3),b=car(0,width-.02,0,0,17)
  collide(a,b)
  assert(Math.abs(a.u-25)<1&&Math.abs(b.u-17)<1)
  assert(Math.abs(a.r)+Math.abs(b.r)<.8)
}
// With B yawed right, its back-right corner is the first point of contact.
// The two bodies receive opposite moments. Mirror the offset and angle too.
for(const side of [-1,1]){
  const angle=10*deg,reach=(length*Math.cos(angle)+width*Math.sin(angle))/2
  const a=car(0,0,0,0,18),b=car(0,side*.2,.04-length/2-reach,side*angle)
  collide(a,b)
  assert(side*a.r>0&&side*b.r<0,'wrong corner or moment direction')
}
// A tractor rear-ends a small car. Measured in the road frame, the light
// car must gain more speed than the tractor loses.
{
  const rig=car(7,0,0,0,15),b=car(0,0,.04-(models[7].size[0]+length)/2,0,5)
  collide(rig,b)
  assert(rig.u<15&&b.u-5>15-rig.u&&b.u<20)
}
// Low longitudinal speed alone must not return the struck car to the
// kinematic parking model and erase sideways motion in one simulation tick.
{
  const a=car(0,.05-(length+width)/2,0,Math.PI/2,18),b=car()
  collide(a,b)
  const lateral=b.v
  assert(lateral>4)
  b.step({},1/120)
  assert(b.v>lateral*.8,'sideways velocity disappeared after T-bone')
}
for(const side of [-1,1]){
  const angle=side*40*deg,s=Math.sin(angle),c=Math.cos(angle)
  const a=car(0,0,0,angle,25),before=kinetic(a)
  barrierHit(a,2,side,s,c)
  assert(!a.flight&&side*a.r<0&&kinetic(a)<=before)
  const lever=length*.5*c-width*.5*Math.abs(s)
  const into=side*(a.u*s+a.v*c+a.r*lever)
  assert(into<.5,'front corner still driving into a rigid wall')
}
// Steel rails respond to normal impact energy, not the speedometer alone.
for(const [angle,breach] of [[2*deg,false],[Math.PI/2,true]]){
  const a=car(0,0,0,angle,25)
  a.surface={railAt:m=>1+Math.floor(m/2)}
  barrierHit(a,2,1,Math.sin(angle),Math.cos(angle))
  assert.equal(!!a.flight,breach)
  assert.equal(a.damage.size>0,breach)
  if(breach)assert(Math.hypot(a.flight.vx,a.flight.vy,a.flight.vz)<25)
  else assert(a.u>20)
}
console.log('Vehicle impulse, corner contact, T-bone, truck and barrier checks OK')
