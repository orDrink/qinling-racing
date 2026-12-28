import * as T from 'three'
import {distanceFade} from './transition.js'
import {viewWindow} from './mobile.js'
import {woodland} from './woodland.js'

// Compact the visible trees into one instance stream per species. Keep the
// entire forest as CPU-side cells, without a pair of GPU meshes per cell.
// The two rotation coefficients already include the crown width.
const stride=9
function pack(list,type,season){
  const data=new Float32Array(list.length*stride)
  const green=type!==4&&(season===1?1:season===0?.56:season===2?.22:0)
  let j=0
  for(const [x,y,z,h,a,color] of list){
    // A stand mixes different ages, columnar and spreading crowns. Keep
    // the underlying root and the same width through both levels of detail.
    const w=type<2?h*(1.11+.237*Math.cos(5*a)):type===6?h*(1.01+.098*Math.cos(a*4)):h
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

function stream(scene,geo,material,shadow,canopy,receive=shadow){
  let mesh,capacity=0,count=0
  function grow(){
    const old=mesh
    capacity=capacity?capacity*2:256
    mesh=new T.InstancedMesh(geo,material,capacity)
    if(canopy)mesh.userData.canopy=true
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.castShadow=shadow;mesh.receiveShadow=receive
    if(old){
      mesh.instanceMatrix.array.set(old.instanceMatrix.array)
      mesh.instanceColor.array.set(old.instanceColor.array)
      old.removeFromParent();old.dispose()
    }
    scene.add(mesh)
  }
  return {
    push(a,i,width=1){
      if(count===capacity)grow()
      const m=mesh.instanceMatrix.array,c=mesh.instanceColor.array,k=count*16,j=count*3
      m[k]=m[k+10]=a[i+4]*width;m[k+8]=a[i+5]*width;m[k+2]=-m[k+8];m[k+5]=a[i+3]
      m[k+12]=a[i];m[k+13]=a[i+1];m[k+14]=a[i+2]
      c[j]=a[i+6];c[j+1]=a[i+7];c[j+2]=a[i+8]
      count++
    },
    flush(){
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
  const far=woodland(near,material,tier,season,cachedMap,rich,details,scene.userData.waterLight?.hydro)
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
  let active
  return (cam,seat)=>{
    const id=seat==null?0:seat+1
    if(!groups[id]){
      const group=new T.Group(),mat=material.clone()
      mat.onBeforeCompile=material.onBeforeCompile
      const rear=id>=3
      const distance=rear?32:id?Math.max(45,Math.round(detail*.68)):detail
      group.updateForest=forestStream(group,sections,size,near,far,mat,lite||rear,distance,rear?Math.min(345,radius):radius,id>0,
        id===0?details:null,tier===3?45:34)
      scene.add(group);groups[id]=group
    }
    if(active)active.visible=false
    active=groups[id];active.visible=true
    active.updateForest(cam)
  }
}
function forestStream(scene,sections,size,near,far,material,lite,detail,radius,split,details,leafRange){
  // Leave only the maximum camera travel between culling updates outside
  // each fade. Fully invisible instances still cost vertex processing.
  const pad=lite?5:6
  const farMaterial=material.clone()
  farMaterial.onBeforeCompile=material.onBeforeCompile
  // Only the main full-screen PC view needs individual leaf blades.
  // The complete canopy supplies the shadow map at every distance.
  let twigs
  if(details){
    const leaves=material.clone()
    leaves.onBeforeCompile=material.onBeforeCompile
    distanceFade(leaves,leafRange-14,leafRange,true)
    // The matching crown already represents this tree in reflections.
    // Individual shoots receive light but never emit a second proxy.
    twigs=details.map(g=>stream(scene,g,leaves,false,false,true))
  }
  distanceFade(material,detail-14,detail+6,true)
  distanceFade(farMaterial,radius-(lite?100:170),radius,true,detail-27)
  const models=near.map((g,j)=>stream(scene,g,material,!lite,j<2||j>4))
  const distant=far.map(g=>stream(scene,g,farMaterial,false,true))
  const update=viewWindow(lite?4:5),sphere=new T.Sphere()
  return cam=>{
    const frustum=update(cam)
    if(!frustum)return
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
    }
    for(const s of models)s.flush()
    if(twigs)for(const s of twigs)s?.flush()
    for(const s of distant)s.flush()
  }
}
