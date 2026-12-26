import {trailerPose} from './trailer.js'
import * as T from 'three'
import {at,offset,mix,clamp,wrap} from './track.js'
import {canvasMap,makeCar} from './car.js'
// Local opponents are already at the current physics tick. Use their true
// poses, without network interpolation, and animate just once for both seats.
export function localOpponents(scene,settings,release){
  const pool=[]
  return (a,dt)=>{
    const bots=a.bots||[]
    while(pool.length>bots.length)release(pool.pop().root)
    for(let i=0;i<bots.length;i++){
      const b=bots[i]
      if(!pool[i]){
        const car=makeCar(b.settings.model,settings.season,true)
        car.paint.color.set(b.paint)
        scene.add(car.root);pool.push(car)
      }
      const car=pool[i],f=b.flight
      // Let a finisher roll through the gate without becoming a stationary
      // obstacle. The timing and contact state stay frozen on the finish tick.
      car.runOut=b.done?(car.runOut||0)+dt:0
      const visible=v=>(v.x-b.x)**2+(v.z-b.z)**2<(settings.quality?240:155)**2
      car.root.visible=car.runOut<1.65&&(visible(a)||!!a.other&&visible(a.other))
      if(!car.root.visible)continue
      const roll=car.runOut/1.65,distance=Math.min(20,b.speed*.98)*roll*(2-roll)
      const p=b.done?at(b.m+b.stage.dir*distance):b.road
      const yaw=b.yaw+wrap(p.yaw-b.road.yaw)
      const rel=yaw-p.yaw,c=Math.cos(rel),s=Math.sin(rel)
      if(b.done)car.root.position.set(...offset(p,b.offset,.003))
      else car.root.position.set(b.x,f?f.y:p.y+p.bank*b.offset+.003,b.z)
      car.root.rotation.set(p.grade*c+p.bank*s+(f?.pitch||0),-yaw,p.bank*c-p.grade*s+(f?.roll||0),'YXZ')
      car.body.rotation.z=clamp(b.ay*.006,-.06,.06)
      car.body.rotation.x=b.ax*.004
      car.light(b.weather,b.stage.course,b.m)
      car.animate(b.speed,b.done||b.brake>.1,b.u<-.3,dt,p,b.m,b.stage.course)
      for(const hub of car.uprights)hub.rotation.y=hub.position.z<0?-b.steer:0
      for(const wheel of car.wheels)wheel.rotation.x=-(b.wheelSpin*.327+distance)/car.radius
    }
  }
}
export function opponents(scene,settings,release){
  const rivals=new Map()
  return (a,peers,dt)=>{
    for(const [id,r] of rivals)if(!peers.some(p=>p.id===id&&p.model===r.model)){
      release(r.root);rivals.delete(id)
    }
    for(const peer of peers){
      const [m,l,yaw,speed,,,brake]=peer.frame
      let r=rivals.get(peer.id)
      if(!r){
        r=makeCar(peer.model,settings.season);if(Number.isInteger(peer.paint)&&peer.paint>=0&&peer.paint<=0xffffff)r.paint.color.set(peer.paint)
        r.model=peer.model;scene.add(r.root)
        const tag=canvasMap(384,80,(ctx,w,h)=>{
          ctx.fillStyle='#0e1929de';ctx.fillRect(0,0,w,h)
          ctx.fillStyle='#ffca29';ctx.fillRect(0,0,9,h)
          ctx.fillStyle='#fff';ctx.font='bold 42px sans-serif';ctx.textAlign='center';ctx.fillText(peer.name,194,55,348)
        })
        const name=new T.Sprite(new T.SpriteMaterial({map:tag,depthWrite:false}))
        name.scale.set(2.65,.55,1);name.position.y=r.model>=6?4.2:2.18;r.root.add(name)
        rivals.set(peer.id,r)
      }
      const alpha=clamp((performance.now()-peer.stamp)/50,0,1)
      const old=peer.prev&&Math.abs(peer.prev[0]-m)<18?peer.prev:peer.frame
      const distance=mix(old[0],m,alpha),lateral=mix(old[1],l,alpha)
      const station=a.stage.from+a.stage.dir*distance,road=at(station)
      const heading=old[2]+wrap(yaw-old[2])*alpha
      const [x,y,z]=offset(road,lateral,.006)
      const d=Math.hypot(x-a.x,z-a.z,y-a.road.y)
      const f=peer.frame
      r.root.visible=d>.85&&d<(settings.quality?215:125)
      if(!r.root.visible)continue
      if(f[10])r.root.position.set(road.x+f[15],road.y+f[11],road.z+f[16])
      else r.root.position.set(x,y,z)
      r.root.rotation.set(road.grade*a.stage.dir+(f[13]||0),-heading,road.bank*a.stage.dir+(f[12]||0),'YXZ')
      if(r.hitch)trailerPose(r.hitch,road,station,a.stage.dir,heading,wrap(heading-(f[9]??heading)))
      r.light(a.weather,a.stage.course,station)
      r.animate(Math.abs(speed),!!brake,speed<-.3,dt,road,station,a.stage.course)
      r.wheels.forEach(w=>w.rotation.x-=dt*speed/r.radius)
    }
  }
}
