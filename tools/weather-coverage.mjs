// Exercise the mobile scene and its material hooks without a browser or GPU.
import {build} from 'esbuild'
import assert from 'node:assert/strict'

const js=(await build({stdin:{contents:`
  import * as T from 'three'
  import {worldSteps} from './src/world.js'
  import {stages} from './src/track.js'
  import {Car} from './src/physics.js'
  import {conditions} from './src/weather.js'
  import {busStops} from './src/bus.js'
  import {stops} from './src/turnouts.js'
  import {tunnels,tunnelDepth} from './src/tunnels.js'
  import {rainView} from './src/rainView.js'
  globalThis.rainView=rainView
  globalThis.weatherTest={T,worldSteps,stages,Car,conditions,busStops,stops,tunnels,tunnelDepth}
`,resolveDir:process.cwd()},platform:'node',bundle:true,loader:{'.bin':'binary'},write:false})).outputFiles[0].text
new Function(js)()
const {T,worldSteps,stages,Car,conditions,busStops,stops,tunnels,tunnelDepth}=globalThis.weatherTest
const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??(()=>ctx)})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const renderer={getContext:()=>({getContextAttributes:()=>({antialias:true})})}
// Sample the mobile history on a 60 Hz clock. Mirrors and splits cannot
// overwrite the forward strip; a new lens must not see the old image.
for(const [tier,hz] of [10,15,20].entries()){
  const view=globalThis.rainView(tier),cam=new T.PerspectiveCamera()
  const car={weather:{rain:1},settings:{camera:0},m:160,road:{x:0,y:0,z:0,s:0,c:1,grade:.08,bank:-.034}}
  cam.position.set(0,2,0)
  const rail=new T.Mesh(),wall=new T.Mesh(),other=new T.Mesh()
  rail.userData.roadSteel=wall.userData.roadCut=true
  const tiles=[rail,wall,rail].map(m=>({deck:{children:[m,other]}}))
  let copies=0,disposed=0,width=1920,height=1080,passes=0,target=null
  const gl={
    getRenderTarget:()=>target,setRenderTarget:v=>{target=v},
    getClearAlpha:()=>1,getClearColor:()=>{},setClearColor:()=>{},
    render:(scene,mirror)=>{
      assert(target.width<=416&&target.height<=234)
      assert.deepEqual(scene.children.filter(m=>m.visible).map(m=>m.geometry),[rail.geometry,wall.geometry])
      assert(mirror.position.y<0)
      passes++
    },
    getDrawingBufferSize:size=>size.set(width,height),
    copyFramebufferToTexture:(tex,offset)=>{
      const {width:w,height:h}=tex.image
      assert.ok(w*h<=1536*480&&offset.x+w<=width&&offset.y+h<=height)
      copies++
    }
  }
  function step(t,enabled=true,rear=false){
    view.prepare(gl,cam,car,t,enabled,rear,tiles)
    view.capture(gl,cam,car)
    assert.equal(target,null)
    assert.equal(passes,copies)
    return view.uniforms.rainMix.value
  }
  assert.equal(step(0,false),0)
  assert.equal(step(0,true,true),0)
  assert.equal(copies,0)
  for(let i=0;i<60;i++)assert.equal(step(i/60),i?1:0)
  assert.ok(copies<=hz&&copies>=hz-5)
  const count=copies
  car.other={}
  assert.equal(step(1),0)
  car.other=null;car.weather.rain=0
  assert.equal(step(1.1),0)
  assert.equal(copies,count)
  car.weather.rain=1
  assert.equal(step(1.2),0)
  assert.equal(step(1.21),1)
  car.settings.camera=2
  assert.equal(step(1.22),0)
  view.uniforms.rainStrip.value.addEventListener('dispose',()=>disposed++)
  width=780;height=844
  assert.equal(step(1.23),0)
  assert.equal(disposed,1)
  view.dispose()
}
function shader(mat){
  const s={...T.ShaderLib.lambert,uniforms:{}}
  mat.onBeforeCompile(s,renderer)
  return s
}

const all=process.argv.includes('--courses')
const keys=all?new Set(stages.map(s=>s.course.key)):['lake','tian','ring']
for(const key of keys){
  // Deliberately use summer. Snow must come from weather, not a winter palette.
  const stage=stages.find(s=>s.course.key===key),settings={quality:0,season:1}
  const scene=new T.Scene(),car=new Car(stage,key==='ring'?4500:24,0,settings)
  const steps=worldSteps(scene,settings,stage,null,1024,true)
  let result
  do result=steps.next();while(!result.done)
  const draw=result.value,bores=tunnels(stage.course)
  // The same lamp material is reused by the rear mirror and main camera.
  // The mirror needs its own pixel budget, and the forward view must recover.
  const lamp=scene.getObjectByName('street lamp glow')
  const shaderLamp={...T.ShaderLib.points,uniforms:{}}
  lamp.material.onBeforeCompile(shaderLamp)
  function halo(w,h,fov){
    lamp.onBeforeRender({getCurrentViewport:v=>v.set(0,0,w,h)},scene,new T.PerspectiveCamera(fov,w/h))
    const {x,y,z}=shaderLamp.uniforms.lampPixels.value
    assert(x>0&&y>0&&y<=z)
    return z
  }
  const full=halo(2560,1440,45)
  assert(full>24&&halo(448,112,19)<6&&halo(112,220,54)<6)
  assert.equal(halo(2560,1440,45),full)
  const mats=new Map(),paved=new Set(),counts={bay:0,lot:0,crossing:0,continuation:0}
  let road,inside=0,outside=0,seams=0
  scene.traverse(o=>{
    if(!o.isMesh)return
    const mat=o.material,attr=o.geometry.attributes
    if(mat.userData.asphalt){
      // Link slabs can appear first. They reuse the main road shader
      // but don't carry its userData or the main alignment's tunnel mask.
      road??=mat
      assert.ok(mat.defines.COMPACT_ROAD,key+' missing compact shading')
      if(!mat.userData.compact)return
      if(key==='lake'){
        const {position,normal,uv}=attr
        for(let i=4;i<position.count;i+=4){
          const m=uv.getY(i)*10
          if(m<5880||m>5920||uv.getX(i)!==0||uv.getX(i+1)!==1)continue
          if(position.getX(i)!==position.getX(i-1)||position.getZ(i)!==position.getZ(i-1))continue
          for(const j of [0,1]){
            const a=new T.Vector3().fromBufferAttribute(normal,i+j)
            const b=new T.Vector3().fromBufferAttribute(normal,i-1-j)
            assert.ok(a.y>.92&&a.distanceTo(b)<1e-6,'Hairpin reflection seam at '+m)
          }
          seams++
        }
      }
      if(!bores.length)return
      const {uv,exposure}=attr
      assert.ok(mat.defines.COVERED_ROAD&&exposure?.count===uv.count,'Missing tunnel mask')
      for(let i=0;i<uv.count;i++){
        const depth=tunnelDepth(bores,10*uv.getY(i))
        if(depth>12){assert.equal(exposure.getX(i),0);inside++}
        if(depth< -5){assert.equal(exposure.getX(i),1);outside++}
      }
      return
    }
    const kind=o.userData.bay?'bay':o.userData.turnoutStation!=null?'lot':
      o.userData.crossing?'crossing':o.userData.continuationDir?'continuation':null
    if(kind)counts[kind]++
    if(kind||o.userData.deck||mat.userData.outdoor||['Shangzhou district','road continuation',
        'Avenue streets','Avenue paving','park visitor centre','summit square','Muwang access',
        'G4015 interchange','Huiyu greenway','Beikuanping footbridge'].includes(o.name))
      paved.add(mat)
    if(paved.has(mat)||['terrain','fields'].includes(o.name))
      assert.ok(mat.userData.precipitation,key+' unweathered '+o.name)
    if(!mat.userData.precipitation)return
    if(!mats.has(mat))mats.set(mat,shader(mat))
    const s=mats.get(mat)
    if(/attribute\s+float\s+exposure/.test(s.vertexShader)){
      paved.add(mat)
      assert.equal(attr.exposure?.count,attr.position.count,'Missing per-vertex exposure')
    }
    if(kind==='bay'){
      const roof=s.uniforms.roofFrame?.value
      assert.ok(roof?.z>0&&roof.w>0&&s.uniforms.roofOrigin,key+' missing bus shelter')
    }
  })
  assert.equal(counts.bay,busStops(key).length)
  assert.equal(counts.lot,stops(key).length,key+' parking and service stops')
  if(['lake','ring','tian'].includes(key))assert.ok(counts.crossing&&counts.continuation)
  if(key==='ring')assert.ok(inside&&outside)
  if(key==='lake')assert.ok(seams>20)
  assert.ok(road,key+' no streamed pavement')
  const main=shader(road).uniforms,{climate,runoff}=main
  for(const mat of paved){
    const {uniforms,fragmentShader}=mats.get(mat)
    for(const k of ['filmClock','vehiclePose','tailState','roadLamps','rainMix','rainStrip','vergeImage','vergeVP']){
      assert.ok(main[k]&&uniforms[k]?.value===main[k].value,key+' missing shared wet surface '+k)
    }
    assert.match(fragmentShader,/reflection=rainScene\(/)
    assert.match(fragmentShader,/float ring=/)
    assert.match(fragmentShader,/spill\*shine/)
  }
  for(const s of mats.values()){
    assert.equal(s.uniforms.climate,climate)
    assert.equal(s.uniforms.runoff.value,runoff.value)
    // Mixed meshes include posts, glazing and kerbs. Require a slope mask.
    assert.match(s.vertexShader,/normal\s*\.\s*y/)
  }
  const camera=new T.PerspectiveCamera(58,2,.1,5000)
  camera.position.set(car.x,car.road.y+2,car.z)
  for(const weather of [2,1,0]){
    car.weather=conditions({...settings,weather})
    draw(car,camera,1,0,null)
    assert.deepEqual([climate.value.z,climate.value.w],[+(weather===1),+(weather===2)])
  }
  console.log(key,counts,inside,'covered tunnel vertices')
}
