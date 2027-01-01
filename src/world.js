import {reflectedView} from './reflections.js'
import {rainView} from './rainView.js'
import {waterFrame} from './water.js'
import {villageCreek} from './creek.js'
import {bridgePier} from './spans.js'
import {Fittings,fittingsMap,wallDrains} from './furniture.js'
import {masonry as finishConcrete} from './masonry.js'
import {natureMap} from './natural.js'
import {streetLife} from './activity.js'
import {trafficView} from './trafficView.js'
import {varietySurvey,varietySection,varietySites,TrailDeck} from './variety.js'
import {roughHeight,roughStrip} from './rough.js'
import {avenue} from './avenue.js'
import {avenueEnds,boulevard,urbanSection} from './boulevard.js'
import {asphaltTexture,cementTexture,gravelTexture} from './surface.js'
import {cycleWidth} from './cycleways.js'
import {courseMarkers,drawMarkers} from './courseMarkers.js'
import {surveyCrossings} from './crossroads.js'
import {benches,gradeBlocks} from './benches.js'
import {accessAt,turnout} from './turnouts.js'
import {greenway,surveyGreenway} from './greenway.js'
import {stitchTerrain} from './terrainEdges.js'
import {valleyShade,hillsideMaterial,cuttingMaterial} from './hillside.js'
import {ridgelines,fitContinuations} from './continuations.js'
import {roadSteps} from './alignment.js'
import {profileFor,effectsFor,modelsFor,vegetationFor} from './graphics.js'
import {visibleForest,trimForest} from './forest.js'
import {crowns,floorTones,mist,clearBlue,sunTone,autumnIndex} from './seasonLight.js'
import {lakeside,crestAccess,lakeFringe} from './lakeside.js'
import {groundSampler} from './ground.js'
import {fitSlopes} from './embankments.js'
import {tunnelSlopes} from './tunnelSlopes.js'
import {passSurvey,openVault} from './passSites.js'
import {tunnels,exposure} from './tunnels.js'
import {distanceFade} from './transition.js'
import {region,relief,lithology,localSites} from './provinces.js'
import {mobileStreets,woodlandBudget,visibleRelief,viewWindow} from './mobile.js'
import {inBore,destinationBoards,gallery,lakeSurface,valleys} from './highlands.js'
import {junction,mainRoadPaint,forkStation} from './junction.js'
import {districts} from './districts.js'
import {apartmentMaterials,shopfronts} from './frontages.js'
import {climate} from './weather.js'
import * as T from 'three'
import {bayWidth} from './bus.js'
import {roundedBlock} from './geometry.js'
import {highStreet,streetSigns,restArea,reserved} from './streets.js'
import {parcelsAlongRoad} from './parcels.js'
import {endings,grading,waterways,riverDistance} from './site.js'
import {widthAt,onHuangsha,onConcrete,onPavedLink,fork,clamp,mix,at,points,offset,n,current,length,peak} from './track.js'
import {canvasMap} from './car.js'
import {Batch,cube,vc,col,vertex} from './geometry.js'
import {clearings,streetBlocks,villages} from './villages.js'
import {landmarks,reservoirWorks,summit} from './landmarks.js'
import {isCulvert,headwall,drain,joint,outcrop,finishCuts,parapet,warnings,vergeFill} from './roadside.js'
import {reservoirSurface,shoreline} from './reservoir.js'
import lakeLand from './data/lake/land.bin'
import lakeTri from './data/lake/tri.bin'
import lakeTrees from './data/lake/trees.bin'
import qinLand from './data/qin/land.bin'
import qinTri from './data/qin/tri.bin'
import qinTrees from './data/qin/trees.bin'
import ringLand from './data/ring/land.bin'
import ringTri from './data/ring/tri.bin'
import ringTrees from './data/ring/trees.bin'
import xianeLand from './data/xiane/land.bin'
import xianeTri from './data/xiane/tri.bin'
import xianeTrees from './data/xiane/trees.bin'
import xianeWater from './data/xiane/water.bin'
import {tailSurface,gradeTail,refineTail,plantTail} from './tailrace.js'
import songLand from './data/song/land.bin'
import songTri from './data/song/tri.bin'
import songTrees from './data/song/trees.bin'
import maLand from './data/ma/land.bin'
import maTri from './data/ma/tri.bin'
import maTrees from './data/ma/trees.bin'
import arrowLand from './data/arrow/land.bin'
import arrowTri from './data/arrow/tri.bin'
import arrowTrees from './data/arrow/trees.bin'
const fields={song:[songLand,songTri,songTrees],ma:[maLand,maTri,maTrees],arrow:[arrowLand,arrowTri,arrowTrees],lake:[lakeLand,lakeTri,lakeTrees],qin:[qinLand,qinTri,qinTrees],ring:[ringLand,ringTri,ringTrees],xiane:[xianeLand,xianeTri,xianeTrees]}
function cycleStencil(b,p,s,u,white){
  // Project both wheel rings and the bicycle frame onto the banked verge.
  const pen=(x,d)=>vertex(p,s*(u+x),.029+p.grade*d*s,d*s)
  const bar=(x,z,y,w)=>{
    const l=.045/Math.hypot(y-x,w-z),a=(w-z)*l,c=(x-y)*l
    b.quad(pen(x+a,z+c),pen(x-a,z-c),pen(y-a,w-c),pen(y+a,w+c),white)
  }
  for(const d of [-.69,.69]){
    const wheel=(i,r)=>pen(.21+r*Math.cos(i*Math.PI/6),d+r*Math.sin(i*Math.PI/6))
    for(let i=0;i<12;i++)b.quad(wheel(i,.41),wheel(i,.31),wheel(i+1,.31),wheel(i+1,.41),white)
  }
  bar(.21,-.69,-.32,-.31);bar(.21,-.69,.21,.02);bar(.21,.02,-.43,-.39)
  bar(-.43,-.61,-.43,-.21);bar(.21,.02,-.28,.48);bar(.21,.69,-.55,.38)
  bar(-.32,-.31,-.28,.48);bar(-.55,.38,-.55,.69)
}

const onBridge=m=>[[365,1045],[2060,2395],[2520,2696],[3385,3554],[4060,4435],[5070,5540],[6700,6985]].some(([lo,hi])=>m>=lo&&m<=hi)
const tunnel=m=>m>=4500&&m<5028
let season,ring,xiane,driving
const tau=2*Math.PI
let seed=83294
export const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
const pick=arr=>arr[Math.floor(rnd()*arr.length)]
const attr=(a,k)=>a instanceof Float32Array?new T.BufferAttribute(a,k):new T.Float32BufferAttribute(a,k)
export function atmosphere(scene){
  const sun=new T.DirectionalLight(sunTone[season],season===3?1.92:2.72)
  sun.position.set(-37,51,21)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-39,right:39,top:39,bottom:-39,near:.1,far:158})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.intensity=.84
  sun.shadow.bias=-.00032;sun.shadow.normalBias=.046
  scene.add(sun,sun.target,new T.HemisphereLight(0xfff8f2,0x9da6bd,1.52))
  
  scene.fog=new T.FogExp2(mist[season],[.00054,.000405,.00043,.00061][season])
  scene.background=col(0xaccddd)
  const sky=new T.Mesh(new T.SphereGeometry(6600,48,32),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{time:{value:0},clouds:{value:natureMap()},haze:{value:scene.fog.color},zenith:{value:col(clearBlue[season])}},
    vertexShader:`varying vec3 dir; void main(){
      dir=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      // Only fill the clear depth. The moving sky must never clip a ridge.
      gl_Position.z=gl_Position.w;
    }`,
    fragmentShader:`varying vec3 dir;uniform float time;uniform vec3 sunDir,haze,zenith;uniform vec4 climate;
    uniform sampler2D clouds;
    float hash(vec2 p){
      vec3 p3=fract(vec3(p.xyx)*.1031);
      p3+=dot(p3,p3.yzx+33.33);
      return fract((p3.x+p3.y)*p3.z);
    }
    void main(){
      vec3 d=normalize(dir);
      float e=max(0.,d.y);
      vec2 uv=d.xz*.31/(.06+e)+time*vec2(.00078,-.00037);
      vec4 low=texture2D(clouds,uv);
      vec4 billow=texture2D(clouds,mat2(1.46,1.84,-1.84,1.46)*uv+low.b*.047);
      float f=dot(vec4(low.rb,billow.rb),vec4(.50,.19,.22,.09));
      float day=climate.x,dusk=climate.y,storm=climate.z+climate.w;
      float overcast=storm*(2.-storm);
      vec3 rgb=haze;
      // The full rain and snow presets skip all direct solar and star terms.
      if(overcast<1.){
        float cover=smoothstep(.461,.658,f)*smoothstep(.01,.105,e);
        if(day>0.){
          float sun=clamp(dot(d,sunDir),0.,1.);
          float mist=exp(-e*5.);
          rgb=mix(zenith,vec3(.448,.691,.934),exp(-5.4*e));
          rgb+=vec3(.08,.052,.025)*mist+vec3(.29,.245,.174)*pow(sun,9.);
          vec3 cloud=mix(vec3(.389,.49,.63),vec3(1.,.986,.951),smoothstep(.275,.74,billow.r+sun*.15));
          cloud+=vec3(.12,.095,.065)*(1.-cover)*pow(sun,4.);
          rgb=mix(rgb,cloud,cover);
          rgb+=vec3(1.,.79,.55)*(.77*pow(sun,114.)+2.3*pow(sun,1900.))*(1.-cover*.81);
          float glow=mist*(.29+.54*sun*sun*sun);
          rgb=mix(rgb,rgb*vec3(1.,.64,.54)+glow*vec3(.94,.26,.054),dusk);
        }
        if(day<1.){
          vec3 night=mix(vec3(.037,.051,.102),vec3(.002,.005,.021),smoothstep(0.,.5,e));
          night+=smoothstep(.998,.9999,hash(floor(d.xz*500.)))*smoothstep(.19,.64,e)*.46;
          rgb=mix(mix(night,vec3(.016,.023,.04),cover*.57),rgb,day);
        }
        rgb=mix(haze,rgb,.24+.76*smoothstep(0.,.15,e));
      }
      if(overcast>0.){
        // In linear light a clouded sky supplies the illumination of the
        // rain haze. Even the dark cloud base stays above the ridge tone.
        float gap=1.-smoothstep(.28,.74,f);
        float scatter=(.29+.71*gap)*(1.-.61*e)*smoothstep(-.016,.09,d.y);
        vec3 skylight=mix(vec3(.006,.009,.016),vec3(.22,.218,.204),day);
        skylight+=vec3(.081,.036,.015)*dusk;
        rgb=mix(rgb,haze+skylight*scatter,overcast);
      }
      gl_FragColor=vec4(rgb,1.);
      #include <colorspace_fragment>
    }`
  }))
  // Shade the procedural cloud layers only on pixels the opaque world left open.
  sky.material.addEventListener('dispose',()=>sky.material.uniforms.clouds.value.dispose())
  sky.renderOrder=50;sky.frustumCulled=false;scene.add(sky)
  return {sky,sun}
}

const patch=(x,z)=>Math.sin(x*.017+z*.009)+Math.sin(z*.031+x*.021)+Math.sin(x*.046-z*.025)*.58+Math.sin(z*.121+x*.083)*.35
function* terrain(scene,grade,space,lite){
  const [land,tri]=current.terrain??fields[current.mapKey??current.key]
  // Ground behind the crowns is shaded by the canopy. Use a separate
  // summer palette so flowers, deciduous autumn colour and snow stay intact.
  const palette=floorTones[season].map(col)
  if(season===0)for(const c of palette)c.multiplyScalar(.84)
  const axis=current.wideTerrain
    ?v=>Math.abs(v)>31000?Math.sign(v)*(7750+(Math.abs(v)-31000)*4):v*.25
    :v=>v*.25
  const a=new Int16Array(land.buffer,land.byteOffset,land.length/2)
  const count=a.length/4
  const g=new T.BufferGeometry(),pos=new Float32Array(count*3),colors=new Float32Array(count*3),uv=new Float32Array(count*2)
  const earth=col([0x344d3c,0x203c34,0x323c36,0x8daebe][season]),snow=col(0xe4eff2),sand=col(0x8d775e),grass=col([0x71813a,0x435732,0x76613c,0xd9e2e9][season])
  const scratch=new T.Color(),shape=relief(space.region)
  for(let i=0;i<a.length;i+=4){
    if(i%32768===0)yield 19+Math.floor(14*i/a.length)
    const x=axis(a[i]),z=axis(a[i+1]),d=a[i+3]*.1,h=a[i+2]*.05
    const y=grade(x,z,shape?shape(x,z,h,d):h)
    const j=i/4*3
    pos[j]=x;pos[j+1]=y;pos[j+2]=z
    uv[i/2]=x/26;uv[i/2+1]=z/26
    const band=clamp(4.2+(patch(x,z)+rnd()*.55-.275)*1.57,0,7)
    const lo=Math.floor(band)
    const c=scratch.copy(palette[lo]).lerp(palette[Math.min(7,lo+1)],band-lo)
    c.lerp(earth,clamp((d-90)/690,.105,.72)).multiplyScalar(.71+rnd()*.24)
    if(d<15)c.lerp(d<6?sand:grass,clamp((16-d)*.085,0,1))
    if(season===3)c.lerp(snow,clamp(.91-d*.00058,.38,.95))
    if((current.key==='mang'||current.key==='wen')&&d>5&&d<23&&season!==3)
      c.lerp(grass,.38+.16*Math.sin(x*.09+z*.06))
    if(ring&&d<16)c.set(0x747570)
    if(xiane&&y< -34&&y> -43&&d>5){
      // Local bands of washed gravel and darker wet fines follow the bank.
      const rise=y+40.65,bar=Math.sin(x*.11+z*.14)*.7+Math.sin(z*.39-x*.08)*.34
      const exposed=clamp((5.2+bar-rise)*.42,0,1)
      c.lerp(season===3?snow:sand,exposed*.74)
      c.multiplyScalar(1+exposed*(.21*bar+.18-.53*clamp(1.25-rise,0,1)))
    }
    if(space.dam&&z< -4990&&x<2300&&d>6&&y< -24){
      const p=space.dam,dx=x-p.x,dz=z-p.z
      const v=dx*p.s-dz*p.c,u=dx*p.c+dz*p.s
      if(u>4){
        // The downstream valley lies below full supply level too, but
        // it is dry grass and scrub, not the reservoir's submerged bed.
        const patch=.47+.29*Math.sin(v*.24+Math.sin(u*.23))+.18*Math.cos(u*.38+v*.17)
        c.lerp(season===3?snow:grass,.65).lerp(earth,season===3?.07:.53*patch)
        c.multiplyScalar(.78+.08*Math.sin(v*.49)+.19*patch)
      }else{
        const wet=clamp((-26.8-y+.51*Math.sin(x*.22+z*.06))*.52,0,1)
        c.lerp(grass,.52).lerp(Math.abs(v)<96&&u> -43?earth:sand,wet).multiplyScalar(.87+.09*Math.sin(x*.36+z*.47)-.21*wet)
      }
    }
    colors[j]=c.r;colors[j+1]=c.g;colors[j+2]=c.b
  }
  const U=a.length/4>=65536?Uint32Array:Uint16Array
  const idx=new U(tri.buffer,tri.byteOffset,tri.byteLength/U.BYTES_PER_ELEMENT)
  const ridges=ridgelines(current.mapKey??current.key,pos,idx,uv,colors,grade,season===3)
  stitchTerrain(ridges.xyz,ridges.uv,ridges.ids,idx.length)
  if(xiane){
    const roads=space.refineStreet
    space.refineStreet=(x,z,l)=>refineTail(x,z,l)||!!roads?.(x,z,l)
  }
  const landform=fitContinuations(ridges,space)
  if(xiane)gradeTail(landform.xyz)
  g.setAttribute('position',attr(landform.xyz,3));g.setAttribute('color',attr(landform.color,3))
  g.setIndex(new T.BufferAttribute(landform.ids,1))
  const groundAt=groundSampler(g)
  if(space.gradeRoads||space.blocks){
    const cut=benches(g)
    if(space.blocks)gradeBlocks(space.blocks,groundAt,cut)
    space.gradeRoads?.(groundAt,cut,landform.xyz)
    // The two ring-road decks share a centre 4.265 m from the driving
    // spline. Lower triangles spanning the far verge after fitting pads.
    if(ring)for(let i=0;i<points.length;i+=3){
      const p=points[i],u=-4.265*driving,[x,y,z]=offset(p,u)
      cut({...p,x,z},15.6,4,y-.66-11.8*Math.abs(p.bank),6,Infinity)
    }
    // Refinement changes triangle diagonals at the edge of a cut. Refit
    // the new vertices to the same surveyed shoulder and yard constraints.
    if(space.refineStreet){
      const p=landform.xyz
      for(let i=ridges.xyz.length;i<p.length;i+=3)
        p[i+1]=Math.min(p[i+1],grade(p[i],p[i+2],p[i+1]))
      for(const yard of new Set([...space.pads.values()].flat())){
        if(space.refineStreet(yard.x,yard.z,25))cut(yard,8,8,yard.y-.43,3,Infinity)
      }
    }
  }
  openVault(g)
  g.computeVertexNormals()
  g.setAttribute('uv',attr(landform.uv,2))
  yield 34
  lithology(g,a,space.region,season,space)
  valleyShade(g)
  const ground=vc()
  ground.map=natureMap()
  const basin=current.key==='nan'?1:xiane?2:current.key==='lake'||current.circuit?3:0
  hillsideMaterial(ground,space.tier>=2&&!space.mobile,scene.userData.waterLight.hydro,season===3,basin)
  space.reliefMap=ground.map
  yield 37
  space.groundAt=groundAt
  yield 39
  fitSlopes(scene,space,groundAt,season,lite,ground)
  tunnelSlopes(scene,space,groundAt,ground,season,driving)
  const mesh=new T.Mesh(g,ground);mesh.name="terrain";mesh.receiveShadow=true;scene.add(mesh)
  // Let the car, terraces, paving and opaque foliage populate depth first.
  // The terrain still masks the sky and all later transparent layers.
  mesh.renderOrder=8
  if(current.key==='nan')return lakeSurface(scene,g,season,attr)
  if(current.key==='lake'||current.circuit||xiane){
    shoreline(scene,g,season,xiane)
    const surface=reservoirSurface(g,season,-40.65,waterFrame(scene),current.key),water=surface.material
    if(xiane){
      const data=new Int16Array(xianeWater.buffer,xianeWater.byteOffset,xianeWater.length/2)
      const lake=[]
      for(let i=0;i<data.length;i+=2)lake.push(data[i]*.25,-40.65,data[i+1]*.25)
      for(const [name,verts] of [['Xiane lake',lake],['Xiane tailrace',tailSurface()]]){
        const patch=new T.BufferGeometry()
        patch.setAttribute('position',attr(verts,3))
        surface.register(patch)
        const mesh=new T.Mesh(patch,water)
        mesh.name=name;scene.add(mesh)
      }
      return surface
    }
    const lake=new T.Mesh(new T.PlaneGeometry(5650,2200),water)
    lake.rotation.x=-Math.PI/2;lake.position.set(-2280,-40.65,-2500);scene.add(lake)
    return surface
  }
}
const surfaces=new Map()
function cachedMap(key,w,h,paint){
  if(!surfaces.has(key))surfaces.set(key,canvasMap(w,h,paint))
  return surfaces.get(key).clone()
}
// The strip quads have independent UVs. Use the survey tangent on both
// copies of each cross-section, otherwise a reflected treeline jumps at
// every chord of a banked hairpin. The inside wheel follows a shorter arc.
function recordNormal(data,v,u,index){
  const grade=v.grade/Math.max(.55,1-v.bend*u)
  const nx=-grade*v.s-v.bank*v.c,nz=grade*v.c-v.bank*v.s
  const k=1/Math.sqrt(1+nx*nx+nz*nz)
  data.push(index,nx*k,k,nz*k)
}
function drawPavement(batch,group,material){
  const mesh=batch.draw(group,material),data=batch.smooth
  if(data){
    const normal=mesh.geometry.attributes.normal
    for(let i=0;i<data.length;i+=4)normal.setXYZ(data[i],data[i+1],data[i+2],data[i+3])
  }
  return mesh
}
function roads(scene,space,groundAt,stream,markers){
  const fork=forkStation()
  const compact=space.mobile||space.lite
  const base=current.loose?gravelTexture:xiane?cementTexture:asphaltTexture
  const asphalt=new T.MeshLambertMaterial({map:base(cachedMap,compact),vertexColors:true,side:T.DoubleSide})
  asphalt.userData.compact=compact
  if(xiane){
    asphalt.defines={CEMENT_SURFACE:1}
    asphalt.map.repeat.y=1.25 // Four-metre slabs on the lakeside road.
  }
  const bores=tunnels(current)
  if(bores.length)asphalt.defines={...asphalt.defines,COVERED_ROAD:1}
  asphalt.userData.asphalt=true
  const plain=vc(), white=col(0xfaf5df),yellow=col(0xffb419),zinc=col(0xaab6bf),steel=col(0x697478),dark=col(0x242b2c)
  const rolled=col(0x7b8a96)
  const fitted=!compact&&space.models>=2&&!current.urban&&!current.loose
  if(fitted){
    plain.map=cachedMap('fittings',512,1024,fittingsMap)
    plain.map.wrapT=T.RepeatWrapping
    plain.map.anisotropy=4
  }
  const signTex=canvasMap(512,256,(c,w,h)=>{
    c.fillStyle='#ffba0a';c.fillRect(0,0,w,h);c.fillStyle='#151820';c.fillRect(5,5,w-10,h-10)
    c.fillStyle='#ffbd13';c.fillRect(12,12,w-24,h-24);c.fillStyle='#10141b'
    for(let i=0;i<3;i++){
      c.save();c.translate(38+i*154,28);c.beginPath()
      for(let [x,y] of [[0,0],[65,0],[138,100],[65,200],[0,200],[72,100]])c.lineTo(x,y)
      c.fill();c.restore()
    }
  })
  const chevrons=new T.MeshLambertMaterial({map:signTex,side:T.DoubleSide})
  const paint=vc()
  paint.polygonOffset=true;paint.polygonOffsetFactor=-1;paint.polygonOffsetUnits=-1
  const tiles=[];tiles.lamps=[];tiles.asphalt=asphalt;tiles.paint=paint
  tiles.rail=plain
  if(current.urban)boulevard(scene,space,season,tiles.lamps)
  varietySites(scene,space,season,tiles.lamps)
  const streetView=stream&&!current.loose?mobileStreets(scene,space):null
  // The streaming pass below already owns all six avenue layer bounds.
  // Keep the simpler distance pass for offline, non-streamed inspections.
  if(streetView)space.avenueView=null
  const pavedMap=current.key==='taer'?asphaltTexture:
    current.pavedLink||current.key==='song'||current.key==='xiong'?cementTexture:null
  const cement=pavedMap?new T.MeshLambertMaterial({map:pavedMap(cachedMap,compact),vertexColors:true,side:T.DoubleSide}):null
  if(cement){cement.userData.asphalt=true;tiles.cement=cement}
  const verge=col([0x808b47,0x676e3d,0x8d7949,0xd4ddd9][season]),soil=col(season===3?0xc2c2b6:0x89765a)
  // Keep expansion joints, railings and abutments on the same stations.
  const bridges=current.bridge??(current.key==='arrow'?[[9480,9500]]:xiane?[[7168,7196]]:
    onHuangsha()?[[0,68],[9778,9824]]:[])
  const crossing=m=>bridges.find(([a,b])=>m>=a&&m<b)
  const masonry=vc()
  masonry.map=cachedMap(fitted?'revetment':'rock',fitted?1024:512,256,(c,w,h)=>{
    c.fillStyle='#837d73';c.fillRect(0,0,w,h)
    let state=671
    const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
    for(let y=0;y<h;y+=32){
      const count=(fitted?13:6)+Math.floor(rand()*3),first=rand()*65
      let x=first
      for(let j=0;j<count;j++){
        const next=j===count-1?w+first:first+(j+1)*w/count+rand()*22-11
        const v=181+Math.floor(rand()*66),chip=3+rand()*6
        for(const a of [x,x-w]){
          const b=a+next-x
          c.fillStyle='rgb('+v+','+(v-3)+','+(v-9)+')'
          c.beginPath();c.moveTo(a+1,y+chip);c.lineTo(a+chip,y+1)
          c.lineTo(b-2,y+2);c.lineTo(b-1,y+31-chip);c.lineTo(b-chip,y+31)
          c.lineTo(a+2,y+30);c.fill()
          c.fillStyle='#392a1d39';c.fillRect(a+2,y+26,b-a-6,4)
          c.fillStyle='#fff6';c.fillRect(a+chip,y+2,b-a-chip-4,2)
        }
        x=next
      }
    }
    for(let i=0;i<6500;i++){
      c.fillStyle=i%2?'#584e3a21':'#fff3';c.fillRect(rand()*w,rand()*h,1+rand()*6,rand()*3)
    }
    const moss=c.createLinearGradient(0,0,0,h)
    moss.addColorStop(0,'#34312244');moss.addColorStop(.14,'#49382400');moss.addColorStop(.72,'#37412a00');moss.addColorStop(1,'#22302399')
    c.fillStyle=moss;c.fillRect(0,0,w,h)
    if(fitted)wallDrains(c,w,h,rand)
  })
  masonry.map.wrapS=masonry.map.wrapT=T.RepeatWrapping
  cuttingMaterial(masonry,space.reliefMap,space.tier>=2&&!space.mobile)
  // Leaf litter is batched with the nearby road, keeping draw distance bounded.
  const leaves=[[0xffe3df,0xf0bfc8,0xfbf0eb],[0x7c9a26,0x678325],[0xc97f21,0xf3a51e,0x9c5620,0x9b3912,0xe66c10,0xa39532],[0xdbe7ee,0xfafeff]][season].map(col)
  // Bulb locations belong to the whole route, independently of which
  // road sections have been built. The opposite carriageway mirrors them.
  if(ring||onHuangsha())for(let i=0;i<Math.min(n-1,ring?n:480);i+=16){
    if(ring&&tunnel(i*2))continue
    for(const side of [-1,1]){
      if(ring&&space.gates.has(2*i+(side>0)))continue
      const u=side*((ring&&side!==driving?12.8:widthAt(i*2)+.89)+cycleWidth(i*2,current.key))
      tiles.lamps.push(new T.Vector3(...offset(points[i],u-side*1.89,7.29)))
    }
  }
  const railKeys=new Set()
  const railKey=(i,side)=>(i+1)*side
  tiles.railAt=(m,side)=>{
    const key=railKey(Math.floor(m/2),side)
    return railKeys.has(key)?key:0
  }
  function* build(start,group){
    const spans=[]
    const railStart=bores.length?[]:null
    const rail=fitted?new Fittings():new Batch()
    const slabs=new Batch(),road=current.loose?new TrailDeck():new Batch(),marks=new Batch(),signs=new Batch(),wallFace=new Batch()
    for(let i=start;i<Math.min(start+80,n-1);i++){
      railStart?.push(rail.pos.length/3)
      const row=markers.get(i)
      if(row)drawMarkers(rail,row,compact)
      if(current.circuit&&(i<12||i>=n-13))continue
      // The concrete approach and its through crossing are one clipped
      // junction in both the reservoir and mountain coordinate frames.
      if(xiane&&i*2>=7344)continue
      if(i>start&&(i-start)%(current.urban?8:16)===0)yield
      let p=points[i],q=points[i+1]
      const hw=widthAt(2*i),dw=widthAt(2*i+2)-hw
      // All longitudinal strips share the same spline samples and UV phase,
      // including both ends of a tile. Allocate extra sections only on bends.
      const strip=current.loose&&!onPavedLink(2*i)?roughStrip(current,i):null
      const steps=strip?.steps??roadSteps(p,q,hw),cuts=steps>1?[p]:null
      if(cuts){
        for(let j=1;j<steps;j++)cuts.push(at(2*(i+j/steps)))
        cuts.push(q)
      }
      let delta=dw
      function ribbon(layer,l,r,y0,y1,color,skinLo,skinHi,period=4){
        const edge=x=>Math.abs(x)>=Math.min(3,hw-.34)?x+Math.sign(x)*delta:x
        const L=edge(l),R=edge(r)
        // A narrow apron samples the edge of the carriageway. Stretching
        // all wheel tracks over the shoulder produced a band of dark lines.
        const width=Math.abs(r-l),edgeStrip=layer===road&&width<2.65
        const u0=edgeStrip&&l>0?1:0
        const u1=edgeStrip?u0-Math.sign(l)*Math.min(.083,width/(2*hw)):1
        const tint=bridgeDeck&&layer===road&&width>5.4?color.clone().multiplyScalar(1.068):color
        let a=offset(p,l,y0),b=offset(p,r,y1)
        const main=(layer===road||layer===slabs)&&l===-hw&&r===hw
        for(let j=1;j<=steps;j++){
          const t=j/steps,v=cuts?cuts[j]:q
          const c=offset(v,mix(r,R,t),y1),d=offset(v,mix(l,L,t),y0)
          if(main){
            const data=layer.smooth??=[],index=layer.pos.length/3
            const prior=j===1?p:cuts[j-1],f=(j-1)/steps
            recordNormal(data,prior,mix(l,L,f),index)
            recordNormal(data,prior,mix(r,R,f),index+1)
            recordNormal(data,v,mix(r,R,t),index+2)
            recordNormal(data,v,mix(l,L,t),index+3)
          }
          if(skinLo&&layer.skin)layer.skin(a,b,c,d,tint,skinLo,skinHi,(i+(j-1)/steps)*2/period+.5,(i+t)*2/period+.5)
          else layer.quad(a,b,c,d,tint,u0,(i+(j-1)/steps)/5,u1,(i+t)/5)
          a=d;b=c
        }
      }
      const extra=cycleWidth(i*2,current.key),nextExtra=cycleWidth(i*2+2,current.key)
      const rim=hw+extra,rimChange=dw+nextExtra-extra
      const bore=ring?tunnel(i*2):inBore(i*2),span=ring&&onBridge(i*2)
      const newRoad=current.circuit&&hw>3.751
      const small=crossing(2*i),bridgeDeck=small||span
      const rural=onConcrete(i*2)||onPavedLink(i*2),mouth=i*2>=fork-8&&i*2<fork+24
      if(rural){
        const highway=current.key==='taer'
        const tint=col(highway?0xe5e7ee:[0xf9f9f8,0xf1f1ed,0xf5f5f3,0xfffdf8][Math.floor(i/2.5)%4])
        if(highway){
          // Weathered chip seal with dust tracked out from both dirt turns.
          const [a,b]=current.pavedLink
          const dust=m=>clamp(1-Math.min(m-a,b-m)/54,0,1)
          const k=slabs.color.length
          ribbon(slabs,-hw,hw,0,0,tint)
          for(let j=k;j<slabs.color.length;j+=3){
            const t=dust(2*i+2*(Math.floor((j-k)/12)+((j-k)%12>=6?1:0))/steps)
            slabs.color[j]+=t*1.88;slabs.color[j+1]+=t*1.06;slabs.color[j+2]+=t*.44
          }
        }else ribbon(slabs,-hw,hw,0,0,tint)
      }
      else if(strip)road.section(i,p,q,cuts,hw,strip)
      else if(current.circuit&&current.tunnel[0].some(m=>Math.abs(i*2-m)<12))
        ribbon(road,-hw,hw,0,0,col(0xe09780))
      else ribbon(road,-hw,hw,0,0,xiane?col(i%8<4?0xe2e0da:0xe6e4df):col(bore?0xb9bac2:0xe5e7ee))
      if(current.urban){
        urbanSection(i,p,q,ribbon,road,marks,rail,space,season,cycleStencil)
        continue
      }
      if((current.motorway||current.loose)&&varietySection(i,p,q,hw,ribbon,road,marks,rail,space,groundAt,season))continue
      const town=onHuangsha()&&i<225
      const culvert=isCulvert(i*2)
      if(bore&&!ring)gallery(rail,p,q,i*2)
      if(culvert)headwall(rail,ribbon,p,2*i,hw)
      if(town&&hw>5.45&&i%5<3)for(const side of [-1,1]){
        ribbon(marks,side*3.42,side*3.54,.02,.02,white)
      }
      if(small)parapet(ribbon,rail,p,hw,i,town,groundAt,space.mobile||space.modelLite,small)
      if((small!==crossing(2*i-2)||small&&i%14===0||ring&&span!==onBridge(2*i-2))&&
        !space.junctions?.has(i*2)&&!space.junctions?.has(i*2+1))joint(marks,p,hw)
      if(newRoad&&hw>5.7){
        if(bore||current.tunnel[0].some(m=>Math.abs(i*2-m)<76)){
          for(const k of [-1,1])ribbon(marks,k*.076,k*.19,.017,.017,yellow)
        }else if(i%6<3)ribbon(marks,-.072,.072,.013,.013,yellow)
      }else if(!xiane&&!rural&&!mouth&&!(current.key==='lake'&&Math.abs(i*2+1-10440)<9)&&(town||i%6<3||Math.abs(p.bend)>.012))ribbon(marks,-.072,.072,.013,.013,ring?white:yellow)
      if(ring){
        const s=driving,u=-8.53*s
        // Seal the deck beneath the centre barrier between the two bores.
        ribbon(road,-4.12*s,-4.41*s,-.025,-.025,steel)
        ribbon(road,u-4.15,u+4.15,0,0,col(0xd9dde3))
        for(const edge of [-3.43,3.3]){
          if(edge*s<0&&space.yangtaiMouths?.has(2*i+(s<0)))continue
          ribbon(marks,u+edge,u+edge+.13,.02,.02,white)
        }
        if(i%6<3)ribbon(marks,u-.07,u+.07,.02,.02,white)
        if(!bore){
          if(!space.gates.has(2*i+(s<0))){
            delta=rimChange
            ribbon(rail,-(12.55+extra)*s,-(12.55+extra)*s,-.2,1.07,zinc)
            delta=dw
          }
          ribbon(rail,-3.9*s,-4.13*s,-.14,.65,col(0x949387))
          ribbon(rail,-4.13*s,-4.13*s,.65,1.01,col(0xb3b1aa))
          ribbon(rail,-4.13*s,-4.43*s,1.01,1.01,white)
          if(i%2===0)cube(rail,p,-4.25*s,1,.12,.63,.4,col(0x356345))
          if(i%5===0)cube(rail,p,-4.095*s,.75,.095,.18,.22,yellow)
        }
        if(span){
          delta=rimChange
          ribbon(rail,-(12.57+extra)*s,-(12.57+extra)*s,-1.6,0,steel)
          ribbon(rail,(4.38+extra)*s,(4.38+extra)*s,-1.6,0,steel)
          ribbon(rail,-(12.57+extra)*s,(4.38+extra)*s,-1.6,-1.6,steel)
          delta=dw
          if(i%16===0)for(const x of [0,u]){
            const [cx,,cz]=offset(p,x)
            if(space.roadConflict?.({...p,x:cx,z:cz},5,5,true))continue
            bridgePier(rail,p,x,4.35,-1.6,groundAt,space.mobile||space.modelLite)
          }
        }
        if(bore){
          for(const center of [u,0]){
            for(const k of [-1,1]){
              const wall=center+k*4.15
              ribbon(rail,wall,wall,-.3,3.77,col(i%6===0?0xb4b8b1:0xc2c7c0))
              ribbon(rail,wall-k*.03,wall-k*.03,1.25,1.75,col(0x186d76))
              ribbon(rail,wall-k*.03,wall-k*.03,1.83,1.94,col(0x438686))
              ribbon(rail,wall,wall-k*.39,.41,.41,zinc)
              ribbon(rail,wall-k*.39,wall-k*.39,.41,-.15,steel)
              for(let j=0;j<6;j++){
                const a=j*Math.PI/12,h=(j+1)*Math.PI/12
                ribbon(rail,center+k*4.15*Math.cos(a),center+k*4.15*Math.cos(h),
                  3.77+Math.sin(a)*2.56,3.77+Math.sin(h)*2.56,col(j?0x3e454b:0x566167))
              }
              const lamp=center+k*2.33
              ribbon(rail,lamp-.17,lamp+.17,5.7,5.7,steel)
              if(i%3===0){
                const light=col(0xfffae3).multiplyScalar(3)
                cube(rail,p,lamp,5.59,.31,.12,3.91,light)
                const V=(a,t)=>vertex(p,lamp+a,5.59,t)
                rail.quad(V(-.155,-1.955),V(.155,-1.955),V(.155,1.955),V(-.155,1.955),light)
              }
              if(i%5===0)cube(rail,p,wall-k*.4,.17,.06,.11,.27,col(0x65fff1).multiplyScalar(3))
              if(i%31===0){
                cube(rail,p,wall-k*.12,.49,.23,1.92,.96,col(0x9b2c1e))
                cube(rail,p,wall-k*.24,1.47,.04,.59,.62,dark)
                cube(rail,p,wall-k*.24,1.15,.04,.107,.58,white)
              }
            }
          }
        }
      }
      if((ring&&!bore||onHuangsha()&&i<480)&&i%16===0){
        for(const side of [-1,1]){
          if(ring&&space.gates.has(2*i+(side>0)))continue
          const u=side*((ring&&side!==driving?12.8:hw+.89)+extra)
          cube(rail,p,u,-.33,.275,1.2,.275,col(0x535d60))
          cube(rail,p,u,.87,.23,.1,.23,zinc)
          cube(rail,p,u,-.45,.126,8.05,.13,steel)
          cube(rail,p,u-side*.87,7.52,1.86,.09,.084,steel)
          const V=(a,h)=>offset(p,u-side*a,h)
          rail.quad(V(0,6.76),V(1.23,7.51),V(1.23,7.6),V(0,6.85),steel)
          cube(rail,p,u-side*1.89,7.42,.96,.15,.37,steel)
          cube(rail,p,u-side*1.89,7.375,.85,.051,.29,white)
        }
      }
      for(const side of [-1,1]){
        delta=dw
        if(current.key==='xiong'&&i*2>=length-50)continue
        if(space.junctions?.has(i*2+(side>0))||bayWidth(i*2+1,side,current.key)>0||accessAt(i*2+1,side)){
          const lot=turnout(i*2+1)
          const key=i*2+(side>0)
          // The side street starts at the outer edge of the banked crossing.
          if(space.junctions?.has(key)&&!lot&&extra>1.9&&nextExtra>1.9){
            const far=ring&&side!==driving,w=far?12.68:hw
            const V=(r,d,t,dy)=>offset(r,side*((far?w:widthAt(d))+t),dy)
            const strip=(a,b,h,c)=>marks.quad(V(p,i*2,a,h),V(p,i*2,b,h),V(q,i*2+2,b,h),V(q,i*2+2,a,h),c)
            strip(0,extra,0,col(0x687774))
            if(i%2)for(const edge of [.09,extra-.21])strip(edge,edge+.12,.016,white)
            continue
          }
          if(!space.passGates?.has(key)&&!space.sideMouths?.has(key)){
            if(space.junctions?.has(key)||i%3!==0||lot?.branch&&side===lot.s&&Math.abs(lot.m-i*2-1)>14)
              ribbon(marks,(hw-.206)*side,(hw-.074)*side,.018,.018,white)
          }
          continue
        }
        if(current.circuit&&hw>3.6){
          // Keep white lane boundaries independent of widening shoulders.
          const edge=w=>3.46+(w-3.6)*.29/2.45
          delta=edge(hw+dw)-edge(hw)
          ribbon(marks,(edge(hw)-.08)*side,(edge(hw)+.08)*side,.018,.018,white)
          delta=dw
          if(hw>5.7){
            ribbon(marks,(hw-.14)*side,(hw-.06)*side,.016,.016,col(0xcccabb))
            if(!bore&&i%2===0)for(let j=0;j<5;j++){
              const dash=(a,d)=>vertex(p,side*a,.012,d)
              const l=.19+j*.36
              marks.quad(dash(4,l),dash(4.31,l),dash(4.31,l+.094),dash(4,l+.094),steel)
            }
          }
        }else if(!rural&&!mouth)ribbon(marks,(hw-(xiane?.3:.206))*side,(hw-(xiane?.21:.074))*side,.014,.014,white)
        if(extra||nextExtra){
          const far=ring&&side!==driving
          const w=far?12.68:hw,d=far?0:dw
          const tint=col(town?0x647b74:0x697674)
          for(let j=0;j<steps;j++){
            const v=(a,f)=>offset(cuts?cuts[a]:a?q:p,side*(w+d*a/steps+mix(extra,nextExtra,a/steps)*f))
            marks.quad(v(j,0),v(j,1),v(j+1,1),v(j+1,0),tint)
          }
          delta=rimChange
          if(extra>1.1)ribbon(marks,side*(w+extra-.21),side*(w+extra-.1),.016,.016,white)
          if(i%32===12&&extra>2.1)cycleStencil(marks,p,side,w+extra*.5,white)
        }
        if(rural&&mouth&&space.gates.has(i*2+(side>0)))ribbon(road,rim*side,(rim+.83)*side,0,-.06,col(0xe5e7ee))
        else if(rural)ribbon(marks,rim*side,(rim+.83)*side,0,-.06,col(0x95876c))
        else ribbon(road,rim*side,(rim+.83)*side,0,-.06,col(mouth&&space.gates.has(i*2+(side>0))?0xe5e7ee:0xffe4be))
        if(!rural&&!mouth&&i%5===0){
          const u=(rim-.067)*side
          cube(rail,p,u,.013,.105,.027,.137,ring&&side!==driving?yellow:white)
        }
        if(space.gates.has(i*2+(side>0))||bore||small||culvert||ring&&side!==driving)continue
        if(!town&&highStreet(i*2)&&Math.abs(p.side)<.27&&Math.abs(p.bend)<.018){
          const a=(rim+.38)*side,b=(rim+1.93)*side
          const edge=j=>space.gates.has(j*2+(side>0))?.008:.122
          const A=offset(p,a,edge(i-1)),B=offset(p,b,edge(i-1)),C=offset(q,b+rimChange*side,edge(i+1)),D=offset(q,a+rimChange*side,edge(i+1))
          rail.quad(A,B,C,D,col(i%2?0xb6aea2:0xbdb6a9))
          const lip=(r,k,h,u)=>offset(r,k+.135*side,edge(h)+u)
          rail.quad(lip(p,a,i-1,.009),lip(q,a+rimChange*side,i+1,.009),D,A,col(0xddd7c9))
          rail.quad(A,D,offset(q,a+rimChange*side,-.1),offset(p,a,-.1),zinc)
          if(i%2===0)rail.quad(lip(p,a,i-1,.011),lip(p,b-.135*side,i-1,.011),offset(p,b,edge(i-1)-.005),A,soil)
          rail.quad(B,C,offset(q,b+rimChange*side,-2),offset(p,b,-2),soil)
          if(i%4===1)drain(marks,p,rim,side,false)
          if(i%17===0&&!space.gates.has(2*i-2+(side>0))&&!space.gates.has(2*i+2+(side>0))){
            const u=side*(rim+1.45)
            roundedBlock(rail,p,u,.12,0,.79,.48,1.86,col(0x977858),.115,space.lite)
            roundedBlock(rail,p,u,.59,0,.75,.62,1.77,col(season===3?0xc3c8c1:0x517047),.29,space.lite)
            if(!space.lite&&season!==3)for(const z of [-.54,.01,.51])
              cube(rail,p,u-.18*side,1.17,.19,.1,.24,col(season===0?0xf4ad9b:0xffcf51),z)
          }
          continue
        }
        if(town){
          const x=side*(rim+.53),end=side*(hw+5.1)
          ribbon(rail,x,x,-.1,.15,zinc)
          rail.quad(offset(p,x,.15),offset(p,end,.15),offset(q,end+side*dw,.15),offset(q,x+side*rimChange,.15),col(i%2?0xa8a398:0xaca69b))
          delta=dw
          ribbon(rail,end,end,.15,-1.82,steel)
          if(i%3===0)drain(marks,p,rim,side,false)
          continue
        }
        if(ring)ribbon(marks,(rim+.82)*side,(rim+.95)*side,-.054,-.95,col(0x776551))
        else if(i*2<fork-44||i*2>=fork+68){
          const edge=(p,w,j)=>{
            const v=.93+.16*Math.sin(j*.51+side)+.11*Math.sin(j*1.73)
            return offset(p,(w+.83+v)*side,-.54-.19*v)
          }
          const A=offset(p,(rim+.83)*side,-.06),B=offset(q,(rim+rimChange+.83)*side,-.06)
          const C=edge(q,rim+rimChange,i+1),D=edge(p,rim,i)
          let inner=A,outer=D
          for(let j=1;j<=steps;j++){
            const t=j/steps
            const a=j===steps?B:offset(cuts[j],(rim+rimChange*t+.83)*side,-.06)
            const b=j===steps?C:[mix(D[0],C[0],t),mix(D[1],C[1],t),mix(D[2],C[2],t)]
            marks.fade(inner,a,b,outer,soil,verge)
            inner=a;outer=b
          }
          if(p.side*side<.15&&!space.nearRiver({x:D[0],z:D[2],c:p.c,s:p.s},2,2))
            vergeFill(marks,i,side,D,C,season,groundAt,space)
          if(current.bridge?.some(([a,b])=>2*i>a-21&&2*i<b+21)){
            marks.quad(D,C,[C[0],C[1]-6,C[2]],[D[0],D[1]-6,D[2]],soil)
          }
        }
        const u=(rim+.49)*side
        const graded=current.key==='mang'||current.key==='wen'
        const cut=graded?.61:.265
        const wall=!ring&&p.side*side>cut
        if(wall){
          if(!graded)outcrop(wallFace,i,side,season===3,groundAt)
          // Step down into the next guardrail over three sections, keeping
          // the cap, backfill and masonry on the same shared cross sections.
          const wallAt=j=>points[j]?.side*side>cut&&!space.gates.has(j*2+(side>0))
          const height=j=>{
            for(let k=0;k<3;k++)if(!wallAt(j-1-k)||!wallAt(j+k))return .75+.27*k
            return 1.58
          }
          const section=(p,w,h)=>{
            const v=(x,y)=>offset(p,side*(w+x),y)
            return [v(.49,-.16),v(fitted?.98:.84,h-.13),v(.84,h-.13),v(.84,h),v(1.19,h),v(2.25,-.57)]
          }
          const h=height(i),k=height(i+1)
          const A=section(p,rim,h),B=section(q,rim+rimChange,k)
          const along=fitted?.25:.5
          let prev=A
          for(let j=1;j<=steps;j++){
            const t=j/steps,next=j===steps?B:section(cuts[j],rim+rimChange*t,mix(h,k,t))
            // Keep stone courses level when a cutting steps down to a rail.
            wallFace.quad(prev[0],next[0],next[1],prev[1],col(0xa6a196),(i+(j-1)/steps)*along,.01,(i+t)*along,.01+(mix(h,k,t-1/steps)+.03)*.6)
            wallFace.uv[wallFace.uv.length-3]=.01+(mix(h,k,t)+.03)*.6
            rail.fade(prev[4],next[4],next[5],prev[5],soil,verge)
            if(fitted)rail.quad(prev[1],next[1],next[2],prev[2],col(0x5f5b50))
            rail.quad(prev[2],next[2],next[3],prev[3],col(0xadaba2))
            rail.quad(prev[3],next[3],next[4],prev[4],col(0xb6b2a9))
            prev=next
          }
          ribbon(rail,rim*side,u,-.002,-.025,col(0x787970))
          ribbon(rail,u,u+side*.085,.045,.185,steel)
          if(i%4===0)drain(marks,p,rim,side,false)
          if(i%8===0&&h>1.2)cube(rail,p,u+side*.247,.92,.14,.16,.24,white)
          for(const end of [A,B])if(end===A?!wallAt(i-1):!wallAt(i+1))
            rail.quad(end[0],end[3],end[4],end[5],col(0x857b67))
        }else{
          const first=rail.pos.length
          // Double-wave rolled steel with a folded upper lip.
          const fold=u-.073*side
          ribbon(rail,u,fold,.427,.505,rolled,40,62)
          ribbon(rail,fold,u,.505,.594,zinc,62,84)
          ribbon(rail,u,fold,.594,.67,rolled,84,106)
          ribbon(rail,fold,u,.67,.752,zinc,106,128)
          ribbon(rail,u,u+side*.155,.752,.752,col(0xe3e3de))
          if(i%2===0){
            cube(rail,p,(rim+.59)*side,-.26,.128,1.012,.122,steel)
            if(!fitted)cube(rail,p,u-side*.026,.557,.078,.068,.137,dark)
            if(i%4===0){
              cube(rail,p,(rim+.56)*side,.765,.10,.151,.06,white)
              cube(rail,p,(rim+.56)*side,.794,.087,.078,.064,yellow)
            }
          }
          if(!span&&!current.bridge?.some(([l,r])=>i*2>=l-4&&i*2<=r+4)){
            const id=railKey(i,side)
            railKeys.add(id);spans.push({id,first,end:rail.pos.length})
          }
        }
        if(Math.abs(p.bend)>.024&&p.bend*side<0&&i%5===0){
          const post=(rim+.57)*side
          if([-.71,0,.71].some(d=>{
            const [x,y,z]=vertex(p,post,0,d)
            return (groundAt(x,z)??y)>y+1.49
          }))continue
          cube(rail,p,post+.085*side,-.14,.066,2.28,.067,steel)
          const v=(k,y)=>{let f=offset(p,post,y);return [f[0]+p.s*k,f[1],f[2]-p.c*k]}
          signs.quad(v(-.69,1.62),v(.69,1.62),v(.69,2.31),v(-.69,2.31),white)
        }
      }
    }
    if(start*2<=fork-8&&(start+80)*2>=fork+24)mainRoadPaint(road,space.apron,marks,white,yellow)
    if(wallFace.pos.length){
      const wall=wallFace.draw(group,masonry,true)
      finishCuts(wallFace,wall)
      wall.userData.roadCut=true
    }
    if(slabs.pos.length)drawPavement(slabs,group,cement)
    yield
    const pavement=drawPavement(road,group,asphalt)
    if(current.urban&&pavement){
      const g=pavement.geometry,uv=g.attributes.uv,lux=new Uint8Array(uv.count)
      for(let j=0;j<lux.length;j++){
        const m=uv.getY(j)*10,fixture=32*Math.round(m/32)
        if(space.lampAt.has(fixture))lux[j]=Math.round(255/(1+((m-fixture)/6)**2))
      }
      g.setAttribute('streetLux',new T.BufferAttribute(lux,1,true))
    }
    if(bores.length&&pavement){
      const g=pavement.geometry
      g.setAttribute('exposure',new T.BufferAttribute(exposure(g.attributes.uv,bores),1,true))
    }
    if(current.urban)yield
    const steelMesh=rail.draw(group,plain,true)
    if(steelMesh)steelMesh.userData.roadSteel=true
    if(steelMesh&&railStart){
      // Railings, kerbs and tunnel walls share a batch without station UVs.
      const light=exposure({count:railStart.length,getY:j=>(start+j+.5)/5},bores)
      const mask=new Uint8Array(rail.pos.length/3)
      for(let j=0;j<light.length;j++)mask.fill(light[j],railStart[j],railStart[j+1])
      steelMesh.geometry.setAttribute('exposure',new T.BufferAttribute(mask,1,true))
    }
    if(spans.length){
      const attr=steelMesh.geometry.attributes.position
      let previous,count=0
      group.userData.updateDamage=damage=>{
        if(!damage||previous===damage&&count===damage.size)return
        if(!damage.size&&!count){previous=damage;return}
        previous=damage;count=damage.size
        for(const span of spans){
          const {id,first,end}=span
          if(damage.has(id)===!!span.saved)continue
          if(!span.saved){
            span.saved=attr.array.slice(first,end)
            // Fold the torn rail down and out onto the shoulder.
            const p=points[Math.abs(id)-1],s=Math.sign(id)
            for(let k=first;k<end;k+=3){
              const fall=Math.max(0,attr.array[k+1]-p.y+.15)
              attr.array[k]+=p.c*s*fall;attr.array[k+2]+=p.s*s*fall
              attr.array[k+1]-=fall*.96
            }
          }else{attr.array.set(span.saved,first);span.saved=null}
          attr.addUpdateRange(first,end-first);attr.needsUpdate=true
        }
      }
    }
    yield
    if(signs.pos.length)signs.draw(group,chevrons,true)
    // Emit and release one tile at a time, independent of the forest seed.
    const saved=seed;seed=4354+start*7357
    for(let j=0;j<(current.motorway?0:[150,42,550,340][season]*(current.urban?.32:1));j++){
      const m=start*2+rnd()*160
      if(m>length||ring&&tunnel(m)||inBore(m))continue
      const p=at(m)
      const lane=(rnd()<.5?-1:1)*(widthAt(m)+.38-Math.pow(rnd(),3)*(season===3?.55:widthAt(m)+.14))
      const [x,y,z]=offset(p,lane,.019+roughHeight(current,m,lane)),r=.018+rnd()*.046
      const angle=rnd()*tau,s=Math.sin(angle)*r,c=Math.cos(angle)*r
      marks.quad([x-c*.7,y,z-s*.7],[x+s,y+.011,z-c],[x+c*.59,y,z+s*.59],[x-s,y+.004,z+c],pick(leaves))
    }
    seed=saved
    const stripes=marks.draw(group,paint)
    if(bores.length&&stripes){
      // Ribbon UVs already encode station. The paint batch normally drops
      // them, so retain just one byte per vertex on routes with tunnels.
      const stations={count:marks.pos.length/3,getY:j=>marks.uv[j*2+1]??0}
      stripes.geometry.setAttribute('exposure',new T.BufferAttribute(exposure(stations,bores),1,true))
    }
  }
  for(let start=0;start<n-1;start+=80){
    const group=new T.Group()
    group.visible=false;scene.add(group)
    space.houses?.(tiles.length,group)
    space.drawSlopes?.(tiles.length,group)
    const junction=start*2<=fork-8&&(start+80)*2>=fork+24
    const tile={p:points[Math.min(n-1,start+40)],start,group,junction}
    tiles.push(tile)
    if(junction)complete(tile)
  }
  // Builders capture staging arrays for the entire course. Once attached
  // to the tile groups only their finished geometry needs to stay resident.
  space.houses=space.drawSlopes=space.slopes=null
  // Publish a section only once every mesh in it is ready. One generator
  // step per frame prepares distant rails and paint ahead of visibility.
  function advance(tile){
    if(!tile.work){
      tile.deck=new T.Group()
      tile.deck.matrixAutoUpdate=false
      tile.work=build(tile.start,tile.deck)
    }
    if(!tile.work.next().done)return false
    // Vertices are authored in survey space. Rail damage only edits the
    // position buffer, never the transform of a streamed road section.
    for(const mesh of tile.deck.children)if(mesh.isMesh){
      mesh.updateMatrix()
      mesh.matrixAutoUpdate=false
    }
    tile.group.add(tile.deck)
    streetView?.prepare(tile.deck)
    tile.box=new T.Box3().setFromObject(tile.group).expandByScalar(12)
    for(const {geometry:g} of tile.deck.children)
      if(g?.boundingBox&&!g.boundingSphere)g.boundingSphere=g.boundingBox.getBoundingSphere(new T.Sphere())
    tile.work=null
    return true
  }
  function complete(tile){
    while(!tile.box)advance(tile)
  }
  const distance=(tile,a)=>(tile.p.x-a.x)**2+(tile.p.z-a.z)**2
  tiles.prepare=function*(a,range){
    for(const tile of tiles)if(!tile.box&&(!a||distance(tile,a)<(range+220)**2)){
      while(!advance(tile))yield 68
    }
  }
  tiles.update=(a,range,view,quality,cam,rear,shadows,seat)=>{
    streetView?.begin(cam,rear,shadows,seat)
    let next,nearest=(range+340)**2
    for(const tile of tiles){
      const d=distance(tile,a)
      if(d<range*range){
        // Resets, replays and showroom jumps can skip the look-ahead zone.
        if(!tile.box)complete(tile)
        tile.deck.userData.updateDamage?.(a.damage)
        if(view)tile.group.visible=quality&&d<160**2||view.intersectsBox(tile.box)
        if(tile.group.visible)streetView?.draw(tile.deck)
      }else{
        if(view)tile.group.visible=false
        if(!tile.box&&d<nearest){nearest=d;next=tile}
        if(tile.deck&&!tile.junction&&d>1450**2&&(!a.other||distance(tile,a.other)>1450**2)){
          tile.deck.removeFromParent()
          for(const mesh of tile.deck.children)mesh.geometry.dispose()
          tile.deck=tile.work=tile.box=null
        }
      }
    }
    // Keep visibility and damaged rails current. Only the *future* tile
    // may wait for a gap between the two reflection passes.
    tiles.pending=next
    tiles.urgent=nearest<(range+140)**2
  }
  let skipped=0
  tiles.stream=busy=>{
    const next=tiles.pending
    if(next&&busy&&!tiles.urgent&&skipped<2){skipped++;return}
    skipped=0
    if(next)advance(next)
  }
  if(space.apron)space.apron.draw(scene,asphalt).name='junction pavement'
  tiles.scenery=new Set([plain,paint,masonry,chevrons])
  for(const tile of tiles)for(const child of tile.group.children)
    if(child.isMesh&&child.name!=='graded slopes')tiles.scenery.add(child.material)
  tiles.signTex=signTex
  return tiles
}

// Geometry shared by all instances in a vegetation LOD.
function model(parts){
  const v=[],c=[]
  for(const [geom,x,y,z,w,h,d,color,jitter] of parts){
    const g=geom.index?geom.toNonIndexed():geom,a=g.attributes.position
    for(let i=0;i<a.count;i++){
      const X=a.getX(i),Y=a.getY(i),Z=a.getZ(i),k=1+(jitter||0)*Math.sin(X*16+Y*7+Z*37)
      v.push(x+X*w*k,y+Y*h*k,z+Z*d*k)
      const scale=1+Y*.24
      c.push(color.r*scale,color.g*scale,color.b*scale)
    }
  }
  let geo=new T.BufferGeometry();geo.setAttribute('position',attr(v,3));geo.setAttribute('color',attr(c,3))
  geo.computeVertexNormals();return geo
}
function* forest(scene,space,groundAt,lite,inspectRoot,profile){
  // Low southern valleys retain more green, colder high passes lose it first.
  const autumn=['man','tian','dan','mang','jin','danning'].includes(current.key)?1.68:
    ['qin','mu','ji','niu'].includes(current.key)?-.58:.58
  const trees=(current.terrain??fields[current.mapKey??current.key])[2],winter=season===3
  const data=new Int16Array(trees.buffer,trees.byteOffset,trees.length/2)
  // Keep the six brush samples in the seeded sequence for stable tree anchors.
  for(let j=0;j<6;j++)rnd()
  const rich=profile.tier>=2&&!space.mobile
  let stone
  if(rich){
    // Clip the shared hull on tilted fracture planes. The skirt
    // remains buried, so a bank rock cannot float above a graded slope.
    const hull=new T.DodecahedronGeometry(1),p=hull.attributes.position
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      const slab=Math.min(y,.64+.24*x-.11*z,.78-.61*x+.19*z)
      p.setXYZ(i,x-.16*slab,slab,z+.14*slab)
    }
    stone=model([[hull,0,.02,0,.78,.72,.73,col(0xfffbef).multiplyScalar(1.27),.1]])
    hull.dispose()
  }else stone=model([[new T.DodecahedronGeometry(1),0,.03,0,.77,.61,.74,col(0xf1ece8),.24]])
  // Riverbank bamboo shares the columnar tree stream on the Danjiang.
  const bamboo=[]
  if(current.key==='dan')for(let i=0;i<3;i++){
    const a=i*2.094,x=.072*Math.sin(a),z=.072*Math.cos(a),h=1-i*.12
    bamboo.push([new T.CylinderGeometry(.004,.009,h,4),x,h*.5,z,1,1,1,col(0x9dba65),0])
    for(let k=0;k<3;k++)bamboo.push([new T.IcosahedronGeometry(1),x+.05*Math.cos(a+k*2.4),h*(.55+k*.17),z+.05*Math.sin(a+k*2.4),.09,.155,.066,col(0xdbe799),.4])
  }
  const near=[null,null,null,null,stone,bamboo.length?model(bamboo):null,null]
  const mat=vc(),sections=new Map()
  const colors=crowns[season].map(col)
  // Closely related tones within a stand. A warmer edge catches the
  // afternoon light without turning every autumn tree bright orange.
  const woodlandTint=col([0x779064,0x505f31,0x733d35,0xabbfcc][season])
  // Bake a soft footprint only on the triangle supporting each stem.
  // Merge overlapping crowns by their strongest contribution.
  const groundMesh=scene.getObjectByName('terrain').geometry.attributes
  const positions=groundMesh.position.array,tints=groundMesh.color.array
  const shadeMask=new Float32Array(groundMesh.position.count),face=[0,0,0]
  function contactShade(x,y,z,r){
    for(let k=0;k<3;k++){
      const i=face[k],dx=positions[i]-x,dy=positions[i+1]-y,dz=positions[i+2]-z
      const t=1-(dx*dx+dy*dy*.65+dz*dz)/(r*r)
      if(t>0)shadeMask[i/3]=Math.max(shadeMask[i/3],t*t)
    }
  }
  const size=108
  function section(x,z){
    const X=Math.floor(x/size),Z=Math.floor(z/size),key=X+Z*1000
    if(!sections.has(key))sections.set(key,{x:(X+.5)*size,z:(Z+.5)*size,buckets:near.map(()=>[])})
    return sections.get(key)
  }
  for(let i=0;i<data.length;i+=4){
    if(i%16384===0)yield 70+Math.floor(12*i/data.length)
    let x=data[i]*.25,z=data[i+1]*.25,y=data[i+2]*.05,d=data[i+3]*.1
    if(lite&&(d>510||d>80&&i%12===0||d>29&&i%28===0))continue
    if(current.key==='dan'&&d<40&&y<0&&i%12!==0)continue
    if(current.key==='nan'&&z< -4990&&x<2300&&y< -28.4)continue
    if(current.key==='mang'&&d<7)continue
    if((current.urban||current.motorway)&&space.nearLane(x,null,z))continue
    if(space.occupied(x,z)||space.cultivated(x,z)||ring&&riverDistance(x,z)<51||onHuangsha()&&d<12&&z>3240)continue
    const bio=space.region,cover=bio?.patch(x,z)??0
    if(bio?.scree&&bio.scree(x,z)>.19)continue
    if(cover>.08&&!bio.fields&&d>35||cover>.18&&Math.abs(Math.sin(x*38.124+z*7.13))<.44)continue
    const cast=d<(lite?40:76)
    const ground=groundAt(x,z,null,cast?face:null)
    if(ground==null||space.nearRiver({x,z,s:0,c:1},.45,.45))continue
    if(xiane&&ground<(z>1336-.15*(x+960)?-78.4:-40.48)||current.key==='nan'&&ground< -29.9&&z< -4990&&x<2300)continue
    y=ground-.09
    // Species and age have a neighbourhood scale; leave low scrub and
    // breaks between dense stands without moving any surveyed roots.
    const stand=patch(x,z),grove=.55*Math.sin(.047*x+.016*z)+.45*Math.sin(.082*z-.019*x)
    const idx=clamp(Math.floor(5.1+stand*2.12+grove+(rnd()-.5)*3.4),0,10)
    const pine=bio?clamp(bio.pine+(y-410)/2650,.035,.62):current.key==='song'&&z<0?.64:clamp(.07+(y-70)/1420,.035,.48)
    const conifer=idx>=8||rnd()<pine+.19*grove
    const poplar=!conifer&&y<48&&idx%3===0
    // Break up regular rows on the far slope with contiguous stands and
    // lower, lighter scrub along their margins. Never reseed the anchors.
    const reach=clamp((d-38)/91,0,1)
    const opening=clamp(.36-.34*stand-.39*grove,0,1)*reach
    const vigour=clamp(1+.23*grove+.063*stand,.65,1.3)*(1-.46*opening)
    const h=(bio?.height??1)*(conifer?6+rnd()*7:poplar?7+rnd()*6:4.8+rnd()*5.5)*clamp(.63+d*.006,.78,1.91)*vigour
    const shade=season===2&&!conifer?autumnIndex(idx,x,y,z,stand,grove,autumn):
      season===0&&(y>215||idx<2&&x%5<2)?Math.max(2,idx):idx
    const color=(conifer?colors[8+Math.floor(rnd()*3)]:colors[shade]).clone().multiplyScalar(.77+rnd()*.44)
    color.lerp(woodlandTint,conifer?.036:season===2?.065:.1)
    if(bio&&!winter)color.lerp(bio.tint,season===2?.048:.076)
    const angle=rnd()*tau
    if(opening>.72&&Math.abs(Math.sin(x*21.37-z*8.16))<(opening-.72)*2.55)continue
    if(opening>0)color.multiplyScalar(1+.18*opening)
    const tile=section(x,z)
    tile.buckets[poplar?5:+conifer].push([x,y,z,h,angle,color])
    if(cast)contactShade(x,y,z,Math.min(7,1.45+h*.49))
    if(bio?.key==='niu'&&d<20&&idx%4===0){
      const root=groundAt(x+.65,z)
      if(root!=null)tile.buckets[5].push([x+.65,root-.09,z,5.4+idx*.5,x,colors[season===2?3:5]])
    }
    if(d<(lite?30:52)){
      const v=Math.abs(Math.sin(x*10+z*2.84))
      if(v<(lite?.14:.32))tile.buckets[4].push([x,y,z,1.03+4.25*v,x,col(0x80766b)])
      if(current.key==='mu'&&season===0&&v<.64)tile.buckets[3].push([x,y,z,1.33+v,z,col(v<.22?0xc95565:0xeb9dab)])
      else if(v>(lite?.67:.18)){
        const X=x+.55,Z=z-.73,root=groundAt(X,Z)
        if(root!=null&&!space.occupied(X,Z)&&!space.nearLane(X,root,Z))
          tile.buckets[3].push([X,root-.1,Z,1.01+1.5*v,z,colors[3+Math.floor(v*6)]])
      }
    }
  }
  for(let j=0,i=0;j<shadeMask.length;j++,i+=3){
    if(!shadeMask[j])continue
    const s=shadeMask[j]*(winter?.18:.35)
    tints[i]*=1-s;tints[i+1]*=1-s*.91;tints[i+2]*=1-s*.73
  }
  yield 82
  // Add small stands to exposed embankments and vacant city parcels.
  // Reuse the streamed forest cells, avoiding new per-tree scene objects.
  if(xiane||ring||current.urban){
    if(xiane)lakeFringe(space,lite)
    const stride=space.mobile||lite?11:6
    const center=ring?-4.265*driving:current.urban?-7:0
    const trees=space.canopy??=[],low=space.banks??=[]
    for(let j=3;j<n;j+=stride){
      const p=points[j]
      if(ring&&(tunnel(j*2)||onBridge(j*2))||xiane&&(j<60||j*2>length-48))continue
      for(const s of [-1,1])for(let k=0;k<3;k++){
        const a=j*7.136+s*8.91+k*1.87
        const u=center+s*((xiane?10:current.urban?25:19)+k*10+Math.cos(a)*4)
        const x=p.x+u*p.c+Math.sin(a)*4*p.s,z=p.z+u*p.s-Math.sin(a)*4*p.c
        if(space.nearLane(x,null,z)||space.occupied(x,z)||space.cultivated(x,z)||
            ring&&riverDistance(x,z)<51||space.nearRiver({x,z,c:1,s:0},1,1))continue
        const y=groundAt(x,z)
        if(y==null||!Number.isFinite(y)||space.roadConflict?.({...p,x,y,z},4,4,true))continue
        // Follow the ground on both sides of the lake road. Previously the
        // whole uphill bench lost its tree cover when it rose above the lane.
        if(xiane&&(y<(z>1336-.15*(x+960)?-78.34:-40.36)||
            z>1280&&z<1410&&Math.abs(x+960)<146))continue
        if(k===0||Math.cos(a*1.6)>.78)low.push([x,y,z,3,1.95+.68*Math.cos(a)])
        else trees.push([x,y,z,current.urban&&k===1?'street':null])
      }
    }
  }
  // Ring-road cut slopes beyond the mapped roadside tree strip. Seed
  // staggered patches on the actual surface, including the outer edges
  // of both tunnel shoulders. Never place a root on an elevated deck.
  if(ring){
    const mobile=space.mobile||lite
    for(let m=16;m<length-6;m+=mobile?11:7){
      const bore=m>=4310&&m<=5200
      if(!bore&&onBridge(m))continue
      const p=at(m)
      for(const side of [-1,1])for(let k=0;k<(bore?24:6);k++){
        const seed=m*4.892+k*38.51+side*16.35
        const u=side*(32+k*8.7+3.8*Math.sin(seed)+Math.max(0,k-12)*5)-4.265*driving
        const [x,,z]=vertex(p,u,0,Math.sin(seed*2.64)*4.7)
        const cluster=Math.cos(x*.065)+Math.sin(z*.091)+Math.cos(x*.033-z*.023)
        if(cluster+Math.sin(seed*22.5)<(bore?-1.9+Math.max(0,k-13)*.27:.08))continue
        const h=groundAt(x,z)
        if(h==null||h<p.y+(bore?-1:4)||space.nearLane(x,h,z)||space.occupied(x,z)||
          space.cultivated(x,z)||space.nearRiver({x,z,c:1,s:0},1,1)||riverDistance(x,z)<51)continue
        const bucket=section(x,z).buckets
        const tall=Math.sin(seed*1.74)>.48
        bucket[+tall].push([x,h-.34,z,(tall?10:7.6)+2.3*Math.sin(seed*.62)+Math.max(0,k-10)*.49,seed,colors[Math.floor(4.8+4.7*Math.cos(seed))]])
      }
    }
  }
  for(const [x,y,z,k,h] of space.banks||[]){
    if(space.nearLane(x,y,z))continue
    const scale=.52+Math.abs(Math.sin(7*x+z))*.77
    if(k===4){
      // Variations in scree size and burial depth leave some of the
      // exposed bedrock visible even in the densest mapped debris fields.
      const d=h?h*(.39+.42*scale):scale
      const tint=col(0x817a69).lerp(col(0x777c79),.42+.39*Math.sin(x+z*19))
      section(x,z).buckets[k].push([x,y-.1-.11*d,z,d,z,tint])
    }else section(x,z).buckets[k].push([x,y-.1,z,h??scale,z,k===5?col(season===3?0x99a684:0x709246):colors[3+Math.floor(scale*3)]])
  }
  for(const [x,y,z,placement] of space.canopy||[]){
    if(current.circuit&&space.nearLane(x,y,z))continue
    const t=section(x,z)
    if(placement==='street'){
      const shade=col([0x8ca653,0x617e34,0xa27f43,0x98adba][season]).lerp(colors[4],rnd()*.4)
      t.buckets[6].push([x,y-.07,z,7.35+rnd()*1.72,rnd()*tau,shade.multiplyScalar(.81+rnd()*.39)])
    }else t.buckets[rnd()>.7?1:0].push([x,y-.55,z,4+rnd()*5,rnd()*tau,colors[Math.floor(rnd()*10)]])
  }
  if(!current.urban&&!current.motorway)for(let j=0;j<n;j++){
    let p=points[j]
    if(ring||onHuangsha()&&j<225){
      const street=ring?!onBridge(j*2)&&!tunnel(j*2):j>36
      if(j%7===0&&street)for(const side of [-1,1]){
        if(ring&&space.gates.has(2*j+(side>0)))continue
        const u=side*(ring?(side===driving?6.6:14.8)+cycleWidth(j*2,current.key):widthAt(j*2)+2.69+cycleWidth(j*2,current.key)*.59)
        const [x,y,z]=offset(p,u,ring?-.29:.14)
        if(space.occupied(x,z))continue
        const tile=section(x,z)
        const shade=col([0x89ad4e,0x668334,0xac8849,0x9cadba][season]).multiplyScalar(.75+rnd()*.43)
        tile.buckets[6].push([x,y,z,(ring?7.6:5.9)+rnd()*1.6,j,shade])
        if(!winter)for(let k=-2;k<3;k++)tile.buckets[3].push([x+k*1.42*p.s,y+k*1.42*p.grade,z-k*1.42*p.c,1.17,j+k,col(0x405e2d)])
      }
      continue
    }
    if(current.bridge?.some(([a,b])=>j*2>=a-2&&j*2<=b))continue
    if(inBore(j*2)||highStreet(j*2)||xiane&&j*2>length-220||current.key==='xiong'&&j*2>=length-54)continue
    for(const side of [-1,1])for(let t=0;t<(lite?1:2);t++){
      const [x,y,z]=offset(p,side*(widthAt(j*2)+1.23+rnd()*.55),-.29)
      if(space.occupied(x,z)||space.cultivated(x,z)||space.gates.has(j*2+(side>0)))continue
      let tile=sections.get(Math.floor(x/size)+Math.floor(z/size)*1000)
      if(tile){
        // Use one distance along the tangent, so brush never drifts across the shoulder.
        const d=rnd()+rnd()
        tile.buckets[2].push([x+p.s*d,y+p.grade*d,z-p.c*d,.3+rnd()*.85,rnd()*tau,colors[3+Math.floor(rnd()*5)]])
      }
    }
  }
  // The map's original tree anchors follow the road cut under a tunnel.
  // Only keep plants near the finished surface, including the new canopy.
  const hillside=scene.getObjectByName('tunnel hillside')?.geometry
  if(hillside){
    const roof=groundSampler(hillside)
    hillside.computeBoundingBox()
    const {min,max}=hillside.boundingBox
    for(const tile of sections.values()){
      if(tile.x+size/2<min.x||tile.x-size/2>max.x||tile.z+size/2<min.z||tile.z-size/2>max.z)continue
      tile.buckets=tile.buckets.map(list=>list.filter(([x,y,z])=>!(roof(x,z)>y+.8)))
    }
  }
  trimForest(sections,space.crownRoom)
  space.crownRoom=null
  profile=woodlandBudget(sections,profile,space.mobile)
  scene.userData.waterLight.bankCanopy?.(sections)
  if(inspectRoot)for(const tile of sections.values())for(const list of tile.buckets)
    for(const [x,y,z] of list)inspectRoot(x,y,z)
  return visibleForest(scene,sections,size,near,mat,lite,profile,season,cachedMap,rich)
}

// Reservoir viewed from the lower switchbacks and then from beside the crest.
function dam(scene,water,space){
  const b=new Batch(),concrete=col(0xbab4a6),cap=col(0xe1ddcf),steel=col(0x556364)
  const origin={x:-960,y:-28.3,z:1336,c:Math.cos(.149),s:-Math.sin(.149),bank:0}
  const vertex=(u,h,d)=>[origin.x+u*origin.c-d*origin.s,origin.y+h,origin.z+u*origin.s+d*origin.c]
  // Sloping masonry wings, recessed central overfall, and crest walkway.
  for(const [lo,hi,spill] of [[-76,-30,false],[-30,30,true],[30,64,false]]){
    const profile=spill?[[0,-63.7],[0,-6.7],[6,-6.7],[10,-9],[14,-16],[37,-47],[45,-50],[46,-63.7]]:
      [[0,-63.7],[0,0],[7,0],[7,-12],[38,-63.7]]
    const count=spill?10:6
    for(let j=1;j<profile.length;j++){
      const [z,y]=profile[j-1],[zz,yy]=profile[j]
      for(let i=0;i<count;i++){
        const a=mix(lo,hi,i/count),c=mix(lo,hi,(i+1)/count)
        b.quad(vertex(a,y,z),vertex(c,y,z),vertex(c,yy,zz),vertex(a,yy,zz),
          col(spill?0x918e84:0xb0ab9f).multiplyScalar(.86+(i%3)*.065))
      }
    }
    for(const u of [lo,hi])for(let j=1;j<profile.length;j++){
      const [z,y]=profile[j-1],[zz,yy]=profile[j]
      b.quad(vertex(u,y,z),vertex(u,yy,zz),vertex(u,-63.7,zz),vertex(u,-63.7,z),concrete)
    }
  }
  cube(b,origin,0,-1.2,60,1.2,7,concrete,-3.5)
  for(let j=-30;j<=30;j+=10)cube(b,origin,j,-9,1.3,9,8,concrete,-4)
  for(const d of [0,6.9]){
    cube(b,origin,-6,.76,140,.24,.25,cap,-d)
    for(let u=-76;u<=64;u+=4)cube(b,origin,u,0,.25,.8,.25,cap,-d)
  }
  for(let u=-65;u<75;u+=22){
    cube(b,origin,u,0,.13,5,.13,steel,-1)
    cube(b,origin,u,4.86,.3,.16,1.7,cap,-1.66)
  }
  for(const u of [-50,47]){
    cube(b,origin,u,0,6.7,3.7,4.5,cap,-3.56)
    cube(b,origin,u,1.32,5.9,1.65,4.61,col(0x3a575f),-3.56)
    cube(b,origin,u,3.67,7.45,.45,5.42,steel,-3.56)
  }
  reservoirWorks(scene,origin,b)
  crestAccess(space,origin,b)
  const deck=finishConcrete(scene,b.draw(scene,vc(),true),space,origin)
  deck.material.userData.outdoor=true
  water.include(deck.geometry)
}
function homes(scene,space){
  if(xiane)return
  if(!ring&&!onHuangsha())return
  const materials=apartmentMaterials(cachedMap,space.modelLite)
  if(ring){
    space.blocks=[]
    const blocks=streetBlocks(scene,space,materials),city=districts(scene,space,materials,season)
    return ground=>{blocks(ground);city(ground)}
  }
  return districts(scene,space,materials,season,shopfronts(cachedMap,space.modelLite))
}
function details(scene,range,ground,space){
  const mat=vc(),posts=new Batch()
  // At the pass forks, the adjacent deck extends well beyond the edge
  // of the active road. Reserve the full opening on the affected side.
  const mouth=(m,d)=>{
    const key=Math.floor(m/2)*2+(d>0)
    return space.junctions?.has(key)||space.closedAprons.has(key)
  }
  const labels=current.circuit?[[86,1,'黄沙岭','翻山方向'],[peak-92,1,'黄沙岭','垭口'],[peak+80,-1,'黄沙岭','草庙沟'],[current.northTurn-98,1,'黄沙岭隧道','前方急转'],[current.tunnel[0][1]+95,-1,'黄沙岭隧道','下湾方向'],[length-130,-1,'草庙沟','穿隧方向']]:
  current.title?destinationBoards():current.key==='song'?[[56,1,'黄沙桥','HUANGSHA'],[1830,1,'黄沙岭','S307'],[fork-112,1,'黄沙岭','垭口'],[fork-20,1,'戴云山','左转上山'],[fork+72,-1,'黄沙桥','右转下山'],[fork+715,1,'林区窄路','减速慢行'],[length-264,1,'电视塔','松朵峰'],[length-74,-1,'黄沙岭','下山慢行']]:
  current.key==='ma'?[[65,1,'麻街岭','老 G312'],[peak-205,1,'麻街岭','连续弯道'],[length-286,1,'麻街镇','减速慢行'],[length-62,-1,'麻街岭','老 G312']]:
  current.key==='arrow'?[[58,1,'高耀镇','G344'],[4470,1,'箭杆岭','铁锁关'],[9180,1,'连续弯道','减速慢行'],[peak-210,1,'铁锁关','箭杆岭'],[length-68,-1,'高耀镇','G344']]:
  xiane?[[55,1,'仙娥湖','水库坝底'],[188,1,'急弯上坡','减速慢行'],[679,1,'二龙山水库','仙娥湖'],[808,-1,'坝底','连续下坡'],[1800,1,'村庄','减速慢行'],[3450,-1,'村庄','减速慢行'],[4900,1,'连续弯道','减速慢行'],[5310,-1,'连续弯道','减速慢行'],[7130,1,'黄沙岭底','前方路口'],[length-67,-1,'仙娥湖','沿湖路']]:
  ring?[[68,1,'北环路','G312'],[325,1,'丹江','一号大桥'],[4360,1,'西施坡','隧道'],[5170,-1,'西施坡','隧道'],[6830,-1,'北环路','G312']]:
  current.key==='qin'?[[80,1,'小商塬','S101'],[3290,1,'牧护关','集镇慢行'],[11100,1,'上坡急弯','减速慢行'],[15670,1,'连续弯道','减速慢行'],[length-70,-1,'秦岭头','S101'],[length-470,1,'秦岭头','分水岭'],[12670,-1,'下坡急弯','减速慢行']]:
  [[56,1,'黄沙桥','HUANGSHA'],[1830,1,'黄沙岭','S307'],[3660,1,'连续弯道','减速慢行'],
   [fork-112,1,'黄沙岭','垭口'],[fork-28,1,'二龙山水库','沿主路'],[5730,-1,'黄沙岭','垭口'],[5790,1,'急弯下坡','注意减速'],[6930,-1,'急弯陡坡','注意减速'],
   [8410,1,'岭底','LINGDI'],[9890,-1,'连续弯道','减速慢行'],[10360,1,'二龙山水库','仙娥湖'],[10985,-1,'仙娥湖','二龙山水库']]
  const signs=[]
  const towns=streetSigns()
  for(const [m,d,label,cap,kind] of [...labels,...towns]){
    if(!kind&&towns.some(([n,s])=>d===s&&Math.abs(m-n)<47))continue
    if(ring&&d!==driving)continue
    if(bayWidth(m,d,current.key)>0||accessAt(m,d))continue
    // Find a full sign-width bench without moving a route's timing point.
    let p,post
    const setback=mouth(m,d)?1.72:1.32
    for(const shift of [0,-6,6,-14,14,-22,22]){
      const t=m+shift*d
      if(t<3||t>length-3||bayWidth(t,d,current.key)>0||accessAt(t,d))continue
      if(mouth(t,d)||mouth(t-2,d)||mouth(t+2,d))continue
      const candidate=at(t),u=(widthAt(t)+cycleWidth(t,current.key)+(kind&&highStreet(t)?2.18:setback))*d
      if(points[Math.round(t/2)].side*d>.24)continue
      if([-.98,0,.98].some(v=>{
        const [x,y,z]=offset(candidate,u+v)
        return (ground(x,z)??y)>y+1.63
      }))continue
      p=candidate;post=u;break
    }
    if(!p)continue
    const hazard=cap.includes('减速')||cap.includes('慢行')
    const tex=canvasMap(512,320,(c,w,h)=>{
      const ink=kind==='place'?'#154378':hazard?'#191d21':'#fff'
      c.fillStyle=kind==='place'?'#f4f4ed':hazard?'#ffc222':'#12589b';c.fillRect(0,0,w,h)
      c.lineWidth=8;c.strokeStyle=ink;c.strokeRect(11,11,w-22,h-22)
      c.fillStyle=ink;c.textAlign='center'
      c.font='700 98px Microsoft YaHei';c.fillText(label,256,147,452)
      c.font='600 49px Microsoft YaHei';c.fillText(cap,256,254,443)
      c.fillRect(32,179,448,5)
    })
    const [x,y,z]=offset(p,post)
    const foot=clamp((ground(x,z)??y)-y-.14,-2,-.61)
    cube(posts,p,post,foot,.104,1.99-foot,.104,col(0x858889))
    const g=new T.Group()
    const board=new T.Mesh(new T.BoxGeometry(2,.14+1.11,.09),new T.MeshLambertMaterial({color:0x747a7a}))
    const print=new T.Mesh(new T.PlaneGeometry(2,1.25),new T.MeshBasicMaterial({map:tex}))
    for(const mesh of [board,print])distanceFade(mesh.material,range-126,range-36)
    print.position.z=.064;g.add(board,print)
    g.position.set(...offset(p,post,2.59));g.rotation.y=-p.yaw+(d<0?Math.PI:0)
    board.castShadow=true;scene.add(g);signs.push(g)
  }
  for(let i=0;i<n;i+=125){
    const p=points[i]
    if(reserved(i*2,1)||mouth(i*2,1)||p.side>.26||ring||xiane&&i*2>length-221)continue
    cube(posts,p,widthAt(i*2)+cycleWidth(i*2,current.key)+1.02,-.4,.23,1.55,.23,col(0xefe8d6))
    cube(posts,p,widthAt(i*2)+cycleWidth(i*2,current.key)+1.02,.91,.24,.12,.24,col(0xba2315))
  }
  distanceFade(mat,range-126,range-36)
  posts.draw(scene,mat,true)
  return signs
}
// Offline geometry checks need the entire road, including every direction
// and junction. Interactive views build the same geometry around the car.
export function world(scene,settings={},stage){
  const work=worldSteps(scene,settings,stage)
  let step
  do{step=work.next()}while(!step.done)
  return step.value
}
export function* worldSteps(scene,settings,stage,focus,shadowLimit=4096,mobile=false){
  // This scene stays at the identity. Otherwise each reflection forces
  // the transforms of every invisible static section to be recomputed.
  scene.matrixAutoUpdate=false
  seed=83294;season=settings.season??2;ring=current.key==='ring';xiane=current.key==='xiane';driving=stage.dir
  const {sun,sky}=atmosphere(scene)
  const profile=profileFor(settings),{tier:level,range,signRange}=profile
  // Geometry overrides never change road sampling or the lighting preset.
  // Retain the two lower presets' shorter ranges when following their tier.
  const vegetation=vegetationFor(settings)
  const forestProfile=vegetation===level?profile:profileFor({quality:vegetation})
  // Project the moving shadow camera onto a fixed world-space texel grid.
  // Snapping X/Z alone still crawls on gradients and diagonal sections.
  const pixels=Math.min(profile.shadow,shadowLimit)
  sun.shadow.mapSize.set(pixels,pixels)
  const aim=new T.Vector3(-62,66,32),right=new T.Vector3(aim.z,0,-aim.x).normalize()
  const solar=sky.material.uniforms.sunDir={value:aim.clone().normalize()}
  const up=new T.Vector3().crossVectors(aim,right).normalize(),pitch=78/pixels
  const follow=new T.Vector3()
  const space=clearings()
  const activity=[]
  space.activity=actor=>activity.push(actor)
  space.orientation=stage.dir
  const probe=level>=2&&!mobile?reflectedView(scene,level):null
  const strip=probe?null:rainView(level)
  space.environment=probe?.uniforms
  space.lite=level===0;space.tier=level;space.mobile=mobile
  space.models=modelsFor(settings);space.modelLite=space.models===0
  const waterLight=waterFrame(scene,level,mobile,solar)
  waterLight.environment=space.environment
  space.region=region()
  yield 11
  if(current.key==='mang')surveyGreenway(space,current.streams[0])
  surveyCrossings(space,driving)
  passSurvey(scene,space)
  varietySurvey(scene,space)
  restArea(scene,space)
  villages(scene,season,space)
  settings.inspectPlots?.(space.pads)
  yield 14
  if(current.urban)avenueEnds(scene,space)
  endings(scene,space,driving)
  waterways(scene)
  if(current.streams?.length)valleys(scene,season,space,level===0)
  const beforeCity=seed
  const buildDistricts=current.urban?avenue(scene,space,season):homes(scene,space)
  seed=beforeCity
  if(xiane)lakeside(scene,space,season)
  summit(scene,season,space)
  junction(scene,space,season)
  localSites(scene,space,season)
  const grade=grading(space,driving)
  const lite=level===0
  const water=yield* terrain(scene,grade,space,lite)
  yield 41
  const ground=scene.getObjectByName('terrain').geometry
  const groundAt=space.groundAt
  if(current.key==='arrow')villageCreek(scene,space,season)
  space.finishBanks?.(groundAt)
  space.finishBanks=null
  space.riverBridges?.(groundAt)
  space.riverBridges=null
  buildDistricts?.(groundAt)
  space.buildRoads?.(scene,groundAt)
  space.passRoads?.(groundAt)
  space.passRoads=null
  space.blocks=space.buildRoads=space.gradeRoads=space.refineStreet=null
  if(current.key==='mang')greenway(scene,space,groundAt,lite)
  if(!current.urban&&!current.motorway&&!current.loose)warnings(scene,driving,groundAt)
  landmarks(scene,season,space,driving,water)
  space.damValley?.(scene,groundAt)
  space.damValley=null
  if(xiane){
    dam(scene,water,space)
    space.reflectTail?.(water)
    space.reflectTail=null
    plantTail(space)
  }
  settings.inspectActivity?.(activity,groundAt)
  yield 47
  const farms=yield* parcelsAlongRoad(scene,space,season,ground,lite)
  space.bankPlanting?.()
  yield 64
  const markers=courseMarkers(scene,space,stage)
  settings.inspectMarkers?.(markers)
  const tiles=roads(scene,space,groundAt,!settings.inspectRoot,markers)
  for(const {deck,village,paved} of space.linkDecks||[])deck.map=village&&!current.loose?cementTexture(cachedMap,lite||space.mobile):
    paved&&(xiane||current.loose)?asphaltTexture(cachedMap,lite||space.mobile):tiles.asphalt.map
  space.linkGrid=space.linkDecks=space.sourceFaces=null
  if(level>=2&&!space.mobile){
    tiles.asphalt.map.anisotropy=16
    if(tiles.cement)tiles.cement.map.anisotropy=8
  }
  yield* tiles.prepare(focus,range)
  if(lite){tiles.asphalt.map.anisotropy=2;if(tiles.cement)tiles.cement.map.anisotropy=1}
  const woods=yield* forest(scene,space,groundAt,vegetation===0,settings.inspectRoot,forestProfile)
  space.banks=space.canopy=space.nearLane=null
  yield 85
  // Resolve all terrain anchors before streaming the visible triangle index.
  // Offline clearance tests sample the entire course before the first draw.
  const streams=settings.inspectRoot?[]:[visibleRelief(ground,mobile?92:128,Infinity,null,mobile&&level<2)]
  for(const o of scene.children){
    if(!settings.inspectRoot&&['mapped river','riverbank','shoreline','graded slopes','tunnel hillside','G4015 interchange'].includes(o.name)&&o.geometry.index?.count>12000)
      streams.push(visibleRelief(o.geometry,96,o.material.userData.fadeEnd,
        ['mapped river','riverbank','shoreline','graded slopes'].includes(o.name)?scene.fog:null))
  }
  // Beyond the end of a GPU fade the mesh contributes no samples.
  // The axis-aligned bounds also cover switchbacks and both river banks.
  const distant=[]
  for(const mesh of scene.children){
    const end=mesh.material?.userData?.fadeEnd
    if(!end||!mesh.geometry||!['Motorway crossing','G4015 interchange','Street below ring','Side junction','road continuation','Huiyu greenway','Beikuanping footbridge','Danning guide boards','Trail farmhouse','Trail gardens','Avenue continuation','Facade details'].includes(mesh.name))continue
    mesh.geometry.computeBoundingBox()
    const {min,max}=mesh.geometry.boundingBox
    distant.push({mesh,min,max,squared:(end+5)**2})
  }
  yield 89
  const life=streetLife(scene,activity,space.modelLite||mobile,space.environment)
  let moving
  const signs=current.urban||current.motorway||current.loose?[]:details(scene,signRange,groundAt,space)
  if(probe)tiles.asphalt.addEventListener('dispose',probe.dispose)
  if(strip)tiles.asphalt.addEventListener('dispose',strip.dispose)
  const updateSky=climate(scene,sky,sun,tiles.asphalt,season,ring,tiles.lamps,level,space.lampAt,probe?.uniforms,tiles.paint,tiles.rail,strip?.uniforms)
  for(const tile of tiles)tile.group.matrixAutoUpdate=false
  scene.traverse(o=>{
    if(o.isMesh&&!o.isInstancedMesh&&o.material.userData.precipitation&&o.matrixAutoUpdate){
      o.updateMatrix()
      o.matrixAutoUpdate=false
    }
  })
  const roadView=viewWindow(4)
  if(tiles.cement){
    tiles.cement.onBeforeCompile=tiles.asphalt.onBeforeCompile
    tiles.cement.defines={...tiles.asphalt.defines}
    delete tiles.cement.defines.COVERED_ROAD
    delete tiles.cement.defines.LOOSE_SURFACE
    if(current.key!=='taer')tiles.cement.defines.CEMENT_SURFACE=1
    if(current.pavedLink)tiles.cement.defines.LINK_DECK=1
  }
  // Leave margin for half a tile, lateral offsets and the chase camera.
  tiles.scenery.add(tiles.asphalt)
  if(tiles.cement)tiles.scenery.add(tiles.cement)
  for(const mat of tiles.scenery)distanceFade(mat,range-210,range-114)
  function draw(car,cam,t,quality,gl,rear=false,seat=0){
    sky.position.copy(cam.position);sky.material.uniforms.time.value=t
    const effects=effectsFor(settings)
    sun.castShadow=effects.shadows
    updateSky(car,t,quality,effects)
    if(space.paneLight)space.paneLight.value=(1-(car.weather?.daylight??1))*.76
    for(const {mesh,min,max,squared} of distant){
      const x=cam.position.x,z=cam.position.z
      const dx=x-clamp(x,min.x,max.x),dz=z-clamp(z,min.z,max.z)
      mesh.visible=dx*dx+dz*dz<squared
    }
    for(const update of streams)update(cam,rear,seat)
    space.avenueView?.(cam,rear)
    const flow=car.traffic,day=car.weather?.daylight??1
    space.signals?.(flow?.time??0,!!flow?.enabled)
    life?.(cam,flow?.time??t,day,!!flow?.enabled)
    if(flow?.enabled&&!moving)moving=trafficView(scene,mobile,space.modelLite,space.environment)
    moving?.(flow?.cars??[],cam,day,rear?null:car)
    woods(cam,rear?seat+2:car.other?seat:null)
    farms?.(cam,rear)
    const {x,z}=car,y=car.road.y
    tiles.signTex.repeat.x=car.stage.dir
    tiles.signTex.offset.x=car.stage.dir<0?1:0
    // Follow the sun through dusk, keeping the shadow texel grid aligned
    // with the changing light direction rather than the camera heading.
    const dusk=car.weather?.dusk||0
    const orbit=car.settings.hour===3?Math.sin(t*Math.PI/360):0
    const elevation=season===3?48:season===1?76:62
    aim.set(-62+orbit*42,elevation*(1.-.73*dusk),32+16*dusk+orbit*34)
    solar.value.copy(aim).normalize()
    const weather=car.weather
    waterLight.hydro.value.set(day,dusk,weather?.rain||0,weather?.snow||0)
    waterLight.waterTime.value=t
    water?.draw(gl,cam,car,t,!rear&&effects.reflections?Math.max(1,quality):0,seat)
    right.set(aim.z,0,-aim.x).normalize()
    up.crossVectors(aim,right).normalize()
    follow.set(x,y,z)
    for(const axis of [right,up]){
      const d=axis.dot(follow)
      follow.addScaledVector(axis,pitch*Math.round(d/pitch)-d)
    }
    sun.target.position.copy(follow);sun.position.copy(follow).add(aim)
    for(const sign of signs)sign.visible=(sign.position.x-x)**2+(sign.position.z-z)**2<signRange**2
    tiles.update(car,range,roadView(cam),quality,cam,rear,effects.shadows,seat)
    const rendered=probe&&probe.refreshes+probe.faces
    probe?.draw(gl,cam,car,t,!rear&&effects.reflections)
    const captured=strip?.prepare(gl,cam,car,t,mobile?effects.wetRoad:effects.reflections,rear,tiles)
    tiles.stream(captured||probe&&rendered!==probe.refreshes+probe.faces)
  }
  draw.solar=solar.value
  // A hidden village tile can otherwise compile its custom window shader
  // and upload the entire atlas at the first bend with a view of a house.
  draw.village=[...tiles.scenery].find(mat=>mat.userData.village)
  draw.shopfront=space.shopfront
  draw.probe=probe
  draw.captureRain=strip?.capture
  draw.streetNetwork=space.trafficRoads??[]
  draw.surface={railAt:tiles.railAt,ground:groundAt}
  draw.prepare=car=>tiles.prepare(car,range)
  return draw
}
