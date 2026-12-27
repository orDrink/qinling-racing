import {build} from 'esbuild'
import assert from 'node:assert/strict'
import * as T from 'three'

const {outputFiles}=await build({entryPoints:['src/mobile.js'],bundle:true,format:'cjs',write:false})
const mod={exports:{}}
new Function('module',outputFiles[0].text)(mod)
const {woodlandBudget,visibleRelief}=mod.exports

// Overlapping crowns on a hillside can share a footprint but belong to
// different terraces. Planted rows and bamboo must keep their spacing.
const plants=[[1,0,1,8],[1.2,0,1,9],[1,6,1,8],[2,0,14,7]]
const fresh=()=>Array.from({length:7},()=>plants.slice())
const profile=Object.freeze({tier:0,radius:475,detail:62})
const forest=()=>{
  const buckets=fresh()
  const trimmed=woodlandBudget(new Map([[1,{buckets}]]),profile,true)
  assert(trimmed.radius<profile.radius&&trimmed.detail<profile.detail)
  assert(Number.isInteger(trimmed.radius)&&Number.isInteger(trimmed.detail))
  for(const k of [0,1,2,4])assert.deepEqual(buckets[k],plants.slice(1))
  for(const k of [3,5,6])assert.deepEqual(buckets[k],plants)
  return buckets
}
assert.deepEqual(forest(),forest())

// Hold both cameras still while switching weather. Keep the sky-facing
// terrain even at the edge of the fog, and the off-centre overlay at
// x=3000, z=-3000 whose radial distance exceeds the fog depth.
const geometry=()=>{
  const g=new T.BufferGeometry(),xyz=[]
  for(const [x,z] of [[0,-120],[0,-1800],[3000,-3000],[0,-5600]]){
    xyz.push(x,0,z,x+2,0,z,x,2,z)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setIndex(Array.from({length:xyz.length/3},(_,i)=>i))
  return g
}
const cam=new T.PerspectiveCamera(56,2.4,.45,8300)
const fog=new T.FogExp2(0xffffff,.00055),ground=geometry(),overlay=geometry()
const terrain=visibleRelief(ground),fields=visibleRelief(overlay,64,Infinity,fog)
for(const [density,count] of [[.00055,9],[.0025,3],[.0007,9],[.0011,6],[0,12]]){
  fog.density=density
  for(const rear of [false,true]){
    fields(cam,rear)
    terrain(cam,rear)
    assert.equal(ground.drawRange.count,12)
    const {start}=overlay.drawRange
    assert.equal(start,rear?12:0)
    assert.equal(overlay.drawRange.count,count)
    assert.deepEqual(overlay.index.array.slice(start,start+count),ground.index.array.slice(start,start+count))
  }
}
console.log('Mobile scenery OK: stable vegetation, terrain silhouettes and per-camera weather changes')
