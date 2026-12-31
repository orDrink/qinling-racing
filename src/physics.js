import {cycleRoom} from './cycleways.js'
import {roadLimit,reverseLimit} from './roadLimits.js'
import {accessAt,pavement} from './turnouts.js'
import {barrierHit,fly,locateCar,contactLot} from './contact.js'
import {bayWidth} from './bus.js'
import {conditions} from './weather.js'
import {dividedEdge,surfaceGrip,driveLimit,looseResistance,onLoose,widthAt,at,locate,clamp,mix,wrap,activate} from './track.js'
import {models,steering} from './models.js'
import {Suspension} from './suspension.js'

// Single-track model. Local forward and right velocities in m/s, yaw clockwise
// from grid north. The front and rear axles saturate independently.
const g=9.81
const approach=(v,target,speed)=>v+clamp(target-v,-speed,speed)
export function steeringLimit(spec,speed,tune){
  const raw=clamp(Math.atan(31/(speed*speed+48))+.018,.052,.55)
  return Math.min(.58,raw*spec.steer*spec.base/2.61*(1+(tune.turn-1)*clamp(1.45-speed/43,.32,1)))
}
export class Car {
  constructor(stage,m=stage.from,lateral=0,settings={}){
    activate(stage.course)
    this.settings=settings;this.damage=new Set();this.recoveries=0
    this.weather=conditions(settings);this.time=0
    this.model=models[settings.model||0]
    this.stage=stage
    this.reset(m,lateral)
  }
  reset(m,lateral=0){
    this.flight=null;this.needsReset=false
    const road=pavement(at(m),m,lateral)
    this.trailerYaw=road.yaw+(this.stage.dir<0?Math.PI:0)
    Object.assign(this,{x:road.x+road.c*lateral,z:road.z+road.s*lateral,m,road,offset:lateral,
      yaw:road.yaw+(this.stage.dir<0?Math.PI:0),u:0,v:0,r:0,steer:0,throttle:0,brake:0,hand:0,
      ax:0,ay:0,gear:1,rpm:930,slide:0,hit:0,wheelSpin:0,shift:0,reverseWait:0})
    if(this.suspension)this.suspension.reset(this)
    else this.suspension=new Suspension(this)
  }
  get speed(){return Math.hypot(this.u,this.v)}
  get progress(){return (this.m-this.stage.from)*this.stage.dir}
  step(key,dt){
    if(this.flight)return fly(this,dt)
    const spec=this.model, tune=steering[this.settings.steering||0]
    const mass=spec.mass,wheelbase=spec.base,front=spec.front*wheelbase,rear=wheelbase-front
    const scale=mass/1320,inertia=2030*scale*(wheelbase/2.61)**2
    const speed=Math.abs(this.u),forward=this.u>=0?1:-1
    const delta=wrap(this.yaw-this.road.yaw)
    const slope=this.road.grade*Math.cos(delta)+this.road.bank*Math.sin(delta)
    const halfWidth=this.stage.course.motorway?dividedEdge(this.stage.course,Math.sign(this.offset)):widthAt(this.m)+cycleRoom(this.m,Math.sign(this.offset),this.stage)+bayWidth(this.m,Math.sign(this.offset),this.stage.course.key),traction=surfaceGrip(this.stage.course,this.weather.traction,this.m)
    const verge=Math.abs(this.offset)-halfWidth+spec.size[1]/2
    const gravel=verge<=0||accessAt(this.m,Math.sign(this.offset))?0:Math.min(verge*2,1)
    const gas=clamp(Number(key.up||0),0,1),pedal=clamp(Number(key.down||0),0,1)
    if(pedal&&this.u<.25) this.reverseWait+=dt
    else this.reverseWait=0
    const reverse=pedal&&this.reverseWait>.23&&!gas
    const brake=reverse?0:Math.max(pedal,this.u<-.3?gas:0)
    this.throttle=approach(this.throttle,brake?0:reverse?pedal:gas,dt*6)
    this.brake=approach(this.brake,brake,dt*10)
    // The drift control pulls the rear brake on entry. Picking up the
    // throttle releases it faster than coasting out of the slide.
    const pickup=this.u>1&&!brake&&!reverse?this.throttle:0
    this.hand=approach(this.hand,key.hand?1:0,dt*(key.hand?13:3.3+5*pickup))
    const input=key.axis??(Number(!!key.right)-Number(!!key.left))
    const limit=steeringLimit(spec,speed,tune)
    const phase=input&&this.steer*input>=0?tune.time:tune.return
    this.steer=approach(this.steer,input*limit,dt*limit/phase)
    const slip=Math.atan2(this.v,Math.max(speed,3))
    const assist=clamp((speed-4)/6,0,1)
    // Blend rear braking into driven slip as power comes back. Keep the
    // parking brake at walking speed and in reverse. A driven rear axle
    // sustains the slide, while front drive pulls the nose straight.
    const drift=this.hand*clamp((speed-1)/6,0,1)
    const split=spec.split??(spec.fwd?1:0)
    const powered=drift*pickup*(1-this.brake)
    const rearBrake=this.hand-powered
    const lock=drift-powered*(.16+.45*split)
    const angle=this.steer+slip*assist*(.37+.21*lock)
    const load=clamp(-this.ax*.5/(wheelbase*g),-.115,.16)
    const mu=(spec.grip-.34*gravel)*traction
    const springs=this.suspension
    const ff=mass*g*(rear/wheelbase+load)*mu*(1-.13*this.brake)*(1-.13*split*this.throttle)*springs.frontLoad
    const fr=mass*g*(front/wheelbase-load)*mu*(1-.80*lock)*(1-.09*this.brake)*(1-(1-split)*.055*this.throttle*lock)*springs.rearLoad
    const denom=Math.max(3.8,speed)
    const fyFront=ff*Math.tanh((forward*angle-Math.atan((this.v+this.r*front)/denom))*84000*scale/ff)
    const fyRear=fr*Math.tanh(-Math.atan((this.v-this.r*rear)/denom)*92000*scale*(1-.7*lock)/fr)
    // A car hit broadside may have zero forward speed but still be sliding.
    // Blend back to parking kinematics only once the tyres have arrested
    // the sideways motion, including the motion at the two axles.
    const sideSlip=Math.max(Math.abs(this.v-this.r*rear),Math.abs(this.v+this.r*front-this.u*Math.tan(angle)))
    const low=Math.max(clamp((speed-1.3)/3.5,0,1),clamp((sideSlip-.09)/.46,0,1))
    let yawAccel=(front*fyFront*Math.cos(angle)-rear*fyRear)/inertia+springs.turn
    yawAccel-=this.r*(tune.damping+Math.max(0,Math.abs(slip)-.16)*14)
    yawAccel+=slip*assist*(4.5+12*Math.max(0,Math.abs(slip)-.17))
    this.r=mix(this.u*Math.tan(angle)/wheelbase,this.r+yawAccel*dt,low)
    this.r=clamp(this.r,-1.8,1.8)
    const lat=(fyFront*Math.cos(angle)+fyRear)/mass
    const crossSlope=this.road.bank*Math.cos(delta)-this.road.grade*Math.sin(delta)
    this.v=mix(this.r*rear,this.v+(lat-this.r*this.u-g*crossSlope)*dt,low)
    const ratios=spec.ratios??[0,455,310,218,165,132,110]
    if(reverse||this.u<-.3)this.gear=-1
    else if(this.gear<1)this.gear=1
    if(!spec.ev&&this.gear>0&&this.shift<=0){
      if(speed*ratios[this.gear]>7110&&this.gear<ratios.length-1){this.gear++;this.shift=.125}
      else if(this.gear>1&&speed*ratios[this.gear]<3860){this.gear--;this.shift=.08}
    }
    this.shift=Math.max(0,this.shift-dt)
    const rev=spec.ev?speed*7800/spec.top:speed*(ratios[this.gear]||600)+lock*this.throttle*1100
    this.rpm=mix(this.rpm,clamp(rev,spec.ev?0:930+this.throttle*1100,7700),dt*14)
    const drive=reverse? -3.6*clamp((9-speed)*.65,0,1):
      Math.min(spec.accel,spec.power/Math.max(speed,1))*(this.shift?.35:1)*clamp((spec.top-speed)/2,0,1)
    const transfer=Math.min(1,split*springs.frontLoad+(1-split)*springs.rearLoad)
    const delivery=1-.75*rearBrake-.25*powered*(1-split)
    const force=driveLimit(this.stage.course,spec,traction,drive,this.m)*this.throttle*delivery*(1-.26*gravel)*transfer-g*slope
    const drag=(onLoose(this.stage.course,this.m)?looseResistance:.13)+.00052*speed*speed+gravel*1.4+(1-this.throttle)*speed*(spec.regen??(spec.ev?.041:.022))
    const loss=drag+springs.drag+(this.brake*spec.brake+rearBrake*4.4)*traction*Math.min(1,(springs.frontLoad+springs.rearLoad)*.5)+Math.abs(fyFront*Math.sin(angle))/mass
    let u=approach(this.u+(force+this.r*this.v)*dt,0,loss*dt)
    if(!key.up&&!reverse&&speed<.18)u=0
    this.ax=mix(this.ax,clamp((u-this.u)/dt,-12,8),dt*10)
    this.ay=mix(this.ay,lat,dt*12)
    this.u=u
    this.yaw+=this.r*dt
    const s=Math.sin(this.yaw),c=Math.cos(this.yaw)
    this.x+=(s*u+c*this.v)*dt
    this.z+=(-c*u+s*this.v)*dt
    this.wheelSpin+=u*dt/.327
    this.hit=Math.max(0,this.hit-3*dt)
    this.slide=clamp((Math.abs(slip)-.082)*4+lock*.77+Math.abs(this.r)*.09,0,1)*low
    locateCar(this)
    const road=this.road
    const a=wrap(this.yaw-road.yaw),sa=Math.sin(a),ca=Math.cos(a)
    // The tunnel kerbs and the divided road's median sit inside the painted edge.
    const ring=this.stage.course.key==='ring'
    const barrier=roadLimit(this.stage,road.m,Math.sign(road.offset))
    const edge=Math.max(0,barrier-(spec.size[1]*.5*Math.abs(ca)+spec.size[0]*.5*Math.abs(sa)))
    if(Math.abs(road.offset)>edge&&!accessAt(road.m,Math.sign(road.offset))){
      barrierHit(this,edge,Math.sign(road.offset),sa,ca)
      if(this.flight)return
    }
    if(spec.trailer){
      // The fifth wheel is behind the tractor centre. Resolve its velocity
      // across the trailer axle, including reverse and low-speed manoeuvres.
      const {pin,base}=spec.trailer,angle=wrap(this.yaw-this.trailerYaw)
      const across=this.u*Math.sin(angle)+(this.v-this.r*pin)*Math.cos(angle)
      this.trailerYaw+=across*dt/base
      const dir=this.stage.dir,q=locate(this.x-pin*s-base*Math.sin(this.trailerYaw),
        this.z+pin*c+base*Math.cos(this.trailerYaw),this.m-(pin+base)*Math.sign(ca))
      const clearance=dividedEdge(this.stage.course,Math.sign(q.offset))??(ring&&(q.m>4496&&q.m<5032||q.offset*dir<0)?3.7:widthAt(q.m)+cycleRoom(q.m,Math.sign(q.offset),this.stage)+Math.max(.2,bayWidth(q.m,Math.sign(q.offset),this.stage.course.key)))
      const margin=clearance-spec.size[1]*.5
      const contact=accessAt(q.m,Math.sign(q.offset))?0:q.offset-clamp(q.offset,-margin,margin)
      if(contact){
        this.trailerYaw+=clamp(contact*dir/base,-dt*1.4,dt*1.4)
        this.u*=Math.max(.95,1-dt*Math.min(3,Math.abs(contact)))
      }
      this.trailerYaw=this.yaw-clamp(wrap(this.yaw-this.trailerYaw),-.99,.99)
    }
    contactLot(this)
    springs.step(this,dt)
    if(this.progress < -reverseLimit){
      this.reset(this.stage.from-(reverseLimit-.1)*this.stage.dir,this.offset)
    }
  }
}
