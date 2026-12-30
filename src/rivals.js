import {pavement} from './turnouts.js'
import {trailerPose} from './trailer.js'
import {poseBody,footprint} from './suspension.js'
import * as T from 'three'
import {at,offset,mix,clamp,wrap} from './track.js'
import {canvasMap,makeCar} from './car.js'
import {Batch,col,vc} from './geometry.js'
import {models} from './models.js'
import {profiles,bonnetHeight} from './coachwork.js'

// A distant saloon is only a few dozen pixels wide. Use the same roof
// stations, wheelbase and paint in one mesh, with a separate brake strip.
function distantCar(id,paint){
  const {scale:[sx,sy,sz],base}=models[id]
  const {roof,waist,nose,tail,haunch,frontHeader=2,backHeader=5,radius}=profiles[id]
  const dark=col(0x18242c),ink=col(0x16191c),white=col(0xf9f0dc)
  const body=new Batch(),lamps=new Batch(),root=new T.Group()
  const strip=(rows,tint)=>{
    for(let i=1;i<rows.length;i++)for(let j=1;j<rows[i].length;j++){
      body.quad(rows[i-1][j-1],rows[i-1][j],rows[i][j],rows[i][j-1],tint)
    }
  }
  const deck=[[-2.24,.84,nose],[-1.78,.96,profiles[id].hood?bonnetHeight(profiles[id],-1.78):nose+.07],[roof[0][0],.94,waist],[.47,.92,waist+.02],[1.44,haunch,tail],[2.23,.86,tail-.05]]
  for(const s of [-1,1]){
    strip(deck.map(([z,w,h])=>[[0,h,z],[s*(w-.09),h,z],[s*w,h-.13,z],[s*(w-.03),.18,z]]),paint)
    const canopy=roof.map(([z,w,y])=>[[s*.817,waist-.05,z],[s*w,y||waist,z],[0,(y||waist)+(id===11&&z<=roof[2][0]?0:.04),z]])
    strip(canopy,dark)
    strip(canopy.slice(frontHeader,backHeader+1).map(([,a,b])=>[a,b].map(([x,y,z])=>[x,y+.01,z])),paint)
    for(const z of [-base/(2*sz),base/(2*sz)]){
      for(let j=0;j<8;j++){
        const wheel=t=>[s*.987,.34+.34*Math.cos(t),z+.34*Math.sin(t)]
        body.quad([s*.987,.34,z],wheel(j*Math.PI/4),wheel((j+1)*Math.PI/4),[s*.987,.34,z],ink)
      }
    }
    const z=s<0?-2.24:2.23,h=s<0?nose:tail-.05
    body.quad([-.84,.17,z],[.84,.17,z],[.84,h,z],[-.84,h,z],paint)
    for(const side of [-1,1]){
      const x=.81*side,u=.31*side,v=z+s*.014
      ;(s<0?body:lamps).quad([x,h-.2,v],[u,h-.2,v],[u,h-.096,v],[x,h-.096,v],white)
    }
  }
  if(id===11){
    const tire=k=>[Math.sin(k*Math.PI/6)*radius/sx,.874+Math.cos(k*Math.PI/6)*radius/sy,2.25]
    for(let k=1;k<=9;k+=2)body.quad(tire(0),tire(k),tire(k+1),tire(k+2),ink)
  }
  const shell=body.draw(root,vc()),lamp=lamps.draw(root,new T.MeshBasicMaterial({color:0xb61711,side:T.DoubleSide}))
  root.scale.set(sx,sy,sz)
  return {root,draw(braking,day){
    shell.material.color.setScalar(.32+.68*day)
    lamp.material.color.set(braking?0xff5434:0xb61711)
  }}
}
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
      poseBody(car,b)
      car.light(b.weather,b.stage.course,b.m)
      car.animate(b.speed,b.done||b.brake>.1,b.u<-.3,dt,p,b.m,b.stage.course)
      for(const wheel of car.wheels)wheel.rotation.x=-(b.wheelSpin*.327+distance)/car.radius
    }
  }
}
export function opponents(scene,settings,release){
  const rivals=new Map()
  return (a,peers,dt)=>{
    for(const [id,r] of rivals)if(!peers.includes(r.peer)){
      if(r.far)release(r.far.root)
      release(r.root);rivals.delete(id)
    }
    const now=performance.now()
    for(const peer of peers){
      let r=rivals.get(peer.id)
      if(peer.done||peer.left){
        if(r){r.root.visible=false;if(r.far)r.far.root.visible=false}
        continue
      }
      const f=peer.frame,[m,l,yaw,speed,,,brake]=f
      // Skip all transforms, light updates and wheel animation for cars
      // outside the local section, even if they are on a nearby switchback.
      const distanceLimit=settings.quality?220:145
      if(Math.abs(m-a.progress)>distanceLimit*1.7){
        if(r){r.root.visible=false;if(r.far)r.far.root.visible=false}
        continue
      }
      if(!r){
        r=makeCar(peer.model,settings.season,true);if(Number.isInteger(peer.paint)&&peer.paint>=0&&peer.paint<=0xffffff)r.paint.color.set(peer.paint)
        r.peer=peer;scene.add(r.root)
        if(!models[peer.model].fleet){
          r.far=distantCar(peer.model,r.paint.color)
          scene.add(r.far.root)
        }
        const tag=canvasMap(384,80,(ctx,w,h)=>{
          ctx.fillStyle='#0e1929de';ctx.fillRect(0,0,w,h)
          ctx.fillStyle=peer.bot?'#69d7bf':'#ffca29';ctx.fillRect(0,0,9,h)
          ctx.fillStyle='#fff';ctx.font='bold 42px sans-serif';ctx.textAlign='center';ctx.fillText((peer.bot?'AI · ':'')+peer.name,194,55,348)
        })
        const name=new T.Sprite(new T.SpriteMaterial({map:tag,depthWrite:false}))
        name.scale.set(2.65,.55,1);name.position.y=models[peer.model].fleet?4.2:models[peer.model].size[2]+.71;r.root.add(name);r.label=name
        rivals.set(peer.id,r)
      }
      const age=now-peer.poseStamp
      const old=peer.prev&&peer.prev[14]===f[14]&&Math.abs(peer.prev[0]-m)<14&&!!peer.prev[10]===!!f[10]?peer.prev:f
      // Interpolate wrapped angles and flight poses. Predict only a short
      // network gap, never across an impact, a recovery or a broken rail.
      const hit=f[18]>.05
      const period=clamp(peer.poseStamp-(peer.previousStamp??peer.poseStamp),16,95)
      const alpha=hit&&!f[10]?1:clamp((age+period-(f[10]?50:24))/period,0,1)
      const lead=f[10]||hit?0:clamp(age-24,0,85)*.001
      const ahead=lead?wrap(yaw-at(a.stage.from+a.stage.dir*m).yaw):0
      const distance=mix(old[0],m,alpha)+lead*a.stage.dir*(speed*Math.cos(ahead)-f[7]*Math.sin(ahead))
      const lateral=mix(old[1],l,alpha)+lead*(speed*Math.sin(ahead)+f[7]*Math.cos(ahead))
      const station=a.stage.from+a.stage.dir*distance,road=pavement(at(station),station,lateral)
      const heading=old[2]+wrap(yaw-old[2])*alpha+lead*f[8]
      const [x,y,z]=offset(road,lateral,.006)
      const d=Math.hypot(x-a.x,z-a.z,y-a.road.y)
      if(r.far)r.far.root.visible=false
      r.root.visible=d>.85&&d<distanceLimit
      if(!r.root.visible)continue
      r.label.visible=d<(peer.bot?30:75)
      if(f[10])r.root.position.set(road.x+mix(old[15],f[15],alpha),road.y+mix(old[11],f[11],alpha),road.z+mix(old[16],f[16],alpha))
      else r.root.position.set(x,y,z)
      const c=Math.cos(heading-road.yaw),s=Math.sin(heading-road.yaw)
      r.root.rotation.set(road.grade*c+road.bank*s+mix(old[13],f[13],alpha),-heading,road.bank*c-road.grade*s+mix(old[12],f[12],alpha),'YXZ')
      if(r.far){
        r.simple=!f[10]&&d>(settings.quality?89:58)+(r.simple?-6:6)
        if(r.simple){
          r.root.visible=false
          r.far.root.visible=true
          r.far.root.position.copy(r.root.position);r.far.root.quaternion.copy(r.root.quaternion)
          r.far.draw(brake,a.weather.daylight)
          continue
        }
      }
      if(r.hitch)trailerPose(r.hitch,road,station,a.stage.dir,heading,wrap(heading-old[9]-wrap(f[9]-old[9])*alpha),lateral)
      const steer=mix(old[17],f[17],alpha),model=models[peer.model]
      const suspension=a.stage.course.loose&&!f[10]?
        footprint(r.ride??={wheels:new Float32Array(4)},model,a.stage.course,station,lateral,heading-road.yaw,road.bend):null
      poseBody(r,{suspension,model,ax:0,ay:0,steer})
      r.light(a.weather,a.stage.course,station)
      r.animate(Math.abs(speed),!!brake,speed<-.3,dt,road,station,a.stage.course)
      r.wheels.forEach(w=>w.rotation.x-=dt*speed/r.radius)
    }
  }
}
