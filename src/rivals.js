import {trailerPose} from './trailer.js'
import * as T from 'three'
import {at,offset,mix,clamp,wrap} from './track.js'
import {canvasMap,makeCar} from './car.js'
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
      const alpha=clamp((performance.now()-peer.stamp)/90,0,1)
      const old=peer.prev&&Math.abs(peer.prev[0]-m)<18?peer.prev:peer.frame
      const distance=mix(old[0],m,alpha),lateral=mix(old[1],l,alpha)
      const station=a.stage.from+a.stage.dir*distance,road=at(station)
      const heading=old[2]+wrap(yaw-old[2])*alpha
      const [x,y,z]=offset(road,lateral,.006)
      const d=Math.hypot(x-a.x,z-a.z,y-a.road.y)
      // Do not obscure the driver when the two time-trial cars overlap.
      r.root.visible=d>(r.hitch||a.model.trailer?9.5:a.model.fleet||r.model>=6?6:3.95)&&d<(settings.quality?215:125)&&!(distance<a.progress&&a.progress-distance<11&&Math.abs(lateral-a.offset)<2.4)
      if(!r.root.visible)continue
      r.root.position.set(x,y,z)
      r.root.rotation.set(road.grade*a.stage.dir,-heading,road.bank*a.stage.dir,'YXZ')
      if(r.hitch)trailerPose(r.hitch,road,station,a.stage.dir,heading)
      r.light(a.weather,a.stage.course,station)
      r.animate(Math.abs(speed),!!brake,speed<-.3,dt,road,station,a.stage.course)
      r.wheels.forEach(w=>w.rotation.x-=dt*speed/r.radius)
    }
  }
}
