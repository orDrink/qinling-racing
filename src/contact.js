import {pavement,turnout} from './turnouts.js'
import {clamp,at,offset,locate,wrap,widthAt} from './track.js'
import {models} from './models.js'

// SI units. The ground plane is X/Z. Positive yaw turns the nose to the right.
// The trailer is coupled at the pin. Include its contribution to yaw
// inertia so a light car clipping the tail cannot spin the whole truck.
const inertia=m=>m.mass*((m.size[0]**2+m.size[1]**2)/12+(m.trailer?m.trailer.base**2*.32:0))
const dot=(a,b)=>a.x*b.x+a.z*b.z
const cross=(a,b)=>a.x*b.z-a.z*b.x
function axes(a){
  const x=Math.sin(a.yaw),z=-Math.cos(a.yaw)
  return [{x,z},{x:-z,z:x}]
}
function velocity(a){
  const [f,s]=axes(a)
  return {x:f.x*a.u+s.x*a.v,z:f.z*a.u+s.z*a.v}
}
function pieces(a){
  const {size,trailer}=a.model
  const parts=[{x:a.x,z:a.z,axes:axes(a),half:[size[0]/2,size[1]/2]}]
  if(trailer){
    const forward=parts[0].axes[0],dir=axes({yaw:a.trailerYaw}),half=(trailer.tail+.68)/2
    parts.push({x:a.x-forward.x*trailer.pin-dir[0].x*(half-.68),z:a.z-forward.z*trailer.pin-dir[0].z*(half-.68),axes:dir,half:[half,size[1]/2]})
  }
  return parts
}
const extent=(p,n)=>p.half[0]*Math.abs(dot(p.axes[0],n))+p.half[1]*Math.abs(dot(p.axes[1],n))
function overlap(a,b){
  const d={x:b.x-a.x,z:b.z-a.z}
  let depth=Infinity,n,ref
  for(const part of [a,b])for(const axis of part.axes){
    const delta=dot(d,axis),gap=extent(a,axis)+extent(b,axis)-Math.abs(delta)
    if(gap<=0)return null
    if(gap<depth){
      depth=gap
      n=delta<0?{x:-axis.x,z:-axis.z}:axis
      ref=part
    }
  }
  // Clip the incident edge to the reference face and to the half space
  // behind it. Projecting the entire box includes its far corners, which
  // can put a glancing impact on the wrong side of the centre of mass.
  const t={x:-n.z,z:n.x}
  const sign=ref===a?1:-1,inc=ref===a?b:a
  const k=Math.abs(dot(inc.axes[0],n))>Math.SQRT1_2?0:1
  const axis=inc.axes[k],span=inc.axes[1-k],h=inc.half[1-k]
  const shift=-sign*Math.sign(dot(axis,n))*inc.half[k]
  const edge={x:inc.x-ref.x+axis.x*shift,z:inc.z-ref.z+axis.z*shift}
  const u=dot(edge,t),v=sign*dot(edge,n),du=dot(span,t),dv=sign*dot(span,n)
  const limit=extent(ref,t),face=extent(ref,n)
  // |du| >= cos(45 degrees) by construction.
  let lo=Math.max(-h,-u/du-limit/Math.abs(du)),hi=Math.min(h,-u/du+limit/Math.abs(du))
  if(dv>1e-8)hi=Math.min(hi,(face-v)/dv)
  if(dv< -1e-8)lo=Math.max(lo,(face-v)/dv)
  const s=clamp((lo+hi)*.5,-h,h),along=u+s*du,normal=sign*(v+s*dv+face)*.5
  return {n,t,depth,x:ref.x+n.x*normal+t.x*along,z:ref.z+n.z*normal+t.z*along}
}
function arm(a,c){
  const r={x:c.x-a.x,z:c.z-a.z},v=velocity(a)
  return {v:{x:v.x-a.r*r.z,z:v.z+a.r*r.x},r,m:a.model.mass,I:inertia(a.model),spin:a.r}
}
// Solve closing velocity and tangential slip together. A friction force
// at a corner also changes the speed normal to the contact through yaw.
function solve(A,B,n,t,friction,elasticity){
  const x=A.v.x-(B?.v.x??0),z=A.v.z-(B?.v.z??0)
  const closing=x*n.x+z*n.z
  if(closing<=0)return {x:0,z:0}
  let nn=0,tt=0,nt=0
  for(const body of [A,B]){
    if(!body)continue
    const rn=cross(body.r,n),rt=cross(body.r,t)
    nn+=1/body.m+rn*rn/body.I
    tt+=1/body.m+rt*rt/body.I
    nt+=rn*rt/body.I
  }
  // Gentle contacts settle. At higher speeds progressively more energy
  // goes into deformation. All speeds here are relative to the contact.
  const bounce=elasticity*(1-Math.exp(-closing*closing*.44))/(1+closing*.115)
  const goal=(1+bounce)*closing
  let shear=(x*t.x+z*t.z-nt*goal/nn)/(tt-nt*nt/nn)
  let push=(goal-nt*shear)/nn
  if(Math.abs(shear)>friction*push){
    const k=Math.sign(shear)*friction
    push=goal/(nn+nt*k)
    shear=k*push
  }
  const impulse={x:push*n.x+shear*t.x,z:push*n.z+shear*t.z}
  // The driving integrator caps yaw speed. If that prevents the struck
  // corner from separating, remove just the residual closing motion.
  let residual=closing,invMass=0
  for(const body of [A,B]){
    if(!body)continue
    const sign=body===A?-1:1
    const spin=clamp(body.spin+sign*cross(body.r,impulse)/body.I,-1.8,1.8)
    residual-=push/body.m+sign*(spin-body.spin)*cross(body.r,n)
    invMass+=1/body.m
  }
  if(residual>0){
    impulse.x+=n.x*residual/invMass
    impulse.z+=n.z*residual/invMass
  }
  return impulse
}
function deckHeight(a,c){
  if(Number.isFinite(a.y)){
    const x=c.x-a.x,z=c.z-a.z,s=Math.sin(a.yaw),co=Math.cos(a.yaw)
    return a.y+(a.grade||0)*(s*x-co*z)+(a.bank||0)*(co*x+s*z)
  }
  const p=a.road
  if(!p)return 0
  const x=c.x-a.x,z=c.z-a.z
  return p.y+p.grade*(p.s*x-p.c*z)+p.bank*(a.offset+p.c*x+p.s*z)
}
export function contact(a,b){
  if(a.flight||b.flight||Math.abs(a.m-b.m)>24)return
  const reach=a.model.trailer||b.model.trailer?20:(a.model.size[0]+b.model.size[0])*.5+1
  if((a.x-b.x)**2+(a.z-b.z)**2>reach*reach)return
  let c
  for(const p of pieces(a))for(const q of pieces(b)){
    const h=overlap(p,q)
    if(h&&(!c||h.depth>c.depth))c=h
  }
  if(!c)return
  if(a.road&&b.road){
    const gap=deckHeight(a,c)-deckHeight(b,c)
    if(gap>b.model.size[2]||-gap>a.model.size[2])return
  }
  const A=arm(a,c),B=arm(b,c),{n,t}=c
  const impulse=solve(A,B,n,t,.29,.235)
  const move=Math.min(.9,.8*Math.max(0,c.depth-.012))/(1/A.m+1/B.m)
  const delta=(o,s)=>[s*impulse.x/o.m,s*impulse.z/o.m,s*cross(o.r,impulse)/o.I,s*move*n.x/o.m,s*move*n.z/o.m]
  return [delta(A,-1),delta(B,1)]
}
export function applyImpulse(a,delta){
  if(a.flight||!Array.isArray(delta)||delta.length!==5||!delta.every(Number.isFinite))return
  const [x,z,r,dx,dz]=delta
  if(Math.hypot(x,z)>160||Math.hypot(dx,dz)>1)return
  const [f,s]=axes(a)
  const du=x*f.x+z*f.z,dv=x*s.x+z*s.z
  a.u+=du;a.v+=dv
  kick(a,du,dv)
  a.r=clamp(a.r+r,-1.8,1.8)
  a.x+=dx;a.z+=dz
  locateCar(a)
}
function kick(a,du,dv){
  const change=Math.hypot(du,dv)
  if(change<.025)return
  a.hit=Math.max(a.hit||0,clamp((change-.18)/8,0,1))
  if(a.suspension)a.suspension.impact(du,dv)
}
export function locateCar(a){
  const p=locate(a.x,a.z,a.m)
  a.m=p.m;a.offset=p.offset;a.road=pavement(p,p.m,p.offset)
}

// Parked traffic has the parking brake set. Treat it as anchored, with a
// softer restitution than concrete. Resolve the tractor and trailer against
// the same footprint list. A broad phase keeps normal racing inexpensive.
export function lotOverlap(a,lot=turnout(a.m,14)){
  if(!lot)return
  let best
  for(const body of pieces(a)){
    const radius=Math.hypot(...body.half)
    for(const o of lot.solids){
      if(o.clearance&&a.model.size[2]<o.clearance)continue
      if((body.x-o.x)**2+(body.z-o.z)**2>(radius+o.radius)**2)continue
      const c=overlap(body,o)
      if(c&&(!best||best.depth<c.depth)){c.type=o.type;best=c}
    }
  }
  return best
}
export function contactLot(a){
  if(a.flight||!a.model.trailer&&Math.abs(a.offset)+a.model.size[0]*.5<widthAt(a.m))return
  const lot=turnout(a.m,a.model.trailer?14:6)
  if(!lot||lot.s*a.offset<widthAt(a.m)-a.model.size[0]/2-(a.model.trailer?10:0))return
  for(let i=0;i<5;i++){
    const c=lotOverlap(a,lot)
    if(!c||c.depth<.0001)return
    const {n,t,type}=c,A=arm(a,c)
    const force=solve(A,null,n,t,.36,type==='vehicle'?.16:.25)
    const move=Math.min(c.depth+.0008,.95)
    applyImpulse(a,[-force.x/A.m,-force.z/A.m,-cross(A.r,force)/A.I,-move*n.x,-move*n.z])
  }
}
export function resolvePair(a,b,state){
  const hit=contact(a,b)
  if(!hit){state.clear=true;return}
  // Cars sharing a narrow start or recovery point may pass until clear.
  if(!state.clear)return
  applyImpulse(a,hit[0]);applyImpulse(b,hit[1])
  contactLot(a);contactLot(b)
  return hit
}
export function gridOffset(stage,index){
  const w=widthAt(stage.from,stage.course)
  return (index%2?1:-1)*stage.dir*Math.max(0,Math.min(1.69,w-1.39))
}
export function raceFrame(a,time,done){
  const f=a.flight
  return [clamp(a.progress,-5,a.stage.len),a.offset,wrap(a.yaw),a.u,time,+done,+(a.brake>.1||a.hand>.12),
    a.v,a.r,wrap(a.trailerYaw),f?f.age+.001:0,f?.lift||0,f?.roll||0,f?.pitch||0,a.recoveries||0,f?a.x-a.road.x:0,f?a.z-a.road.z:0,a.steer,a.hit]
}
export function proxy(stage,p){
  const [d,l,yaw,u,,,,v,r,trailerYaw,flight]=p.frame
  const m=stage.from+stage.dir*d,road=at(m),[x,,z]=offset(road,l)
  return {m,x,z,yaw,u,v,r,trailerYaw,flight,model:models[p.model]}
}
export function barrierHit(a,edge,side,sa,ca){
  const p=a.road,s=a.model,half=s.size[1]/2,length=s.size[0]/2
  const into=side*(a.u*sa+a.v*ca)
  const lever=side*(length*ca*Math.tanh(sa*9)-half*sa*Math.tanh(ca*9))
  const approach=into+side*lever*a.r
  const mass=1/(1/s.mass+lever*lever/inertia(s))
  const rail=a.surface?.railAt(p.m,side)
  const gap=rail&&a.damage.has(rail)
  const energy=.5*mass*Math.max(0,approach)**2
  // Calibrated gameplay energy budget for one section of steel rail.
  // Concrete, portals, bridge parapets and retaining walls never yield.
  if(rail&&into>0&&(gap||energy>105000&&into>5.5)){
    if(!gap){
      for(let j=-2;j<=2;j++){
        const key=a.surface.railAt(p.m+j*2,side)
        if(key)a.damage.add(key)
      }
      a.breach=rail
    }
    const remaining=gap?into:Math.sqrt(Math.max(0,into*into-210000/s.mass))
    a.u-=side*sa*(into-remaining);a.v-=side*ca*(into-remaining)
    const v=velocity(a)
    a.flight={age:0,side,roll:0,pitch:0,lift:0,y:p.y+p.bank*a.offset,vy:clamp(.13*into,1.2,4.6),
      vx:v.x,vz:v.z,spin:side*clamp(.27*into,1.5,6),turn:clamp(a.r+lever*.29,-2,2)}
    a.hit=1;return
  }
  a.offset=edge*side
  a.x=p.x+p.c*a.offset;a.z=p.z+p.s*a.offset
  if(approach<=0)return
  const n={x:p.c*side,z:p.s*side},t={x:p.s,z:-p.c}
  const span=length*Math.abs(sa)+half*Math.abs(ca)
  const A=arm(a,{x:a.x+t.x*lever+n.x*span,z:a.z+t.z*lever+n.z*span})
  const force=solve(A,null,n,t,rail?.19:.32,rail?.34:.18)
  const [f,right]=axes(a)
  const du=-dot(force,f)/s.mass,dv=-dot(force,right)/s.mass
  a.u+=du;a.v+=dv
  a.r=clamp(a.r-cross(A.r,force)/A.I,-1.8,1.8)
  kick(a,du,dv)
}
export function fly(a,dt){
  const f=a.flight
  f.age+=dt;f.vy-=9.81*dt;f.y+=f.vy*dt
  a.x+=f.vx*dt;a.z+=f.vz*dt
  a.yaw+=f.turn*dt;f.roll+=f.spin*dt;f.pitch=clamp(f.pitch-.55*dt,-.77,0)
  const ground=a.surface.ground(a.x,a.z)
  const center=a.model.size[2]*.48
  const bottom=center*(1-Math.cos(f.roll))+.42*a.model.size[1]*Math.abs(Math.sin(f.roll))
  if(Number.isFinite(ground)&&f.y<ground+bottom&&f.vy<0){
    f.y=ground+bottom;a.hit=clamp(-f.vy/9,0,1)
    f.vy*=-.24;f.spin*=.77;f.turn*=.69;f.vx*=.72;f.vz*=.72
  }else a.hit=Math.max(0,a.hit-2*dt)
  f.lift=f.y-a.road.y
  a.u=Math.hypot(f.vx,f.vz);a.v=0;a.slide=a.throttle=0
  // Freeze the timing station through the excursion so it cannot cut a corner.
  if(f.age>2.55||f.lift< -24||Math.hypot(a.x-a.road.x,a.z-a.road.z)>44)a.needsReset=true
}
