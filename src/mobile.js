import * as T from 'three'

// Keep vertex positions and normals shared. Once the parcel anchors have been
// resolved, stream just the visible blocks of the original triangle index.
// The padding covers camera motion between tests, including fast steering.
export function visibleRelief(geometry,size=128){
  // The archive is reused when changing seasons. Keep its triangle IDs immutable.
  const input=geometry.index.array,src=new input.constructor(input.length*2)
  const index=new T.BufferAttribute(src,1),pos=geometry.attributes.position.array
  geometry.setIndex(index)
  // Count first and then pack into one typed array. This avoids growing a
  // JS number array and allocating another typed array for each terrain
  // cell. Keep tighter boxes around the dense road and field triangles,
  // while the large DEM triangles retain their original full extents.
  const bins=new Map(),list=[]
  const which=new Uint32Array(input.length/3)
  for(let j=0;j<input.length;j+=3){
    const a=input[j]*3,b=input[j+1]*3,d=input[j+2]*3
    const x=pos[a],z=pos[a+2],u=pos[b],v=pos[b+2],r=pos[d],s=pos[d+2]
    const x0=Math.min(x,u,r),x1=Math.max(x,u,r),z0=Math.min(z,v,s),z1=Math.max(z,v,s)
    const dense=Math.max(x1-x0,z1-z0)<22
    const h=dense?Math.min(54,size):size
    const k=Math.floor((x+u+r)/(h*3))+Math.floor((z+v+s)/(h*3))*4096+(dense?0x10000000:0)
    let cell=bins.get(k)
    if(!cell){
      cell={id:list.length,box:new T.Box3(),count:0,start:0,ids:null}
      list.push(cell);bins.set(k,cell)
    }
    const lo=cell.box.min,hi=cell.box.max
    lo.x=Math.min(lo.x,x0);lo.z=Math.min(lo.z,z0)
    hi.x=Math.max(hi.x,x1);hi.z=Math.max(hi.z,z1)
    lo.y=Math.min(lo.y,pos[a+1],pos[b+1],pos[d+1])
    hi.y=Math.max(hi.y,pos[a+1],pos[b+1],pos[d+1])
    which[j/3]=cell.id;cell.count+=3
  }
  const packed=new input.constructor(input.length)
  let head=0
  for(const cell of list){
    cell.box.expandByScalar(18)
    cell.start=head
    cell.ids=packed.subarray(head,head+cell.count)
    head+=cell.count;cell.count=0
  }
  for(let j=0;j<input.length;j+=3){
    const cell=list[which[j/3]],k=cell.start+cell.count
    packed[k]=input[j];packed[k+1]=input[j+1];packed[k+2]=input[j+2]
    cell.count+=3
  }
  // Front and rear views own disjoint GPU ranges. Each stores just an
  // offset per visible cell, with -1 indicating it was outside the view.
  const half=input.length
  const offsets=[new Int32Array(list.length).fill(-1),new Int32Array(list.length).fill(-1)]
  const update=[viewWindow(8),viewWindow(8)],counts=[0,0]
  index.setUsage(T.DynamicDrawUsage)
  return (cam,rear=false)=>{
    const id=rear?1:0,base=id*half
    geometry.setDrawRange(base,counts[id])
    const frustum=update[id](cam)
    if(!frustum)return
    // Between culls the optical axis may rotate by almost two degrees.
    // The widened side planes alone cannot protect a ridge at a far
    // corner, where that rotation can shift the far plane by hundreds
    // of metres. Keep the swept depth for this cached frustum only.
    const e=cam.projectionMatrix.elements
    frustum.planes[4].constant+=cam.far*.04*Math.hypot((1+Math.abs(e[8]))/e[0],(1+Math.abs(e[9]))/e[5])
    let n=base,lo=src.length,hi=0
    const previous=offsets[id]
    for(let j=0;j<list.length;j++){
      const cell=list[j]
      if(!frustum.intersectsBox(cell.box)){previous[j]=-1;continue}
      if(previous[j]!==n){
        previous[j]=n
        src.set(cell.ids,n)
        lo=Math.min(lo,n);hi=n+cell.count
      }
      n+=cell.count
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
