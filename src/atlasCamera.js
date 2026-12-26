import * as T from 'three'

// World units are kilometres. Keep a fixed focal length through the orbit.
// The route canvas, landmark picking and WebGL share this camera and pivot.
export function atlasCamera(){
  const aerial=new T.PerspectiveCamera(),plan=new T.OrthographicCamera()
  const point=new T.Vector3(),matrix=new T.Matrix4()
  let camera,w,h,lift,scale,sn,cs,up,out,distance,level,zoom
  function update(width,height,x,z,magnification,pitch,bearing){
    w=width;h=height;zoom=magnification
    sn=Math.sin(bearing);cs=Math.cos(bearing);up=Math.cos(pitch);out=Math.sin(pitch)
    lift=pitch?3.35:0
    level=lift*1.04
    distance=322/zoom
    scale=zoom*Math.min(w/244,(h-(h<500?68:100))/(pitch?139:165))
    camera=pitch?aerial:plan
    if(pitch){
      camera.fov=T.MathUtils.radToDeg(2*Math.atan(.5*h/(scale*distance)))
      camera.aspect=w/h
    }else{
      camera.left=-(camera.right=w/(2*scale))
      camera.bottom=-(camera.top=h/(2*scale))
    }
    camera.near=.5;camera.far=680
    camera.position.set(x+sn*distance*out,level+distance*up,z+cs*distance*out)
    camera.up.set(-sn*up,out,-cs*up)
    camera.lookAt(x,level,z)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    return {camera,scale,lift}
  }
  function view(x,y,z){
    point.set(x,y*lift,z).applyMatrix4(matrix)
    if(point.z>1||point.z< -1)return [-10000,-10000]
    return [(1+point.x)*w*.5,(1-point.y)*h*.5]
  }
  // Intersect the screen ray with a horizontal plane through the focus.
  // Reproject after each pointer event, including coalesced pinch gestures.
  function delta(px,py,magnification){
    const u=(px-w*.5)/scale,v=(py-h*.5)/scale
    const factor=zoom/magnification/Math.max(.17,up+v*out/distance)
    return [(u*up*cs+v*sn)*factor,(v*cs-u*up*sn)*factor]
  }
  function pixels([x,y,z]){
    const e=matrix.elements
    return lift?scale*distance/(e[3]*x+e[7]*y*lift+e[11]*z+e[15]):scale
  }
  return {update,view,delta,pixels}
}
