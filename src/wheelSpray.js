import * as T from 'three'
import {tunnels,tunnelDepth,transition} from './tunnels.js'
import {clamp} from './track.js'

// Airborne droplets and fine mist share one instanced quad. Orient the
// streaks in view space so each camera, including the rear mirror, sees
// their projected velocity. Powder expands faster and hangs in the air.
function plume(scene,mobile){
  const capacity=mobile?88:248
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
  g.setIndex([0,1,2,0,2,3])
  function stream(name,n){
    const attr=new T.InstancedBufferAttribute(new Float32Array(capacity*n),n)
    g.setAttribute(name,attr.setUsage(T.DynamicDrawUsage))
    return attr
  }
  const center=stream('center',4),motion=stream('motion',3),shape=stream('shape',4)
  const tint={value:new T.Color()}
  const mesh=new T.Mesh(g,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{tint},
    vertexShader:`
      attribute vec3 motion;
      attribute vec4 center,shape;
      varying vec4 particle;
      varying float clearance;
      void main(){
        vec4 p=viewMatrix*vec4(center.xyz,1.);
        vec2 d=(mat3(viewMatrix)*motion).xy;
        float span=length(d);
        vec2 axis=span>.001?d/span:vec2(0.,1.);
        vec2 corner=vec2(axis.y,-axis.x)*position.x*shape.x
                   +axis*position.y*(shape.x+min(.086,span*shape.y));
        // A camera-facing card can cut straight through the road. Project
        // each corner onto world up and feather the contact in metres,
        // without another depth pass or a screen-space texture read.
        clearance=(center.w+dot(corner,viewMatrix[1].xy)-.012)/(.025+.44*shape.x);
        p.xy+=corner;
        particle=vec4(position.xy,shape.zw);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform vec3 tint;
      varying vec4 particle;
      varying float clearance;
      void main(){
        float falloff=clamp(1.-dot(particle.xy,particle.xy),0.,1.);
        float alpha=particle.z*mix(falloff,falloff*falloff*falloff,particle.w);
        gl_FragColor=vec4(tint,alpha*smoothstep(0.,1.,clearance));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  mesh.visible=mesh.frustumCulled=false
  scene.add(mesh)
  const drops=Array.from({length:capacity},()=>({p:new T.Vector3(),v:new T.Vector3(),life:0}))
  let head=0,seed=937
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  function spawn(prev,next,f,side,axis,snow,power,intensity,velocity,slip){
    // A broad, soft wake plus a faster outward fan of individual drops.
    const count=mobile?2:4
    for(let i=0;i<count;i++){
      const o=drops[head++%capacity],mist=i===0
      const spread=(.56+random()*(mist?2.2:4.5))*(.42+power*.74)
      const rise=(.65+random()*(mist?1.4:3.9))*(.47+power*.64)
      const roll=velocity*(.08+random()*.24)
      o.p.lerpVectors(prev,next,f)
      o.p.y+=.06
      o.v.set(side*spread+slip*.28,0,-roll).applyQuaternion(axis)
      o.v.y+=rise
      o.height=.06;o.rise=rise
      o.gravity=mist?(snow?2.6:4.2):snow?8.2:12.4
      o.life=o.duration=(mist?(snow?.58:.34):.21)+random()*(snow?.29:.17)
      o.radius=mist?.16+random()*.13:(snow?.017:.008)+random()*.012
      o.alpha=intensity*(mist?(snow?.28:.20):.68)*(mobile?1.32:1)
      o.mist=mist?1:0
    }
  }
  function update(dt,enabled,snow,day){
    if(!enabled&&!mesh.visible)return
    let n=0
    for(const o of drops){
      if(!enabled)o.life=0
      if(o.life<=0)continue
      o.life-=dt
      o.rise-=dt*o.gravity
      o.height+=o.rise*dt
      if(o.height<0||o.life<=0){o.life=0;continue}
      o.v.y-=dt*o.gravity
      o.p.addScaledVector(o.v,dt)
      const t=1-o.life/o.duration
      const size=o.radius+(snow?.93:.68)*t*o.mist
      const lift=.18*size*o.mist
      center.setXYZW(n,o.p.x,o.p.y+lift,o.p.z,o.height+lift)
      motion.setXYZ(n,o.v.x,o.v.y,o.v.z)
      shape.setXYZW(n,size,o.mist?.009:snow?.001:.006,o.alpha*(1-t)*(1-t),o.mist)
      n++
    }
    mesh.visible=n>0
    g.instanceCount=n
    if(n){
      center.needsUpdate=motion.needsUpdate=shape.needsUpdate=true
      tint.value.set(snow?0xf3f7ff:0xd1e3f1).multiplyScalar(.16+.84*day)
    }
  }
  return {spawn,update,prime(){g.instanceCount=0;mesh.visible=true}}
}

// Each stroke is a strip between two consecutive wheel contacts. The
// shader softens the edge, and lets rain refill a rut much sooner than snow.
function wake(scene,mobile){
  const count=mobile?106:216
  const g=new T.BufferGeometry()
  const coords=new T.BufferAttribute(new Float32Array(count*8*3),3).setUsage(T.DynamicDrawUsage)
  const ink=new T.BufferAttribute(new Float32Array(count*8*2),2).setUsage(T.DynamicDrawUsage)
  const indices=[]
  for(let n=0;n<count*8;n+=4)indices.push(n,n+1,n+2,n+2,n+1,n+3)
  g.setIndex(indices);g.setAttribute('position',coords);g.setAttribute('stroke',ink)
  const clock={value:0},tint={value:new T.Color()}
  const mesh=new T.Mesh(g,new T.ShaderMaterial({
    uniforms:{clock,tint},transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:`
      attribute vec2 stroke;
      uniform float clock;
      varying vec2 ink;
      void main(){
        ink=vec2(stroke.x,max(0.,1.-(clock-stroke.y)));
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform vec3 tint;
      varying vec2 ink;
      void main(){
        float alpha=ink.y*(1.-smoothstep(.38,1.,abs(ink.x)));
        gl_FragColor=vec4(tint,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  mesh.visible=mesh.frustumCulled=false
  scene.add(mesh)
  let next=0,total=0,expiry=0
  function update(dt,enabled,snow,day){
    clock.value+=dt/(snow?4.2:.67)
    if(!enabled||clock.value>=expiry){
      total=next=0
      mesh.visible=false
    }
    tint.value.set(snow?0x596374:0x182533).multiplyScalar(.13+.87*day)
  }
  function draw(prev,current,amount,snow,fleet){
    const offset=next*8,width=fleet?.204:.152
    const t=clock.value-1+amount*(snow?.65:.29)
    for(let end=0;end<2;end++){
      const pair=end?current:prev
      const span=width/pair[0].distanceTo(pair[1])
      for(let i=0;i<2;i++){
        const p=pair[i],q=pair[1-i],d=(i?1:-1)*span
        for(let side=-1;side<=1;side+=2){
          const k=side*d
          const index=offset+i*4+end*2+(side+1)/2
          coords.setXYZ(index,p.x+k*(p.x-q.x),p.y+.013+k*(p.y-q.y),p.z+k*(p.z-q.z))
          ink.setXY(index,side,t)
        }
      }
    }
    coords.clearUpdateRanges();coords.addUpdateRange(offset*3,24);coords.needsUpdate=true
    ink.clearUpdateRanges();ink.addUpdateRange(offset*2,16);ink.needsUpdate=true
    total=Math.min(count,total+1);next=(next+1)%count
    g.setDrawRange(0,total*12)
    mesh.visible=true
    expiry=t+1
  }
  return {draw,update,prime(){g.setDrawRange(0,0);mesh.visible=true}}
}

export function wheelSpray(scene,mobile){
  const cloud=plume(scene,mobile),tracks=wake(scene,mobile)
  let primed=false
  const pair=()=>[new T.Vector3(),new T.Vector3()]
  const current=pair(),last=pair(),stamped=pair(),axis=new T.Quaternion()
  let owner=null,linked=false,spacing=0,wasSnow=false,backing=false
  return (a,vehicle,dt,running,effects)=>{
    const {rain,snow,daylight}=a.weather,powder=snow>rain
    const falling=Math.max(rain,snow)
    const active=running&&falling>.04&&(effects.spray||effects.marks)
    let reset=!active||owner!==a||wasSnow!==powder
    owner=active?a:null;wasSnow=powder
    if(active){
      const {root,hitch,uprights,radius,wheels}=vehicle
      const reverse=a.u<0,rig=hitch&&!reverse
      axis.copy(root.quaternion)
      if(rig)axis.multiply(hitch.quaternion)
      for(let i=0;i<2;i++){
        const hub=rig?wheels[i*4+3].parent:uprights[i*2+(reverse?0:1)]
        const p=current[i].copy(hub.position)
        p.y-=radius
        if(rig)p.applyQuaternion(hitch.quaternion).add(hitch.position)
        p.applyQuaternion(root.quaternion).add(root.position)
      }
      const dist=current[0].distanceTo(last[0])
      reset||=reverse!==backing||dist>Math.max(2,dt*a.speed*1.9+.7)
      backing=reverse
      if(reset){spacing=0;linked=false}
      const rear=((current[0].x+current[1].x)*.5-a.x)*a.road.s-((current[0].z+current[1].z)*.5-a.z)*a.road.c
      const exposure=1-transition(tunnelDepth(tunnels(a.stage.course),a.m+rear),-2,10)
      const amount=falling*exposure
      if(amount>.03&&dt>0){
        const power=clamp((a.speed-1.8)/29,0,1)
        if(effects.spray&&!reset&&power>0){
          const step=mobile?.62:.44
          const strength=amount*Math.min(1,power*2.8)*(.62+.47*power)
          for(let d=step-spacing;d<=dist;d+=step){
            for(let i=0;i<2;i++)cloud.spawn(last[i],current[i],d/dist,i?1:-1,axis,powder,power,strength,a.u,a.v)
          }
          spacing=(spacing+dist)%step
        }
        if(effects.marks){
          if(!linked||current[0].distanceToSquared(stamped[0])>.12){
            if(linked)tracks.draw(stamped,current,amount,powder,a.model.fleet)
            for(let i=0;i<2;i++)stamped[i].copy(current[i])
          }
          linked=true
        }else linked=false
      }else if(amount<=.03)linked=false
      for(let i=0;i<2;i++)last[i].copy(current[i])
    }
    cloud.update(dt,!reset&&effects.spray,powder,daylight)
    tracks.update(dt,!reset&&effects.marks,powder,daylight)
    // Compile with the actual colour target while the course is loading.
    // Zero counts avoid a visible splash or tyre prints at standstill.
    if(!primed&&running&&(active||a.settings?.weather===3)){
      primed=true
      if(effects.spray)cloud.prime()
      if(effects.marks)tracks.prime()
    }
    return falling>.18
  }
}
