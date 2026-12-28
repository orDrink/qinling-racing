// Run without WebGL. Exercise the actual stream callbacks against Three's
// directional shadow camera, including large movements between repacks.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import * as T from 'three'

const {outputFiles}=await build({entryPoints:['src/forest.js'],bundle:true,format:'cjs',write:false})
const mod={exports:{}}
new Function('module',outputFiles[0].text)(mod)
const {visibleForest}=mod.exports
const scene=new T.Scene(),sun=new T.DirectionalLight(),lamp=new T.PointLight(0xffffff,1,24)
const cam=new T.PerspectiveCamera(60,16/9,.23,8400)
const size=108,cells=new Map(),material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
scene.fog=new T.FogExp2(0xb4cad4,.0006)
scene.add(sun,sun.target,lamp)
sun.position.set(-62,76,32)
Object.assign(sun.shadow.camera,{left:-39,right:39,top:39,bottom:-39,near:.1,far:158})
sun.shadow.camera.updateProjectionMatrix()
function aim(offset){
  sun.target.position.set(offset,0,0)
  sun.position.set(-62+offset,76,32)
  sun.updateMatrixWorld()
  sun.target.updateMatrixWorld()
  sun.shadow.updateMatrices(sun)
}
for(let z=-1100;z<=64;z+=8)for(let x=-120;x<=120;x+=8){
  const i=Math.floor(x/size),j=Math.floor(z/size),key=i+j*1000
  if(!cells.has(key))cells.set(key,{x:(i+.5)*size,z:(j+.5)*size,buckets:[[],[]]})
  cells.get(key).buckets[(x/8)&1].push([x,7*Math.sin(z*.01),z,12,x+z,new T.Color(0x516e32)])
}
const update=visibleForest(scene,cells,size,[null,null],material,false,
  {tier:3,detail:173,radius:1120},1,()=>new T.Texture(),true)
const matrix=new T.Matrix4(),sphere=new T.Sphere()
function draw(offset=0,seat=null){
  aim(0)
  update(cam,seat)
  aim(offset)
  let casters=0,near=0,far=0
  scene.traverseVisible(o=>{
    if(!o.isInstancedMesh)return
    const n=o.count
    if(o.castShadow){
      near+=n
      o.onBeforeShadow(null,o,cam,sun.shadow.camera)
      casters+=o.count
      for(let i=o.count;i<n;i++){
        o.getMatrixAt(i,matrix)
        sphere.copy(o.geometry.boundingSphere).applyMatrix4(matrix)
        assert(!sun.shadow.getFrustum().intersectsSphere(sphere),'missing potential caster')
      }
      o.onAfterShadow(null,o,cam,sun.shadow.camera)
      assert.equal(o.count,n)
    }else if(o.material.userData.distantCrown){
      far+=n
      const shader={...T.ShaderLib.lambert,uniforms:{}}
      o.material.onBeforeCompile(shader)
      assert.match(shader.vertexShader,/#undef USE_SHADOWMAP/)
      assert.match(shader.fragmentShader,/dot\(vViewPosition,vViewPosition\)<treeReachSq/)
      assert.equal(shader.uniforms.treeReachSq.value,lamp.visible?(lamp.position.distanceTo(cam.position)+24)**2:0)
    }
  })
  return {casters,near,far}
}
const initial=draw()
assert(initial.casters>0&&initial.casters<initial.near)
assert.equal(draw(4).casters,initial.casters)
assert.equal(draw(90).casters,initial.near)
scene.fog.density=.0035
lamp.position.set(0,0,-32)
const rain=draw()
assert(rain.far>0&&rain.far<initial.far)
assert.equal(rain.near,initial.near)
lamp.visible=false
scene.fog.density=.0006
assert(draw(0,2).far<initial.far)
assert.deepEqual(draw(),initial)
console.log('Forest casters, camera changes, lamp reach and fog OK',initial,rain)
