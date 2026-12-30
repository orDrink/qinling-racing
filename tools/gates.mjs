// Check each real stage's sloping road under the two portals and pennants.
import {build} from 'esbuild'
import assert from 'node:assert/strict'
const js=(await build({stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three'
import {stages,activate,at,widthAt,offset} from './src/track.js'
import {raceGates} from './src/gates.js'
import {roadLimit,reverseLimit} from './src/roadLimits.js'
globalThis.testGates={T,stages,activate,at,widthAt,offset,raceGates,roadLimit,reverseLimit}
`},bundle:true,loader:{'.bin':'binary'},platform:'node',write:false})).outputFiles[0].text
new Function(js)()
const {T,stages,activate,at,widthAt,offset,raceGates}=globalThis.testGates
const ctx=new Proxy({},{get:()=>()=>ctx})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,1,0),.01,3.5)
let count=0
const issues=[]
for(const stage of stages){
  activate(stage.course)
  const scene=new T.Scene(),{group}=raceGates(scene,stage)
  scene.updateMatrixWorld()
  const {roadLimit,reverseLimit}=globalThis.testGates
  const m=stage.from-stage.dir*reverseLimit
  const shared=stage.course.key==='xiane'&&stage.from===stage.course.length-24
  for(const side of [-1,1]){
    ray.ray.origin.set(...offset(at(m),side*(roadLimit(stage,m,side)-.28),.09))
    assert.equal(ray.intersectObjects(group.children[0].children,false).length>0,!shared,'Grid drum '+stage.id)
    ray.ray.origin.set(...offset(at(m),side*.92,.09))
    assert.equal(ray.intersectObjects(group.children[0].children,false).length,0,'Blocked start '+stage.id)
  }
  for(const mesh of group.children.flatMap(o=>o.children))
    assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite))
  for(const start of [true,false]){
    const meshes=group.children[start?0:1].children
    for(let j=0;j<=144;j++){
      const m=start?stage.from+stage.dir*(j*.25-2):stage.to-stage.dir*(j*.25-2)
      for(const u of [-1,-.5,0,.5,1]){
        ray.ray.origin.set(...offset(at(m),u*(widthAt(m)-.05),.095))
        count++
        if(ray.intersectObjects(meshes,false).length)issues.push([stage.id,m,u])
      }
    }
  }
}
console.log(stages.length,'directions,',count,'clearance probes,',issues.length,'flags')
assert.equal(issues.length,0,JSON.stringify(issues.slice(0,7)))
