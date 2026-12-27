import * as T from 'three'

// Keep vertex positions and normals shared. Once the parcel anchors have been
// resolved, stream just the visible blocks of the original triangle index.
// The padding covers camera motion between tests, including fast steering.
export function visibleRelief(geometry,size=128,fade=Infinity){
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
    // The terrain archive preserves source face numbers for field anchors.
    // A repeated vertex marks a face replaced by the local street cut.
    if(a===b||a===d||b===d){which[j/3]=0xffffffff;continue}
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
    if(which[j/3]===0xffffffff)continue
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
    padDepth(frustum,cam)
    let n=base,lo=src.length,hi=0
    const previous=offsets[id]
    for(let j=0;j<list.length;j++){
      const cell=list[j]
      if(!frustum.intersectsBox(cell.box)||fade!==Infinity&&outside(cell.box,cam.position,fade)){
        previous[j]=-1
        continue
      }
      if(previous[j]!==n){
        previous[j]=n
        src.set(cell.ids,n)
        lo=Math.min(lo,n);hi=n+cell.count
      }
      n+=cell.count
    }
    counts[id]=n-base
    geometry.setDrawRange(base,counts[id])
    upload(index,lo,hi)
  }
}

function padDepth(frustum,cam){
  const e=cam.projectionMatrix.elements
  frustum.planes[4].constant+=cam.far*.04*Math.hypot((1+Math.abs(e[8]))/e[0],(1+Math.abs(e[9]))/e[5])
}

function upload(index,lo,hi){
  if(hi<=lo)return
  // A culled mesh may still have an upload pending from a previous frame.
  for(const r of index.updateRanges){
    lo=Math.min(lo,r.start);hi=Math.max(hi,r.start+r.count)
  }
  index.clearUpdateRanges();index.addUpdateRange(lo,hi-lo);index.needsUpdate=true
}

function outside({min,max},{x,z},distance){
  const dx=Math.max(min.x-x,0,x-max.x),dz=Math.max(min.z-z,0,z-max.z)
  return dx*dx+dz*dz>distance*distance
}

// Street batches contain entire side roads, multiple bridge decks and
// street furniture in a single draw. Preserve the original surface order
// and attributes. Cull contiguous runs of quads, not individual triangles.
function streetIndex(mesh){
  const g=mesh.geometry,src=g.index.array,pos=g.attributes.position.array
  const dst=new src.constructor(src.length*2),index=new T.BufferAttribute(dst,1)
  const ranges=[]
  for(let i=0;i<src.length;){
    const start=i,box=new T.Box3(),{min,max}=box
    while(i<src.length&&i-start<288){
      // Batch stores each quad as two triangles (a,b,c,a,c,d).
      // Include the entire deck width when a long span crosses a cell.
      for(let j=0;j<4;j++){
        const k=src[i+(j===3?5:j)]*3,x=pos[k],y=pos[k+1],z=pos[k+2]
        min.x=Math.min(min.x,x);min.y=Math.min(min.y,y);min.z=Math.min(min.z,z)
        max.x=Math.max(max.x,x);max.y=Math.max(max.y,y);max.z=Math.max(max.z,z)
      }
      i+=6
      if(max.x-min.x>34||max.z-min.z>34)break
    }
    ranges.push({box:box.expandByScalar(9),ids:src.subarray(start,i),at:[-1,-1]})
  }
  g.setIndex(index.setUsage(T.DynamicDrawUsage))
  const epochs=[-1,-1],counts=[0,0]
  return ({eye,stamp,frustum,position,shadow})=>{
    const base=eye*src.length
    if(epochs[eye]===stamp){g.setDrawRange(base,counts[eye]);return counts[eye]>0}
    epochs[eye]=stamp
    const end=mesh.material.userData.fadeEnd,keep=mesh.castShadow&&shadow
    let n=base,lo=dst.length,hi=0
    for(const r of ranges){
      if((!frustum.intersectsBox(r.box)||end&&outside(r.box,position,end))&&
         !(keep&&!outside(r.box,position,132))){
        r.at[eye]=-1
        continue
      }
      if(r.at[eye]!==n){
        dst.set(r.ids,n);r.at[eye]=n
        lo=Math.min(lo,n);hi=n+r.ids.length
      }
      n+=r.ids.length
    }
    counts[eye]=n-base
    g.setDrawRange(base,counts[eye])
    upload(index,lo,hi)
    return counts[eye]>0
  }
}

// The two camera histories are independent. Only the front view renders
// shadows, so keep nearby casters just outside the view in that pass.
export function mobileStreets(scene,space){
  const layers=new Set(['Avenue streets','Avenue details','Avenue paving','Danjiang water',
    'Traffic signal posts','Traffic signals','Shangyang buildings','Shangyang shops','Shangzhou district'])
  const city=[],cameras=[0,1].map(eye=>({eye,stamp:0,window:viewWindow(5),position:new T.Vector3()}))
  for(const mesh of scene.children){
    const closure=mesh===space.closures||mesh.name==='G4015 race closure'
    if(!layers.has(mesh.name)&&!closure)continue
    const g=mesh.geometry
    if(!g.boundingBox)g.computeBoundingBox()
    city.push({mesh,closure,box:g.boundingBox.clone().expandByScalar(9),
      update:g.index.count>=1600?streetIndex(mesh):null})
  }
  const sections=new WeakMap()
  let view
  return {
    prepare(group){
      const draw=[]
      for(const mesh of group.children)if(mesh.isMesh&&mesh.geometry.index.count>=1600)draw.push({mesh,update:streetIndex(mesh)})
      sections.set(group,draw)
    },
    begin(cam,rear,shadows){
      view=cameras[+rear]
      const frustum=view.window(cam),shadow=shadows&&!rear
      if(frustum||shadow!==view.shadow)view.stamp++
      if(frustum){
        padDepth(frustum,cam)
        view.frustum=frustum;view.position.copy(cam.position)
      }
      view.shadow=shadow
      for(const {mesh,box,closure,update} of city){
        // Traffic rules own the on/off state of closure cones. Only
        // limit the submitted indices, even while traffic hides them.
        if(closure){update?.(view);continue}
        const end=mesh.material.userData.fadeEnd
        const keep=shadow&&mesh.castShadow&&!outside(box,view.position,132)
        mesh.visible=keep||((!end||!outside(box,view.position,end))&&view.frustum.intersectsBox(box))
        if(mesh.visible&&update)mesh.visible=update(view)
      }
    },
    draw(group){for(const item of sections.get(group))item.mesh.visible=item.update(view)}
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
