import {clamp} from './track.js'
import {roughHeight} from './rough.js'
import {profiles} from './coachwork.js'
import {models} from './models.js'

// Local wheel coordinates match the mesh pivots. Use the road's transverse
// axis even in reverse, so all cars sample the same two sides of a rut.
const dimensions=new WeakMap()
function layout(model){
  let d=dimensions.get(model)
  if(!d){
    const shape=profiles[models.indexOf(model)]
    const front=shape?model.base*.5-shape.shift*model.scale[2]:model.base*model.front
    const half=shape?model.scale[0]*.971-.112:model.size[1]*.5-.145
    d={front,rear:model.base-front,half}
    dimensions.set(model,d)
  }
  return d
}
export function footprint(out,model,course,m,offset,angle,bend){
  const {front,rear,half}=layout(model)
  const s=Math.sin(angle),c=Math.cos(angle),scale=1/clamp(1-offset*bend,.78,1.25)
  // Left front, left rear, right front, right rear (same order as the hubs).
  const w=out.wheels
  w[0]=roughHeight(course,m+(front*c+half*s)*scale,offset+front*s-half*c)
  w[1]=roughHeight(course,m+(-rear*c+half*s)*scale,offset-rear*s-half*c)
  w[2]=roughHeight(course,m+(front*c-half*s)*scale,offset+front*s+half*c)
  w[3]=roughHeight(course,m+(-rear*c-half*s)*scale,offset-rear*s+half*c)
  const nose=(w[0]+w[2])*.5,tail=(w[1]+w[3])*.5
  out.pitch=(nose-tail)/model.base
  out.roll=(w[2]+w[3]-w[0]-w[1])/(4*half)
  out.lift=nose-front*out.pitch
  return out
}

// Three damped modes of the sprung body. Tyre compression and unloading
// come from individual wheel travel, independently of the camera settings.
export class Suspension {
  constructor(a){
    this.target={wheels:new Float32Array(4),pitch:0,roll:0,lift:0}
    this.wheels=this.target.wheels
    this.model=a.model
    this.omega=a.model.fleet?8.8:11.5
    this.rough=!!a.stage.course.loose
    this.reset(a)
  }
  reset(a){
    if(this.rough)this.sample(a)
    this.vy=this.rx=this.rz=this.drag=this.turn=0
    this.frontLoad=this.rearLoad=1
    this.pitch=this.target.pitch;this.roll=this.target.roll;this.lift=this.target.lift
    this.active=this.rough
  }
  sample(a){
    return footprint(this.target,this.model,a.stage.course,a.m,a.offset,a.yaw-a.road.yaw,a.road.bend)
  }
  impact(du,dv){
    const weight=this.model.fleet?.62:1
    this.rx=clamp(this.rx+du*.082*weight,-.96,.96)
    this.rz=clamp(this.rz+dv*.13*weight,-1.24,1.24)
    this.active=true
  }
  step(a,dt){
    if(!this.active)return
    const q=this.rough?this.sample(a):this.target
    const w=this.omega,k=w*w,d=1.18*w
    if(this.rough){
      const {front,rear,half}=layout(this.model)
      let f=0,r=0,drag=0,turn=0
      for(let i=0;i<4;i++){
        const x=i<2?-half:half,z=i%2?-rear:front
        const extension=q.wheels[i]-(this.lift+this.pitch*z+this.roll*x)
        const rate=this.vy+this.rx*z+this.rz*x
        const load=clamp(1+(k*extension-d*rate)/9.81,.12,1.55)
        if(i%2)r+=load
        else f+=load
        // Dissipation grows quadratically with stroke. A one-sided hollow
        // pulls mildly towards that wheel without injecting forward energy.
        const resistance=Math.min(.72,extension*extension*230)
        drag+=resistance
        turn+=resistance*x
      }
      this.frontLoad=f*.5;this.rearLoad=r*.5
      const moving=Math.min(1,Math.abs(a.u)*.14)
      this.drag=drag*moving
      this.turn=turn*moving*Math.sign(a.u)*.58
    }
    this.vy+=dt*(k*(q.lift-this.lift)-d*this.vy)
    this.rx+=dt*(k*(q.pitch-this.pitch)-d*this.rx)
    this.rz+=dt*(k*(q.roll-this.roll)-d*this.rz)
    this.lift+=this.vy*dt
    this.pitch+=this.rx*dt
    this.roll+=this.rz*dt
    if(!this.rough&&Math.abs(this.rx)+Math.abs(this.rz)+w*(Math.abs(this.pitch)+Math.abs(this.roll))<.001){
      this.pitch=this.roll=this.rx=this.rz=0
      this.active=false
    }
  }
}

export function poseBody(car,a,menu=false){
  const fleet=a.model.fleet,q=!menu&&!a.flight&&a.suspension
  car.body.rotation.z=clamp(a.ay*(fleet?.003:.006*(a.model.size[2]/1.45))+(q?q.roll:0),-.108,.108)
  car.body.rotation.x=clamp(a.ax*(fleet?.0016:.004*(a.model.size[2]/1.45))+(q?q.pitch:0),-.086,.086)
  car.body.position.y=q?q.lift:0
  for(let i=0;i<car.uprights.length;i++){
    const hub=car.uprights[i]
    hub.position.y=car.radius+(q?q.wheels[i]:0)
    hub.rotation.y=hub.position.z<0?-a.steer:0
  }
}

// Instanced traffic has a single pose per vehicle. Only sample visible
// cars or an outgoing snapshot, never every traffic tick. A guest already
// receives the adjusted pose in the existing height, grade and bank fields.
export function trafficPose(a){
  if(!a.stage?.course.loose)return a
  const out=a.ride??={wheels:new Float32Array(4)}
  footprint(out,a.model,a.stage.course,a.m,a.offset,a.yaw-a.road.yaw,a.road.bend)
  out.y=a.y+out.lift
  out.grade=a.grade+out.pitch
  out.bank=a.bank+out.roll
  return out
}
