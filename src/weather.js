import {mirrorUniforms} from './reflections.js'
import {lightPavement} from './localLights.js'
import {precipitation} from './precipitation.js'
import {weatherSurface} from './wet.js'
import {surfaceCover} from './surfaceCover.js'
import {rainUniforms} from './rainView.js'
import {mineralTexture,pavementGLSL,runoffTexture} from './surface.js'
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
export function climate(scene,sky,sun,asphalt,season,ring,lamps,level,fixtures,probe,paint,rail,strip){
  const hemi=scene.children.find(o=>o.isHemisphereLight)
  const baseSun=sun.color.clone(),fog=scene.fog.color.clone(),density=scene.fog.density
  const env=new T.Vector4(1,0,0,0),uniform={value:env}
  const filmClock={value:new T.Vector2()},vehiclePose={value:new T.Vector4()},tailState={value:new T.Vector3()}
  const localPool={value:new T.Vector3()}
  const solarAxis=sky.material.uniforms.sunDir
  const road=asphalt,{urban,motorway,loose}=current
  const link=current.pavedLink&&new T.Vector2(...current.pavedLink)
  const fine=level>=2&&!road.userData.compact
  const mineral=fine?mineralTexture():null,runoff=runoffTexture()
  const roadLamps=Array.from({length:4},()=>new T.Vector4(0,0,0,0))
  road.addEventListener('dispose',()=>{mineral?.dispose();runoff.dispose()})
  // A packed runoff sample is only used in precipitation. The phone
  // shader keeps the inexpensive interpolated lighting from the vertex stage.
  road.defines={...road.defines,...probe&&{PROJECTED_STREET:1},...strip&&{RAIN_VIEW:1},...urban&&{LIT_AVENUE:1},...fine&&{FINE_SURFACE:1},
    ...(road.userData.compact?{COMPACT_ROAD:1}:{ROAD_REPAIRS:1}),...loose&&{LOOSE_SURFACE:1}}
  road.onBeforeCompile=s=>{
    s.uniforms.runoff={value:runoff}
    s.uniforms.roadLamps={value:roadLamps}
    if(mineral)s.uniforms.mineralMap={value:mineral}
    if(link)s.uniforms.linkLimits={value:link}
    Object.assign(s.uniforms,probe,strip,{climate:uniform,solarAxis,vehiclePose,tailState,filmClock})
    s.vertexShader=`varying vec3 roadPoint;varying vec4 laneUV;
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
      laneUV=vec4(uv,1.,.51+.233*sin(position.x*.313+position.z*.195)
        +.16*sin(position.x*.103-position.z*.419)+.096*sin(position.x*.527-position.z*.083));
      #ifdef COVERED_ROAD
        laneUV.z=exposure;
      #endif
    `)
    lightPavement(s,localPool,'roadPoint')
    s.fragmentShader=(probe?mirrorUniforms:strip?rainUniforms:'')+`uniform vec2 filmClock;
      uniform sampler2D runoff;
      uniform vec4 roadLamps[4];
      #ifdef FINE_SURFACE
        uniform sampler2D mineralMap;
      #endif
      #ifdef LINK_DECK
        uniform vec2 linkLimits;
      #endif
      uniform vec3 solarAxis,tailState;
      uniform vec4 vehiclePose;
      varying vec3 roadPoint;varying vec4 laneUV;uniform vec4 climate;
      #ifdef LIT_AVENUE
        varying float pool;
      #endif
    `+s.fragmentShader.replace('#include <opaque_fragment>',`
      ${pavementGLSL}
      #ifdef LIT_AVENUE
        // The same fixtures feed both near dynamic lighting and distant,
        // view-independent pools. Wet pavement elongates the warm reflection.
        float across=abs(laneUV.x-.5)*2.;
        float band=1.-smoothstep(.03,.29,abs(across-.79)+.2*(.13-grain));
        vec3 glow=vec3(1.,.69,.4)*(1.-climate.x+climate.y*.24);
        // The distant pool is baked in road coordinates. Near point
        // lights add moving highlights but no longer turn the street on.
        outgoingLight+=glow*((.009+.075*pool)*(.56+.44*across)
          +wet*fresnel*(.08+.64*pool)*band*(.51+grain*3.));
        outgoingLight+=vec3(.018,.026,.041)*fresnel*(1.-climate.x);
      #endif
      ${weatherSurface}
      #include <opaque_fragment>`)
  }
  surfaceCover(scene,uniform,runoff,paint,rail,!!road.defines.COVERED_ROAD,{
    strip,probe,localPool,compact:road.userData.compact,
    lights:{filmClock,vehiclePose,tailState,roadLamps:{value:roadLamps}}
  })
  sky.material.uniforms.climate=uniform
  scene.traverse(o=>{
    const mat=o.material
    if(!mat?.userData.windows)return
    mat.onBeforeCompile=s=>{
      s.uniforms.climate=uniform
      s.fragmentShader='uniform vec4 climate;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
        vec2 flatId=floor(vMapUv*vec2(4.,8.));
        float occupancy=fract(sin(dot(flatId,vec2(58.2,813.5)))*4358.);
        vec3 windowTint=texture2D(map,vMapUv).rgb;
        float pane=smoothstep(.021,.085,windowTint.b-windowTint.r);
        float grazing=1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
        outgoingLight+=vec3(.077,.126,.177)*grazing*grazing*climate.x*pane;
        vec3 room=mix(vec3(1.,.52,.2),vec3(.64,.76,.88),step(.92,occupancy));
        outgoingLight+=room*pane*step(.58,occupancy)*(1.-climate.x)*(.47+windowTint.g);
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
    g.addColorStop(0,'white');g.addColorStop(.085,'#fff5d6de')
    g.addColorStop(.22,'#ffe5ad60');g.addColorStop(.48,'#ffd19220')
    g.addColorStop(.74,'#ffc48008');g.addColorStop(1,'#ffbb6500')
    c.fillStyle=g;c.fillRect(0,0,64,64)
  })
  const bulbs=new T.BufferGeometry().setFromPoints(lamps)
  const lamp=new T.Points(bulbs,new T.PointsMaterial({map:tex,sizeAttenuation:false,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  lamp.name='street lamp glow'
  // PointsMaterial normally uses the main canvas height even when drawing
  // a 320 x 80 mirror. Size the glow for the active viewport and lens.
  const viewport=new T.Vector4(),lampPixels={value:new T.Vector3()}
  lamp.onBeforeRender=(gl,_,cam)=>{
    gl.getCurrentViewport(viewport)
    const h=viewport.w,short=Math.min(h,viewport.z)
    lampPixels.value.set(.38*h*cam.projectionMatrix.elements[5],
      clamp(short*.0036,1.6,5.4),clamp(short*.041,3.5,72))
  }
  lamp.material.onBeforeCompile=s=>{
    s.uniforms.lampPixels=lampPixels
    s.vertexShader='uniform vec3 lampPixels; varying float lampRange;\n'+s.vertexShader.replace('#include <fog_vertex>',`
      #include <fog_vertex>
      float diameter=lampPixels.x/max(1.,-mvPosition.z);
      gl_PointSize=clamp(diameter,lampPixels.y,lampPixels.z);
      lampRange=(1.-smoothstep(260.,590.,-mvPosition.z))*smoothstep(.18,1.,diameter/lampPixels.y);
    `)
    s.fragmentShader='varying float lampRange;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      diffuseColor.a*=lampRange;
      #include <opaque_fragment>
    `)
  }
  scene.add(lamp)
  const colour=new T.Color(),stormNight=new T.Color(0x10192a)
  // Changing the number of visible lights recompiles every lit material.
  // Keep a fixed light budget on tunnel routes, fading intensities instead.
  const bores=tunnels(current)
  const portals=bores.flatMap(([lo,hi])=>[
    {...at(lo),m:lo,dir:1},{...at(hi),m:hi,dir:-1}
  ])
  const precipitationAt=precipitation(scene,level,road.userData.compact,portals)
  return (a,t,quality,effects)=>{
    // Huangshaling's streetlights end at 960 m. Keep the light count
    // constant across that boundary only when this race can need them.
    const stable=bores.length>0||urban||current.key==='lake'&&!!(a.settings.weather||a.settings.hour)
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
    // Warm direct light, cool skylight and subdued earth bounce. When
    // overcast the sky supplies more of the exposure and shadows soften.
    sun.color.copy(baseSun).lerp(colour.set(0xffa05b),dusk).lerp(colour.set(0x819dcc),night)
    // Shift clear-sky light from diffuse fill to the sun. Preserve the
    // exposure of level pavement and leave snow, tunnels and rain alone.
    const clear=season===3?0:day*(1-storm)*(1-inside)
    sun.intensity=(season===3?2.17:2.72)*(.062+.938*day)*(1-storm*.87)+.32*clear
    sun.shadow.intensity=(.81-.55*storm)*(.51+.49*day)+.052*clear
    hemi.groundColor.set(season===3?0x94b7ca:0x9e9a87).lerp(colour.set(0xc99a82),dusk).lerp(colour.set(0x667692),night)
    hemi.intensity=mix(.19+day*(1.27+.58*storm),1.03,inside)-.245*clear
    hemi.color.set(season===3?0xb2d5ec:0xc6e0f9).lerp(colour.set(0xe4efff),storm*.72)
      .lerp(colour.set(0xffebe0),dusk*.55).lerp(colour.set(0x8fa5ce),night)
    // Match the sky's overcast ramp before the rain reaches its peak.
    // Snow scatters more skylight and obscures the next ridge sooner.
    const overcast=storm*(2-storm)
    scene.fog.color.copy(fog).lerp(colour.set(0xecac84),dusk)
      .lerp(colour.set(s>0?0xa4b6c3:0x788b98),overcast)
      .lerp(colour.set(0x19263c).lerp(stormNight,overcast),night)
    scene.background.copy(scene.fog.color)
    scene.fog.density=density+r*.00178+s*.00219+night*.001
    const exterior=Math.max(night,dusk*.48,storm*.45)
    // Automatic low beams remain on in daytime rain, but avoid white
    // burns on the outer wall of a hairpin. Keep full night/tunnel reach.
    const power=Math.max(night,dusk*.48,r*.18+s*.45,inside*.68)
    const c=Math.cos(a.yaw),v=Math.sin(a.yaw),y=a.road.y+a.offset*a.road.bank
    let lightRadius=0
    for(const head of lights){
      const {light}=head,side=enhanced?head.side:0
      light.visible=(stable||power>.02)&&(enhanced||head.side===1)
      if(!light.visible)continue
      light.angle=enhanced?.28:.34
      light.intensity=power*(enhanced?585:1070)
      const reach=a.model.fleet?a.model.size[0]/2+.12:2.16,span=a.model.fleet?.94:.68
      if(light.intensity>0)lightRadius=Math.max(lightRadius,light.distance+reach+span)
      light.position.set(a.x+v*reach+side*c*span,y+.76,a.z-c*reach+side*v*span)
      light.target.position.set(a.x+v*23+c*side*1.8,y+a.road.grade*a.stage.dir*23-.79,a.z-c*23+v*side*1.8)
    }
    lamp.visible=lamps.length>0&&(stable||exterior>.07);lamp.material.opacity=exterior
    for(let i=0;i<pools.length;i++){
      if(!enhanced&&(i===0||i===3)){pools[i].visible=false;roadLamps[i].w=0;continue}
      const m=32*(Math.round(a.m/32)+(i-1)*a.stage.dir)
      const o=pools[i],p=at(m),lampDepth=tunnelDepth(bores,m)
      const active=m>=0&&m<a.stage.course.length&&(urban?fixtures.has(m):motorway?lampDepth<0&&m%96===0:ring?lampDepth<0:a.stage.course.key==='lake'&&m<960)
      o.visible=stable||power>.02&&active
      // Keep each pool attached to its fixture. Fade out before reusing
      // the light on the other side of the car, including in Smooth mode.
      const reach=enhanced?64:32,dist=(m-a.m)*a.stage.dir
      const weight=stable?1-transition(Math.abs(dist-16),urban?reach*.42:reach-11,reach):1
      o.intensity=(lampDepth>=0?36:active?exterior*(urban?188:135):0)*weight
      const u=lampDepth>=0?0:urban?4.34:motorway?-2.2:a.stage.dir*(widthAt(m)-1.1)
      o.position.set(p.x+p.c*u,p.y+(lampDepth>=0?5.23:urban||motorway?8.48:6.9),p.z+p.s*u)
      roadLamps[i].set(o.position.x,o.position.y,o.position.z,o.visible?o.intensity/155:0)
      if(o.visible&&o.intensity>0)lightRadius=Math.max(lightRadius,o.distance+Math.hypot(o.position.x-a.x,o.position.z-a.z))
    }
    localPool.value.set(a.x,a.z,lightRadius*lightRadius)
    precipitationAt(a,t,effects.weather,depth,r,s,day,c,v)
  }
}
