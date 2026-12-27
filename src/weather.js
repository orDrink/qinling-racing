import {mirrorUniforms} from './reflections.js'
import {precipitation} from './precipitation.js'
import {weatherSurface} from './wet.js'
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
export function climate(scene,sky,sun,asphalt,season,ring,lamps,level,fixtures,probe,paint){
  const hemi=scene.children.find(o=>o.isHemisphereLight)
  const baseSun=sun.color.clone(),fog=scene.fog.color.clone(),density=scene.fog.density
  const env=new T.Vector4(1,0,0,0),uniform={value:env}
  const filmClock={value:new T.Vector2()},vehiclePose={value:new T.Vector4()},tailState={value:new T.Vector3()}
  const solarAxis=sky.material.uniforms.sunDir
  const road=asphalt,{urban,motorway,loose}=current
  const link=current.pavedLink&&new T.Vector2(...current.pavedLink)
  const fine=level>=2&&!road.userData.compact
  const mineral=fine?mineralTexture():null,runoff=runoffTexture()
  const roadLamps=Array.from({length:4},()=>new T.Vector4(0,0,0,0))
  road.addEventListener('dispose',()=>{mineral?.dispose();runoff.dispose()})
  // A packed runoff sample is only used in precipitation. The phone
  // shader keeps the inexpensive interpolated lighting from the vertex stage.
  road.defines={...road.defines,...probe&&{PROJECTED_STREET:1},...urban&&{LIT_AVENUE:1},...fine&&{FINE_SURFACE:1},
    ...(road.userData.compact?{COMPACT_ROAD:1}:{ROAD_REPAIRS:1}),...loose&&{LOOSE_SURFACE:1}}
  road.onBeforeCompile=s=>{
    s.uniforms.runoff={value:runoff}
    s.uniforms.roadLamps={value:roadLamps}
    if(mineral)s.uniforms.mineralMap={value:mineral}
    if(link)s.uniforms.linkLimits={value:link}
    Object.assign(s.uniforms,probe,{climate:uniform,solarAxis,vehiclePose,tailState,filmClock})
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
    s.fragmentShader=(probe?mirrorUniforms:'')+`uniform vec2 filmClock;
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
        outgoingLight+=glow*((.006+.036*pool)*(.62+.38*across)
          +wet*fresnel*(.08+.64*pool)*band*(.51+grain*3.));
        outgoingLight+=vec3(.018,.026,.041)*fresnel*(1.-climate.x);
      #endif
      ${weatherSurface}
      #include <opaque_fragment>`)
  }
  // The same batch holds lane arrows, cycleways, drainage and verge fill.
  // Snow settles on the horizontal faces, never down the kerb walls.
  if(road.defines.COVERED_ROAD)paint.defines={COVERED_ROAD:1}
  paint.onBeforeCompile=s=>{
    s.uniforms.climate=uniform
    s.uniforms.runoff={value:runoff}
    s.vertexShader=`varying vec3 mark;
      #ifdef COVERED_ROAD
        attribute float exposure;
      #endif
    `+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      mark=vec3(position.xz*.0581,smoothstep(.95,.997,abs(normal.y)));
      #ifdef COVERED_ROAD
        mark.z*=exposure;
      #endif
    `)
    s.fragmentShader='varying vec3 mark;uniform vec4 climate;uniform sampler2D runoff;\n'+
      s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        if(mark.z*(climate.w+climate.z)>.001){
          vec2 field=texture2D(runoff,mark.xy).rg-.5;
          float cover=climate.w*mark.z*smoothstep(.31,1.22,climate.w*mark.z+.53*field.x+.63*field.y);
          diffuseColor.rgb*=1.-mark.z*climate.z*(.37+.32*field.x+.27*field.y);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.63,.70)*(1.+.31*field.y),cover);
        }
      `).replace('#include <opaque_fragment>',`
        outgoingLight/=1.+max(outgoingLight-.53,vec3(0.))*climate.w*mark.z;
        #include <opaque_fragment>
      `)
  }
  sky.material.uniforms.climate=uniform
  sky.material.uniforms.haze={value:scene.fog.color}
  sky.material.fragmentShader='uniform vec3 haze;uniform vec4 climate;\n'+sky.material.fragmentShader.replace('gl_FragColor=vec4(rgb,1.);',`
    float storm=climate.z+climate.w;
    vec3 night=mix(vec3(.037,.051,.102),vec3(.002,.005,.021),smoothstep(0.,.5,e));
    night+=smoothstep(.998,.9999,hash(floor(d.xz*500.)))*smoothstep(.19,.64,e)*.46*(1.-storm);
    night=mix(night,vec3(.016,.023,.04),cover*.57);
    float dusk=climate.y;
    float glow=exp(-e*5.2)*(.29+.54*pow(sun,3.));
    rgb=mix(rgb,rgb*vec3(1.,.64,.54)+glow*vec3(.94,.26,.054),dusk);
    rgb=mix(rgb,mix(vec3(.54,.586,.62),vec3(.12,.158,.195),f),storm*.96);
    rgb=mix(night,rgb,climate.x);
    rgb=mix(rgb,haze,(.76+.24*storm)*(1.-smoothstep(0.,.15+storm*.19,e)));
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
    g.addColorStop(0,'white');g.addColorStop(.19,'#ffeaafab');g.addColorStop(1,'#ffbb6500')
    c.fillStyle=g;c.fillRect(0,0,64,64)
  })
  const bulbs=new T.BufferGeometry().setFromPoints(lamps)
  const lamp=new T.Points(bulbs,new T.PointsMaterial({map:tex,size:2.9,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  scene.add(lamp)
  const colour=new T.Color()
  // Changing the number of visible lights recompiles every lit material.
  // Keep a fixed light budget on tunnel routes, fading intensities instead.
  const bores=tunnels(current)
  const portals=bores.flatMap(([lo,hi])=>[
    {...at(lo),m:lo,dir:1},{...at(hi),m:hi,dir:-1}
  ])
  const precipitationAt=precipitation(scene,level,road.userData.compact,portals)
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
    // Warm direct light, cool skylight and subdued earth bounce. When
    // overcast the sky supplies more of the exposure and shadows soften.
    sun.color.copy(baseSun).lerp(colour.set(0xffa05b),dusk).lerp(colour.set(0x819dcc),night)
    // Shift clear-sky light from diffuse fill to the sun. Preserve the
    // exposure of level pavement and leave snow, tunnels and rain alone.
    const clear=season===3?0:day*(1-storm)*(1-inside)
    sun.intensity=(season===3?1.92:2.72)*(.062+.938*day)*(1-storm*.87)+.32*clear
    sun.shadow.intensity=(.81-.55*storm)*(.51+.49*day)+.052*clear
    hemi.groundColor.set(season===3?0xc2ccdc:0xb4aa94).lerp(colour.set(0xc99a82),dusk).lerp(colour.set(0x667692),night)
    hemi.intensity=mix(.19+day*(1.27+.58*storm),1.03,inside)-.245*clear
    hemi.color.set(0xe4efff).lerp(colour.set(0xffebe0),dusk*.55).lerp(colour.set(0x8fa5ce),night)
    scene.fog.color.copy(fog).lerp(colour.set(0xecac84),dusk).lerp(colour.set(0xa2b1b9),storm*.79).lerp(colour.set(0x19263c),night)
    scene.fog.density=density+storm*.00205+night*.001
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
      if(!enhanced&&(i===0||i===3)){pools[i].visible=false;roadLamps[i].w=0;continue}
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
      roadLamps[i].set(o.position.x,o.position.y,o.position.z,o.visible?o.intensity/155:0)
    }
    precipitationAt(a,t,effects.weather,depth,r,s,day,c,v)
  }
}
