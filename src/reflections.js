import * as T from 'three'
import {tunnels,tunnelDepth} from './tunnels.js'

// The portable verge pass and full environment pass must agree on the bank.
export function roadMirror(camera,vp,surface){
  const normal=new T.Vector3()
  const plane=new T.Plane(),clip=new T.Vector4(),q=new T.Vector4()
  const point=new T.Vector3(),dir=new T.Vector3(),position=new T.Vector3()
  return (cam,road,forward)=>{
    // Local tangent plane includes both grade and camber. Use the oblique
    // near plane to exclude the ground beneath the car, even on banked turns.
    normal.set(-road.grade*road.s-road.bank*road.c,1,road.grade*road.c-road.bank*road.s).normalize()
    point.set(road.x,road.y+.025,road.z)
    plane.setFromNormalAndCoplanarPoint(normal,point)
    const height=plane.distanceToPoint(cam.position)
    if(height<.14||height>18)return false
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
    if(clip.dot(q)<.1)return false
    clip.multiplyScalar(2/clip.dot(q))
    p[2]=clip.x;p[6]=clip.y;p[10]=clip.z+1;p[14]=clip.w
    camera.projectionMatrixInverse.copy(proj).invert()
    vp.multiplyMatrices(proj,camera.matrixWorldInverse)
    return true
  }
}

// Alternate one horizontal cube face with the wet road's planar capture.
// Reproject the last valid capture in world space between updates.
// No frame history or render target is needed in mirrors, on phones or in
// split screen. The physical water surface has a separate plane and budget.
export function reflectedView(scene,tier){
  const camera=new T.PerspectiveCamera(),vp=new T.Matrix4()
  const eye=new T.Vector3(),oldDir=new T.Vector3(),forward=new T.Vector3()
  const surface=new T.Vector4(),mirror=roadMirror(camera,vp,surface)
  const uniforms={
    streetImage:{value:null},streetVP:{value:vp},streetPlane:{value:surface},streetAmount:{value:0},
    districtMap:{value:null},districtMix:{value:0},districtOrigin:{value:new T.Vector3()}
  }
  let target,crown,foliage,last=-10,previous,refreshes=0
  let cube,rig,cycle=0,faces=0,lastFace=-10,owner
  const order=[0,4,1,5],origin=uniforms.districtOrigin.value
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
  function capture(gl,buffer,view,face=0){
    if(!crown){
      crown=new T.OctahedronGeometry(1).scale(.34,.49,.32).translate(0,.62,0)
      foliage=new T.MeshLambertMaterial({color:0xd6dccc})
    }
    const shadow=gl.shadowMap.autoUpdate,old=gl.getRenderTarget()
    const oldFace=gl.getActiveCubeFace(),oldMip=gl.getActiveMipmapLevel()
    // Glass and parked cars also use the environment. Never bind a texture
    // while drawing into it, even when its current blend factor is zero.
    uniforms.districtMap.value=uniforms.streetImage.value=null
    try{
      scene.traverseVisible(filter)
      gl.shadowMap.autoUpdate=false
      gl.setRenderTarget(buffer,face)
      gl.render(scene,view)
    }finally{
      gl.setRenderTarget(old,oldFace,oldMip)
      gl.shadowMap.autoUpdate=shadow
      for(const o of hidden)o.visible=true
      for(let i=0;i<trees.length;i+=3){
        trees[i].geometry=trees[i+1];trees[i].material=trees[i+2]
      }
      hidden.length=trees.length=0
      uniforms.streetImage.value=target?.texture??null
      uniforms.districtMap.value=cube?.texture??null
    }
  }
  function around(gl,a,t){
    if(!cube){
      cube=new T.WebGLCubeRenderTarget(tier===3?160:96)
      rig=new T.CubeCamera(.48,1300,cube)
      rig.coordinateSystem=gl.coordinateSystem
      rig.updateCoordinateSystem()
    }
    rig.position.set(a.x,a.road.y+1.36+a.road.bank*a.offset,a.z)
    rig.updateMatrixWorld()
    const face=order[cycle%4]
    capture(gl,cube,rig.children[face],face)
    origin.lerp(rig.position,cycle ? .4 : 1)
    cycle++;faces++;lastFace=t
  }
  function draw(gl,cam,a,t,enabled){
    const rain=a.weather?.rain||0,road=a.road
    uniforms.streetAmount.value=uniforms.districtMix.value=0
    if(!enabled||a.other||a.flight)return
    const damp=rain>.035&&!a.stage.course.loose
    if(tunnelDepth(tunnels(a.stage.course),a.m)>50)return
    const exterior=a.settings.camera!==2&&a.settings.camera!==3
    if(owner!==a||t-lastFace>1.1||(origin.x-a.x)**2+(origin.z-a.z)**2>55**2){
      cycle=0;lastFace=-10;owner=a
    }
    const due=exterior&&t-lastFace>1/(tier===3?24:15)
    if(exterior)uniforms.districtMix.value=Math.min(1,Math.max(0,cycle-3)*.5)
    if(!damp){
      if(due)around(gl,a,t)
      return
    }
    cam.updateMatrixWorld()
    cam.getWorldDirection(forward)
    const interval=1/(tier===3?36:24)
    // At 30 Hz the Ultra planar budget could consume every frame. Let
    // one side refresh borrow a frame when the reprojection is still valid.
    const overdue=due&&t-lastFace>.15&&last>lastFace&&t-last<.062
    if(previous===a&&(t-last<interval||overdue)&&
        cam.position.distanceToSquared(eye)<5&&forward.dot(oldDir)>.996){
      if(due)around(gl,a,t)
      uniforms.streetAmount.value=1
      return
    }
    if(!mirror(cam,road,forward))return
    if(!target){
      const w=tier===3?640:448
      target=new T.WebGLRenderTarget(w,w*9/16)
    }
    capture(gl,target,camera)
    uniforms.streetAmount.value=1
    oldDir.copy(forward);eye.copy(cam.position)
    previous=a;last=t;refreshes++
  }
  function dispose(){
    target?.dispose();cube?.dispose();crown?.dispose();foliage?.dispose()
    uniforms.streetImage.value=uniforms.districtMap.value=null
  }
  return {draw,uniforms,dispose,get refreshes(){return refreshes},get faces(){return faces}}
}

// Upward and downward rays blend back to the procedural sky and ground
// before they could sample either of the two unused vertical faces.
export const surroundingGLSL=`
  uniform samplerCube districtMap;
  uniform float districtMix;
  uniform vec3 districtOrigin;
  vec3 surround(vec3 base,vec3 eye,vec3 ray,float weight){
    if(districtMix<=0.||weight<=0.)return base;
    vec3 dir=ray+clamp((eye-districtOrigin)/30.,vec3(-.33),vec3(.33));
    float horizon=max(abs(dir.x),abs(dir.z));
    float side=1.-smoothstep(.63,.97,abs(dir.y)/max(.01,horizon));
    vec3 image=textureCube(districtMap,dir).rgb;
    return mix(base,image,side*weight*districtMix);
  }
`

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
