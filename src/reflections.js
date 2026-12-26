import * as T from 'three'
import {tunnels,tunnelDepth} from './tunnels.js'

// One view of the environment for the car and the wet road. Reproject the
// last valid capture in world coordinates, so it stays fixed between updates.
// No frame history or render target is needed in mirrors, on phones or in
// split screen. The physical water surface has a separate plane and budget.
export function reflectedView(scene,tier){
  const camera=new T.PerspectiveCamera(),vp=new T.Matrix4(),normal=new T.Vector3()
  const plane=new T.Plane(),clip=new T.Vector4(),q=new T.Vector4()
  const point=new T.Vector3(),dir=new T.Vector3(),position=new T.Vector3()
  const eye=new T.Vector3(),oldDir=new T.Vector3(),forward=new T.Vector3()
  const surface=new T.Vector4()
  const uniforms={
    streetImage:{value:null},streetVP:{value:vp},streetPlane:{value:surface},streetAmount:{value:0}
  }
  let target,crown,foliage,last=-10,previous,wet,refreshes=0
  const hidden=[],trees=[]
  function filter(o){
    if(o.userData.skipReflection||o.isLine||o.isSprite||o.material?.userData.asphalt||
      o.isMesh&&o.material?.transparent||o.isInstancedMesh&&!o.userData.canopy){
      hidden.push(o);o.visible=false
    }else if(o.isInstancedMesh){
      // Keep real tree positions, rotation, scale and seasonal colour but
      // spend just eight triangles per crown in the blurred reflection.
      trees.push(o,o.geometry,o.material)
      o.geometry=crown;o.material=foliage
    }
  }
  function draw(gl,cam,a,t,enabled){
    const rain=a.weather?.rain||0,road=a.road
    uniforms.streetAmount.value=0
    if(!enabled||a.other||a.flight||a.stage.course.loose)return
    const damp=rain>.035
    if(tunnelDepth(tunnels(a.stage.course),a.m)>50)return
    if(!damp&&(!a.stage.course.urban&&tier<3||[2,3].includes(a.settings.camera)))return
    cam.updateMatrixWorld()
    cam.getWorldDirection(forward)
    const interval=1/(damp?(tier===3?36:24):a.stage.course.urban?12:9)
    if(previous===a&&damp===wet&&t-last<interval&&
        cam.position.distanceToSquared(eye)<5&&forward.dot(oldDir)>.996){
      uniforms.streetAmount.value=1
      return
    }
    // Local tangent plane includes both grade and camber. Use the oblique
    // near plane to exclude the ground beneath the car, even on banked turns.
    normal.set(-road.grade*road.s-road.bank*road.c,1,road.grade*road.c-road.bank*road.s).normalize()
    point.set(road.x,road.y+.075,road.z)
    plane.setFromNormalAndCoplanarPoint(normal,point)
    const height=plane.distanceToPoint(cam.position)
    if(height<.14||height>18)return
    position.copy(cam.position).addScaledVector(normal,-2*height)
    camera.position.copy(position)
    camera.up.set(0,1,0).applyQuaternion(cam.quaternion).reflect(normal).negate()
    dir.copy(forward).reflect(normal)
    camera.lookAt(point.copy(position).add(dir))
    camera.near=.15;camera.far=1300
    camera.fov=Math.max(74,cam.fov+12)
    camera.aspect=Math.min(2.6,Math.max(1.26,cam.aspect))
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
    surface.set(normal.x,normal.y,normal.z,plane.constant)
    plane.applyMatrix4(camera.matrixWorldInverse)
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant)
    const proj=camera.projectionMatrix,p=proj.elements
    q.set(Math.sign(clip.x)/p[0],Math.sign(clip.y)/p[5],-1,(1+p[10])/p[14])
    if(clip.dot(q)<.1)return
    clip.multiplyScalar(2/clip.dot(q))
    p[2]=clip.x;p[6]=clip.y;p[10]=clip.z+1;p[14]=clip.w
    camera.projectionMatrixInverse.copy(proj).invert()
    vp.multiplyMatrices(proj,camera.matrixWorldInverse)
    if(!target){
      const w=tier===3?640:448
      target=new T.WebGLRenderTarget(w,w*9/16)
      crown=new T.OctahedronGeometry(1).scale(.34,.49,.32).translate(0,.62,0)
      foliage=new T.MeshLambertMaterial({color:0xd6dccc})
    }
    const shadow=gl.shadowMap.autoUpdate,old=gl.getRenderTarget()
    uniforms.streetImage.value=null
    try{
      scene.traverseVisible(filter)
      gl.shadowMap.autoUpdate=false
      gl.setRenderTarget(target)
      gl.render(scene,camera)
    }finally{
      gl.setRenderTarget(old)
      gl.shadowMap.autoUpdate=shadow
      for(const o of hidden)o.visible=true
      for(let i=0;i<trees.length;i+=3){
        trees[i].geometry=trees[i+1];trees[i].material=trees[i+2]
      }
      hidden.length=trees.length=0
    }
    uniforms.streetImage.value=target.texture
    uniforms.streetAmount.value=1
    oldDir.copy(forward);eye.copy(cam.position)
    previous=a;wet=damp;last=t;refreshes++
  }
  function dispose(){
    target?.dispose();crown?.dispose();foliage?.dispose()
    uniforms.streetImage.value=null
  }
  return {draw,uniforms,dispose,get refreshes(){return refreshes}}
}

export const mirrorUniforms=`
  uniform mat4 streetVP;
  uniform vec4 streetPlane;
  uniform float streetAmount;
  uniform sampler2D streetImage;
  float edgeFade(vec2 uv){
    vec2 q=abs(uv-.5);
    return 1.-smoothstep(.39,.495,max(q.x,q.y));
  }
`
