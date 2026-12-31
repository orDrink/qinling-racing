import assert from 'node:assert/strict'
import {build} from 'esbuild'
import * as T from 'three'

// Use the same bundled modules as the game, including its binary map imports.
const {outputFiles}=await build({
  stdin:{contents:`
    export * from './src/water.js'
    export * from './src/reservoir.js'
    export {at,stages,activate,offset,widthAt} from './src/track.js'
    export {Batch} from './src/geometry.js'
    export {crestAccess} from './src/lakeside.js'
    export {clearings} from './src/villages.js'
    export {roadSteps} from './src/alignment.js'
  `,resolveDir:process.cwd()},
  bundle:true,platform:'node',write:false,loader:{'.bin':'binary'},format:'cjs'
})
const bundle={exports:{}}
new Function('module',outputFiles[0].text)(bundle)
const {waterFrame,riverMaterial,reservoirSurface}=bundle.exports

// A synthetic bank ramps from above the water line to over 13.5 m below it.
const land=new T.BufferGeometry()
land.setAttribute('position',new T.Float32BufferAttribute([
  40,-28,-6520, 2310,-46,-6520, 2310,-46,-4900, 40,-28,-4900
],3))
land.setIndex([0,1,2,0,2,3])
for(const [tier,mobile] of [[0,true],[3,true],[0,false],[3,false]]){
  const scene=new T.Scene(),frame=waterFrame(scene,tier,mobile)
  const river=riverMaterial(scene,true),lake=reservoirSurface(land,1,-30,frame,'nan')
  const {bed,hydro,waterTime,hasMirror,waterNoise,reflection}=lake.material.uniforms
  assert.equal(frame.fine,!mobile&&tier>=2)
  assert.equal(!!frame.bankCanopy,frame.fine)
  const buckets=Array.from({length:7},()=>[])
  buckets[0].push([330,-26,-5560,6,0,new T.Color(0x789966)])
  buckets[1].push([280,86,-5520,9,0,new T.Color(0x446320)])
  frame.bankCanopy?.([{x:328,z:-5500,buckets}])
  assert(!frame.bankCanopy)
  const s={uniforms:{},vertexShader:'',fragmentShader:''}
  river.onBeforeCompile(s)
  assert.equal(s.uniforms.hydro,hydro)
  assert.equal(s.uniforms.waterTime,waterTime)
  assert.equal(s.uniforms.waterNoise.value.source,waterNoise.value.source)
  const {data,width:w,height:h}=bed.value.image
  assert.equal(w,mobile||!tier?256:512)
  const mid=w*h/2
  assert.equal(data[mid],0)
  assert(Math.abs(data[mid+w/2]-133)<2)
  assert.equal(data[mid+w-1],255)
  for(let x=1;x<w;x++)assert(data[mid+x]>=data[mid+x-1])

  let calls=0,target='main'
  let mirror
  const gl={getRenderTarget:()=>target,setRenderTarget:v=>target=v,render:s=>{mirror=s;calls++}}
  const cam=new T.PerspectiveCamera(),car={stage:{course:{key:'nan'}},m:100,settings:{camera:0}}
  lake.draw(gl,cam,car,0,0)
  assert.equal(calls,0)
  assert.equal(hasMirror.value,false)
  assert.equal(reflection.value,null)
  lake.draw(gl,cam,car,1,3)
  assert.equal(mirror.children.length,frame.fine?2:1)
  let released=false
  if(frame.fine){
    const geom=mirror.children[1].geometry
    assert.equal(geom.attributes.position.count,8)
    geom.addEventListener('dispose',()=>released=true)
  }
  assert.equal(target,'main')
  assert.equal(reflection.value.image.width,mobile?288:960)
  const first=reflection.value
  lake.draw(gl,cam,car,1.04,3)
  assert.equal(calls,mobile?1:2)
  lake.draw(gl,cam,car,1.04,3,1)
  assert.notEqual(reflection.value,first)
  lake.draw(gl,cam,car,1.05,0)
  assert.equal(hasMirror.value,false)
  let freed=0
  for(const tex of [waterNoise.value,bed.value,s.uniforms.waterNoise.value])
    tex.addEventListener('dispose',()=>freed++)
  lake.material.dispose()
  assert.equal(released,frame.fine)
  river.dispose()
  assert.equal(freed,3)
}
// Use the actual water footprint in either racing direction. A fast turn
// must refresh the mirror without waiting for the low-rate timer.
{
  const lake=reservoirSurface(land,1,-30,waterFrame(new T.Scene(),2,false),'nan')
  const water=new T.BufferGeometry()
  water.setAttribute('position',new T.Float32BufferAttribute([-12,-30,-105,12,-30,-105,0,-30,-85],3))
  lake.register(water)
  const cam=new T.PerspectiveCamera(60,1,.1,8300)
  const car={m:3800,stage:{course:{key:'nan'}},settings:{camera:0}}
  let calls=0
  const gl={getRenderTarget(){},setRenderTarget(){},render(){calls++}}
  lake.draw(gl,cam,car,1,2)
  assert.equal(calls,1)
  cam.rotation.y=.13
  lake.draw(gl,cam,car,1.01,2)
  assert.equal(calls,2)
  cam.rotation.y=Math.PI
  lake.draw(gl,cam,car,2,2)
  assert.equal(calls,2)
  assert.equal(lake.material.uniforms.hasMirror.value,false)
  cam.rotation.y=0
  cam.position.z=1900
  lake.draw(gl,cam,car,3,2)
  assert.equal(calls,2)
  cam.position.z=600
  lake.material.uniforms.hydro.value.w=1
  lake.draw(gl,cam,car,4,3)
  lake.draw(gl,cam,car,4.05,3)
  assert.equal(calls,3)
  cam.position.z-=9
  lake.draw(gl,cam,car,4.06,3)
  assert.equal(calls,4)
  lake.material.uniforms.hydro.value.w=0
  lake.draw(gl,cam,car,4.11,3)
  assert.equal(calls,5)
  lake.material.dispose()
  water.dispose()
}
// At the curved approach both sides of the abutment are north of the
// old fixed-Z threshold. The correct mirror plane follows the oblique crest.
{
  const frame=waterFrame(new T.Scene(),1,true)
  const lake=reservoirSurface(land,1,-40.65,frame,'xiane')
  const gl={getRenderTarget(){},setRenderTarget(){},render(){}}
  const cam=new T.PerspectiveCamera()
  const car={stage:{course:{key:'xiane'}},x:-880,z:1328,m:710,settings:{camera:0}}
  lake.draw(gl,cam,car,0,1)
  assert.equal(lake.material.uniforms.level.value,-78.6)
  car.z=1320
  lake.draw(gl,cam,car,.01,1)
  assert.equal(lake.material.uniforms.level.value,-40.65)
  lake.material.dispose()
}
// Match the curved concrete shoulder, including the intermediate samples
// used by the driving mesh, rather than just the ends of the two-metre slabs.
{
  const {at,stages,activate,offset,widthAt,Batch,crestAccess,roadSteps}=bundle.exports
  activate(stages.find(s=>s.course.key==='xiane').course)
  const space=bundle.exports.clearings(),b=new Batch()
  crestAccess(space,{x:-960,y:-28.3,z:1336,c:Math.cos(.149),s:-Math.sin(.149),bank:0},b)
  const vertices=new Set()
  for(let j=0;j<b.pos.length;j+=3)vertices.add(b.pos.slice(j,j+3).map(Math.fround).join())
  for(let m=710;m<724;m+=2){
    assert(space.gates.has(m))
    assert(space.closedAprons.has(m))
    const count=roadSteps(at(m),at(m+2),widthAt(m))
    for(let i=0;i<=count;i++){
      const t=m+2*i/count
      assert(vertices.has(offset(at(t),-widthAt(t)-.83,-.06).map(Math.fround).join()))
    }
  }
}
console.log('Water depth, dam shoulder, mobile budget, split-screen mirrors and resource lifetime OK')
