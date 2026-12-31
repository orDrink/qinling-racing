import * as T from 'three'
import {distanceFade} from './transition.js'
import {viewWindow} from './mobile.js'
import {woodland} from './woodland.js'

// Compact the visible trees into one instance stream per species. Keep the
// entire forest as CPU-side cells, without a pair of GPU meshes per cell.
// The two rotation coefficients already include the crown width.
const stride=9
// Conservative horizontal extent of the cutout corners, including the
// close shoots and their rotation. Columnar trees use a narrower far card.
const crownRadius=[.52,.43,0,.87,0,.39]
export function trimForest(sections,roomAt){
  for(const {buckets} of sections.values()){
    // Street trees have their own raised crown and surveyed planting strip.
    for(const kind of [0,1,3,5]){
      const list=buckets[kind]
      let count=0
      for(const item of list){
        const [x,y,z,h]=item
        const room=roomAt(x,y,z,h)
        if(room<.52)continue
        const cap=room/crownRadius[kind]
        if(cap<h*(kind<2?1.35:1)){
          // Keep the trunk rooted. Constrain height as well as spread to
          // avoid turning a large tree into a thin column at the verge.
          item[3]=Math.min(h,1.38*cap)
          item[6]=cap
        }
        list[count++]=item
      }
      list.length=count
    }
  }
}
function pack(list,type,season){
  const data=new Float32Array(list.length*stride)
  const green=type!==4&&(season===1?1:season===0?.56:season===2?.22:0)
  let j=0
  for(const [x,y,z,h,a,color,cap=Infinity] of list){
    // A stand mixes different ages, columnar and spreading crowns. Keep
    // the underlying root and the same width through both levels of detail.
    const w=Math.min(cap,type<2?h*(1.11+.237*Math.cos(5*a)):type===6?h*(1.01+.098*Math.cos(a*4)):h)
    data[j++]=x;data[j++]=y;data[j++]=z;data[j++]=h
    data[j++]=Math.cos(a)*w;data[j++]=Math.sin(a)*w
    // Apply the same summer palette once to both tree LODs, including
    // the roadside understory. Leave blossoms and autumn reds intact.
    if(green&&color.g>color.r&&color.g>color.b){
      const light=Math.min(1,color.g*2.7)
      const shade=green*(.052+.184*light)
      data[j++]=color.r*(1-shade-.144*green)
      data[j++]=color.g*(1-shade)
      data[j++]=color.b+green*(.047*color.g-.07*color.b)
    }else{
      data[j++]=color.r;data[j++]=color.g;data[j++]=color.b
    }
  }
  return data
}

// Keep likely casters at the head of each instance stream. The actual
// orthographic light box can move between repacks (dusk, seat changes,
// snapped texels). Only shorten a shadow draw if all its corners are
// inside both padded slabs used when packing. No second instance upload.
function shadowWindow(sun,mask){
  const anchor=new T.Vector3(),x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3()
  const box=new T.Matrix4()
  let extent=0
  function contains(axis){
    const e=box.elements
    const projection=i=>Math.abs(axis.x*e[i]+axis.y*e[i+1]+axis.z*e[i+2])
    return projection(12)+projection(0)+projection(4)+projection(8)<=extent
  }
  return {
    mask,
    update(cam){
      anchor.copy(cam.position)
      z.subVectors(sun.position,sun.target.position).normalize()
      x.set(z.z,0,-z.x).normalize()
      y.crossVectors(z,x)
      const c=sun.shadow.camera
      extent=Math.max(c.right,-c.left,c.top,-c.bottom)+20
    },
    outside(a,i,r){
      const dx=a[i]-anchor.x,dy=a[i+1]+a[i+3]*.5-anchor.y,dz=a[i+2]-anchor.z
      return Math.abs(dx*x.x+dz*x.z)>extent+r||Math.abs(dx*y.x+dy*y.y+dz*y.z)>extent+r
    },
    covers(camera){
      if(!camera.isOrthographicCamera||x.lengthSq()<.999)return false
      box.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
      const e=box.elements
      e[12]-=anchor.x;e[13]-=anchor.y;e[14]-=anchor.z
      return contains(x)&&contains(y)
    }
  }
}

function stream(scene,geo,material,shadow,canopy,receive=shadow,window=null){
  let mesh,capacity=0,count=0,casters=0,total=0,radius=0
  const tail=window?[]:null
  if(window){
    if(!geo.boundingSphere)geo.computeBoundingSphere()
    const {center,radius:r}=geo.boundingSphere
    // The widest crown in pack() is 1.347 times the height scale.
    radius=1.35*(r+Math.hypot(center.x,center.y-.5,center.z))
  }
  function grow(){
    const old=mesh
    capacity=capacity?capacity*2:256
    mesh=new T.InstancedMesh(geo,material,capacity)
    if(canopy)mesh.userData.canopy=true
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.castShadow=shadow;mesh.receiveShadow=receive
    if(window){
      mesh.onBeforeShadow=(_gl,o,_view,camera,_geo,depth)=>{
        if(casters<total&&window.covers(camera))o.count=casters
        if(window.mask)depth.map=window.mask
      }
      mesh.onAfterShadow=(_gl,o,_view,_camera,_geo,depth)=>{
        o.count=total
        if(window.mask)depth.map=material.map
      }
    }
    if(old){
      mesh.instanceMatrix.array.set(old.instanceMatrix.array)
      mesh.instanceColor.array.set(old.instanceColor.array)
      old.removeFromParent();old.dispose()
    }
    scene.add(mesh)
  }
  function write(a,i,width=1){
    if(count===capacity)grow()
    const m=mesh.instanceMatrix.array,c=mesh.instanceColor.array,k=count*16,j=count*3
    m[k]=m[k+10]=a[i+4]*width;m[k+8]=a[i+5]*width;m[k+2]=-m[k+8];m[k+5]=a[i+3]
    m[k+12]=a[i];m[k+13]=a[i+1];m[k+14]=a[i+2]
    c[j]=a[i+6];c[j+1]=a[i+7];c[j+2]=a[i+8]
    count++
  }
  return {
    push:window?(a,i)=>{
      if(window.outside(a,i,radius*a[i+3]))tail.push(a,i)
      else write(a,i)
    }:write,
    flush(){
      if(window){
        casters=count
        for(let i=0;i<tail.length;i+=2)write(tail[i],tail[i+1])
        tail.length=0
        total=count
      }
      if(!mesh)return
      mesh.visible=count>0;mesh.count=count
      if(!count)return
      for(const attr of [mesh.instanceMatrix,mesh.instanceColor]){
        attr.clearUpdateRanges();attr.addUpdateRange(0,count*attr.itemSize);attr.needsUpdate=true
      }
      count=0
    }
  }
}

export function visibleForest(scene,sections,size,near,material,lite,{detail,radius,tier},season,cachedMap,rich=false){
  const details=rich?[]:null
  const reach={value:0}
  const far=woodland(near,material,tier,season,cachedMap,rich,details,scene.userData.waterLight?.hydro,reach)
  // The orthographic depth pass needs only the cutout alpha of bare
  // winter branches. Keep the same source, mip chain and alpha threshold.
  // Reserve sRGB and anisotropic filtering for the visible colour pass.
  let mask
  if(rich&&season===3&&!lite){
    mask=material.map.clone()
    mask.colorSpace=T.NoColorSpace
    mask.anisotropy=1
    material.map.addEventListener('dispose',()=>mask.dispose())
  }
  for(const cell of sections.values()){
    cell.buckets=cell.buckets.map((list,i)=>list.length?pack(list,i,season):null)
    // One conservative test rejects entire cells outside the camera.
    // Include each tree's height and the culling hysteresis pad.
    let lo=Infinity,hi=-Infinity
    for(const data of cell.buckets)if(data)for(let i=0;i<data.length;i+=stride){
      const y=data[i+1],h=data[i+3]
      lo=Math.min(lo,y-.65*h-6);hi=Math.max(hi,y+1.56*h+6)
    }
    if(hi<lo){sections.delete(Math.floor(cell.x/size)+Math.floor(cell.z/size)*1000);continue}
    cell.y=(lo+hi)*.5
    cell.radius=Math.sqrt(.5*size*size+.25*(hi-lo)**2)+24
  }
  // Share the packed tree data, but keep each camera's instance buffers
  // and culling hysteresis. Switching seats no longer triggers two full
  // repacks per frame. At half screen width, transition to distant crowns
  // earlier, retaining tree positions and the same distant tree line.
  const groups=[]
  const sun=scene.children.find(o=>o.isDirectionalLight)
  let active,local
  return (cam,seat)=>{
    // The fixed lamp pool is added by climate() after forest generation.
    // Recompute the enclosing sphere for each camera, even between culls.
    local??=scene.children.filter(o=>o.isSpotLight||o.isPointLight)
    let range=0
    for(const light of local)if(light.visible&&light.intensity>0)
      range=Math.max(range,cam.position.distanceTo(light.position)+(light.distance||1e6))
    reach.value=range*range
    const id=seat==null?0:seat+1
    if(!groups[id]){
      const group=new T.Group(),mat=material.clone()
      mat.defines={...material.defines}
      mat.onBeforeCompile=material.onBeforeCompile
      const rear=id>=3
      const distance=rear?32:id?Math.max(45,Math.round(detail*.68)):detail
      group.updateForest=forestStream(group,sections,size,near,far,mat,lite||rear,distance,rear?Math.min(345,radius):radius,id>0,
        id===0?details:null,tier===3?45:34,sun,scene.fog,mask)
      scene.add(group);groups[id]=group
    }
    if(active)active.visible=false
    active=groups[id];active.visible=true
    active.updateForest(cam)
  }
}
function forestStream(scene,sections,size,near,far,material,lite,detail,radius,split,details,leafRange,sun,fog,mask){
  // Leave only the maximum camera travel between culling updates outside
  // each fade. Fully invisible instances still cost vertex processing.
  const pad=lite?5:6
  const farMaterial=material.clone()
  farMaterial.defines={CROWN_SEASON:material.defines.CROWN_SEASON,DISTANT_CROWN:1}
  farMaterial.userData.distantCrown=true
  farMaterial.onBeforeCompile=material.onBeforeCompile
  // Only the main full-screen PC view needs individual leaf blades.
  // The complete canopy supplies the shadow map at every distance.
  let twigs
  if(details){
    const leaves=material.clone()
    leaves.defines={...material.defines}
    leaves.onBeforeCompile=material.onBeforeCompile
    distanceFade(leaves,leafRange-14,leafRange,true)
    // The matching crown already represents this tree in reflections.
    // Individual shoots receive light but never emit a second proxy.
    twigs=details.map(g=>stream(scene,g,leaves,false,false,true))
  }
  distanceFade(material,detail-14,detail+6,true)
  distanceFade(farMaterial,radius-(lite?100:170),radius,true,detail-27)
  const shadow=sun&&!lite&&detail>90?shadowWindow(sun,mask):null
  const models=near.map((g,j)=>stream(scene,g,material,!lite,j<2||j>4,!lite,shadow))
  const distant=far.map(g=>stream(scene,g,farMaterial,false,true))
  const update=viewWindow(lite?4:5),sphere=new T.Sphere(),cells=[]
  const frontFirst=(a,b)=>a.eyeDistance-b.eyeDistance
  return cam=>{
    // Fog depends on eye depth, not distance from the car. Past 2.6
    // optical depths a crown differs from fog by less than 0.3/255.
    // Round outwards and pad for camera rotation between updates.
    const limit=fog?.density?Math.ceil(2.6/(fog.density*64))*64:Infinity
    const depth=limit<radius+64?Math.min(cam.far,limit):cam.far
    const frustum=update(cam,depth)
    if(!frustum)return
    if(depth<cam.far){
      const e=cam.projectionMatrix.elements
      frustum.planes[4].constant+=depth-cam.far+depth*.04*Math.hypot((1+Math.abs(e[8]))/e[0],(1+Math.abs(e[9]))/e[5])
    }
    shadow?.update(cam)
    cells.length=0
    const {x,z}=cam.position
    const range=radius+size*.75+pad
    for(let u=Math.floor((x-range)/size);u<=Math.floor((x+range)/size);u++){
      for(let v=Math.floor((z-range)/size);v<=Math.floor((z+range)/size);v++){
        const cell=sections.get(u+v*1000)
        if(!cell)continue
        const d=(cell.x-x)**2+(cell.z-z)**2
        if(d>range*range)continue
        if(d>(size+75)**2){
          sphere.center.set(cell.x,cell.y,cell.z);sphere.radius=cell.radius
          if(!frustum.intersectsSphere(sphere))continue
        }
        cell.eyeDistance=d
        cells.push(cell)
      }
    }
    // Front-to-back opaque cutouts can reject occluded layers early.
    // Sort the small list of cells, never thousands of individual trees.
    cells.sort(frontFirst)
    for(const cell of cells){
      const d=cell.eyeDistance
      for(let j=0;j<models.length;j++){
        const data=cell.buckets[j],small=j>=2&&j<=4
        if(!data||small&&d>(detail+size*.75+6+pad)**2)continue
        const extra=twigs?.[j]
        for(let i=0;i<data.length;i+=stride){
          const dx=data[i]-x,dz=data[i+2]-z,r=dx*dx+dz*dz
          if(r>(radius+pad)**2)continue
          const h=data[i+3]
          // Keep both levels resident until the camera has crossed the fade.
          const close=r<(detail+6+pad)**2
          if(small&&!close)continue
          if(lite||r>(split?53:75)**2){
            sphere.center.set(data[i],data[i+1]+.46*h,data[i+2])
            sphere.radius=h*1.1+6
            if(!frustum.intersectsSphere(sphere))continue
          }
          if(close)models[j].push(data,i)
          if(extra&&r<(leafRange+pad)**2){
            // Unlike the main silhouette, these shoots cast no shadow.
            sphere.center.set(data[i],data[i+1]+.55*h,data[i+2])
            sphere.radius=h+pad
            if(frustum.intersectsSphere(sphere))extra.push(data,i)
          }
          if(!small&&r>(detail-27-pad)**2)distant[+(j===1)].push(data,i,j===5?.58:1)
        }
      }
    }
    for(const s of models)s.flush()
    if(twigs)for(const s of twigs)s?.flush()
    for(const s of distant)s.flush()
  }
}
