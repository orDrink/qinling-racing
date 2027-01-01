import {cycleRoom} from './cycleways.js'
import {turnout,pavement,insideLot} from './turnouts.js'
import {desktopOptics} from './optics.js'
import {effectsFor,graphicsOptions,renderSize,modelsFor,vegetationFor,macCompact,macFine,toneFilter} from './graphics.js'
import {trackSampleCoverage} from './transition.js'
import {cabin,driverEye} from './cockpit.js'
import {bayWidth} from './bus.js'
import {trailerPose} from './trailer.js'
import {tunnels,tunnelDepth,transition} from './tunnels.js'
import {raceGates} from './gates.js'
import {ghostView} from './ghost.js'
import {poseBody} from './suspension.js'
import * as T from 'three'
import {widthAt,at,locate,clamp,wrap,mix,offset,onLoose} from './track.js'
import {makeCar,canvasMap} from './car.js'
import {worldSteps,rnd} from './world.js'
import {makeGuide,guideVisible} from './guide.js'
import {opponents,localOpponents} from './rivals.js'
import {wheelSpray} from './wheelSpray.js'

// The directional map covers a moving 78 m square. Feather receivers in
// light space, before the PCF kernel reaches a clamped texel. This applies
// to streamed meshes and cars as well as terrain, with no extra texture taps.
// Three shares getShadow between sun and spotlights. Only the sun casts.
const shadowMix='return mix( 1.0, shadow, shadowIntensity );'
T.ShaderChunk.shadowmap_pars_fragment=T.ShaderChunk.shadowmap_pars_fragment.replace(shadowMix,`
  vec2 edgeDistance=min(shadowCoord.xy,1.0-shadowCoord.xy);
  vec2 weight=smoothstep(vec2(0.012),vec2(0.24),edgeDistance);
  float depthWeight=smoothstep(0.,.08,min(shadowCoord.z,1.-shadowCoord.z));
  return mix(1.0,shadow,shadowIntensity*weight.x*weight.y*depthWeight);`)

function particles(scene,mobile){
  const spray=wheelSpray(scene,mobile)
  const texture=canvasMap(96,96,c=>{
    // A deterministic, irregular extinction map. No per-frame noise shader.
    for(let i=0;i<36;i++){
      const a=i*2.4,d=25*Math.sqrt(i/36),x=48+d*Math.cos(a),y=48+d*Math.sin(a)
      const g=c.createRadialGradient(x,y,0,x,y,12+8*Math.cos(i*4.7)+5)
      g.addColorStop(0,'#ffffff5c');g.addColorStop(1,'#ffffff00')
      c.fillStyle=g;c.fillRect(0,0,96,96)
    }
  })
  const smoke=Array.from({length:mobile?26:48},()=>({pos:new T.Vector3(),drift:new T.Vector3(),life:0}))
  // Billboards share one draw, including their individual opacity and spin.
  const geo=new T.PlaneGeometry(1,1),mat=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false})
  const cloud=new T.InstancedMesh(geo,mat,smoke.length),fades=new T.InstancedBufferAttribute(new Float32Array(smoke.length),1)
  cloud.frustumCulled=false;cloud.count=0;cloud.visible=false;scene.add(cloud)
  geo.setAttribute('fade',fades);cloud.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const mote=new T.Object3D(),tint=new T.Color()
  mat.onBeforeCompile=s=>{
    s.vertexShader='attribute float fade; varying float opacityV;\n'+s.vertexShader.replace('#include <project_vertex>',
      'opacityV=fade; vec4 mvPosition=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.); mvPosition.xy+=mat2(instanceMatrix)*position.xy; gl_Position=projectionMatrix*mvPosition;')
    s.fragmentShader='varying float opacityV;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.a*=opacityV;')
  }
  let timer=0
  const marks=new T.BufferGeometry(),v=new Float32Array(6*3*2*390)
  const tracks=new T.BufferAttribute(v,3).setUsage(T.DynamicDrawUsage)
  marks.setAttribute('position',tracks)
  const lines=new T.Mesh(marks,new T.MeshBasicMaterial({color:0x231c19,transparent:true,opacity:.38,side:T.DoubleSide,depthWrite:false}))
  lines.frustumCulled=false;scene.add(lines)
  let k=0,j=0,last=null,lastTrack=false
  return (a,vehicle,dt,running,effects)=>{
    const car=vehicle.root
    const wet=spray(a,vehicle,dt,running,effects)
    if(lastTrack&&(!running||!effects.marks)){
      v.fill(0);tracks.clearUpdateRanges();tracks.needsUpdate=true;k=0;lastTrack=false
    }
    lines.visible=lastTrack
    let live=0
    for(const o of smoke){
      o.life=running&&effects.smoke?o.life-dt:0
      if(o.life<=0)continue
      const t=1-o.life/o.duration,k=.29+o.radius*t
      mote.position.copy(o.pos.addScaledVector(o.drift,dt))
      mote.rotation.z=o.angle+t*o.spin
      mote.scale.set(k*1.24,k,1);mote.updateMatrix()
      cloud.setMatrixAt(live,mote.matrix)
      cloud.setColorAt(live,tint.set(o.dust?0xc5ac8b:0xe2e6ec).multiplyScalar(.34+.66*(a.weather?.daylight??1)))
      fades.setX(live++,o.alpha*Math.min(1,t*9)*(1-t)**1.55)
    }
    cloud.visible=live>0;cloud.count=live
    if(live)cloud.instanceColor.needsUpdate=cloud.instanceMatrix.needsUpdate=fades.needsUpdate=true
    const drifting=a.slide>=.34&&!wet
    const dust=!wet&&onLoose(a.stage.course,a.m)&&a.speed>4
    const mark=effects.marks&&drifting
    timer-=dt
    const emit=effects.smoke&&(drifting||dust)&&timer<=0
    if(emit)timer=mobile?.069:.04
    if(!running||!mark&&!emit){last=null;return}
    const axle=a.model.trailer?2:a.model.base*(1-a.model.front),tread=a.model.size[1]*.44
    const next=mark?[]:null
    for(const s of [-1,1]){
      if(emit){
        const o=smoke[j++%smoke.length]
        o.pos.set(s*tread,.135,axle).applyQuaternion(car.quaternion).add(car.position)
        o.life=o.duration=(dust?.66:.78)+rnd()*.15
        o.dust=dust;o.angle=rnd()*6;o.spin=(rnd()-.5)*2.6
        o.drift.set(s*(.27+rnd()*.36)+a.v*.09,.48+rnd()*.51,.55+Math.min(1.6,a.speed*.048)).applyQuaternion(car.quaternion)
        o.radius=(dust?2.13:1.66)+rnd()*.68
        o.alpha=dust?Math.min(.43,a.speed*.02):Math.min(.73,.21+a.slide*.47)
      }
      if(!mark)continue
      for(const x of [-.087,.087]){
        const p=new T.Vector3(s*tread+x,.026,axle).applyQuaternion(car.quaternion).add(car.position)
        next.push(p.toArray())
      }
    }
    if(!mark){last=null;return}
    if(last&&Math.abs(last[0][0]-next[0][0])+Math.abs(last[0][2]-next[0][2])<4){
      // Each pair of tyre marks occupies 36 consecutive floats, including
      // the last pair before the circular buffer wraps back to the start.
      tracks.clearUpdateRanges();tracks.addUpdateRange(k,36)
      for(const i of [0,2]){
        v.set([...last[i],...last[i+1],...next[i+1],...last[i],...next[i+1],...next[i]],k)
        k=(k+18)%v.length
      }
      tracks.needsUpdate=true;lines.visible=lastTrack=true
    }
    last=next
  }
}

export function createView(canvas,settings,mobile=false,mac=false){
  const gl=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  const context=gl.getContext()
  const limit=Math.min(gl.capabilities.maxTextureSize,context.getParameter(context.MAX_RENDERBUFFER_SIZE),...context.getParameter(context.MAX_VIEWPORT_DIMS))
  const compactMac=()=>mac&&!mobile&&macCompact(settings.graphics)
  if(mac&&!mobile)trackSampleCoverage(gl)
  const size=(config,scale)=>renderSize(config,innerWidth,innerHeight,devicePixelRatio,mobile,limit,scale,mac)
  gl.info.autoReset=false
  gl.shadowMap.type=T.PCFSoftShadowMap
  const cam=new T.PerspectiveCamera(45,1,.55,8300)
  let ghost,scene,drawWorld,car,finish,fx,guides,layout,vehicle,drawPeers,drawField
  const retired=new Set()
  const parallel=gl.extensions.has('KHR_parallel_shader_compile')
  let cold=true
  const warmSurfaces=[]
  // Use the same shader variants as a real frame, including wet surfaces
  // and the shadow pass configuration. Keep the real geometry culled.
  function prime(material){
    if(!material)return
    const g=new T.PlaneGeometry(.1,.1)
    if(material.vertexColors)g.setAttribute('color',new T.BufferAttribute(new Float32Array(12),3))
    const mesh=new T.Mesh(g,material)
    mesh.frustumCulled=false
    mesh.position.y=-10000
    warmSurfaces.push(mesh)
    scene.add(mesh)
  }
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
    return [course.key,settings.season,settings.graphics?.preset??settings.quality,course.key==='ring'||course.urban?dir:0,
      modelsFor(settings),vegetationFor(settings),settings.graphics?.vegetation??-1,compactMac()].join(':')
  }
  function* prepare(a){
    const key=keyFor(a.stage)
    if(layout!==key){
      layout=null
      if(scene)release(scene)
      cold=true
      if(second)dropSecondView()
      for(const seat of chase){seat.old=null;seat.next=0}
      second=secondFx=null
      scene=new T.Scene()
      ghost=ghostView(scene,release)
      drawPeers=opponents(scene,settings,release)
      drawField=localOpponents(scene,settings,release)
      const shadowLimit=Math.min(mobile?2048:compactMac()?(settings.graphics.preset===5?2560:2048):4096,limit)
      drawWorld=yield* worldSteps(scene,settings,a.stage,a,shadowLimit,mobile)
      warmSurfaces.length=0
      prime(drawWorld.village)
      prime(drawWorld.shopfront)
      prime(scene.getObjectByName('Avenue continuation')?.material)
      // Exercise the shared glazing, canopies and shelter shaders before
      // their first appearance around a bend, without drawing distant lots.
      const lake=a.stage.course.key==='xiane',sites=new Set()
      const huangsha=a.stage.course.key==='lake'
      for(const mesh of scene.children){
        if(mesh.name==='Shangyang shops'||mesh.name==='Stop artwork'||mesh.userData.turnoutStation!=null||mesh.userData.bay||
          mesh.name==='Xishipo portal'||mesh.name==='Beikuanping footbridge'||mesh.name==='local scenery'||
          huangsha&&(mesh.name==='river channel'||mesh.name==='Shangzhou shop signs'||
            mesh.name==='Songduo access surface'||mesh.name==='Huangshaling portal'||mesh.name==='Branch pavement')||
          lake&&(mesh.name==='Side junction'||mesh.name==='road continuation'||
            mesh.name==='Xiane shopfronts'||mesh.name==='Xiane tailrace park'||mesh.name==='Xiane street fittings'))
          sites.add(mesh.material)
      }
      for(const material of sites)prime(material)
      finish=null;guides=[makeGuide(scene)];fx=particles(scene,mobile)
      layout=key;car=null
    }else yield* drawWorld.prepare(a)
    a.streetNetwork=drawWorld.streetNetwork
    if(!car||vehicle!==settings.model){
      if(car)release(car.root)
      const detail=modelsFor(settings)
      vehicle=settings.model;car=makeCar(vehicle,settings.season,false,drawWorld.probe?.uniforms,mobile?0:Math.min(2,detail));scene.add(car.root)
    }
  }
  let drawCabin,driver,second,secondFx,glass
  function dropSecondView(){
    drawCabin?.dropSecond()
    const eye=chase[1]
    eye.mirror?.dispose()
    eye.mirror=eye.old=null
    eye.next=0
  }
  const rearCamera=new T.PerspectiveCamera(19,4,.4,1300)
  function rearView(a,seat,pitch){
    const eye=chase[seat],truck=!!a.model.fleet
    if(!eye.mirror){
      eye.mirror=new T.WebGLRenderTarget(320,80)
      eye.mirror.texture.repeat.x=-1;eye.mirror.texture.offset.x=1
    }
    // Carry fractional frame time forward to avoid refreshing one frame
    // late on displays whose refresh rate is not a multiple of the mirror.
    const hz=a.other?15:mobile?(settings.quality?24:20):settings.quality?30:24
    const period=1/hz
    if(!eye.next||eye.old!==a||clock+1e-6>=eye.next){
      const dist=truck?-a.model.size[0]*.35:a.model.size[0]*.42
      const left=truck?a.model.size[1]*.5+.26:0,s=Math.sin(a.yaw),c=Math.cos(a.yaw)
      const wide=!mobile&&!a.other&&settings.quality
      eye.mirror.setSize(truck?(wide?152:112):(wide?448:320),truck?(wide?300:220):(wide?112:80))
      rearCamera.aspect=eye.mirror.width/eye.mirror.height
      rearCamera.fov=truck?54:19;rearCamera.updateProjectionMatrix()
      rearCamera.position.set(a.x-dist*s-left*c,a.road.y+a.offset*a.road.bank+(truck?2.24:1.26)-pitch*dist,a.z+dist*c-left*s)
      rearCamera.rotation.set(-pitch-(truck?.24:.055),Math.PI-a.yaw,0,'YXZ')
      // Render the real road and approaching vehicles into the mirror.
      // Reuse the main shadow map and never recurse into reservoir reflections.
      drawWorld(a,rearCamera,clock,settings.quality,gl,true,seat)
      gl.setRenderTarget(eye.mirror)
      const update=gl.shadowMap.autoUpdate
      gl.shadowMap.autoUpdate=false
      try{gl.render(scene,rearCamera)}
      finally{gl.shadowMap.autoUpdate=update;gl.setRenderTarget(null)}
      // Start with two valid mirrors, then stagger their 15 Hz refreshes.
      const firstDelay=seat&&a.other?period*.5:period
      eye.next=eye.old===a&&eye.next&&clock-eye.next<period?eye.next+period:clock+firstDelay
      eye.refreshes=(eye.refreshes||0)+1
    }
    return eye.mirror.texture
  }
  let optics,compactPass,outputPixels,clock=0
  const chase=[{dir:0,lean:0},{dir:0,lean:0}]
  let scale=1,seconds=0,samples=0,late=0,smooth=0
  function buffer(){
    const {width,height}=size(settings.graphics??graphicsOptions(settings,mobile),scale)
    if(scale===1)outputPixels=width*height
    if(canvas.width!==width||canvas.height!==height)gl.setDrawingBufferSize(width,height,1)
  }
  // Only adjust the 3D surface for sustained pressure. Ignore pauses and
  // isolated stalls, and require five good windows before stepping back up.
  function pace(dt){
    if(!dt){seconds=samples=late=smooth=0;return}
    if(settings.graphics?.dynamic===false)return
    // A single long frame should not trigger a resize. Sustained low FPS should.
    dt=Math.min(dt,.12)
    seconds+=dt;samples++
    if(dt>.022)late++
    const retina=mac&&!mobile&&macFine(settings.graphics)
    if(seconds<(retina?1:1.5))return
    smooth=late<samples*.08?smooth+1:0
    const next=late>samples*.4?Math.max(retina?.7:.8,scale-.1):smooth>=5?Math.min(1,scale+.1):scale
    if(next!==scale){scale=next;smooth=0;buffer()}
    seconds=samples=late=0
  }
  function resize(){
    if(!innerWidth||!innerHeight)return
    scale=1;pace(0)
    canvas.style.filter=toneFilter(settings.graphics)
    gl.shadowMap.enabled=effectsFor(settings).shadows
    buffer()
    cam.aspect=innerWidth/innerHeight
    cam.updateProjectionMatrix()
  }
  resize();window.addEventListener('resize',resize)
  const ready=stage=>layout===keyFor(stage)
  return {size,resize,pace,prepare,ready,drawAtlas:(s,c)=>gl.render(s,c),stats:()=>({...gl.info.render,programs:gl.info.programs.length,reflections:drawWorld?.probe?.refreshes||0,faces:drawWorld?.probe?.faces||0,mirrors:chase.map(s=>s.refreshes||0)}),draw(a,dt,menu,peers=[],showAngle=0,warm=false){
    gl.info.reset()
    if(!ready(a.stage)||vehicle!==settings.model){
      const work=prepare(a)
      while(!work.next().done){}
    }
    clock+=dt
    ghost(a,!menu&&!a.other&&settings.ghost)
    drawPeers(a,peers,dt)
    drawField(a,dt)
    const split=!menu&&!!a.other
    if(!split&&second){
      dropSecondView()
      release(second.root);second=null
    }
    if(!split&&secondFx)secondFx(a,car,dt,false,effectsFor(settings))
    pose(car,a,dt,menu,showAngle)
    if(!split){
      cam.aspect=innerWidth/innerHeight
      return drawOne(a,car,dt,menu,warm,0)
    }
    // Both halves share geometry, textures and one WebGL context. Resolve
    // culling, lights and the view-dependent guide separately for each eye.
    if(second?.id!==a.other.settings.model){
      if(second)release(second.root)
      second=makeCar(a.other.settings.model,settings.season,false,null,mobile?0:1)
      second.id=a.other.settings.model;scene.add(second.root)
    }
    secondFx??=particles(scene,mobile)
    guides[1]??=makeGuide(scene)
    pose(second,a.other,dt,false,0)
    const w=canvas.width,h=canvas.height,mid=Math.floor(w/2)
    gl.setScissorTest(true)
    try{
      for(let seat=0;seat<2;seat++){
        const left=seat?mid:0,width=seat?w-mid:mid
        gl.setScissor(left,0,width,h);gl.setViewport(left,0,width,h)
        cam.aspect=width/h
        car.root.visible=second.root.visible=true
        drawOne(seat?a.other:a,seat?second:car,dt,false,false,seat)
      }
    }finally{
      gl.setScissorTest(false);gl.setViewport(0,0,w,h);gl.setScissor(0,0,w,h)
    }
  }}
  function pose(car,a,dt,menu,showAngle){
    a.surface=drawWorld.surface
    car.paint.color.set(a.settings.paints?.[a.settings.model]??a.model.paint)
    const p=a.road,rel=wrap(a.yaw-p.yaw)
    const t=Math.cos(rel),b=Math.sin(rel),pitch=p.grade*t+p.bank*b,roll=p.bank*t-p.grade*b
    const y=p.y+p.bank*a.offset+.003
    const root=car.root,{fleet,size,trailer}=a.model
    if(car.hitch)trailerPose(car.hitch,p,a.m,a.stage.dir,a.yaw,menu?0:a.yaw-a.trailerYaw,a.offset)
    root.position.set(a.x,y+(a.flight?.lift||0),a.z)
    root.rotation.set(pitch+(a.flight?.pitch||0),-a.yaw,roll+(a.flight?.roll||0),'YXZ')
    if(menu)root.rotateY(showAngle)
    poseBody(car,a,menu)
    car.light(a.weather,a.stage.course,a.m,effectsFor(settings).reflections)
    car.animate(a.speed,a.brake>.1||a.hand>.12,a.gear<0,dt,p,a.m,a.stage.course)
    for(const wheel of car.wheels){
      wheel.rotation.x=-a.wheelSpin*.327/car.radius
    }
    const particlesForCar=car===second?secondFx:fx
    particlesForCar(a,car,dt,!menu&&!a.flight,effectsFor(settings))
  }
  function drawOne(a,car,dt,menu,warm,seat){
    const {root}=car,{fleet,size,trailer}=a.model
    const p=a.road,rel=wrap(a.yaw-p.yaw),t=Math.cos(rel),b=Math.sin(rel)
    const pitch=p.grade*t+p.bank*b,roll=p.bank*t-p.grade*b,y=p.y+p.bank*a.offset+.003
    let {dir,lean,old}=chase[seat]
    guides[1-seat]?.(a,false)
    guides[seat](a,!menu&&guideVisible(a))
    if(!menu&&finish?.stage!==a.stage){
      if(finish)release(finish.group)
      finish=raceGates(scene,a.stage,a.surface?.ground)
      // At race start even the near flags may be outside the frustum.
      // Both end flags have a separate texture. Compile and upload now.
      for(const end of finish.group.children)for(const flag of end.children)prime(flag.material)
    }
    finish?.show(a.m,menu)
    const mode=menu||a.coast||a.flight?0:a.settings.camera||0
    const onboard=mode===2||mode===3
    root.visible=!onboard
    driver=mode===3?a:null
    const effects=effectsFor(settings),motion=effects.motion?1:0,shake=a.hit*.042*motion
    const suspension=a.suspension
    const lift=motion*(suspension?.lift||0),nod=motion*(suspension?.pitch||0),tilt=motion*(suspension?.roll||0)
    cam.clearViewOffset()
    if(menu){
      const ratio=cam.aspect,portrait=ratio<1.06
      cam.fov=portrait?52:36
      const framing=trailer?2.28:fleet?Math.max(size[0]/5.2,size[2]/2.21):1
      const scale=framing*(portrait?Math.max(.94,1.03/ratio):clamp(1.65/ratio,.89,1.4))
      const side=(a.stage.course.key==='xiane'?3.22*a.stage.dir:-3.84)*scale,distance=(vehicle?7.94:7.51)*scale
      const co=Math.cos(a.yaw),si=Math.sin(a.yaw)
      cam.position.set(a.x+side*co-distance*si,y+1.72*scale+side*roll-distance*pitch,a.z+side*si+distance*co)
      if(trailer){
        const centre=new T.Vector3(0,0,2.83).applyQuaternion(root.quaternion)
        cam.position.add(centre)
        cam.lookAt(a.x+centre.x,y+centre.y+1.53,a.z+centre.z)
      }else cam.lookAt(a.x,y+(fleet?size[2]*.41:.63),a.z)
      cam.setViewOffset(innerWidth,innerHeight,-innerWidth*(portrait?.005:.127),-innerHeight*(portrait?.189:.103),innerWidth,innerHeight)
    }else if(a.flight){
      const f=a.flight,d=a.stage.dir
      cam.fov=61
      cam.position.set(p.x-8*p.s*d+p.c*f.side,p.y+4.7,p.z+8*p.c*d+p.s*f.side)
      cam.lookAt(a.x,f.y+size[2]*.5,a.z)
    }else if(onboard){
      const speed=clamp(a.speed/44,0,1),x=Math.sin(a.yaw),z=Math.cos(a.yaw)
      const [nose,side,eye]=driver?driverEye(a.model):[size[0]*.5+.09,0,fleet?1.63:.92]
      cam.position.set(a.x+nose*x+side*z,y+eye+pitch*nose+roll*side+lift+(nod*nose+tilt*side)*.56,a.z-nose*z+side*x)
      cam.fov=(driver?65:62)+speed*5+clamp(1.38-cam.aspect,0,.9)*27
      const ahead=at(a.m+a.stage.dir*(nose+10+speed*10))
      const lead=clamp(wrap(ahead.yaw-p.yaw),-.47,.47)*speed*.18
      const incline=mix(pitch,ahead.grade*t+ahead.bank*b,.32)
      cam.rotation.set(incline-(driver?(fleet?.137:.096):.058)-motion*clamp(a.ax*.001,-.012,.012)+nod*.42,-a.yaw-lead,roll*.58-motion*a.ay*.0016+tilt*.4,'YXZ')
      dir=a.yaw;lean=0
    }else{
      const speed=clamp(a.speed/44,0,1)
      let desired=a.yaw+Math.atan2(a.v,Math.max(4,Math.abs(a.u)))*.5
      if(old!==a||a.cameraReset){dir=desired;lean=0;a.cameraReset=false}
      dir+=wrap(desired-dir)*(1-Math.exp(-dt*8.6))
      lean=motion?mix(lean,-a.ay*.0025,dt*5):0
      const close=mode===1,high=mode===4
      const tail=trailer?trailer.pin+trailer.tail:size[0]/2
      const dist=(fleet?tail+(close?7.46:9.32)+(trailer?1.78:0):(close?5.23:7.22)+(vehicle?.35:0))+speed*.69+(high?2:0)
      const height=(fleet?size[2]+(close?2.64:4.46)+(trailer?1.14:0):close?1.91:2.78)+(high?(fleet?3.3:2.94):0)
      const z=Math.cos(dir),x=Math.sin(dir)
      cam.fov=(close?58:53)+speed*9+(cam.aspect<1.2?10:0)
      cam.position.set(a.x-dist*x+shake*(rnd()-.5),y+height-pitch*dist+lift*.35+shake*(rnd()-.5),a.z+z*dist)
      // On hairpins, keep the chase camera on this leg of the road and
      // clear of the retaining wall, even during a sideways slide.
      const rear=locate(cam.position.x,cam.position.z,a.m-dist*t)
      const behind=pavement(rear,rear.m,rear.offset)
      const lot=turnout(a.m,dist)
      const parking=lot?clamp((lot.s*a.offset-widthAt(a.m)+.7)/3.8,0,1):0
      // Tall chase rigs pass under portal lintels and ceiling luminaires.
      const bore=fleet||high?transition(tunnelDepth(tunnels(a.stage.course),behind.m),-25,-3):0
      const limit=widthAt(behind.m)+cycleRoom(behind.m,Math.sign(behind.offset),a.stage)+bayWidth(behind.m,Math.sign(behind.offset),a.stage.course.key)-.18-bore*.91
      const open=lot&&insideLot(lot,cam.position.x,cam.position.z,.7)
      const push=(clamp(behind.offset,-limit,limit)-behind.offset)*(open?0:1-parking)
      cam.position.x+=behind.c*push;cam.position.z+=behind.s*push
      cam.position.y=Math.max(cam.position.y,behind.y+behind.bank*(behind.offset+push)+1.4)
      if(bore)cam.position.y=mix(cam.position.y,behind.y+behind.bank*(behind.offset+push)+5.06,bore)
      const forward=a.stage.dir
      const ahead=at(a.m+forward*(9+speed*13))
      const turn=clamp(wrap(ahead.yaw-p.yaw),-.65,.65)*clamp(a.u/16,0,1)*clamp(forward*t,0,1)
      const aim=mix(8,2.1,parking)
      if(parking){
        // Pull in near walls and keep the eye below the forecourt canopy.
        // Keep the original steering direction when backing out of a stall.
        const roof=lot.kind==='fuel'||lot.kind==='service'
        const eye=roof?Math.min(4.82,height+1.1):height+(high?.5:1.24)
        const arm=tail+(fleet?4.2:3.52)
        cam.position.x=mix(cam.position.x,a.x-arm*x,parking)
        cam.position.z=mix(cam.position.z,a.z+arm*z,parking)
        cam.position.y=mix(cam.position.y,y+eye-arm*pitch,parking)
      }
      cam.lookAt(a.x+aim*x+1.55*z*turn,y+(fleet?2.42+bore*1.07:high?1.02:.79)+pitch*aim+lift*.33,a.z-aim*z+1.55*x*turn);cam.rotateZ(lean+.065*tilt)
    }
    if(a.coast){
      const f=a.coast,x=Math.sin(a.yaw),z=Math.cos(a.yaw)
      cam.position.y+=1.36*f*(fleet?1-transition(tunnelDepth(tunnels(a.stage.course),a.m),-35,-6):1)
      cam.position.x-=x*f*1.45;cam.position.z+=z*f*1.45
      const aim=8-5*f
      cam.lookAt(a.x+x*aim,y+(fleet?1.25:.79)+pitch*aim,a.z-z*aim)
    }
    cam.updateProjectionMatrix()
    if(!driver)chase[seat].next=0
    glass=driver?rearView(a,seat,pitch):null
    drawWorld(a,cam,clock,settings.quality,gl,false,seat)
    chase[seat].dir=dir;chase[seat].lean=lean;chase[seat].old=a
    // At this point the active lights, forest instances and guide are known.
    // Keep the loading overlay live while the driver compiles new programs.
    if(warm&&cold&&parallel){
      const target=scene
      return gl.compileAsync(target,cam).then(()=>{
        if(scene===target)render(a,seat)
      })
    }
    // Nearby chase cameras can sample one directional shadow map. A large
    // gap or a hidden onboard car requires independent caster sets.
    const share=seat===1&&!onboard&&![2,3].includes(a.other.settings.camera)&&
      (a.x-a.other.x)**2+(a.z-a.other.z)**2<14**2
    const update=gl.shadowMap.autoUpdate
    if(share)gl.shadowMap.autoUpdate=false
    try{render(a,seat)}finally{gl.shadowMap.autoUpdate=update}
  }
  function render(a,seat){
    const effects=effectsFor(settings)
    const enabled=!mobile&&!a.other&&(effects.occlusion||effects.atmosphere)
    const compact=compactMac()
    if(!enabled||compact!==compactPass){optics?.dispose();optics=undefined;compactPass=compact}
    if(enabled&&optics===undefined)optics=desktopOptics(gl,compact)
    if(enabled&&optics)optics.draw(scene,cam,drawWorld.solar,a.weather,effects,outputPixels)
    else gl.render(scene,cam)
    drawWorld.captureRain?.(gl,cam,a)
    while(warmSurfaces.length){
      const mesh=warmSurfaces.pop()
      mesh.removeFromParent()
      mesh.geometry.dispose()
    }
    if(driver){drawCabin??=cabin(mac&&!mobile);drawCabin(gl,driver,cam.aspect,glass,clock,seat)}
    cold=false
    if(retired.size){
      for(const material of retired)material.dispose()
      retired.clear()
    }
  }
}
