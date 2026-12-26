import {mirrorUniforms} from './reflections.js'
import {rainFilm} from './wet.js'
import * as T from 'three'
import {clamp,mix,at,widthAt,current} from './track.js'
import {canvasMap} from './car.js'
import {tunnels,tunnelDepth,transition} from './tunnels.js'

export const skies=['晴朗','雨天','降雪','动态']
export const times=['白昼','黄昏','夜间','昼夜循环']
export function conditions(settings,t=0){
  const w=settings.weather||0,h=settings.hour||0
  const wave=.5-.5*Math.cos(t*Math.PI/60)
  const precipitation=w===3?clamp(wave*1.6-.17,0,1):w?1:0
  const snow=w===2||w===3&&settings.season===3
  const sun=h===3?Math.cos(t*Math.PI/360):[1,.11,-1][h]
  return {rain:snow?0:precipitation,snow:snow?precipitation:0,
    daylight:clamp((sun+.4)/.86,0,1),dusk:clamp(1-Math.abs(sun-.11)*3.1,0,1),
    traction:1-precipitation*(snow?.44:.235)}
}
export function climate(scene,sky,sun,asphalt,season,ring,lamps,level,fixtures,probe){
  const hemi=scene.children.find(o=>o.isHemisphereLight)
  const baseSun=sun.color.clone(),fog=scene.fog.color.clone(),density=scene.fog.density
  const env=new T.Vector4(1,0,0,0),uniform={value:env}
  const filmClock={value:new T.Vector2()},vehiclePose={value:new T.Vector4()},tailState={value:new T.Vector3()}
  const solarAxis=sky.material.uniforms.sunDir
  const road=asphalt,{urban,motorway,loose}=current
  // Each tier has a distinct program key. Keep the phone path at one
  // asphalt sample and vary the street lighting in the vertex stage.
  road.defines={...road.defines,...probe&&{PROJECTED_STREET:1},...urban&&{LIT_AVENUE:1},...level>=2&&{FINE_SURFACE:1},...loose&&{LOOSE_SURFACE:1}}
  road.onBeforeCompile=s=>{
    Object.assign(s.uniforms,probe,{climate:uniform,solarAxis,vehiclePose,tailState,filmClock})
    s.vertexShader=`varying vec3 roadPoint;varying vec3 laneUV;
      #ifdef LIT_AVENUE
        attribute float streetLux;
        varying float pool;
      #endif
      #ifdef COVERED_ROAD
        attribute float exposure;
      #endif
    `+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      #ifdef LIT_AVENUE
        pool=streetLux;
      #endif
      roadPoint=position;
      laneUV=vec3(uv,1.);
      #ifdef COVERED_ROAD
        laneUV.z=exposure;
      #endif
    `)
    s.fragmentShader=(probe?mirrorUniforms:'')+`uniform vec2 filmClock;
      uniform vec3 solarAxis,tailState;
      uniform vec4 vehiclePose;
      varying vec3 roadPoint;varying vec3 laneUV;uniform vec4 climate;
      #ifdef LIT_AVENUE
        varying float pool;
      #endif
    `+s.fragmentShader.replace('#include <opaque_fragment>',`
      float noiseWet=.51+.23*sin(roadPoint.x*1.15+roadPoint.z*.47)
        +.15*sin(roadPoint.z*3.4+roadPoint.x*.91)+.11*sin(roadPoint.x*5.6-roadPoint.z*.8);
      float wet=climate.z*laneUV.z*(.37+.63*noiseWet);
      vec3 eye=normalize(vViewPosition);
      float fresnel=pow(1.-clamp(dot(eye,normal),0.,1.),4.);
      outgoingLight+=wet*wet*fresnel*vec3(.058,.083,.106)*(.22+.78*climate.x);
      #ifdef LIT_AVENUE
        float rut=abs(fract(laneUV.x*3.)-.5);
      #else
        float rut=abs(fract(laneUV.x*2.)-.5);
      #endif
      float track=smoothstep(.03,.19,abs(rut-.23));
      float grain=sampledDiffuseColor.g;
      float coating=clamp(.22+track*.57+.15*sin(laneUV.y*.68+laneUV.x*9.)+(grain-.14)*3.,0.,1.);
      outgoingLight=mix(outgoingLight,outgoingLight*.52+vec3(.023,.051,.071)*climate.x,wet);
      #ifdef FINE_SURFACE
        // Two non-aligned scales of aggregate and patching, attenuated
        // by the texture mip chain. Keep the highlights in world space.
        vec2 patchUV=mat2(.83,.55,-.55,.83)*roadPoint.xz;
        float aggregate=texture2D(map,patchUV*.38).g;
        float mottling=texture2D(map,patchUV*.026).r;
        float closeUp=1.-smoothstep(22.,94.,length(vViewPosition));
        #ifdef LOOSE_SURFACE
          outgoingLight*=1.+clamp((aggregate-.24)*.68,-.16,.16)*closeUp;
        #else
          outgoingLight*=1.+clamp((aggregate-.128)*1.6+(mottling-.11)*.8,-.17,.14)*closeUp;
          vec3 ray=reflect(-eye,normal);
          vec3 skyRay=inverseTransformDirection(ray,viewMatrix);
          float glaze=clamp(.18+(aggregate-.092)*1.8,0.,.5);
          float glint=pow(max(0.,dot(skyRay,solarAxis)),22.);
          outgoingLight+=laneUV.z*fresnel*glaze*(.13+wet)*climate.x*
            (vec3(.11,.165,.226)+glint*vec3(.69,.52,.31));
        #endif
      #endif
      #ifdef LIT_AVENUE
        // The same fixtures feed both near dynamic lighting and distant,
        // view-independent pools. Wet pavement elongates the warm reflection.
        float across=abs(laneUV.x-.5)*2.;
        float band=1.-smoothstep(.03,.29,abs(across-.79)+.2*(.13-grain));
        vec3 glow=vec3(1.,.69,.4)*(1.-climate.x+climate.y*.24);
        outgoingLight+=glow*((.006+.036*pool)*(.62+.38*across)
          +wet*fresnel*(.08+.64*pool)*band*(.51+grain*3.));
        outgoingLight+=vec3(.018,.026,.041)*fresnel*(1.-climate.x);
      #endif
      ${rainFilm}
      outgoingLight+=vec3(.32,.34,.37)*climate.w*laneUV.z*coating*(.1+climate.x*.68);
      #include <opaque_fragment>`)
  }
  sky.material.uniforms.climate=uniform
  sky.material.uniforms.haze={value:scene.fog.color}
  sky.material.fragmentShader='uniform vec3 haze;uniform vec4 climate;\n'+sky.material.fragmentShader.replace('gl_FragColor=vec4(rgb,1.);',`
    float storm=climate.z+climate.w;
    vec3 night=mix(vec3(.037,.051,.102),vec3(.002,.005,.021),smoothstep(0.,.5,e));
    night+=smoothstep(.998,.9999,hash(floor(d.xz*500.)))*smoothstep(.19,.64,e)*.62;
    rgb=mix(rgb,mix(vec3(.43,.5,.56),vec3(.11,.15,.21),f),storm*.94);
    rgb=mix(night,rgb,climate.x);
    rgb+=climate.y*vec3(1.,.253,.032)*exp(-e*6.)*(.86-.49*storm);
    rgb=mix(rgb,haze,storm*(1.-smoothstep(.075,.38,e)));
    gl_FragColor=vec4(rgb,1.);`)
  scene.traverse(o=>{
    const mat=o.material
    if(!mat?.userData.windows)return
    mat.onBeforeCompile=s=>{
      s.uniforms.climate=uniform
      s.fragmentShader='uniform vec4 climate;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
        vec2 flatId=floor(vMapUv*vec2(4.,8.));
        float occupancy=fract(sin(dot(flatId,vec2(58.2,813.5)))*4358.);
        vec3 windowTint=texture2D(map,vMapUv).rgb;
        float pane=step(.025,windowTint.b-windowTint.r);
        outgoingLight+=vec3(1.,.57,.21)*pane*step(.58,occupancy)*(1.-climate.x)*.76;
        #include <opaque_fragment>`)
    }
  })
  const lights=[-1,1].map(side=>{
    const light=new T.SpotLight(0xe6f1ff,0,68,.28,.72,1.46)
    scene.add(light,light.target)
    return {light,side}
  })
  // Reuse the nearest overhead pools instead of allocating lights per lamppost.
  const pools=Array.from({length:4},()=>{
    const o=new T.PointLight(0xffd59e,0,24,1.42);scene.add(o);return o
  })
  const tex=canvasMap(64,64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,32)
    g.addColorStop(0,'white');g.addColorStop(.19,'#ffeaafab');g.addColorStop(1,'#ffbb6500')
    c.fillStyle=g;c.fillRect(0,0,64,64)
  })
  const bulbs=new T.BufferGeometry().setFromPoints(lamps)
  const lamp=new T.Points(bulbs,new T.PointsMaterial({map:tex,size:2.9,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  scene.add(lamp)
  const count=1700,field=new Float32Array(count*6)
  const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(field,3)
  geo.setAttribute('position',pos)
  const rain=new T.LineSegments(geo,new T.LineBasicMaterial({color:0xcbdcf3,transparent:true,depthWrite:false}))
  const flakes=new T.Points(geo,new T.PointsMaterial({color:0xf4f9ff,map:tex,size:.085,transparent:true,depthWrite:false}))
  rain.frustumCulled=flakes.frustumCulled=false;scene.add(rain,flakes)
  const seeds=Float32Array.from({length:count*3},(_,i)=>Math.sin(i*92.034)*499.6)
  const colour=new T.Color()
  // Changing the number of visible lights recompiles every lit material.
  // Keep a fixed light budget on tunnel routes, fading intensities instead.
  const bores=tunnels(current)
  const portals=bores.flatMap(([lo,hi])=>[
    {...at(lo),m:lo,dir:1},{...at(hi),m:hi,dir:-1}
  ])
  const stable=bores.length>0||urban
  return (a,t,quality,effects)=>{
    const enhanced=effects.lighting
    const {daylight:day,dusk,rain:r,snow:s}=a.weather||conditions(a.settings,t)
    const depth=tunnelDepth(bores,a.m),storm=r+s
    const inside=transition(depth,-12,8)
    const night=1-day
    env.set(day,dusk,r,s)
    filmClock.value.set(t,effects.reflections?1:0)
    vehiclePose.value.set(a.x,a.z,Math.sin(a.yaw),-Math.cos(a.yaw))
    const trailer=a.model.trailer
    tailState.value.set(trailer?trailer.pin+trailer.tail:a.model.size[0]*.5,a.model.size[1]*.37,Math.max(a.brake||0,a.hand||0))
    sun.color.copy(baseSun).lerp(colour.set(0xff9345),dusk).lerp(colour.set(0x829fc5),night)
    sun.intensity=(season===3?1.8:2.44)*(.075+.925*day)*(1-storm*.81)
    sun.shadow.intensity=(.86-.29*storm)*(.53+.47*day)
    hemi.groundColor.set(0x9da6bd).lerp(colour.set(0xc89b84),dusk).lerp(colour.set(0x657a99),night)
    hemi.intensity=mix(.24+day*1.28,1.07,inside)
    hemi.color.set(0xfff8f2).lerp(colour.set(0x839bca),night)
    scene.fog.color.copy(fog).lerp(colour.set(0xf09d6b),dusk).lerp(colour.set(0x19263c),night)
    scene.fog.density=density+storm*.0023+night*.001
    const exterior=Math.max(night,dusk*.48,storm*.45)
    const power=Math.max(exterior,inside*.68)
    const c=Math.cos(a.yaw),v=Math.sin(a.yaw),y=a.road.y+a.offset*a.road.bank
    for(const head of lights){
      const {light}=head,side=enhanced?head.side:0
      light.visible=(stable||power>.02)&&(enhanced||head.side===1)
      if(!light.visible)continue
      light.angle=enhanced?.28:.34
      light.intensity=power*(enhanced?585:1070)
      const reach=a.model.fleet?a.model.size[0]/2+.12:2.16,span=a.model.fleet?.94:.68
      light.position.set(a.x+v*reach+side*c*span,y+.76,a.z-c*reach+side*v*span)
      light.target.position.set(a.x+v*23+c*side*1.8,y+a.road.grade*a.stage.dir*23-.79,a.z-c*23+v*side*1.8)
    }
    lamp.visible=lamps.length>0&&(stable||exterior>.07);lamp.material.opacity=exterior
    for(let i=0;i<pools.length;i++){
      if(!enhanced&&(i===0||i===3)){pools[i].visible=false;continue}
      const m=32*(Math.round(a.m/32)+(i-1)*a.stage.dir)
      const o=pools[i],p=at(m),lampDepth=tunnelDepth(bores,m)
      const active=m>=0&&m<a.stage.course.length&&(urban?fixtures.has(m):motorway?lampDepth<0&&m%96===0:ring?lampDepth<0:a.stage.course.key==='lake'&&m<960)
      o.visible=stable||power>.02&&active
      // Keep each pool attached to its fixture. Fade out before reusing
      // the light on the other side of the car, including in Smooth mode.
      const reach=enhanced?64:32,dist=(m-a.m)*a.stage.dir
      const weight=stable?1-transition(Math.abs(dist-16),reach-11,reach):1
      o.intensity=(lampDepth>=0?36:active?exterior*(urban?188:135):0)*weight
      const u=lampDepth>=0?0:urban?4.34:motorway?-2.2:a.stage.dir*(widthAt(m)-1.1)
      o.position.set(p.x+p.c*u,p.y+(lampDepth>=0?5.23:urban||motorway?8.48:6.9),p.z+p.s*u)
    }
    rain.visible=effects.weather&&r>.01&&depth<30;flakes.visible=effects.weather&&s>.01&&depth<30
    if(!rain.visible&&!flakes.visible)return
    const total=Math.floor(count*storm*(quality?1:.38))
    rain.material.opacity=(.18+day*.11)*r;flakes.material.opacity=.88*s
    // Clip precipitation against the actual portal plane, independently
    // of the chase camera. The particle box has a 27.6 m half-diagonal.
    const portal=portals.find(p=>Math.abs(a.m-p.m)<30)
    let used=0
    const wrap=(x,w)=>x-w*Math.floor(x/w)
    for(let i=0;i<total;i++){
      const j=i*3
      const x=wrap(seeds[j]+t*(r?2:.61)+Math.sin(t+seeds[j])*.45-a.x,39)-19.5+a.x
      const z=wrap(seeds[j+1]-a.z,39)-19.5+a.z
      if(portal&&((x-portal.x)*portal.s-(z-portal.z)*portal.c)*portal.dir>0)continue
      const k=6*used++
      const h=y+wrap(seeds[j+2]-t*(r?21:2.1),14)-2
      field[k]=x;field[k+1]=h;field[k+2]=z;field[k+3]=x+(r?.044:.23);field[k+4]=h-(r?.32:.47);field[k+5]=z+.028
    }
    geo.setDrawRange(0,used*2)
    if(used){pos.clearUpdateRanges();pos.addUpdateRange(0,used*6);pos.needsUpdate=true}
  }
}
