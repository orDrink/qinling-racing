import * as T from 'three'

// Keep the roadside avenue and planted rows intact. Thin only competing
// crowns and ground clutter sharing a small footprint at a similar height.
// This pass runs once, after all tree positions have been seeded. Camera
// motion, weather and quality changes do not move the retained trees.
export function woodlandBudget(sections,profile,mobile){
  const {detail,radius,tier}=profile
  const sparse=tier===0
  const spacing=mobile?(sparse?6:4.8):[5.4,4.5,3.6,3.1][tier]
  const full=!mobile&&tier===3
  const kinds=full?[0,1]:[0,1,2,4]
  const occupied=new Map()
  for(const {buckets} of sections.values()){
    for(const kind of kinds){
      const list=buckets[kind]
      if(list.length<4)continue
      const trees=kind<2,step=trees?spacing:(kind===2?2.8:2)*(mobile?1:spacing/5.4)
      occupied.clear()
      let n=0
      for(const item of list){
        const [x,y,z,h]=item,key=Math.floor(x/step)+Math.floor(z/step)*16384
        const i=occupied.get(key)
        if(i!=null){
          const old=list[i],high=Math.max(h,old[3])
          const reach=trees?(full?.25:.33)*high:step
          if(Math.abs(old[1]-y)<(trees?high*.29:.74)&&
              (old[0]-x)**2+(old[2]-z)**2<reach*reach){
            if(h>old[3])list[i]=item
            continue
          }
        }
        occupied.set(key,n)
        list[n++]=item
      }
      list.length=n
    }
  }
  // Reuse the existing cross-fade between crown meshes and distant
  // impostors. Shrub and scree distances follow the same fading window.
  // At Ultra retain the complete distant tree line and close shoots. Only
  // transfer the extra branch geometry to the crown cards a little sooner.
  if(!mobile)return {...profile,detail:Math.min(detail,[62,103,124,148][tier]),
    radius:Math.min(radius,[475,692,842,1120][tier])}
  return {...profile,detail:Math.max(44,Math.round(detail*(sparse?.86:.8))),
    radius:Math.round(radius*(sparse?.86:.83))}
}

// Keep vertex positions and normals shared. Once the parcel anchors have been
// resolved, stream just the visible blocks of the original triangle index.
// The padding covers camera motion between tests, including fast steering.
export function visibleRelief(geometry,size=128,fade=Infinity,fog=null,distant=false,mirror=null){
  // The archive is reused when changing seasons. Keep its triangle IDs immutable.
  const input=geometry.index.array
  // The lake owns a private index and is never captured in rear views.
  // Repack it in place once the original triangles have been binned.
  const src=mirror?input:new input.constructor(input.length*2)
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
  if(distant)simplifyDistantGround(list,pos)
  // Front and rear views own disjoint GPU ranges. Each stores just an
  // offset per visible cell, with -1 indicating it was outside the view.
  const half=input.length
  const offsets=[],update=[],counts=[0,0,0,0],levels=[]
  index.setUsage(T.DynamicDrawUsage)
  return (cam,rear=false,seat=0)=>{
    // Build from opposite ends of each existing front/rear range. In a
    // sparse view both players can retain their indices between frames.
    const id=(rear?1:0)+2*seat,base=(rear?half:0)+seat*half
    geometry.setDrawRange(base-seat*counts[id],counts[id])
    // Only ground overlays use a fog bound. Three's exponential fog uses
    // camera-space depth, not radial distance. At 2.5 optical depths less
    // than half a colour step remains. Round outwards and invalidate the
    // cached frustum when fog clears, including while the car is stopped.
    const depth=fog?Math.min(cam.far,Math.ceil(2.5/(fog.density*64))*64):cam.far
    if(mirror&&levels[id]!==mirror.value){
      levels[id]=mirror.value
      update[id]=null
    }
    const frustum=(update[id]??=viewWindow(8))(cam,depth)
    if(!frustum)return
    // Between culls the optical axis may rotate by almost two degrees.
    // The widened side planes alone cannot protect a ridge at a far
    // corner, where that rotation can shift the far plane by hundreds
    // of metres. Keep the swept depth for this cached frustum only.
    padDepth(frustum,cam,depth)
    // The mirror shader maps y to 2*level-y. Transform the six planes
    // instead of every cell, retaining the same conservative view padding.
    if(mirror)for(const p of frustum.planes){
      p.constant+=2*mirror.value*p.normal.y
      p.normal.y*=-1
    }
    let n=base,lo=src.length,hi=0
    const previous=offsets[id]??=new Int32Array(list.length).fill(-1)
    for(let i=0;i<list.length;i++){
      const j=seat?list.length-1-i:i
      const cell=list[j]
      if(mirror&&cell.box.max.y<mirror.value||!frustum.intersectsBox(cell.box)||fade!==Infinity&&outside(cell.box,cam.position,fade)){
        previous[j]=-1
        continue
      }
      const low=cell.low&&outside(cell.box,cam.position,750)
      const ids=low?cell.low:cell.ids
      if(seat)n-=ids.length
      const key=low?-2-n:n
      if(previous[j]!==key){
        previous[j]=key
        src.set(ids,n)
        lo=Math.min(lo,n);hi=Math.max(hi,n+ids.length)
      }
      if(!seat)n+=ids.length
    }
    counts[id]=Math.abs(n-base)
    const other=id^2
    if(counts[id]+counts[other]>half){
      // A wide view can occupy the entire buffer. Rebuild the evicted
      // view before its next draw, even if its camera hasn't moved.
      counts[other]=0;offsets[other].fill(-1);update[other]=null
    }
    geometry.setDrawRange(Math.min(base,n),counts[id])
    upload(index,lo,hi)
  }
}

// Make an alternate index for distant phone terrain once at load time.
// Collapse only isolated vertices with a closed fan inside a single cell.
// No cell border, street cut or open bank can move. Reject face inversions
// and limit the vertical error against every original triangle plane.
function simplifyDistantGround(list,pos){
  const first=new Int32Array(pos.length/3),to=new Int32Array(first.length)
  // Negative entries mark ownership until that cell is processed. A shared
  // vertex stays locked even if it belongs to multiple disjoint fans.
  for(const {ids,id} of list){
    const owner=-2-id
    for(let i=0;i<ids.length;i++){
      const a=ids[i]
      first[a]=first[a]&&first[a]!==owner?-1:owner
    }
  }
  let next=new Int32Array(0)
  for(const cell of list){
    const {ids}=cell
    if(ids.length<96)continue
    if(next.length<ids.length)next=new Int32Array(ids.length)
    for(let i=0;i<ids.length;i++){
      const a=ids[i]
      to[a]=a
      if(first[a]===-1)continue
      next[i]=first[a];first[a]=i+1
    }
    let saved=0
    for(let i=0;i<ids.length;i++){
      const a=ids[i]
      if(first[a]!==i+1)continue
      const x=pos[3*a],y=pos[3*a+1],z=pos[3*a+2]
      let best=16,target=-1,border=0
      for(let k=i;k>=0;k=next[k]-1){
        const b=ids[k%3===2?k-2:k+1],c=ids[k%3===0?k+2:k-1]
        if(to[b]!==b||to[c]!==c){target=-1;break}
        border^=b^c
        const d=(pos[3*b]-x)**2+(pos[3*b+2]-z)**2
        if(d<best&&Math.abs(pos[3*b+1]-y)<.75){target=b;best=d}
      }
      if(border||target<0)continue
      const dx=pos[3*target]-x,dy=pos[3*target+1]-y,dz=pos[3*target+2]-z
      let removed=0
      for(let k=i;k>=0;k=next[k]-1){
        const b=ids[k%3===2?k-2:k+1],c=ids[k%3===0?k+2:k-1]
        if(b===target||c===target){removed++;continue}
        const u=pos[3*b]-x,v=pos[3*b+2]-z,r=pos[3*c]-x,s=pos[3*c+2]-z
        const area=u*s-v*r,h=dx*s-dz*r,t=u*dz-v*dx
        if((area-h-t)*area<=0||Math.abs(dy*area-h*(pos[3*b+1]-y)-t*(pos[3*c+1]-y))>.35*Math.abs(area)){
          removed=-1;break
        }
      }
      if(removed===2){to[a]=target;saved+=6}
    }
    if(saved>ids.length*.08){
      const low=new ids.constructor(ids.length-saved)
      let n=0
      for(let i=0;i<ids.length;i+=3){
        const a=to[ids[i]],b=to[ids[i+1]],c=to[ids[i+2]]
        if(a===b||a===c||b===c)continue
        low[n++]=a;low[n++]=b;low[n++]=c
      }
      cell.low=low
    }
  }
}

function padDepth(frustum,cam,depth=cam.far){
  const e=cam.projectionMatrix.elements
  frustum.planes[4].constant+=depth-cam.far+depth*.04*Math.hypot((1+Math.abs(e[8]))/e[0],(1+Math.abs(e[9]))/e[5])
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
    while(i<src.length&&i-start<192){
      // Batch stores each quad as two triangles (a,b,c,a,c,d).
      // Include the entire deck width when a long span crosses a cell.
      for(let j=0;j<4;j++){
        const k=src[i+(j===3?5:j)]*3,x=pos[k],y=pos[k+1],z=pos[k+2]
        min.x=Math.min(min.x,x);min.y=Math.min(min.y,y);min.z=Math.min(min.z,z)
        max.x=Math.max(max.x,x);max.y=Math.max(max.y,y);max.z=Math.max(max.z,z)
      }
      i+=6
      if(max.x-min.x>22||max.z-min.z>22)break
    }
    ranges.push({box:box.expandByScalar(9),ids:src.subarray(start,i),at:[-1,-1,-1,-1]})
  }
  g.setIndex(index.setUsage(T.DynamicDrawUsage))
  const epochs=[-1,-1,-1,-1],counts=[0,0,0,0]
  return ({eye,stamp,frustum,position,shadow,reflection})=>{
    const seat=eye>>1,base=((eye&1)+seat)*src.length
    if(epochs[eye]===stamp){g.setDrawRange(base-seat*counts[eye],counts[eye]);return counts[eye]>0}
    epochs[eye]=stamp
    const end=mesh.material.userData.fadeEnd,keep=mesh.castShadow&&shadow||reflection
    let n=base,lo=dst.length,hi=0
    for(let i=0;i<ranges.length;i++){
      const r=ranges[seat?ranges.length-1-i:i]
      if((!frustum.intersectsBox(r.box)||end&&outside(r.box,position,end))&&
         !(keep&&!outside(r.box,position,132))){
        r.at[eye]=-1
        continue
      }
      if(seat)n-=r.ids.length
      if(r.at[eye]!==n){
        dst.set(r.ids,n);r.at[eye]=n
        lo=Math.min(lo,n);hi=Math.max(hi,n+r.ids.length)
      }
      if(!seat)n+=r.ids.length
    }
    counts[eye]=Math.abs(n-base)
    const other=eye^2
    if(counts[eye]+counts[other]>src.length){
      counts[other]=0;epochs[other]=-1
      for(const r of ranges)r.at[other]=-1
    }
    g.setDrawRange(Math.min(base,n),counts[eye])
    upload(index,lo,hi)
    return counts[eye]>0
  }
}

// Each seat has independent camera histories. Only the front view renders
// shadows and desktop reflections. Retain nearby objects in all directions
// for that pass, including those behind the player reflected in the car.
export function mobileStreets(scene,space){
  const layers=new Set(['Avenue streets','Avenue details','Avenue paving','Danjiang water','roadside parking','Facade details',
    'Traffic signal posts','Traffic signals','Shangyang buildings','Shangyang shops','Shangzhou district'])
  // Spatially trim the long, shared road batches as well as town blocks.
  // Only Batch geometry can use the paired front/rear quad index here.
  if(space.mobile)for(const name of ['Branch pavement','Side junction','Street below ring',
      'Motorway crossing','road continuation','Xiane tailrace park','Xiane street fittings','Xiane shopfronts'])layers.add(name)
  // The Nanqin dam shares its index with the water reflection pass,
  // which needs geometry above and behind the main view.
  if(space.region?.key!=='nan')layers.add('local scenery')
  const city=[],cameras=[0,1,2,3].map(eye=>({eye,stamp:0,window:viewWindow(5),position:new T.Vector3()}))
  for(const mesh of scene.children){
    const closure=mesh===space.closures||mesh.name==='G4015 race closure'
    if(!layers.has(mesh.name)&&!closure)continue
    const g=mesh.geometry
    if(!g.boundingBox)g.computeBoundingBox()
    // Keep Three's first frustum test from walking every vertex as a new
    // city block enters view. The surveyed box already bounds the batch.
    if(!g.boundingSphere)g.boundingSphere=g.boundingBox.getBoundingSphere(new T.Sphere())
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
    begin(cam,rear,shadows,seat=0){
      view=cameras[+rear+2*seat]
      view.reflection=!!space.environment&&!rear
      const frustum=view.window(cam),shadow=shadows&&!rear
      if(frustum||shadow!==view.shadow)view.stamp++
      if(frustum){
        padDepth(frustum,cam)
        view.frustum=frustum;view.position.copy(cam.position)
      }
      view.shadow=shadow
      for(const {mesh,box,closure,update} of city){
        // Traffic rules own the on/off state. A newly visible closure
        // will pick up the current camera stamp on its first draw.
        if(closure){if(mesh.visible)update?.(view);continue}
        const end=mesh.material.userData.fadeEnd
        const keep=(shadow&&mesh.castShadow||view.reflection)&&!outside(box,view.position,132)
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
  let fov=0,aspect=0,shiftX,shiftY,far
  return (cam,depth=cam.far)=>{
    const e=cam.projectionMatrix.elements
    if(last.distanceToSquared(cam.position)<step*step&&Math.abs(cam.quaternion.dot(angle))>.99985&&
       Math.abs(cam.fov-fov)<1.5&&cam.aspect===aspect&&shiftX===e[8]&&shiftY===e[9]&&far===depth)return
    last.copy(cam.position);angle.copy(cam.quaternion);fov=cam.fov;aspect=cam.aspect
    shiftX=e[8];shiftY=e[9];far=depth
    cam.updateMatrixWorld()
    proj.copy(cam.projectionMatrix)
    // Reserve at least four degrees on narrow portrait displays too.
    const x=1+.08*Math.max(1,e[0]),y=1+.08*Math.max(1,e[5])
    proj.elements[0]/=x;proj.elements[8]/=x
    proj.elements[5]/=y;proj.elements[9]/=y
    return frustum.setFromProjectionMatrix(mat.multiplyMatrices(proj,cam.matrixWorldInverse))
  }
}
