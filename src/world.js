import {varietySurvey,varietySection,varietySites} from './variety.js'
import {avenue} from './avenue.js'
import {avenueEnds,boulevard,urbanSection} from './boulevard.js'
import {gravelTexture} from './surface.js'
import {cycleWidth} from './cycleways.js'
import {surveyCrossings} from './crossroads.js'
import {benches,gradeBlocks} from './benches.js'
import {accessAt,turnout} from './turnouts.js'
import {greenway,surveyGreenway} from './greenway.js'
import {stitchTerrain,terrainSamples} from './terrainEdges.js'
import {ridgelines,fitContinuations} from './continuations.js'
import {roadSteps} from './alignment.js'
import {profileFor,effectsFor} from './graphics.js'
import {visibleForest} from './forest.js'
import {groundSampler} from './ground.js'
import {fitSlopes} from './embankments.js'
import {tunnelSlopes} from './tunnelSlopes.js'
import {tunnels,exposure} from './tunnels.js'
import {distanceFade} from './transition.js'
import {region,relief,lithology,localSites} from './provinces.js'
import {visibleRelief,viewWindow} from './mobile.js'
import {inBore,onSpan,destinationBoards,gallery,lakeSurface,valleys} from './highlands.js'
import {junction,mainRoadPaint} from './junction.js'
import {districts} from './districts.js'
import {climate} from './weather.js'
import * as T from 'three'
import {bayWidth} from './bus.js'
import {roundedBlock} from './geometry.js'
import {highStreet,streetSigns,restArea,reserved} from './streets.js'
import {parcelsAlongRoad} from './parcels.js'
import {endings,grading,waterways,riverDistance} from './site.js'
import {widthAt,onHuangsha,onConcrete,fork,clamp,mix,at,points,offset,n,current,length,peak} from './track.js'
import {canvasMap} from './car.js'
import {Batch,cube,vc,col,vertex} from './geometry.js'
import {clearings,streetBlocks,villages} from './villages.js'
import {landmarks,reservoirWorks,summit} from './landmarks.js'
import {isCulvert,headwall,drain,joint,outcrop,parapet,warnings,vergeFill} from './roadside.js'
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
import xianePool from './data/xiane/pool.bin'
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
const plants=[
 [0xffd4d1,0xe5a9ac,0xc1ca63,0xbad951,0x9dc653,0x80ad41,0x75a13a,0x648939,0x537237,0x355632,0x254838],
 [0x788d27,0x6d9034,0x96ad35,0x86a535,0x6b8f31,0x548333,0x42722b,0x3e6120,0x39532a,0x254831,0x193c32],
 [0xd34a16,0xbf3611,0xea7713,0xe69718,0xeab52a,0xbc9122,0x858831,0x6b812d,0x485d27,0x344e2e,0x234334],
 [0xb6aeaa,0xc4bcaf,0xd1ccc1,0xbdb6ad,0xb0acaa,0xb1aca3,0x9e978b,0xb6aea9,0x4a695b,0x365242,0x294536]
]
let season,ring,xiane,driving
const tau=2*Math.PI
let seed=83294
export const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
const pick=arr=>arr[Math.floor(rnd()*arr.length)]
const attr=(a,k)=>a instanceof Float32Array?new T.BufferAttribute(a,k):new T.Float32BufferAttribute(a,k)
export function atmosphere(scene){
  const sun=new T.DirectionalLight([0xffefd4,0xfff6e2,0xffe1b1,0xf4f9ff][season],season===3?1.8:2.44)
  sun.position.set(-37,51,21)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-39,right:39,top:39,bottom:-39,near:.1,far:158})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.intensity=.84
  sun.shadow.bias=-.00032;sun.shadow.normalBias=.046
  scene.add(sun,sun.target,new T.HemisphereLight(0xfff8f2,0x9da6bd,1.52))
  
  scene.fog=new T.FogExp2(season===3?0xc3d3e0:0xacc8dc,[.00061,.00053,.00051,.00082][season])
  scene.background=col(0xaccddd)
  const sky=new T.Mesh(new T.SphereGeometry(6600,48,32),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{time:{value:0}},
    vertexShader:`varying vec3 dir; void main(){
      dir=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      // Only fill the clear depth. The moving sky must never clip a ridge.
      gl_Position.z=gl_Position.w;
    }`,
    fragmentShader:`varying vec3 dir;uniform float time;
    float hash(vec2 p){
      vec3 p3=fract(vec3(p.xyx)*.1031);
      p3+=dot(p3,p3.yzx+33.33);
      return fract((p3.x+p3.y)*p3.z);
    }
    float noise(vec2 p){
      vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
      return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
    }
    void main(){
      vec3 d=normalize(dir);
      float e=max(0.,d.y);
      vec3 rgb=mix(vec3(.89,.865,.78),vec3(.205,.51,.81),smoothstep(-.05,.31,e));
      rgb=mix(rgb,vec3(.04,.21,.52),smoothstep(.32,.95,e));
      vec2 uv=d.xz*2.3/(.05+e)+time*.0038;
      float f=noise(uv)*.51+noise(uv*2.35)*.24+noise(uv*4.7)*.13+noise(uv*9.3)*.08+noise(uv*18.6)*.04;
      rgb=mix(rgb,vec3(1.,.974,.92),smoothstep(.49,.79,f)*smoothstep(.005,.115,e)*.95);
      float sun=max(dot(d,normalize(vec3(-62.,66.,32.))),0.);
      rgb+=vec3(1.,.735,.41)*(.38*pow(sun,10.)+.82*pow(sun,130.)+2.*pow(sun,2300.));
      float mist=pow(1.-clamp(e,0.,1.),7.);
      rgb+=vec3(.086,.049,.021)*mist*pow(sun,3.);
      gl_FragColor=vec4(rgb,1.);
      #include <colorspace_fragment>
    }`
  }))
  // Shade the procedural cloud layers only on pixels the opaque world left open.
  sky.renderOrder=50;sky.frustumCulled=false;scene.add(sky)
  return {sky,sun}
}

const patch=(x,z)=>Math.sin(x*.017+z*.009)+Math.sin(z*.031+x*.021)+Math.sin(x*.046-z*.025)*.58+Math.sin(z*.121+x*.083)*.35
function* terrain(scene,grade,space,lite){
  const [land,tri]=current.terrain??fields[current.key]
  const palette=plants[season].slice(2).map(col)
  const axis=current.wideTerrain
    ?v=>Math.abs(v)>31000?Math.sign(v)*(7750+(Math.abs(v)-31000)*4):v*.25
    :v=>v*.25
  const a=new Int16Array(land.buffer,land.byteOffset,land.length/2)
  const count=a.length/4
  const g=new T.BufferGeometry(),pos=new Float32Array(count*3),colors=new Float32Array(count*3),uv=new Float32Array(count*2)
  const earth=col(0x41533e),snow=col(0xe4edf4),sand=col(0x947960),grass=col([0x7a8836,0x586436,0x907443,0xd9e2e9][season])
  const scratch=new T.Color(),shape=relief(space.region)
  for(let i=0;i<a.length;i+=4){
    if(i%32768===0)yield 19+Math.floor(14*i/a.length)
    const x=axis(a[i]),z=axis(a[i+1]),d=a[i+3]*.1,h=a[i+2]*.05
    const y=grade(x,z,shape?shape(x,z,h,d):h)
    const j=i/4*3
    pos[j]=x;pos[j+1]=y;pos[j+2]=z
    uv[i/2]=x/26;uv[i/2+1]=z/26
    const v=patch(x,z)+rnd()*1.2-.6
    const c=scratch.copy(palette[clamp(Math.round(4.4+v*1.4),0,7)])
    c.lerp(earth,clamp((d-90)/510,.09,.88)).multiplyScalar(.67+rnd()*.39)
    if(d<15)c.lerp(d<6?sand:grass,clamp((16-d)*.085,0,1))
    if(season===3)c.lerp(snow,clamp(.91-d*.00058,.38,.95))
    if((current.key==='mang'||current.key==='wen')&&d>5&&d<23&&season!==3)
      c.lerp(grass,.38+.16*Math.sin(x*.09+z*.06))
    if(ring&&d<16)c.set(0x747570)
    if(xiane&&y< -36&&y> -42&&d>5)c.lerp(col(0x9d9273),.75)
    if(space.dam&&x>2035&&x<2440&&z> -5780&&z< -5230){
      const p=space.dam,dx=x-p.x,dz=z-p.z
      const u=dx*p.c+dz*p.s,v=Math.abs(dx*p.s-dz*p.c)
      if(u>8&&v<110&&u<104){
        const shade=.86+.06*Math.sin(v*.37)+.04*Math.cos(u*.57)
        c.lerp(season===3?snow:earth,.48).multiplyScalar(shade)
      }
    }
    if(space.dam&&z< -4990&&x<2300&&d>6&&y< -24){
      const p=space.dam,dx=x-p.x,dz=z-p.z
      const faced=Math.abs(dx*p.s-dz*p.c)<96&&Math.abs(dx*p.c+dz*p.s)<43
      const wet=clamp((-26.8-y+.51*Math.sin(x*.22+z*.06))*.52,0,1)
      c.lerp(grass,.52).lerp(faced?earth:sand,wet).multiplyScalar(.87+.09*Math.sin(x*.36+z*.47)-.21*wet)
    }
    colors[j]=c.r;colors[j+1]=c.g;colors[j+2]=c.b
  }
  const U=a.length/4>=65536?Uint32Array:Uint16Array
  const idx=new U(tri.buffer,tri.byteOffset,tri.byteLength/U.BYTES_PER_ELEMENT)
  const ridges=ridgelines(current.key,pos,idx,uv,colors,grade,season===3)
  stitchTerrain(ridges.xyz,ridges.uv,ridges.ids,idx.length)
  const landform=fitContinuations(ridges,space)
  g.setAttribute('position',attr(landform.xyz,3));g.setAttribute('color',attr(landform.color,3))
  g.setIndex(new T.BufferAttribute(landform.ids,1))
  const groundAt=groundSampler(g)
  if(space.gradeRoads||space.blocks){
    const cut=benches(g)
    if(space.blocks)gradeBlocks(space.blocks,groundAt,cut)
    space.gradeRoads?.(groundAt,cut)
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
  g.computeVertexNormals()
  g.setAttribute('uv',attr(landform.uv,2))
  yield 34
  lithology(g,a,space.region,season,space)
  const ground=vc()
  let state=1781
  const rand=()=>((state=Math.imul(state,16807)>>>0)/4294967296)
  ground.map=cachedMap('soil',512,512,(c,w,h)=>{
    c.fillStyle='#fff';c.fillRect(0,0,w,h)
    for(let i=0;i<33000;i++){
      c.fillStyle=i%2?'#46341735':'#31312120'
      const r=rand()**5*7+1
      c.fillRect(rand()*w,rand()*h,r,r*.65)
    }
  })
  ground.map.wrapS=ground.map.wrapT=T.RepeatWrapping
  // Rock strata use world coordinates. Their width stays consistent across
  // irregular DEM triangles and separate tunnel mantles.
  if(space.tier>=2)ground.defines={FINE_RELIEF:1}
  ground.onBeforeCompile=shader=>{
    terrainSamples(shader)
    shader.vertexShader='centroid varying vec3 reliefPoint; centroid varying float steepness;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      reliefPoint=position;
      steepness=smoothstep(.10,.43,1.-abs(normal.y));`)
    shader.fragmentShader='centroid varying vec3 reliefPoint; centroid varying float steepness;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      // Filter the high-frequency rock bands before they shrink below
      // a pixel. Keep the distant ridge lit by the shared terrain normals.
      float rock=steepness*(1.-smoothstep(250.,820.,length(reliefPoint-cameraPosition)));
      // Derivatives must be evaluated in uniform control flow. A fragment
      // quad can straddle both the rock threshold and a terrain silhouette.
      vec3 p=reliefPoint,du=dFdx(p),dv=dFdy(p);
      #ifdef FINE_RELIEF
        // Mipped, world-locked variation breaks up large repeated grass
        // patches on open slopes, without adding more ground geometry.
        vec2 soil=mat2(.61,.79,-.79,.61)*p.xz+vec2(p.y*.67,-p.y*.31);
        vec3 detail=texture2D(map,soil*.098).rgb;
        vec3 broad=texture2D(map,soil*.012).rgb;
        diffuseColor.rgb*=1.+clamp((detail-broad)*1.35,-.24,.23)*(1.-steepness);
      #endif
      float footprint=abs(dot(du,vec3(.18,1.,-.08)))+abs(dot(dv,vec3(.18,1.,-.08)))+.12*(length(du)+length(dv));
      if(rock>.01){
        float h=p.y+.18*p.x-.08*p.z+2.6*sin(p.x*.069+p.z*.037)+.6*sin(p.z*.41+p.x*.13);
        h+=1.56*sin(p.x*.126-p.z*.114+p.y*.078)+.78*sin(p.z*.48+p.x*.26);
        float seam=abs(fract(h*.19)-.5);
        float crack=1.-smoothstep(.016,.085+footprint*.15,seam);
        float shade=1.+.072*sin(h*.68)+(.055*sin(h*2.33)-.17*crack)*(1.-smoothstep(.4,2.3,footprint));
        vec3 axis=cross(du,dv);
        vec3 face=axis*inversesqrt(max(1.e-12,dot(axis,axis)));
        shade+=.085*dot(face,normalize(vec3(-.6,.8,.22)));
        diffuseColor.rgb*=mix(1.,shade,rock);
      }`)
  }
  yield 37
  space.groundAt=groundAt
  yield 39
  fitSlopes(scene,space,groundAt,season,lite,ground)
  tunnelSlopes(scene,space,groundAt,ground,season,driving)
  const mesh=new T.Mesh(g,ground);mesh.name="terrain";mesh.receiveShadow=true;scene.add(mesh)
  if(current.key==='nan')return lakeSurface(scene,g,season,attr)
  if(current.key==='lake'||xiane){
    shoreline(scene,g,season,xiane)
    const surface=reservoirSurface(g,season),water=surface.material
    if(xiane){
      for(const [src,level] of [[xianeWater,-40.65],[xianePool,-78.6]]){
        const data=new Int16Array(src.buffer,src.byteOffset,src.length/2)
        const verts=[]
        for(let i=0;i<data.length;i+=2)verts.push(data[i]*.25,level,data[i+1]*.25)
        const patch=new T.BufferGeometry()
        patch.setAttribute('position',attr(verts,3))
        scene.add(new T.Mesh(patch,water))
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
function asphaltTexture(){
  const avenue=current.urban
  let state=78123
  const rnd=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
  const tx=cachedMap(avenue?'sixLane':'asphalt',1024,1024,(c,w,h)=>{
    const img=c.createImageData(w,h)
    for(let x=0;x<w;x++){
      const f=x/w
      const wear=(avenue?[.087,.246,.42,.58,.754,.913]:[.132,.36,.64,.868]).reduce((t,p)=>t+Math.exp(-((f-p)**2)/(avenue?.001:.0025)),0)
      let value=100-11*wear+1.2*Math.sin(f*124)+2*rnd()+9*Math.pow(Math.abs(f-.5)*2,8)
      for(let y=0;y<h;y++){
        const i=(y*w+x)*4, v=value+(rnd()-.5)*29+(rnd()>.991?rnd()*42:0)
        img.data[i]=v-4;img.data[i+1]=v-2;img.data[i+2]=v;img.data[i+3]=255
      }
    }
    c.putImageData(img,0,0)
    for(let i=0;i<500;i++){
      c.strokeStyle='rgba(37,30,23,.11)';c.lineWidth=rnd()*1.7+.3
      let x=rnd()*w,y=rnd()*h
      c.beginPath();c.moveTo(x,y)
      for(let j=0;j<6;j++){x+=rnd()*6-2;y+=rnd()*6;c.lineTo(x,y)}
      c.stroke()
    }
  })
  tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.anisotropy=8;return tx
}
// Cast-in-place cement slabs with broom texture, gravel and expansion joints.
// A separate material keeps lane paint and the blacktop wheel ruts off this road.
function cementTexture(){
  const tx=cachedMap('concrete',512,1024,(c,w,h)=>{
    let seed=1329
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    const data=c.createImageData(w,h)
    for(let y=0;y<h;y++){
      const band=(random()-.5)*5+2.6*Math.sin(y*.84)
      for(let x=0;x<w;x++){
        const i=4*(y*w+x),u=x/w
        const wear=9*Math.exp(-((Math.abs(u-.5)-.18)**2)/.003)
        const base=168+band+(random()-.5)*25-wear-18*Math.pow(Math.abs(2*u-1),7)+2*Math.sin(x*.034+y*.018)
        data.data.set([base+4,base+2,base-5,255],i)
      }
    }
    c.putImageData(data,0,0)
    for(let i=0;i<1800;i++){
      c.fillStyle=i%3?'#726a5b40':'#fffce962'
      c.fillRect(random()*w,random()*h,random()*2.6+1,random()*1.5+.6)
    }
    for(let y=0;y<h;y+=512){
      c.fillStyle='#49463e9a';c.fillRect(0,y,w,2)
      c.fillStyle='#fff9e280';c.fillRect(0,y+2,w,1)
    }
  })
  tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.anisotropy=4
  return tx
}
function roads(scene,space,groundAt){
  const asphalt=new T.MeshLambertMaterial({map:current.loose?gravelTexture(cachedMap):asphaltTexture(),vertexColors:true,side:T.DoubleSide})
  const bores=tunnels(current)
  if(bores.length)asphalt.defines={...asphalt.defines,COVERED_ROAD:1}
  asphalt.userData.asphalt=true
  const plain=vc(), white=col(0xfaf5df),yellow=col(0xffb419),zinc=col(0xb7bfc1),steel=col(0x697478),dark=col(0x242b2c)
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
  const tiles=[];tiles.lamps=[];tiles.asphalt=asphalt
  if(current.urban)boulevard(scene,space,season,tiles.lamps)
  varietySites(scene,space,season,tiles.lamps)
  const cement=(current.key==='song'||current.key==='xiong')?new T.MeshLambertMaterial({map:cementTexture(),vertexColors:true,side:T.DoubleSide}):null
  if(cement){cement.userData.asphalt=true;tiles.cement=cement}
  const verge=col([0x808b47,0x676e3d,0x8d7949,0xd4ddd9][season]),soil=col(season===3?0xc2c2b6:0x89765a)
  const crossing=m=>current.bridge?onSpan(m):current.key==='arrow'?m>=9480&&m<9500:xiane?m>=7168&&m<7196:onHuangsha()&&(m<68||m>=9778&&m<9824)
  const masonry=vc()
  masonry.map=cachedMap('rock',512,256,(c,w,h)=>{
    c.fillStyle='#837d73';c.fillRect(0,0,w,h)
    let state=671
    const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
    for(let y=0;y<h;y+=32){
      const count=6+Math.floor(rand()*3),first=rand()*65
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
  })
  masonry.map.wrapS=masonry.map.wrapT=T.RepeatWrapping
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
    const slabs=new Batch(),road=new Batch(),marks=new Batch(),rail=new Batch(),signs=new Batch(),wallFace=new Batch()
    for(let i=start;i<Math.min(start+80,n-1);i++){
      if(i>start&&(i-start)%16===0)yield
      let p=points[i],q=points[i+1]
      const hw=widthAt(2*i),dw=widthAt(2*i+2)-hw
      // All longitudinal strips share the same spline samples and UV phase,
      // including both ends of a tile. Allocate extra sections only on bends.
      const steps=roadSteps(p,q,hw),cuts=steps>1?[p]:null
      if(cuts){
        for(let j=1;j<steps;j++)cuts.push(at(2*(i+j/steps)))
        cuts.push(q)
      }
      let delta=dw
      function ribbon(layer,l,r,y0,y1,color){
        const edge=x=>Math.abs(x)>=Math.min(3,hw-.34)?x+Math.sign(x)*delta:x
        const L=edge(l),R=edge(r)
        let a=offset(p,l,y0),b=offset(p,r,y1)
        for(let j=1;j<=steps;j++){
          const t=j/steps,v=cuts?cuts[j]:q
          const c=offset(v,mix(r,R,t),y1),d=offset(v,mix(l,L,t),y0)
          layer.quad(a,b,c,d,color,0,(i+(j-1)/steps)/5,1,(i+t)/5)
          a=d;b=c
        }
      }
      const extra=cycleWidth(i*2,current.key),nextExtra=cycleWidth(i*2+2,current.key)
      const rim=hw+extra,rimChange=dw+nextExtra-extra
      const bore=ring?tunnel(i*2):inBore(i*2),span=ring&&onBridge(i*2)
      const rural=onConcrete(i*2),mouth=onHuangsha()&&i*2>=fork-8&&i*2<fork+24
      if(rural)ribbon(slabs,-hw,hw,0,0,col([0xf9f9f8,0xf1f1ed,0xf5f5f3,0xfffdf8][Math.floor(i/2.5)%4]))
      else ribbon(road,-hw,hw,0,0,xiane?col(0xfff6e7).multiplyScalar(i%8<4?1.48:1.54):col(bore?0xb9bac2:0xe5e7ee))
      if(current.urban){
        urbanSection(i,p,q,ribbon,road,marks,rail,space,season,cycleStencil)
        continue
      }
      if((current.motorway||current.loose)&&varietySection(i,p,q,hw,ribbon,road,marks,rail,space,groundAt,season))continue
      const town=onHuangsha()&&i<225
      const small=crossing(2*i),culvert=isCulvert(i*2)
      if(bore&&!ring)gallery(rail,p,q,i*2)
      if(culvert)headwall(rail,ribbon,p,2*i,hw)
      if(town&&hw>5.45&&i%5<3)for(const side of [-1,1]){
        ribbon(marks,side*3.42,side*3.54,.02,.02,white)
      }
      if(small)parapet(ribbon,rail,p,hw,i,town,current.key==='arrow')
      if(small!==crossing(2*i-2)||small&&i%14===0||ring&&span!==onBridge(2*i-2))joint(marks,p,hw)
      if(xiane){
        if(i%2===0)cube(marks,p,0,.004,hw*2,.004,.027,col(0x655f57))
      }else if(!rural&&!mouth&&(town||i%6<3||Math.abs(p.bend)>.012))ribbon(marks,-.072,.072,.013,.013,ring?white:yellow)
      if(ring){
        const s=driving,u=-8.53*s
        // Seal the deck beneath the centre barrier between the two bores.
        ribbon(road,-4.12*s,-4.41*s,-.025,-.025,steel)
        ribbon(road,u-4.15,u+4.15,0,0,col(0xd9dde3))
        for(let edge of [-3.43,3.3])ribbon(marks,u+edge,u+edge+.13,.02,.02,white)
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
            cube(rail,p,x,-68,1.9,65.4,2.32,col(0x9a9690))
            cube(rail,p,x,-3.25,7.55,2.15,3.81,steel)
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
          if(i%3!==0||lot?.branch&&side===lot.s&&Math.abs(lot.m-i*2-1)>14)ribbon(marks,(hw-.27)*side,(hw-.13)*side,.018,.018,white)
          continue
        }
        if(!rural&&!mouth)ribbon(marks,(hw-(xiane?.3:.206))*side,(hw-(xiane?.21:.074))*side,.014,.014,white)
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
        else if(!onHuangsha()||i*2<fork-44||i*2>=fork+68){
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
          if(!graded)outcrop(rail,i,side,season===3,groundAt)
          // Step down into the next guardrail over three sections, keeping
          // the cap, backfill and masonry on the same shared cross sections.
          const wallAt=j=>points[j]?.side*side>cut&&!space.gates.has(j*2+(side>0))
          const height=j=>{
            for(let k=0;k<3;k++)if(!wallAt(j-1-k)||!wallAt(j+k))return .75+.27*k
            return 1.58
          }
          const section=(p,w,h)=>{
            const v=(x,y)=>offset(p,side*(w+x),y)
            return [v(.49,-.16),v(.98,h-.05),v(.84,h-.13),v(.84,h),v(1.19,h),v(2.25,-.57)]
          }
          const h=height(i),k=height(i+1)
          const A=section(p,rim,h),B=section(q,rim+rimChange,k)
          let prev=A
          for(let j=1;j<=steps;j++){
            const t=j/steps,next=j===steps?B:section(cuts[j],rim+rimChange*t,mix(h,k,t))
            wallFace.quad(prev[0],next[0],next[1],prev[1],col(0x948e85),(i+(j-1)/steps)*.5,0,(i+t)*.5,1)
            rail.fade(prev[4],next[4],next[5],prev[5],soil,verge)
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
          ribbon(rail,u,fold,.427,.505,steel)
          ribbon(rail,fold,u,.505,.594,zinc)
          ribbon(rail,u,fold,.594,.67,steel)
          ribbon(rail,fold,u,.67,.752,zinc)
          ribbon(rail,u,u+side*.155,.752,.752,col(0xe3e3de))
          if(i%2===0){
            cube(rail,p,(rim+.59)*side,-.26,.128,1.012,.122,steel)
            cube(rail,p,u-side*.026,.557,.078,.068,.137,dark)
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
          cube(rail,p,post+.085*side,-.14,.066,2.28,.067,steel)
          const v=(k,y)=>{let f=offset(p,post,y);return [f[0]+p.s*k,f[1],f[2]-p.c*k]}
          signs.quad(v(-.69,1.62),v(.69,1.62),v(.69,2.31),v(-.69,2.31),white)
        }
      }
    }
    if(onHuangsha()&&start*2<=fork-8&&(start+80)*2>=fork+24)mainRoadPaint(road,space.apron,marks,white,yellow)
    if(wallFace.pos.length)wallFace.draw(group,masonry,true)
    if(slabs.pos.length)slabs.draw(group,cement)
    yield
    const pavement=road.draw(group,asphalt)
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
    const steelMesh=rail.draw(group,plain,true)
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
      const [x,y,z]=offset(p,lane,.019),r=.018+rnd()*.046
      const angle=rnd()*tau,s=Math.sin(angle)*r,c=Math.cos(angle)*r
      marks.quad([x-c*.7,y,z-s*.7],[x+s,y+.011,z-c],[x+c*.59,y,z+s*.59],[x-s,y+.004,z+c],pick(leaves))
    }
    seed=saved
    marks.draw(group,paint)
  }
  for(let start=0;start<n-1;start+=80){
    const group=new T.Group()
    group.visible=false;scene.add(group)
    space.houses?.(tiles.length,group)
    space.drawSlopes?.(tiles.length,group)
    const junction=onHuangsha()&&start*2<=fork-8&&(start+80)*2>=fork+24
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
      tile.work=build(tile.start,tile.deck)
    }
    if(!tile.work.next().done)return false
    tile.group.add(tile.deck)
    tile.box=new T.Box3().setFromObject(tile.group).expandByScalar(12)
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
  tiles.update=(a,range,view,quality)=>{
    let next,nearest=(range+340)**2
    for(const tile of tiles){
      const d=distance(tile,a)
      if(d<range*range){
        // Resets, replays and showroom jumps can skip the look-ahead zone.
        if(!tile.box)complete(tile)
        tile.deck.userData.updateDamage?.(a.damage)
        if(view)tile.group.visible=quality&&d<160**2||view.intersectsBox(tile.box)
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
  const trees=(current.terrain??fields[current.key])[2],winter=season===3
  const data=new Int16Array(trees.buffer,trees.byteOffset,trees.length/2)
  const trunk=[new T.CylinderGeometry(.014,.031,.64,5),0,.18,0,1,1,1,col(0x574437)]
  let oak=[trunk],pine=[trunk],brush=[]
  for(let i=0;i<8;i++){
    const t=i*2.4,k=i===0?0:.145
    oak.push([new T.IcosahedronGeometry(1,0),Math.cos(t)*k,i===0?.806:.439+i*.044,Math.sin(t)*k,.217,.259,.201,col(i<3?0xfff6e4:0xe8e2cb),.29])
    if(i>0&&i<5){
      const arm=new T.CylinderGeometry(.007,.017,.35,4)
      arm.rotateZ(-.53);arm.rotateY(-t)
      oak.push([arm,.083*Math.cos(t),.363,.083*Math.sin(t),1,1,1,col(0x584233)])
    }
  }
  for(let i=0;i<5;i++)pine.push([new T.ConeGeometry(1,1,8),0,.373+i*.12,0,.24-i*.03,.43-i*.02,.24-i*.03,col(i<2?0xc5c4b0:0xffffff),.17])
  for(let i=0;i<6;i++)brush.push([new T.ConeGeometry(.058,.75,3),Math.cos(i*2.4)*.2,.32,Math.sin(i*2.4)*.2,1,.7+rnd()*.7,1,col(0xfff3c1),.3])
  // Distinct evergreen silhouettes keep a conifer belt readable beyond the
  // detailed tree line, even at the mobile triangle budget.
  const far=[
    model([[lite?new T.OctahedronGeometry(1):new T.IcosahedronGeometry(1,0),0,.59,0,.34,.48,.32,col(winter?0xbeb6ac:0xffffff),.24],
      [new T.CylinderGeometry(lite?0:.044,.065,.56,3,1,true),0,.19,0,1,1,1,col(0x554234)]]),
    model([[new T.ConeGeometry(1,1,lite?5:7,1,true),0,.47,0,.32,1.15,.32,col(0xe4edd8),.08],
      [new T.ConeGeometry(1,1,lite?5:7,1,true),0,.7,0,.224,.76,.224,col(winter?0xe5eef3:0xffffff),.07]])
  ]
  const shrub=model([[new T.DodecahedronGeometry(1),0,.28,0,.63,.50,.58,col(0xdac996),.27],
    [new T.IcosahedronGeometry(1),.49,.24,.17,.39,.49,.46,col(0xffe3a2),.29],
    [new T.IcosahedronGeometry(1),-.34,.36,-.26,.47,.62,.43,col(0xfbe7b1),.34]])
  const stone=model([[new T.DodecahedronGeometry(1),0,.03,0,.77,.61,.74,col(0xf1ece8),.24]])
  // Visible branching in winter. Use the same trunk positions in every season.
  const dormant=[[new T.CylinderGeometry(.008,.028,.99,5),0,.37,0,1,1,1,col(0x634c3d)]]
  for(let i=0;i<9;i++){
    const a=i*2.4,co=Math.cos(a),si=Math.sin(a),y=.255+i*.048
    const limb=new T.CylinderGeometry(.004,.013,.36,4)
    limb.rotateZ(-.75);limb.rotateY(-a)
    dormant.push([limb,.119*co,y+.13,.119*si,1,1,1,col(0x655749)])
    const fork=new T.CylinderGeometry(.002,.007,.231,3)
    fork.rotateZ(-.19);fork.rotateY(-a)
    dormant.push([fork,.183*co,y+.28,.183*si,1,1,1,col(0x857668)])
  }
  // Branch sprays break up the concentric cone silhouette. Snow rests on
  // individual sprays with the needles still visible beneath.
  for(let j=0;j<13;j++){
    const a=j*2.4,r=.145-j*.008,y=.31+j*.047
    const x=Math.cos(a)*r,z=Math.sin(a)*r
    pine.push([new T.IcosahedronGeometry(1),x,y,z,r*.86,.13,r*.89,col(0xc9d5bd),.25])
    if(winter)pine.push([new T.IcosahedronGeometry(1),x,y+.071+.019*Math.sin(j*23),z,r*.86,.09,r*.87,new T.Color(3,3,3),.24])
  }
  const slender=[trunk]
  for(let j=0;j<4;j++)slender.push([new T.IcosahedronGeometry(1),Math.cos(j*2)*.051,.389+j*.163,Math.sin(j*2)*.046,.141,.265,.153,col(0xfff6df),.21])
  const ginkgo=[trunk]
  for(let i=0;i<7;i++){
    const r=i===6?0:.116,t=i*2.4
    ginkgo.push([new T.IcosahedronGeometry(1),r*Math.cos(t),.46+i*.064,r*Math.sin(t),.18,.225,.17,col(i<3?0xe1d5b5:0xfff6df),.12])
  }
  for(let i=0;i<7;i++)oak.push([new T.IcosahedronGeometry(1),Math.cos(i*2.4)*.27,.48+i*.046,Math.sin(i*2.4)*.27,.129,.147,.123,col(0xfff3d1),.32])
  // Use smaller meshes at the same tree positions on mobile. Keep bare branches
  // and snowy sprays in the first row, without the full number of lobes.
  if(lite){
    oak=oak.filter((_,i)=>[0,1,2,4,8,11].includes(i))
    pine=pine.filter((_,i)=>i<6||Math.floor((i-6)/(winter?2:1))%3===0)
    dormant.splice(9)
    brush.length=3
  }
  // Riverbank bamboo shares the columnar tree stream on the Danjiang.
  const bamboo=[]
  if(current.key==='dan')for(let i=0;i<3;i++){
    const a=i*2.094,x=.072*Math.sin(a),z=.072*Math.cos(a),h=1-i*.12
    bamboo.push([new T.CylinderGeometry(.004,.009,h,4),x,h*.5,z,1,1,1,col(0x9dba65),0])
    for(let k=0;k<3;k++)bamboo.push([new T.IcosahedronGeometry(1),x+.05*Math.cos(a+k*2.4),h*(.55+k*.17),z+.05*Math.sin(a+k*2.4),.09,.155,.066,col(0xdbe799),.4])
  }
  const near=[model(winter?dormant:oak),model(pine),model(brush),shrub,stone,model(bamboo.length?bamboo:winter?dormant:slender),model(winter?dormant:ginkgo)]
  const mat=vc(),sections=new Map()
  if(profile.tier>=2&&!winter){
    // A small, repeating leaf texture is shared by every species and LOD.
    // Project it in object space so the canopy stays still during camera pans.
    mat.map=cachedMap('leaves',256,256,(c,w,h)=>{
      let state=1832
      const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
      c.fillStyle='#dedede';c.fillRect(0,0,w,h)
      for(let i=0;i<6300;i++){
        c.fillStyle=i%3===0?'#575e4277':'#fffdebaa'
        const r=.9+3.6*rand(),x=rand()*w,y=rand()*h
        c.beginPath();c.ellipse(x,y,r,r*.5,rand()*3.14,0,tau);c.fill()
      }
    })
    mat.map.wrapS=mat.map.wrapT=T.RepeatWrapping
    mat.onBeforeCompile=s=>{
      s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        vMapUv=(position.xz+position.y*vec2(.57,-.84))*2.8;`)
        .replace('#include <color_vertex>',`
          #include <color_vertex>
          float crown=smoothstep(.16,.93,position.y);
          float tone=dot(vColor.rgb,vec3(.24,.64,.12));
          vColor.rgb=mix(vColor.rgb,vec3(tone),.105)*(.7+.52*crown);`)
      s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        diffuseColor.rgb*=1.21;`)
    }
  }
  if(winter)mat.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\n if(color.r>1.5) vColor.rgb=vec3(.84,.9,.97);')
  }
  const colors=plants[season].map(col)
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
    const ground=groundAt(x,z)
    if(ground==null||space.nearRiver({x,z,s:0,c:1},.45,.45))continue
    if(xiane&&ground<(z>1336-.15*(x+960)?-78.4:-40.48)||current.key==='nan'&&ground< -29.9&&z< -4990&&x<2300)continue
    y=ground-.09
    const tile=section(x,z)
    const idx=clamp(Math.floor(5.1+patch(x,z)*2.25+(rnd()-.5)*5),0,10)
    const conifer=idx>=8||rnd()<(bio?clamp(bio.pine+(y-410)/2650,.035,.62):current.key==='song'&&z<0?.64:clamp(.07+(y-70)/1420,.035,.48))
    const poplar=!conifer&&y<48&&idx%3===0
    const h=(bio?.height??1)*(conifer?6+rnd()*8:poplar?7+rnd()*6:4+rnd()*6)*clamp(.6+d*.005,.77,1.81)
    const shade=season===0&&(y>215||idx<2&&x%5<2)?Math.max(2,idx):idx
    const color=(conifer?colors[8+Math.floor(rnd()*3)]:colors[shade]).clone().multiplyScalar(.72+rnd()*.56)
    if(bio&&!winter)color.lerp(bio.tint,season===2?.065:.14)
    tile.buckets[poplar?5:+conifer].push([x,y,z,h,rnd()*tau,color])
    if(bio?.key==='niu'&&d<20&&idx%4===0)tile.buckets[5].push([x+.65,y-.32,z,5.4+idx*.5,x,colors[season===2?3:5]])
    if(d<(lite?30:52)){
      const v=Math.abs(Math.sin(x*10+z*2.84))
      if(v<(lite?.14:.32))tile.buckets[4].push([x,y,z,1.03+4.25*v,x,col(0x80766b)])
      if(current.key==='mu'&&season===0&&v<.64)tile.buckets[3].push([x,y,z,1.33+v,z,col(v<.22?0xc95565:0xeb9dab)])
      else if(v>(lite?.67:.18))tile.buckets[3].push([x+.55,y-.04,z-.73,1.31+1.6*v,z,colors[3+Math.floor(v*6)]])
    }
  }
  yield 82
  for(const [x,y,z,k,h] of space.banks||[]){
    if(space.nearLane(x,y,z))continue
    const scale=.52+Math.abs(Math.sin(7*x+z))*.77
    section(x,z).buckets[k].push([x,y-.1,z,h??scale,z, k===4?col(0x817a69):k===5?col(season===3?0x99a684:0x709246):colors[3+Math.floor(scale*3)]])
  }
  for(const [x,y,z] of space.canopy||[]){
    const t=section(x,z)
    t.buckets[rnd()>.7?1:0].push([x,y-.55,z,4+rnd()*5,rnd()*tau,colors[Math.floor(rnd()*10)]])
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
        const shade=col([0x9ccc4b,0x6a9337,0xffbd19,0xbdb4a2][season]).multiplyScalar(.75+rnd()*.43)
        tile.buckets[6].push([x,y,z,(ring?7.6:5.9)+rnd()*1.6,j,shade])
        if(!winter)for(let k=-2;k<3;k++)tile.buckets[3].push([x+k*1.42*p.s,y+k*1.42*p.grade,z-k*1.42*p.c,1.17,j+k,col(0x405e2d)])
      }
      continue
    }
    if(highStreet(j*2)||xiane&&j*2>length-220||current.key==='xiong'&&j*2>=length-54)continue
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
  if(inspectRoot)for(const tile of sections.values())for(const list of tile.buckets)
    for(const [x,y,z] of list)inspectRoot(x,y,z)
  return visibleForest(scene,sections,size,near,far,mat,lite,profile)
}

// Reservoir viewed from the lower switchbacks and then from beside the crest.
function dam(scene,water){
  const b=new Batch(),concrete=col(0xbab4a6),cap=col(0xe1ddcf),steel=col(0x556364)
  const origin={x:-960,y:-28.3,z:1336,c:Math.cos(.149),s:-Math.sin(.149),bank:0}
  const vertex=(u,h,d)=>[origin.x+u*origin.c-d*origin.s,origin.y+h,origin.z+u*origin.s+d*origin.c]
  // Sloping masonry wings, recessed central overfall, and crest walkway.
  for(const [lo,hi,spill] of [[-76,-30,false],[-30,30,true],[30,76,false]]){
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
    cube(b,origin,0,.76,152,.24,.25,cap,-d)
    for(let u=-76;u<=76;u+=4)cube(b,origin,u,0,.25,.8,.25,cap,-d)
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
  water.include(b.draw(scene,vc(),true).geometry)
}
function homes(scene,space){
  if(xiane)return
  if(!ring&&!onHuangsha())return
  const materials=[0,1,2,3].map(style=>{
  const facade=canvasMap(384,768,(c,w,h)=>{
    c.fillStyle=['#ddd8cc','#e5c19e','#b0bfc3','#eeded1'][style];c.fillRect(0,0,w,h)
    for(let j=0;j<8;j++)for(let k=0;k<4;k++){
      const x=k*96,y=j*96
      c.fillStyle=k%3===0?'#aba49b':'#cec7b7';c.fillRect(x,y,8,96)
      c.fillStyle='#656959';c.fillRect(x+15,y+14,72,63)
      c.fillStyle=pick(['#466071','#436071','#71909e','#8599a1'])
      c.fillRect(x+19,y+18,64,55)
      c.fillStyle='#d4d1c6';c.fillRect(x+48,y+18,4,55);c.fillRect(x+18,y+32,65,3)
      c.fillStyle='#9b9587';c.fillRect(x+11,y+78,80,6)
      c.fillStyle='#faf4e5';c.fillRect(x+10,y+75,82,4)
      if(style===1){
        c.fillStyle='#8e5843';c.fillRect(x,y+72,96,20)
        c.fillStyle='#d3d1c9';c.fillRect(x,y+56,28,17)
        c.fillStyle='#81898a';c.fillRect(x+3,y+59,20,10)
      }else if(style===2){
        c.fillStyle=pick(['#467180','#7498a4','#577d92']);c.fillRect(x+3,y,90,88)
        c.fillStyle='#b7cfd5';c.fillRect(x+46,y,4,88)
      }else if(style===3){
        c.fillStyle='#baab94';c.fillRect(x,y,23,96);c.fillRect(x+73,y,23,96)
        c.fillStyle='#824b36';c.fillRect(x,y+83,96,8)
      }else if(k===1||k===2){
        c.fillStyle='#4b5962';c.fillRect(x,y+51,96,4)
        for(let a=3;a<96;a+=10)c.fillRect(x+a,y+55,2,20)
      }
    }
  })
  facade.wrapS=facade.wrapT=T.RepeatWrapping
  const mat=new T.MeshLambertMaterial({map:facade,side:T.DoubleSide,vertexColors:true})
  mat.userData.windows=true;return mat
  })
  if(ring){
    space.blocks=[]
    const blocks=streetBlocks(scene,space,materials),city=districts(scene,space,materials,season)
    return ground=>{blocks(ground);city(ground)}
  }
  const storefronts=['秦岭山货','桥头面馆','商山茶舍','山城旅店','果蔬商店','早点铺','修车行','商州小吃']
  const shopMap=cachedMap('storefronts',768,1024,(c,w)=>{
    c.font='bold 86px Microsoft YaHei,sans-serif';c.textAlign='center'
    storefronts.forEach((name,j)=>{
      const y=j*128
      c.fillStyle=['#31574c','#9c3924','#76502f','#31536e'][j%4]
      c.fillRect(0,y,w,128)
      c.fillStyle='#fbe6b3'
      c.fillRect(10,y+8,w-20,3);c.fillRect(10,y+116,w-20,3)
      c.fillText(name.split('').join('  '),w/2,y+94)
    })
  })
  return districts(scene,space,materials,season,shopMap)
}
function details(scene,range){
  const mat=vc(),posts=new Batch()
  const labels=current.title?destinationBoards():current.key==='song'?[[56,1,'黄沙桥','HUANGSHA'],[1830,1,'黄沙岭','S307'],[fork-112,1,'黄沙岭','垭口'],[fork-20,1,'戴云山','左转上山'],[fork+72,-1,'黄沙桥','右转下山'],[fork+715,1,'林区窄路','减速慢行'],[length-264,1,'电视塔','松朵峰'],[length-74,-1,'黄沙岭','下山慢行']]:
  current.key==='ma'?[[65,1,'麻街岭','老 G312'],[peak-205,1,'麻街岭','连续弯道'],[length-286,1,'麻街镇','减速慢行'],[length-62,-1,'麻街岭','老 G312']]:
  current.key==='arrow'?[[58,1,'高耀镇','G344'],[4470,1,'箭杆岭','铁锁关'],[9180,1,'连续弯道','减速慢行'],[peak-210,1,'铁锁关','箭杆岭'],[length-68,-1,'高耀镇','G344']]:
  xiane?[[55,1,'仙娥湖','水库坝底'],[188,1,'急弯上坡','减速慢行'],[679,1,'二龙山水库','仙娥湖'],[808,-1,'坝底','连续下坡'],[1800,1,'村庄','减速慢行'],[3450,-1,'村庄','减速慢行'],[4900,1,'连续弯道','减速慢行'],[5310,-1,'连续弯道','减速慢行'],[7130,1,'黄沙岭底','前方路口'],[length-67,-1,'仙娥湖','沿湖路']]:
  ring?[[68,1,'北环路','G312'],[325,1,'丹江','一号大桥'],[4360,1,'西施坡','隧道'],[5170,-1,'西施坡','隧道'],[6830,-1,'北环路','G312']]:
  current.key==='qin'?[[80,1,'小商塬','S101'],[3290,1,'牧护关','集镇慢行'],[11100,1,'上坡急弯','减速慢行'],[15670,1,'连续弯道','减速慢行'],[length-70,-1,'秦岭头','S101'],[length-470,1,'秦岭头','分水岭'],[12670,-1,'下坡急弯','减速慢行']]:
  [[56,1,'黄沙桥','HUANGSHA'],[1830,1,'黄沙岭','S307'],[3660,1,'连续弯道','减速慢行'],
   [fork-112,1,'黄沙岭','垭口'],[fork-28,1,'二龙山水库','沿主路'],[5730,-1,'黄沙岭','垭口'],[5790,1,'急弯下坡','注意减速'],[6930,-1,'急弯陡坡','注意减速'],
   [8410,1,'岭底','LINGDI'],[9890,-1,'连续弯道','减速慢行'],[10430,1,'二龙山水库','仙娥湖'],[10985,-1,'仙娥湖','二龙山水库']]
  const signs=[]
  const towns=streetSigns()
  for(const [m,d,label,cap,kind] of [...labels,...towns]){
    if(!kind&&towns.some(([n,s])=>d===s&&Math.abs(m-n)<47))continue
    if(ring&&d!==driving)continue
    if(bayWidth(m,d,current.key)>0||accessAt(m,d))continue
    const p=at(m),hazard=cap.includes('减速')||cap.includes('慢行')
    const tex=canvasMap(512,320,(c,w,h)=>{
      const ink=kind==='place'?'#154378':hazard?'#191d21':'#fff'
      c.fillStyle=kind==='place'?'#f4f4ed':hazard?'#ffc222':'#12589b';c.fillRect(0,0,w,h)
      c.lineWidth=8;c.strokeStyle=ink;c.strokeRect(11,11,w-22,h-22)
      c.fillStyle=ink;c.textAlign='center'
      c.font='700 98px Microsoft YaHei';c.fillText(label,256,147,452)
      c.font='600 49px Microsoft YaHei';c.fillText(cap,256,254,443)
      c.fillRect(32,179,448,5)
    })
    const post=(widthAt(m)+cycleWidth(m,current.key)+(kind&&highStreet(m)?2.18:1.32))*d
    cube(posts,p,post,-.61,.104,2.6,.104,col(0x858889))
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
    if(reserved(i*2,1)||p.side>.26||ring||xiane&&i*2>length-221)continue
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
export function* worldSteps(scene,settings,stage,focus,shadowLimit=4096){
  seed=83294;season=settings.season??2;ring=current.key==='ring';xiane=current.key==='xiane';driving=stage.dir
  const {sun,sky}=atmosphere(scene)
  const profile=profileFor(settings),{tier:level,range,signRange}=profile
  // Project the moving shadow camera onto a fixed world-space texel grid.
  // Snapping X/Z alone still crawls on gradients and diagonal sections.
  const pixels=Math.min(profile.shadow,shadowLimit)
  sun.shadow.mapSize.set(pixels,pixels)
  const aim=new T.Vector3(-62,66,32),right=new T.Vector3(aim.z,0,-aim.x).normalize()
  const up=new T.Vector3().crossVectors(aim,right).normalize(),pitch=78/pixels
  const follow=new T.Vector3()
  const space=clearings()
  space.lite=level===0;space.tier=level
  space.region=region()
  yield 11
  if(current.key==='mang')surveyGreenway(space,current.streams[0])
  surveyCrossings(space,driving)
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
  summit(scene,season,space)
  junction(scene,space)
  localSites(scene,space,season)
  const grade=grading(space,driving)
  const lite=level===0
  const water=yield* terrain(scene,grade,space,lite)
  yield 41
  const ground=scene.getObjectByName('terrain').geometry
  const groundAt=space.groundAt
  buildDistricts?.(groundAt)
  space.buildRoads?.(scene,groundAt)
  space.blocks=space.buildRoads=space.gradeRoads=space.refineStreet=null
  if(current.key==='mang')greenway(scene,space,groundAt,lite)
  if(!current.urban&&!current.motorway&&!current.loose)warnings(scene,driving)
  landmarks(scene,season,space,driving,water)
  if(xiane)dam(scene,water)
  yield 47
  const farms=yield* parcelsAlongRoad(scene,space,season,ground,lite)
  yield 64
  const tiles=roads(scene,space,groundAt)
  for(const {deck,village} of space.linkDecks||[])deck.map=village&&!current.loose?cementTexture():tiles.asphalt.map
  space.linkGrid=space.linkDecks=space.sourceFaces=null
  if(level>=2){
    tiles.asphalt.map.anisotropy=16
    if(tiles.cement)tiles.cement.map.anisotropy=8
  }
  yield* tiles.prepare(focus,range)
  if(lite){tiles.asphalt.map.anisotropy=2;if(tiles.cement)tiles.cement.map.anisotropy=1}
  const woods=yield* forest(scene,space,groundAt,lite,settings.inspectRoot,profile)
  space.banks=space.canopy=space.nearLane=null
  yield 85
  // Resolve all terrain anchors before streaming the visible triangle index.
  // Offline clearance tests sample the entire course before the first draw.
  const streams=settings.inspectRoot?[]:[visibleRelief(ground)]
  for(const o of scene.children){
    if(!settings.inspectRoot&&['mapped river','riverbank','shoreline','graded slopes','tunnel hillside'].includes(o.name)&&o.geometry.index?.count>12000)
      streams.push(visibleRelief(o.geometry,96))
  }
  // Beyond the end of a GPU fade the mesh contributes no samples.
  // The axis-aligned bounds also cover switchbacks and both river banks.
  const distant=[]
  for(const mesh of scene.children){
    const end=mesh.material?.userData?.fadeEnd
    if(!end||!mesh.geometry||!['Motorway crossing','Street below ring','Side junction','road continuation','Huiyu greenway','Beikuanping footbridge','Danning guide boards','Trail farmhouse','Trail gardens','Avenue continuation'].includes(mesh.name))continue
    mesh.geometry.computeBoundingBox()
    const {min,max}=mesh.geometry.boundingBox
    distant.push({mesh,min,max,squared:(end+5)**2})
  }
  yield 89
  const signs=current.urban||current.motorway||current.loose?[]:details(scene,signRange)
  const updateSky=climate(scene,sky,sun,tiles.asphalt,season,ring,tiles.lamps,level,space.lampAt)
  const roadView=viewWindow(4)
  if(tiles.cement)tiles.cement.onBeforeCompile=tiles.asphalt.onBeforeCompile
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
    for(const update of streams)update(cam,rear)
    space.avenueView?.(cam,rear)
    woods(cam,rear?seat+2:car.other?seat:null)
    farms?.(cam,rear)
    water?.draw(gl,cam,car,t,!rear&&effects.reflections?Math.max(1,quality):0,seat)
    const {x,z}=car,y=car.road.y
    tiles.signTex.repeat.x=car.stage.dir
    tiles.signTex.offset.x=car.stage.dir<0?1:0
    follow.set(x,y,z)
    for(const axis of [right,up]){
      const d=axis.dot(follow)
      follow.addScaledVector(axis,pitch*Math.round(d/pitch)-d)
    }
    sun.target.position.copy(follow);sun.position.copy(follow).add(aim)
    for(const sign of signs)sign.visible=(sign.position.x-x)**2+(sign.position.z-z)**2<signRange**2
    tiles.update(car,range,roadView(cam),quality)
  }
  draw.surface={railAt:tiles.railAt,ground:groundAt}
  draw.prepare=car=>tiles.prepare(car,range)
  return draw
}
