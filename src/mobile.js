import * as T from 'three'

// Keep vertex positions and normals shared. Once the parcel anchors have been
// resolved, stream just the visible blocks of the original triangle index.
// The padding covers camera motion between tests, including fast steering.
export function visibleRelief(geometry){
  // The archive is reused when changing seasons. Keep its triangle IDs immutable.
  const index=geometry.index.clone(),src=index.array,pos=geometry.attributes.position.array
  geometry.setIndex(index)
  const cells=new Map()
  for(let j=0;j<src.length;j+=3){
    const a=src[j]*3,k=Math.floor(pos[a]/280)+Math.floor(pos[a+2]/280)*128
    let c=cells.get(k)
    if(!c){c={lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity],ids:[]};cells.set(k,c)}
    for(let v=j;v<j+3;v++){
      const i=src[v]*3;c.ids.push(src[v])
      for(let l=0;l<3;l++){
        const x=pos[i+l]
        if(x<c.lo[l])c.lo[l]=x
        if(x>c.hi[l])c.hi[l]=x
      }
    }
  }
  const list=[...cells.values()]
  for(const c of list){
    c.box=new T.Box3(new T.Vector3(...c.lo),new T.Vector3(...c.hi)).expandByScalar(38)
    c.ids=new src.constructor(c.ids)
  }
  const frustum=new T.Frustum(),mat=new T.Matrix4(),proj=new T.Matrix4()
  const last=new T.Vector3(Infinity,0,0),angle=new T.Quaternion()
  index.setUsage(T.DynamicDrawUsage)
  let fov=0,aspect=0
  return cam=>{
    if(last.distanceToSquared(cam.position)<144&&Math.abs(cam.quaternion.dot(angle))>.9994&&Math.abs(cam.fov-fov)<2&&cam.aspect===aspect)return
    last.copy(cam.position);angle.copy(cam.quaternion);fov=cam.fov;aspect=cam.aspect
    cam.updateMatrixWorld()
    proj.copy(cam.projectionMatrix)
    proj.elements[0]*=.84;proj.elements[5]*=.8
    frustum.setFromProjectionMatrix(mat.multiplyMatrices(proj,cam.matrixWorldInverse))
    let n=0
    for(const c of list)if(frustum.intersectsBox(c.box)){
      src.set(c.ids,n);n+=c.ids.length
    }
    geometry.setDrawRange(0,n)
    index.clearUpdateRanges();index.addUpdateRange(0,n);index.needsUpdate=true
  }
}
