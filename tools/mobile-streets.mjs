import {build} from 'esbuild'
import assert from 'node:assert/strict'
import * as T from 'three'

const {outputFiles}=await build({entryPoints:['src/mobile.js'],bundle:true,format:'cjs',write:false})
const mod={exports:{}}
new Function('module',outputFiles[0].text)(mod)
const {mobileStreets}=mod.exports

// Interleaved straight, inclined and crossing roads in one Batch. A long
// bridge can enter from the side even when its first vertex is off screen.
const scene=new T.Scene(),group=new T.Group(),faces=[]
const vertices=[],indices=[]
for(let m=-980;m<980;m+=2){
  const road=Math.abs(m/2)%3,u=road===0?0:road===1?39:-52
  const w=m%50===0?84:4,y=Math.sin(m/72)*7
  const at=(x,d)=>new T.Vector3(u+x,y+d*.02,m+d)
  const v=[at(-w,0),at(w,0),at(w,2),at(-w,2)]
  const i=vertices.length/3
  for(const p of v)vertices.push(p.x,p.y,p.z)
  indices.push(i,i+1,i+2,i,i+2,i+3)
  faces.push(new T.Box3().setFromPoints(v))
}
function road(parent,name){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setIndex(indices)
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial())
  mesh.name=name
  mesh.material.userData.fadeEnd=380
  mesh.castShadow=true
  parent.add(mesh)
  return mesh
}
const street=road(scene,'Avenue streets'),deck=road(group,'')
const barriers=road(scene,'')
const filter=mobileStreets(scene,{closures:barriers})
filter.prepare(group)
const cam=new T.PerspectiveCamera(48,2,.4,620)
const clip=new T.Frustum(),matrix=new T.Matrix4()
const used=new Uint8Array(faces.length)
let checked=0,submitted=0
for(let frame=0;frame<65;frame++)for(const seat of [0,1])for(const rear of [true,false]){
  const shadow=frame%4===0&&!rear
  cam.aspect=rear?4:frame<30?2.15:1.03
  cam.fov=rear?19:48
  const m=(frame<40?-175:305)+frame*1.6-seat*110
  cam.position.set(14*Math.sin(frame*.1),16,m)
  cam.lookAt(28*Math.sin(frame*.09),6,m+(rear?-60:60))
  cam.updateProjectionMatrix()
  cam.updateMatrixWorld()
  clip.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  barriers.visible=frame%3===0
  filter.begin(cam,rear,shadow,seat)
  filter.draw(group)
  assert.equal(barriers.visible,frame%3===0,'closure ownership changed')
  for(const mesh of [street,deck]){
    const {drawRange,index}=mesh.geometry
    const ids=index.array.subarray(drawRange.start,drawRange.start+drawRange.count)
    assert.equal(ids.length%6,0)
    used.fill(0)
    for(let i=0;i<ids.length;i+=6){
      if(i)assert(ids[i]>ids[i-6],'changed surface order')
      used[ids[i]/4]=1
    }
    for(const [i,box] of faces.entries()){
      const d=box.distanceToPoint(cam.position)
      if(shadow&&d<127||d<380&&clip.intersectsBox(box)){
        assert(mesh.visible&&used[i],`missing face ${i} at frame ${frame} rear=${rear}`)
        checked++
      }
    }
    submitted+=drawRange.count
  }
}
assert(checked>10000)
assert(submitted<indices.length*65*8*.7,'little geometry rejected')
console.log('Street visibility OK',checked,'visible quads across 260 camera changes')
