import {pavement,turnout} from './turnouts.js'
import {clamp,at,offset,locate,wrap,widthAt} from './track.js'
import {models} from './models.js'

// SI units. The ground plane is X/Z. Positive yaw turns the nose to the right.
const inertia=m=>m.mass*(m.size[0]**2+m.size[1]**2)/12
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
  let depth=Infinity,n
  for(const axis of [...a.axes,...b.axes]){
    const delta=dot(d,axis),gap=extent(a,axis)+extent(b,axis)-Math.abs(delta)
    if(gap<=0)return null
    if(gap<depth){
      depth=gap
      n=delta<0?{x:-axis.x,z:-axis.z}:axis
    }
  }
  // Midpoint of the overlapping contact patch. A square rear impact has
  // no yaw moment, while an offset clip at a corner does.
  const t={x:-n.z,z:n.x}
  const f=(dot(a,n)+extent(a,n)+dot(b,n)-extent(b,n))*.5
  const e=(Math.max(dot(a,t)-extent(a,t),dot(b,t)-extent(b,t))+Math.min(dot(a,t)+extent(a,t),dot(b,t)+extent(b,t)))*.5
  return {n,t,depth,x:n.x*f+t.x*e,z:n.z*f+t.z*e}
}
function arm(a,c){
  const r={x:c.x-a.x,z:c.z-a.z},v=velocity(a)
  return {v:{x:v.x-a.r*r.z,z:v.z+a.r*r.x},r,m:a.model.mass,I:inertia(a.model)}
}
const inverse=(a,n)=>1/a.m+cross(a.r,n)**2/a.I
export function contact(a,b){
  if(a.flight||b.flight||Math.abs(a.m-b.m)>24||Math.hypot(a.x-b.x,a.z-b.z)>20)return
  let c
  for(const p of pieces(a))for(const q of pieces(b)){
    const h=overlap(p,q)
    if(h&&(!c||h.depth>c.depth))c=h
  }
  if(!c)return
  const A=arm(a,c),B=arm(b,c),{n,t}=c,rel={x:A.v.x-B.v.x,z:A.v.z-B.v.z}
  const closing=Math.max(0,dot(rel,n))
  const j=(closing>1?1.16:1)*closing/(inverse(A,n)+inverse(B,n))
  const shear=clamp(dot(rel,t)/(inverse(A,t)+inverse(B,t)),-j*.38,j*.38)
  const impulse={x:j*n.x+shear*t.x,z:j*n.z+shear*t.z}
  const move=Math.min(.9,.8*Math.max(0,c.depth-.012))/(1/A.m+1/B.m)
  const delta=(o,s)=>[s*impulse.x/o.m,s*impulse.z/o.m,s*cross(o.r,impulse)/o.I,s*move*n.x/o.m,s*move*n.z/o.m]
  return [delta(A,-1),delta(B,1)]
}
export function applyImpulse(a,delta){
  if(a.flight||!Array.isArray(delta)||delta.length!==5||!delta.every(Number.isFinite))return
  const [x,z,r,dx,dz]=delta
  if(Math.hypot(x,z)>160||Math.hypot(dx,dz)>1)return
  const [f,s]=axes(a)
  a.u+=x*f.x+z*f.z;a.v+=x*s.x+z*s.z
  a.r=clamp(a.r+r,-1.8,1.8)
  a.x+=dx;a.z+=dz
  locateCar(a)
  a.hit=Math.max(a.hit||0,clamp(Math.hypot(x,z)/7,0,1))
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
    const approach=Math.max(0,dot(A.v,n))
    const bounce=approach<1?0:type==='vehicle'?.065:.13
    const j=(1+bounce)*approach/inverse(A,n)
    const shear=clamp(dot(A.v,t)/inverse(A,t),-j*.42,j*.42)
    const force={x:n.x*j+t.x*shear,z:n.z*j+t.z*shear}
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
  const impulse=(rail?1.19:1.09)*mass*approach
  const tangent=a.u*ca-a.v*sa
  const loss=clamp(tangent,-impulse*.36/s.mass,impulse*.36/s.mass)
  a.u-=side*sa*impulse/s.mass+ca*loss
  a.v-=side*ca*impulse/s.mass-sa*loss
  a.r=clamp(a.r-side*lever*impulse/inertia(s),-1.8,1.8)
  a.hit=Math.max(a.hit,clamp(impulse/s.mass*.16,0,1))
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
