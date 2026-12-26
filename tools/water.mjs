import assert from 'node:assert/strict'
import {build} from 'esbuild'
import * as T from 'three'

// Use the same bundled modules as the game, including its binary map imports.
const {outputFiles}=await build({
  stdin:{contents:"export * from './src/water.js'; export * from './src/reservoir.js'",resolveDir:process.cwd()},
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
  const gl={getRenderTarget:()=>target,setRenderTarget:v=>target=v,render:()=>calls++}
  const cam=new T.PerspectiveCamera(),car={stage:{course:{key:'nan'}},m:100,settings:{camera:0}}
  lake.draw(gl,cam,car,0,0)
  assert.equal(calls,0)
  assert.equal(hasMirror.value,false)
  assert.equal(reflection.value,null)
  lake.draw(gl,cam,car,1,3)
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
  river.dispose()
  assert.equal(freed,3)
}
console.log('Water depth, mobile budget, split-screen mirrors and texture lifetime OK')
