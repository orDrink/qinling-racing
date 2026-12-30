// Inspect the actual generated triangle buffers without a browser or GPU.
import {build} from 'esbuild'
const code=(await build({stdin:{contents:`
  import * as T from 'three'
  import {world} from './src/world.js'
  import {stages,activate,at,widthAt,offset} from './src/track.js'
  import {roughHeight} from './src/rough.js'
  import {cycleWidth} from './src/cycleways.js'
  import {roadLimit} from './src/roadLimits.js'
  import {accessAt} from './src/turnouts.js'
  import {bayWidth} from './src/bus.js'
  import {forkStation} from './src/junction.js'
  globalThis.testMarkers={roadLimit,accessAt,bayWidth,forkStation}
  import {ringExit} from './src/continuations.js'
  globalThis.testRingExit=ringExit
  import {stops,turnout,point,rampHeight,insideLot} from './src/turnouts.js'
  import {vertex} from './src/geometry.js'
  import {groundSampler} from './src/ground.js'
  import {downstream} from './src/nanqin.js'
  import {tailSection} from './src/tailrace.js'
  import {tunnels} from './src/tunnels.js'
  import {approach,bridgeFrame,west,east,crossingZ,half,lanePoint} from './src/valley.js'
  import {creekX,bedLevel} from './src/creek.js'
  globalThis.villageTest={approach,bridgeFrame,west,east,crossingZ,half,lanePoint,creekX,bedLevel}
  globalThis.tunnelTest={groundSampler,tunnels,downstream,tailSection}
  globalThis.urbanTest={vertex,stops,turnout,point,rampHeight,insideLot,cycleWidth}
  globalThis.testWorld=[T,world,stages,activate,at,widthAt,offset,roughHeight]
`,resolveDir:process.cwd()},bundle:true,loader:{'.bin':'binary'},platform:'node',write:false})).outputFiles[0].text
new Function(code)()
const [T,world,stages,activate,at,widthAt,offset,roughHeight]=globalThis.testWorld
const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??(()=>ctx)})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
function inspect(stage,season=2,quality=1){
  const {course}=stage
  activate(course)
  const scene=new T.Scene()
  const roots=[]
  // Forest meshes now hold only the current view. Capture every placement
  // at generation time so rear-facing and distant roots are checked too.
  let plots,markers
  world(scene,{season,quality,inspectPlots:pads=>{plots=pads},inspectMarkers:rows=>{markers=Array.from(rows.values()).flat()},inspectRoot:(x,y,z)=>roots.push(x,y,z)},stage)
  scene.updateMatrixWorld(true)
  const grid=new Map(),issues=new Map(),samples=[]
  const cell=n=>Math.floor(n/8),key=(x,z)=>cell(z)*65536+cell(x)
  function hit(tag,m,delta){
    const v=issues.get(tag)??new Map()
    v.set(m,Math.max(v.get(m)||0,delta));issues.set(tag,v)
  }
  // Compare the actual chords, including the joint. A smoothed normal
  // can hide a sharp turn, and mobile and desktop step sizes differ.
  function checkAlignment(line,tag,minRadius){
    if(line.length<3)throw Error('Missing centreline: '+tag)
    for(let i=1;i<line.length-1;i++){
      const a=line[i-1],b=line[i],c=line[i+1]
      const u=b.x-a.x,v=b.z-a.z,x=c.x-b.x,y=c.z-b.z
      const step=(Math.hypot(u,v)+Math.hypot(x,y))*.5
      const bend=Math.abs(Math.atan2(x*v-u*y,x*u+y*v))/step
      if(!(bend<=1/minRadius))hit(tag,i,bend*180/Math.PI)
    }
  }
  const {groundSampler,tunnels,downstream}=globalThis.tunnelTest
  const {roadLimit,accessAt,bayWidth,forkStation}=globalThis.testMarkers
  for(const {m,side,u,y,drum} of markers){
    const margin=side*u-roadLimit(stage,m,side)-(drum?.255:.22)
    if(!(margin>=0&&margin<.1)||!Number.isFinite(y))hit('misplaced boundary marker',m,margin)
    if(accessAt(m,side)||bayWidth(m,side,course.key)>0)hit('blocked turnout',m,1)
    if(course.key==='ring'&&side!==stage.dir)hit('marker beyond median',m,1)
  }
  const marked=(station,side,r=9)=>{
    if(!markers.some(p=>p.side===side&&Math.abs(p.m-station)<r))hit('unmarked closed road',station,1)
  }
  if(Number.isFinite(forkStation()))marked(forkStation()+10,course.key==='song'?1:-1)
  if(['lake','song'].includes(course.key)){marked(1832,1);marked(1888,1)}
  if(course.circuit){
    for(const d of [-20,20]){marked(course.southTurn+d,-1);marked(course.northTurn+d,1,14)}
  }
  if(course.key==='xiane')for(const side of [-1,1])marked(course.length-24,side)
  if(course.key==='ring'){marked(stage.dir>0?2488:2406,stage.dir);marked(6530,stage.dir)}
  if(markers.length)console.log(course.key,markers.length,'boundary markers')
  const bores=tunnels(course)
  if(bores.length){
    const shell=groundSampler(scene.getObjectByName('tunnel hillside').geometry)
    // The pass retains its surveyed mountain between the two portal
    // overlays. Test the highest actual surface along the whole bore.
    const dem=course.circuit&&groundSampler(scene.getObjectByName('terrain').geometry)
    const roof=dem?(x,z)=>Math.max(shell(x,z)??-Infinity,dem(x,z)??-Infinity):shell
    // A continuous cross-slope can fall towards the valley, but the centre
    // should never sink into a trench between the adjacent mountainsides.
    const axis=course.motorway?-7:course.key==='ring'?-4.265*stage.dir:0
    for(const [lo,hi] of bores){
      let peak=0,trench=0
      for(let m=lo+40;m<hi-40;m+=2){
        const p=at(m)
        const h=u=>roof(p.x+(axis+u)*p.c,p.z+(axis+u)*p.s)
        peak=Math.max(peak,h(0)-p.y)
        // The original DEM includes gullies and the cuts for S307.
        // Count any extra trench introduced by the portal mesh.
        const reliefAt=u=>dem(p.x+(axis+u)*p.c,p.z+(axis+u)*p.s)
        const original=dem?Math.max(0,Math.min(reliefAt(-25),reliefAt(25))-reliefAt(0))||0:0
        trench=Math.max(trench,Math.min(h(-25),h(25))-h(0)-original)
      }
      console.log('bore',lo,'peak cover',peak.toFixed(1),'max depression',trench.toFixed(1))
      if(!(peak>(course.motorway?80:course.key==='ring'?50:15)&&trench<6))hit('ridge profile',lo,1)
    }
    const lanes=course.key==='ring'?[0,-8.53*stage.dir]:[0]
    for(const [lo,hi] of bores)for(let m=lo+1;m<=hi-1;m+=.5){
      const p=at(m)
      for(const mid of lanes){
        for(const edge of [-4,-2,0,2,4]){
          const [x,y,z]=offset(p,mid+edge)
          if(!(roof(x,z)>y+7))hit('tunnel cover',m,1)
        }
      }
    }
    for(let j=0;j<roots.length;j+=3){
      const x=roots[j],y=roots[j+1],z=roots[j+2]
      if(shell(x,z)>y+.81)hit('plants under tunnel hillside',Math.round(x),1)
    }
  }
  // Both directions use the same road. The ring road also mirrors the twin tunnel.
  // The Xiane centreline has 24 m of survey padding but the road ends
  // at S307. Test right through its centre to the far edge of the lane.
  const last=course.key==='xiane'?Math.max(stage.from,stage.to)+3:course.length-12
  for(let m=12;m<=last;m++){
    const p=at(m),hw=widthAt(m)-(course.key==='ring'?.56:.16)
    for(const lane of course.loose?[-1,-.5,-.33,0,.33,.5,1]:[-1,-.5,0,.5,1]){
      const [x,y,z]=offset(p,lane*hw,roughHeight(course,m,lane*hw)),k=key(x,z)
      const sample={x,y,z,m,deck:false}
      samples.push(sample)
      if(!grid.has(k))grid.set(k,[])
      grid.get(k).push(sample)
    }
  }
  let extra=0
  function addProbe([x,y,z],m,plot){
    if(!Number.isFinite(x+y+z))throw Error('Invalid coordinates: '+plot)
    const k=key(x,z)
    if(!grid.has(k))grid.set(k,[])
    grid.get(k).push({x,y,z,m,plot})
    extra++
  }
  const {stops,turnout,point,rampHeight,insideLot,cycleWidth}=globalThis.urbanTest
  for(let m=0;m<course.length;m++){
    const w=cycleWidth(m,course.key)
    if(w<.8)continue
    const ring=course.key==='ring'
    for(const s of [-1,1]){
      const base=ring&&s!==stage.dir?12.68:widthAt(m)
      for(const t of [.22,.5,.78])addProbe(offset(at(m),s*(base+t*w)),m,'cycle lane')
    }
  }
  for(const [m] of stops(course.key)){
    const lot=turnout(m)
    // Sample inside each half-metre strip. Float32 rounding of a shared
    // outer endpoint can otherwise put the probe outside both triangles.
    for(let i=1;i<lot.rows.length;i++){
      const a=lot.rows[i-1],b=lot.rows[i],d=(a.d+b.d)/2
      const edge=(a.u+b.u)/2,out=lot.branch&&Math.abs(d)<13.5?-6.5:(a.out+b.out)/2
      for(const t of [.06,.25,.5,.75,.94]){
        const u=edge+(out-edge)*t,[x,z]=point(lot,u,d)
        if(lot.branch&&Math.abs(d)<13.5&&!insideLot(lot,x,z,-.25))continue
        addProbe([x,rampHeight(lot,u,d),z],m,'access')
      }
    }
    if(lot.kind==='forest')for(let u=-6.4;u<20.5-lot.centre;u+=.25)for(let d=-12;d<=12;d++){
      const [x,z]=point(lot,u,d)
      addProbe([x,lot.level,z],m,'access')
    }
    if(lot.plaza){
      const {front,back,half}=lot.plaza
      for(let u=front+.42;u<back-.8;u+=.5)for(let d=1.5-half;d<half-1.5;d+=.5){
        const [x,z]=point(lot,u,d)
        if(Math.abs(d)>11.6&&(Math.abs(d)>16.5||lot.cars.some(c=>Math.abs(c.u-u)<1.2&&c.d*d>0)))continue
        addProbe([x,lot.level,z],m,'access')
      }
    }
  }
  // Project the visible continuation deck onto the final terrain. A probe
  // at each end of the timed road alone misses embankments around bends.
  const ground=groundSampler(scene.getObjectByName('terrain').geometry)
  if(course.key==='xiane'){
    // Check the rendered faces, not just the source river stations.
    const {tailSection}=globalThis.tunnelTest
    const {attributes}=scene.getObjectByName('Xiane tailrace').geometry
    const p=attributes.position
    const water=groundSampler({attributes,index:{array:Array.from({length:p.count},(_,i)=>i)}})
    for(let z=1380;z<=4500;z++){
      const {west,east,level}=tailSection(z),x=(west+east)/2,h=water(x,z)
      if(!(Math.abs(h-level)<.01&&h>ground(x,z)))hit('dry tailrace',z,1)
    }
    // Every side edge of the strip must disappear inside its bank.
    for(let i=0;i<p.count;i+=6)for(const [a,b] of [[i,i+1],[i+5,i+2]]){
      const steps=Math.ceil(p.getZ(b)-p.getZ(a))
      for(let k=0;k<steps;k++){
        const lerp=(u,v)=>u+(v-u)*k/steps
        const x=lerp(p.getX(a),p.getX(b)),z=lerp(p.getZ(a),p.getZ(b)),h=lerp(p.getY(a),p.getY(b))
        if(!(h<ground(x,z)))hit('exposed tailrace edge',Math.round(z),1)
      }
    }
    for(const mesh of scene.children)if(mesh.userData.continuationDir===-1){
      const deck=mesh.geometry.attributes.position
      for(let i=0;i<deck.count;i++){
        const z=deck.getZ(i),h=water(deck.getX(i),z)
        if(h!=null&&deck.getY(i)<h+.5)hit('flooded access road',Math.round(z),h+.5-deck.getY(i))
      }
    }
  }
  if(['song','lake','hsloop','xiane'].includes(course.key)){
    const islands=scene.children.filter(o=>o.name.startsWith('Splitter island '))
    const expected=['lake','hsloop'].includes(course.key)?2:1
    if(islands.length!==expected)hit('missing splitter island',0,expected-islands.length)
    for(const mesh of scene.children)if(mesh.userData.junctionDeck||islands.includes(mesh)){
      const {position,uv}=mesh.geometry.attributes
      if(!position.array.every(Number.isFinite))hit('invalid junction position',0,1)
      if(mesh.userData.junctionDeck&&(!uv||uv.count!==position.count||!uv.array.every(Number.isFinite)))
        hit('invalid junction texture coordinates',0,1)
    }
  }
  if(course.key==='nan'){
    const pool=scene.getObjectByName('Nanqin pool').geometry.attributes.position
    if(!pool.count||pool.count%3)throw Error('Invalid pool triangles')
    // The entire triangle lies upstream when its three vertices do.
    for(let i=0;i<pool.count;i++){
      const u=downstream(pool.getX(i),pool.getZ(i))
      if(!(u<=.001))hit('pool crossing dam',i,u)
    }
    const face=scene.getObjectByName('Nanqin revetment').geometry.attributes.position
    for(let i=0;i<face.count;i++){
      const h=ground(face.getX(i),face.getZ(i))-face.getY(i)
      if(h>.01)hit('terrain over revetment',i,h)
    }
  }
  for(const mesh of scene.children){
    // Check both the main pavement and the entry/exit tapers of the bus pocket.
    if(mesh.userData.bay){
      const [m,s]=mesh.userData.bay
      const P=mesh.geometry.attributes.position
      let found=0
      for(let i=0;i<P.count;i+=4){
        const x=P.getX(i),z=P.getZ(i)
        const v=at(m-36+found),a=offset(v,s*widthAt(m-36+found))
        if(Math.hypot(a[0]-x,a[2]-z)>.002)continue
        for(const t of [.1,.5,.95]){
          const p=new T.Vector3().fromBufferAttribute(P,i).lerp(new T.Vector3().fromBufferAttribute(P,i+1),t)
          addProbe(p.toArray(),m-36+found,'bus lane')
        }
        if(++found===72)break
      }
      if(found!==72)hit('missing bay sections',m,72-found)
    }
    const dir=mesh.userData.continuationDir
    if(!dir)continue
    const pos=mesh.geometry.attributes.position
    const stride=course.key==='ring'?8:4
    for(let i=0;i<pos.count&&i<stride*177;i+=4){
      const a=new T.Vector3().fromBufferAttribute(pos,i)
      const b=new T.Vector3().fromBufferAttribute(pos,i+1)
      const c=new T.Vector3().fromBufferAttribute(pos,i+2)
      const d=new T.Vector3().fromBufferAttribute(pos,i+3)
      for(const t of [0,.5])for(const u of [.04,.5,.96]){
        const p=a.clone().lerp(b,u).lerp(d.clone().lerp(c,u),t)
        const m=(dir>0?course.length:0)+dir*(Math.floor(i/stride)+t)*4
        const y=ground(p.x,p.z)
        if(!Number.isFinite(y))hit('no terrain beneath extension',m,1)
        else if(y>p.y-.04)hit('buried extension',m,y-p.y+.04)
        else if(p.y-y>3)hit('unsupported extension',m,p.y-y)
        extra++
      }
    }
  }
  scene.traverse(o=>{
    for(const {p,w,d} of o.userData.sites||[]){
      const n=Math.ceil(w/3),l=Math.ceil(d/3)
      for(let i=0;i<=n;i++)for(let j=0;j<=l;j++)
        addProbe(globalThis.urbanTest.vertex(p,w*(i/n-.5),.08,d*(j/l-.5)),Math.round(p.x),'local site')
    }
    if(o.name!=='solar')return
    const P=o.geometry.attributes.position
    for(let i=0;i<P.count;i+=4){
      const corners=[]
      for(let j=i;j<i+4;j++){
        const p=[P.getX(j),P.getY(j),P.getZ(j)]
        addProbe(p,i/4,'solar');corners.push(p)
      }
      addProbe(corners[0].map((x,k)=>(x+corners[2][k])*.5),i/4,'solar')
    }
  })
  if(course.key==='arrow'){
    const {approach,bridgeFrame,west,east,crossingZ,half,lanePoint,creekX,bedLevel}=globalThis.villageTest
    const frame=bridgeFrame(),{vertex}=globalThis.urbanTest
    for(let z=1779;z<=1872;z++)for(const x of [3364,3366,3368])addProbe(lanePoint(x,z),z,'village lane')
    for(const d of [-half+.45,0,half-.45]){
      for(const x of [west,east]){
        const edge=vertex(frame,d,0,x-frame.x),road=lanePoint(x,crossingZ+d)
        if(edge.some((v,k)=>Math.abs(v-road[k])>.001))throw Error('Village bridge seam at '+x)
      }
      // Probe the rendered pavement immediately before and after both joints.
      for(const x of [west-.05,west+.05,east-.05,east+.05,...Array.from({length:88},(_,i)=>3319+i*.51)])
        addProbe(lanePoint(x,crossingZ+d),x,'village link')
    }
    for(let z=1580;z<1878;z++)for(const d of [-1,0,1])
      addProbe([creekX(z)+d,bedLevel(z),z],z,'stream')
    for(let m=9502;m<=9512;m+=2)for(let i=0;i<=6;i++)addProbe(approach(m,i/6),m,'village turnoff')
  }
  const junctions=new Set(),overpasses=new Map()
  for(const mesh of scene.children){
    const road=mesh.userData.crossing
    if(!road)continue
    const {line,over,under,id,w}=road
    if(road.fixed&&!over){
      for(let j=1;j<line.length-1;j++){
        const a=line[j-1],p=line[j],b=line[j+1]
        const x=p.x-a.x,z=p.z-a.z,u=b.x-p.x,v=b.z-p.z
        const kink=Math.abs(Math.atan2(x*v-z*u,x*u+z*v))
        if(kink>.27)hit('ramp horizontal kink',id,kink)
        if(p.flare!=null&&!(p.flare>=w&&p.flare<=w+8&&p.taper==null))hit('invalid junction flare',id,1)
        if(p.taper!=null&&!(p.taper>=0&&p.taper<=w))hit('invalid ramp taper',id,1)
        for(const k of [-.96,0,.96]){
          const [x,y,z]=offset(p,k*(p.flare??p.taper??w)),h=ground(x,z)-y
          if(h>.01)hit('terrain over ramp',id,h)
        }
      }
    }
    if(over){
      // Rejoin the actual culling cells. A crease at their boundary is
      // invisible to a per-cell grade limit.
      const deck=overpasses.get(id)
      if(deck){
        if(deck.line.at(-1)!==line[0])hit('deck seam',id,1)
        deck.line.push(...line.slice(1))
      }else overpasses.set(id,{line:line.slice(),w,id})
    }
    else junctions.add(road.m?road.m*road.s:id)
    for(let j=1;j<line.length;j++){
      const a=line[j-1],b=line[j]
      const grade=Math.abs(a.y-b.y)/(b.d-a.d)
      if(!Number.isFinite(grade)||grade>(over?.039:course.key==='ring'?.082:.1))hit('side road grade',id,grade)
      if(over){
        if(a.clearance<22&&a.y-a.roadY<11.49)hit('motorway headroom',id,a.y-a.roadY)
        continue
      }
      if(road.m&&a.d<6)continue
      for(const k of [-.96,-.4,0,.4,.96]){
        const p=offset(a,(a.flare??a.taper??w)*k),q=offset(b,(b.flare??b.taper??w)*k)
        addProbe(p,id,'side street')
        addProbe(p.map((v,i)=>(v+q[i])*.5),id,'side street')
      }
    }
  }
  if(course.key==='ring'){
    // The exits must use the same edge vertices as the cut kerbs.
    // Otherwise a visually touching ramp can still run into a wall.
    const links=scene.children.map(o=>o.userData.crossing).filter(r=>r?.fixed)
    const north=links.find(r=>r.id===1093721179).line
    const south=scene.children.map(o=>o.userData.crossing).find(r=>r?.id===1093721179&&!r.fixed).line
    const a=south[0],b=north[0]
    if(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z,a.c+b.c,a.s+b.s)>.001)hit('G242 seam',0,1)
    checkAlignment(south.slice().reverse().concat(north.slice(1)).filter(p=>p.z>=-1280&&p.z<=-1100),'G242 bend',150)
    const exit=globalThis.testRingExit(course.points.at(-1))
    checkAlignment([course.points.at(-2),...exit.slice(0,69)],'east exit bend',160)
    for(const id of [756753541,756753545,756753546,756753547,357430945,357430946,357430947,'luhe-local',1093721175]){
      const host=links.find(r=>r.id===(id===1093721175?1093721179:756753535))
      const arm=links.find(r=>r.id===id)
      const join=id===1093721175?arm?.line.at(-1).join:arm?.line[0].join||arm?.line.at(-1).join
      if(!host||!join)throw Error('Missing interchange connection '+id)
      for(const [x,y,z] of join){
        if(!host.line.some((q,i)=>(q.openBefore===1||host.line[i+1]?.openBefore===1)&&
          Math.hypot(q.x+host.w*q.c-x,q.z+host.w*q.s-z,q.y-y)<.001))
          hit('interchange seam',id,1)
      }
      if(arm.merge&&arm.line[0].taper!==0&&arm.line.at(-1).taper!==0)hit('missing approach taper',id,1)
    }
  }
  if(['ring','lake','song'].includes(course.key)){
    const links=scene.children.map(o=>o.userData.crossing).filter(r=>r?.fixed)
    // The two branches share a single Y north of the bridge. Every
    // corner at the split is a vertex in the common cross-section.
    const trunk=links.find(r=>r.id===1093721175)
    const ramps=links.filter(r=>r.yangtai&&r.twoWay)
    const mouth=trunk?.line[0].join
    if(!trunk||ramps.length!==2||mouth?.length!==3)throw Error('Missing Yangtai Y')
    for(const {id,line,w,side,station} of ramps){
      if(w<3.6||!line[0].join||line.at(-1).join?.length!==2)throw Error('Missing Yangtai arm '+id)
      checkAlignment(line.filter(p=>line.at(-1).d-p.d<=144),'Yangtai throat '+id,155)
      const i=side>0?0:1
      for(const [k,v] of line.at(-1).join.entries()){
        if(Math.hypot(...v.map((x,a)=>x-mouth[i+k][a]))>.001)hit('Yangtai Y seam',id,1)
      }
      if(course.key==='ring'){
        const half=stage.dir===side?course.halfWidth:12.68
        for(const [x,y,z] of line[0].join){
          const attached=Array.from({length:11},(_,j)=>offset(at(station-10+2*j),side*half))
          if(!attached.some(v=>Math.hypot(x-v[0],y-v[1],z-v[2])<.001))hit('Yangtai deck seam',id,1)
        }
        if(side>0){
          const nearest=line.reduce((a,p)=>a.clearance<p.clearance?a:p)
          const pass=line.find(p=>p.d>100&&p.clearance<4&&p.roadY-p.y>8)
          if(!pass||nearest.clearance>2.5)hit('missing Yangtai underpass',id,1)
        }
      }
    }
  }
  const decks=[...overpasses.values()]
  for(const [i,{id,w,line}] of decks.entries()){
    const mate=decks[i^1]
    if(!mate)throw Error('Unpaired motorway '+id)
    for(const p of [line[0],line.at(-1)])if(p.drop>0)hit('exposed deck end',id,p.drop)
    for(let j=1;j<line.length-1;j++){
      const a=line[j-1],p=line[j],b=line[j+1]
      const kink=Math.abs((b.y-p.y)/(b.d-p.d)-(p.y-a.y)/(p.d-a.d))
      if(!(kink<.004))hit('motorway vertical bend',id,kink)
      // Project onto segments, not the closest sample across the median.
      for(let k=1;k<mate.line.length;k++){
        const q=mate.line[k-1],r=mate.line[k]
        const x=p.x-q.x,z=p.z-q.z
        if(Math.abs(x)>32||Math.abs(z)>32)continue
        const dx=r.x-q.x,dz=r.z-q.z,t=(x*dx+z*dz)/(dx*dx+dz*dz)
        if(t<0||t>1)continue
        const gap=Math.hypot(x-dx*t,z-dz*t)
        if(gap<w+mate.w+1)hit('motorway separation',id,gap)
        const delta=Math.abs(p.y-q.y-t*(r.y-q.y))
        if(gap<20&&delta>.5)hit('carriageway height mismatch',id,delta)
      }
    }
  }
  if(junctions.size||overpasses.size)console.log(course.key,'side roads',junctions.size,'motorway carriageways',overpasses.size)
  const pads=new Set([...plots.values()].flat())
  for(const p of pads){
    for(let j=-2;j<=2;j++)for(let i=0;i<=15;i++)addProbe(p.drive(j,i/15),p.m,'driveway')
    for(const a of [-5,0,5])for(const b of [-5,0,5]){
      const [x,y,z]=offset(p,a)
      const point={x:x+p.s*b,y,z:z-p.c*b,plot:true,m:p.m}
      const k=key(point.x,point.z)
      if(!grid.has(k))grid.set(k,[])
      grid.get(k).push(point)
    }
  }
  // Inspect the actual district meshes, including both passes through
  // Huangshaling. The foreground pads are sampled by the sites loop above.
  if(['ring','lake','song'].includes(course.key)){
    const districts=scene.children.filter(o=>o.name==='Shangzhou district')
    if(districts.length<(course.key==='ring'?6:2))throw Error('Missing urban clusters')
    if(course.key!=='ring'&&districts.flatMap(o=>o.userData.sites).length<10)throw Error('Missing shop fronts')
  }
  for(let j=0;j<roots.length;j+=3){
    const x=roots[j],y=roots[j+1],z=roots[j+2]
    for(const p of grid.get(key(x,z))||[]){
      if(!p.plot&&Math.abs(y-p.y)<2&&(p.x-x)**2+(p.z-z)**2<.36)hit('roots',p.m,1)
    }
  }
  if(!roots.length)throw Error('No forest anchors')
  const pt=new T.Vector3(),matrix=new T.Matrix4()
  scene.traverse(o=>{
    if(!o.isMesh||o.geometry.type!=='BufferGeometry')return
    if(o.isInstancedMesh){
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,matrix);pt.setFromMatrixPosition(matrix)
        for(const p of grid.get(key(pt.x,pt.z))||[]){
          if(!p.plot&&Math.abs(pt.y-p.y)<2&&(p.x-pt.x)**2+(p.z-pt.z)**2<.36)hit('roots',p.m,1)
        }
      }
      return
    }
    const g=o.geometry,P=g.attributes.position,I=g.index?.array
    const deck=o.material.userData.asphalt||o.userData.junctionDeck
    const tag=o.name||o.material.userData.label||(o.parent===scene?'static-'+P.count:'roadside')
    // The loose road stores its distant alternative in the same index
    // buffer. Inspect the range actually drawn under the wheels.
    const limit=Math.min(I?.length??P.count,g.drawRange.start+g.drawRange.count)
    for(let i=g.drawRange.start;i<limit;i+=3){
      const a=I?I[i]:i,b=I?I[i+1]:i+1,c=I?I[i+2]:i+2
      const ax=P.getX(a),az=P.getZ(a),bx=P.getX(b),bz=P.getZ(b),cx=P.getX(c),cz=P.getZ(c)
      const u=bx-ax,v=bz-az,w=cx-ax,t=cz-az,D=u*t-w*v
      if(Math.abs(D)<1e-7)continue
      const x0=cell(Math.min(ax,bx,cx)),x1=cell(Math.max(ax,bx,cx)),z0=cell(Math.min(az,bz,cz)),z1=cell(Math.max(az,bz,cz))
      for(let j=z0;j<=z1;j++)for(let k=x0;k<=x1;k++){
        const list=grid.get(j*65536+k)
        if(!list)continue
        for(const p of list){
          const x=p.x-ax,z=p.z-az,l=(x*t-z*w)/D,r=(z*u-x*v)/D
          if(l<-.0003||r<-.0003||l+r>1.0003)continue
          const h=P.getY(a)*(1-l-r)+P.getY(b)*l+P.getY(c)*r-p.y
          if(p.plot){
            if(p.plot==='village link'&&Math.abs(h)<.025&&tag!=='terrain')p.paved=true
            if(p.plot==='access'||p.plot==='cycle lane'){
              if(Math.abs(h)<.025&&tag!=='terrain')p.paved=true
              if(h>.055&&h<3.8&&tag!=='terrain')hit('obstructed access '+tag,p.m,h)
            }
            if(tag==='terrain'&&h>0)hit('buried '+(p.plot===true?'yard':p.plot),p.m,h)
            continue
          }
          if(deck&&Math.abs(h)<.06)p.deck=true
          if(h>(tag==='terrain'?-.01:.06)&&h<3.6)hit(tag,p.m,h)
        }
      }
    }
  })
  for(const list of grid.values())for(const p of list)if((p.plot==='access'||p.plot==='cycle lane'||p.plot==='village link')&&!p.paved)hit('uncovered access',p.m,1)
  for(const p of samples)if(!p.deck)hit('missing deck',p.m,1)
  console.log(stage.name,samples.length,'samples',pads.size,'yards',extra,'extra probes',issues.size,'flags')
  for(const [name,list] of issues){
    const m=[...list.keys()].sort((a,b)=>a-b)
    console.log(name,m.length,'stations',m.slice(0,12).join(','),'...',m.at(-1),'peak',Math.max(...list.values()).toFixed(3))
    process.exitCode=1
  }
}
const checked=new Set()
const courseFilter=process.argv.find(a=>a.startsWith('--course='))?.slice(9)
for(const s of stages){
  if(courseFilter&&s.course.key!==courseFilter)continue
  if(process.argv.includes('--courses')){
    const id=s.course.key+(s.course.key==='ring'?s.dir:'')
    if(checked.has(id))continue
    checked.add(id)
    inspect(s)
  }else if(process.argv.includes('--parking')){
    if(!globalThis.urbanTest.stops(s.course.key).length||checked.has(s.course.key))continue
    checked.add(s.course.key)
    inspect(s)
  }else if(process.argv.includes('--all'))inspect(s,s.dir>0?2:3,s.dir>0?1:0)
  else if(s.dir>0&&s.id!==2||s.course.key==='ring')inspect(s)
}
