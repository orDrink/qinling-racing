import {ghostView} from './ghost.js'
import * as T from 'three'
import {widthAt,at,locate,clamp,wrap,mix,offset} from './track.js'
import {makeCar,canvasMap} from './car.js'
import {worldSteps,rnd} from './world.js'
import {makeGuide} from './guide.js'
import {opponents} from './rivals.js'

function finishLine(scene,halfWidth){
  const group=new T.Group()
  const grid=canvasMap(1024,128,(c,w,h)=>{
    c.fillStyle='#17181a';c.fillRect(0,0,w,h)
    c.fillStyle='#fff'
    for(let j=0;j<2;j++)for(let i=0;i<16;i++)if((i+j)%2===0)c.fillRect(i*64,j*64,64,64)
    c.fillStyle='#ffcc28';c.fillRect(213,0,598,h);c.fillStyle='#17181a'
    c.textAlign='center';c.font='italic 900 98px Arial';c.fillText('FINISH',512,100)
  })
  for(const s of [-1,1]){
    const post=new T.Mesh(new T.BoxGeometry(.21,5,.21),new T.MeshLambertMaterial({color:0x24232a}))
    post.position.set(s*(halfWidth+.34),2.48,0);group.add(post)
  }
  const banner=new T.Mesh(new T.BoxGeometry(2*halfWidth+1,1,.09),new T.MeshLambertMaterial({map:grid}))
  banner.position.y=4.6;group.add(banner)
  const stripe=new T.Mesh(new T.BoxGeometry(2*halfWidth,.016,.45),new T.MeshLambertMaterial({color:0xffe5a4}))
  stripe.position.y=.024;group.add(stripe)
  scene.add(group)
  return group
}

function particles(scene){
  const texture=canvasMap(64,64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,32)
    g.addColorStop(0,'rgba(220,215,205,0.5)');g.addColorStop(.5,'rgba(220,215,205,0.23)');g.addColorStop(1,'rgba(170,160,145,0)')
    c.fillStyle=g;c.fillRect(0,0,64,64)
  })
  const smoke=Array.from({length:38},()=>{
    const o=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false}))
    scene.add(o);o.visible=false;o.life=0;return o
  })
  const marks=new T.BufferGeometry(),v=new Float32Array(6*3*2*390)
  const tracks=new T.BufferAttribute(v,3).setUsage(T.DynamicDrawUsage)
  marks.setAttribute('position',tracks)
  const lines=new T.Mesh(marks,new T.MeshBasicMaterial({color:0x231c19,transparent:true,opacity:.38,side:T.DoubleSide,depthWrite:false}))
  lines.frustumCulled=false;scene.add(lines)
  let k=0,j=0,last=null,lastTrack=false
  return (a,car,dt,running)=>{
    for(const o of smoke){
      o.life-=dt;o.visible=o.life>0&&running
      if(o.visible){
        o.material.opacity=o.life*.8;o.position.y+=dt*.61;o.scale.setScalar(2.3-o.life*1.7)
      }
    }
    if(!running||a.slide<.34){
      last=null
      if(!running&&lastTrack){v.fill(0);tracks.clearUpdateRanges();tracks.needsUpdate=true;k=0;lastTrack=false}
      return
    }
    let next=[]
    for(const s of [-1,1]){
      const o=smoke[j++%smoke.length]
      o.position.set(s*.89,.135,1.34).applyQuaternion(car.quaternion).add(car.position)
      o.life=.72+rnd()*.26
      for(const x of [-.087,.087]){
        const p=new T.Vector3(s*.89+x,.026,1.32).applyQuaternion(car.quaternion).add(car.position)
        next.push(p.toArray())
      }
    }
    if(last&&Math.abs(last[0][0]-next[0][0])+Math.abs(last[0][2]-next[0][2])<4){
      // Each pair of tyre marks occupies 36 consecutive floats, including
      // the last pair before the circular buffer wraps back to the start.
      tracks.clearUpdateRanges();tracks.addUpdateRange(k,36)
      for(const i of [0,2]){
        v.set([...last[i],...last[i+1],...next[i+1],...last[i],...next[i+1],...next[i]],k)
        k=(k+18)%v.length
      }
      tracks.needsUpdate=true;lastTrack=true
    }
    last=next
  }
}

export function createView(canvas,settings){
  const gl=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  gl.info.autoReset=false
  gl.shadowMap.type=T.PCFSoftShadowMap
  const cam=new T.PerspectiveCamera(45,1,.55,8300)
  let ghost,scene,drawWorld,car,finish,fx,guide,layout,vehicle,drawPeers
  const retired=new Set()
  const parallel=gl.extensions.has('KHR_parallel_shader_compile')
  let cold=true
  function release(group){
    const gone=new Set()
    function dispose(o){if(o&&!gone.has(o)){gone.add(o);o.dispose()}}
    group.traverse(o=>{
      if(o.isInstancedMesh)dispose(o)
      if(o.isLight)o.shadow?.dispose()
      if(!o.isSprite)dispose(o.geometry)
      if(o.material){
        dispose(o.material.map)
        // Retain program references only until the replacement materials
        // have acquired their shaders. Geometry and maps go immediately.
        if(group===scene)retired.add(o.material)
        else dispose(o.material)
      }
    })
    group.removeFromParent()
  }
  function keyFor({course,dir}){
    return course.key+settings.season+":"+settings.quality+":"+(course.key==='ring'?dir:0)
  }
  function* prepare(a){
    const course=a.stage.course,key=keyFor(a.stage)
    if(layout!==key){
      layout=null
      if(scene)release(scene)
      cold=true
      scene=new T.Scene()
      ghost=ghostView(scene,release)
      drawPeers=opponents(scene,settings,release)
      drawWorld=yield* worldSteps(scene,settings,a.stage,a)
      finish=finishLine(scene,course.halfWidth);guide=makeGuide(scene);fx=particles(scene)
      layout=key;car=null
    }else yield* drawWorld.prepare(a)
    if(!car||vehicle!==settings.model){
      if(car)release(car.root)
      vehicle=settings.model;car=makeCar(vehicle,settings.season);scene.add(car.root)
    }
  }
  let dir=0,old=null,clock=0,lean=0
  let scale=1,seconds=0,samples=0,late=0,smooth=0
  function buffer(){
    const ratio=Math.min(settings.quality?1.5:1,window.devicePixelRatio,Math.sqrt((settings.quality?2650000:720000)/(innerWidth*innerHeight)))*scale
    if(canvas.width!==Math.floor(innerWidth*ratio)||canvas.height!==Math.floor(innerHeight*ratio))
      gl.setDrawingBufferSize(innerWidth,innerHeight,ratio)
  }
  // Only adjust the 3D surface for sustained pressure. Ignore pauses and
  // isolated stalls, and require five good windows before stepping back up.
  function pace(dt){
    if(!dt){seconds=samples=late=smooth=0;return}
    if(dt>.12)return
    seconds+=dt;samples++
    if(dt>.022)late++
    if(seconds<1.5)return
    smooth=late<samples*.08?smooth+1:0
    const next=late>samples*.4?Math.max(.8,scale-.1):smooth>=5?Math.min(1,scale+.1):scale
    if(next!==scale){scale=next;smooth=0;buffer()}
    seconds=samples=late=0
  }
  function resize(){
    if(!innerWidth||!innerHeight)return
    scale=1;pace(0)
    gl.shadowMap.enabled=!!settings.quality
    buffer()
    cam.aspect=innerWidth/innerHeight
    cam.updateProjectionMatrix()
  }
  resize();window.addEventListener('resize',resize)
  const ready=stage=>layout===keyFor(stage)
  return {resize,pace,prepare,ready,stats:()=>({...gl.info.render,programs:gl.info.programs.length}),draw(a,dt,menu,peers=[],showAngle=0,warm=false){
    gl.info.reset()
    if(!ready(a.stage)||vehicle!==settings.model){
      const work=prepare(a)
      while(!work.next().done){}
    }
    car.paint.color.set(settings.paints?.[vehicle]??a.model.paint)
    ghost(a,!menu&&settings.ghost)
    drawPeers(a,peers,dt)
    guide(a,!menu&&settings.guide&&!!a.guide)
    clock+=dt
    const p=a.road,rel=wrap(a.yaw-p.yaw)
    const t=Math.cos(rel),b=Math.sin(rel),pitch=p.grade*t+p.bank*b,roll=p.bank*t-p.grade*b
    const y=p.y+p.bank*a.offset+.003
    const root=car.root
    root.position.set(a.x,y,a.z)
    root.rotation.set(pitch,-a.yaw,roll,'YXZ')
    if(menu)root.rotateY(showAngle)
    car.body.rotation.z=clamp(a.ay*.006,-.06,.06)
    car.body.rotation.x=a.ax*.004
    car.body.position.y=.002*Math.sin(clock*32)*Math.min(1,a.speed/12)
    car.animate(a.speed,a.brake>.1||a.hand>.12,a.gear<0,dt,p,a.m,a.stage.course)
    for(const hub of car.uprights)hub.rotation.y=hub.position.z<0?-a.steer:0
    for(const wheel of car.wheels){
      wheel.rotation.x=-a.wheelSpin*.327/car.radius
    }
    const end=at(a.stage.to)
    finish.scale.x=widthAt(a.stage.to)/a.stage.course.halfWidth
    finish.visible=!menu;finish.position.set(end.x,end.y,end.z)
    finish.rotation.set(a.stage.dir*end.grade,-end.yaw+(a.stage.dir<0?Math.PI:0),a.stage.dir*end.bank,'YXZ')
    let shake=a.hit*.042
    cam.clearViewOffset()
    if(menu){
      const ratio=cam.aspect,portrait=ratio<1.06
      cam.fov=portrait?52:36
      const scale=portrait?Math.max(.94,1.03/ratio):clamp(1.65/ratio,.89,1.4)
      const side=(a.stage.course.key==='xiane'?3.22*a.stage.dir:-3.84)*scale,distance=(vehicle?7.94:7.51)*scale
      const co=Math.cos(a.yaw),si=Math.sin(a.yaw)
      cam.position.set(a.x+side*co-distance*si,y+1.72*scale+side*roll-distance*pitch,a.z+side*si+distance*co)
      cam.lookAt(a.x,y+.63,a.z)
      cam.setViewOffset(innerWidth,innerHeight,-innerWidth*(portrait?.005:.127),-innerHeight*(portrait?.189:.103),innerWidth,innerHeight)
    }else{
      const speed=clamp(a.speed/44,0,1)
      let desired=a.yaw+Math.atan2(a.v,Math.max(4,Math.abs(a.u)))*.5
      if(old!==a||a.cameraReset){dir=desired;lean=0;a.cameraReset=false}
      dir+=wrap(desired-dir)*(1-Math.exp(-dt*8.6))
      lean=mix(lean,-a.ay*.0025,dt*5)
      const close=settings.camera===1,dist=(close?5.23:7.22)+speed*.69+(vehicle?.35:0)
      const z=Math.cos(dir),x=Math.sin(dir)
      cam.fov=(close?58:53)+speed*9+(cam.aspect<1.2?10:0)
      cam.position.set(a.x-dist*x+shake*(rnd()-.5),y+(close?1.91:2.78)-pitch*dist+shake*rnd(),a.z+z*dist)
      // On hairpins, keep the chase camera on this leg of the road and
      // clear of the retaining wall, even during a sideways slide.
      const behind=locate(cam.position.x,cam.position.z,a.m-dist*t)
      const limit=widthAt(behind.m)-.18
      const push=clamp(behind.offset,-limit,limit)-behind.offset
      cam.position.x+=behind.c*push;cam.position.z+=behind.s*push
      cam.position.y=Math.max(cam.position.y,behind.y+behind.bank*(behind.offset+push)+1.4)
      const forward=a.stage.dir
      const ahead=at(a.m+forward*(9+speed*13))
      const turn=clamp(wrap(ahead.yaw-p.yaw),-.65,.65)*clamp(a.u/16,0,1)*clamp(forward*t,0,1)
      cam.lookAt(a.x+8*x+1.55*z*turn,y+.79+pitch*8,a.z-8*z+1.55*x*turn);cam.rotateZ(lean)
    }
    if(a.coast){
      const f=a.coast,x=Math.sin(a.yaw),z=Math.cos(a.yaw)
      cam.position.y+=1.36*f
      cam.position.x-=x*f*1.45;cam.position.z+=z*f*1.45
      const aim=8-5*f
      cam.lookAt(a.x+x*aim,y+.79+pitch*aim,a.z-z*aim)
    }
    cam.updateProjectionMatrix()
    fx(a,root,dt,!menu)
    drawWorld(a,cam,clock,settings.quality,gl)
    old=a
    // At this point the active lights, forest instances and guide are known.
    // Keep the loading overlay live while the driver compiles new programs.
    if(warm&&cold&&parallel){
      const target=scene
      return gl.compileAsync(target,cam).then(()=>{
        if(scene===target)render()
      })
    }
    render()
  }}
  function render(){
    gl.render(scene,cam)
    cold=false
    if(retired.size){
      for(const material of retired)material.dispose()
      retired.clear()
    }
  }
}
