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
// The reflection projects the uphill triangles below the water plane.
// Check both seats and a change of water level with a stationary camera.
{
  const mirror=new T.BufferGeometry(),level={value:0},eye=new T.PerspectiveCamera(40,1,.1,2000)
  mirror.setAttribute('position',new T.Float32BufferAttribute([
    0,130,-140, 2,130,-140, 0,132,-140,
    0,0,-220, 2,0,-220, 0,2,-220
  ],3))
  mirror.setIndex([0,1,2,3,4,5])
  const show=visibleRelief(mirror,60,Infinity,null,false,level)
  const drawn=()=>Array.from(mirror.index.array.slice(mirror.drawRange.start,mirror.drawRange.start+mirror.drawRange.count))
  eye.position.y=-130
  show(eye)
  assert.deepEqual(drawn(),[0,1,2])
  eye.position.y=0
  show(eye,false,1)
  assert.deepEqual(drawn(),[3,4,5])
  level.value=65
  show(eye,false,1)
  assert.deepEqual(drawn(),[0,1,2])
  level.value=0
  eye.position.y=-130
  show(eye)
  assert.deepEqual(drawn(),[0,1,2])
  mirror.dispose()
}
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
// Two wide split views overlap in the same half-buffer. Neither seat can
// keep using its old offsets, even when its own camera is stationary.
const second=cam.clone()
second.position.z=-300
for(const rear of [true,false])for(const seat of [0,1,0,1,0]){
  terrain(seat?second:cam,rear,seat)
  const {start,count}=ground.drawRange
  const expected=Array.from({length:seat?9:12},(_,i)=>i+seat*3)
  assert.deepEqual([...ground.index.array.slice(start,start+count)],expected)
}
// Revisit a block at the same buffer offset. The distant index must keep
// the full perimeter, leave the archive untouched and not leak to mirror.
const grid=new T.PlaneGeometry(32,32,16,16).rotateX(-Math.PI/2).translate(24,0,-1100)
const archive=grid.index.array,original=archive.slice(),size=archive.length
const stream=visibleRelief(grid,92,Infinity,null,true)
const edges=new Set()
for(let k=0;k<289;k++)if(k<17||k>=272||k%17===0||k%17===16)edges.add(k)
for(const [z,rear] of [[0,false],[-940,true],[-940,false],[0,true],[0,false]]){
  cam.position.set(24,14,z)
  cam.lookAt(24,0,-1100)
  cam.updateMatrixWorld()
  stream(cam,rear)
  const {start,count}=grid.drawRange
  const active=grid.index.array.slice(start,start+count)
  if(z===0)assert.ok(count<size*.92)
  else assert.equal(count,size)
  for(const k of edges)assert.ok(active.includes(k))
  assert.deepEqual(archive,original)
}
console.log('Mobile scenery OK: stable vegetation, terrain silhouettes and per-camera weather changes')
