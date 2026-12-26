import * as T from 'three'

// Keep vertex positions and normals shared. Once the parcel anchors have been
// resolved, stream just the visible blocks of the original triangle index.
// The padding covers camera motion between tests, including fast steering.
export function visibleRelief(geometry,size=128){
  // The archive is reused when changing seasons. Keep its triangle IDs immutable.
  const input=geometry.index.array,src=new input.constructor(input.length*2)
  const index=new T.BufferAttribute(src,1),pos=geometry.attributes.position.array
  geometry.setIndex(index)
  const cells=new Map()
  for(let j=0;j<input.length;j+=3){
    const a=input[j]*3,k=Math.floor(pos[a]/size)+Math.floor(pos[a+2]/size)*4096
    let c=cells.get(k)
    if(!c){c={lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity],ids:[]};cells.set(k,c)}
    for(let v=j;v<j+3;v++){
      const i=input[v]*3;c.ids.push(input[v])
      for(let l=0;l<3;l++){
        const x=pos[i+l]
        if(x<c.lo[l])c.lo[l]=x
        if(x>c.hi[l])c.hi[l]=x
      }
    }
  }
  const list=[...cells.values()]
  for(const c of list){
    c.box=new T.Box3(new T.Vector3(...c.lo),new T.Vector3(...c.hi)).expandByScalar(18)
    c.ids=new src.constructor(c.ids)
  }
  // Two packed regions of one GPU buffer keep the rear and forward views
  // resident. Each view owns its culling history and upload range.
  const half=input.length
  const views=[list,list.map(c=>({box:c.box,ids:c.ids}))]
  const update=[viewWindow(8),viewWindow(8)],counts=[0,0]
  index.setUsage(T.DynamicDrawUsage)
  return (cam,rear=false)=>{
    const id=rear?1:0,base=id*half
    geometry.setDrawRange(base,counts[id])
    const frustum=update[id](cam)
    if(!frustum)return
    let changed=false
    for(const c of views[id]){
      const inside=frustum.intersectsBox(c.box)
      if(c.visible!==inside){c.visible=inside;changed=true}
    }
    if(!changed)return
    // Keep the packed order stable. A turn often changes just the far
    // edge of the view, leaving most of the index in place.
    let n=base,lo=src.length,hi=0
    for(const c of views[id]){
      if(!c.visible){c.offset=-1;continue}
      if(c.offset!==n){
        c.offset=n
        src.set(c.ids,n)
        lo=Math.min(lo,n);hi=n+c.ids.length
      }
      n+=c.ids.length
    }
    counts[id]=n-base
    geometry.setDrawRange(base,counts[id])
    if(hi>lo){
      // A culled mesh may still have an upload pending from a previous frame.
      for(const r of index.updateRanges){
        lo=Math.min(lo,r.start);hi=Math.max(hi,r.start+r.count)
      }
      index.clearUpdateRanges();index.addUpdateRange(lo,hi-lo);index.needsUpdate=true
    }
  }
}

// Hysteresis for small camera movements. Widen all four planes around the
// optical axis, including the off-centre projection of the showroom camera.
export function viewWindow(step){
  const frustum=new T.Frustum(),mat=new T.Matrix4(),proj=new T.Matrix4()
  const last=new T.Vector3(Infinity,0,0),angle=new T.Quaternion()
  let fov=0,aspect=0,shiftX,shiftY
  return cam=>{
    const e=cam.projectionMatrix.elements
    if(last.distanceToSquared(cam.position)<step*step&&Math.abs(cam.quaternion.dot(angle))>.99985&&
       Math.abs(cam.fov-fov)<1.5&&cam.aspect===aspect&&shiftX===e[8]&&shiftY===e[9])return
    last.copy(cam.position);angle.copy(cam.quaternion);fov=cam.fov;aspect=cam.aspect
    shiftX=e[8];shiftY=e[9]
    cam.updateMatrixWorld()
    proj.copy(cam.projectionMatrix)
    // Reserve at least four degrees on narrow portrait displays too.
    const x=1+.08*Math.max(1,e[0]),y=1+.08*Math.max(1,e[5])
    proj.elements[0]/=x;proj.elements[8]/=x
    proj.elements[5]/=y;proj.elements[9]/=y
    return frustum.setFromProjectionMatrix(mat.multiplyMatrices(proj,cam.matrixWorldInverse))
  }
}
