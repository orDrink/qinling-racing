import * as T from 'three'
import {distanceFade} from './transition.js'
import {viewWindow} from './mobile.js'
import {woodland} from './woodland.js'

// Compact the visible trees into one instance stream per species. Keep the
// entire forest as CPU-side cells, without a pair of GPU meshes per cell.
// Each record holds the root, height, rotation, crown aspect and linear tint.
const stride=10
function pack(list,type){
  const data=new Float32Array(list.length*stride)
  let j=0
  for(const [x,y,z,h,a,color] of list){
    const w=type<2?h*(1+.211*Math.cos(5*a)):h
    data[j++]=x;data[j++]=y;data[j++]=z;data[j++]=h
    data[j++]=Math.cos(a)*w;data[j++]=Math.sin(a)*w;data[j++]=w
    data[j++]=color.r;data[j++]=color.g;data[j++]=color.b
  }
  return data
}

function stream(scene,geo,material,shadow,canopy){
  let mesh,capacity=0,count=0
  function grow(){
    const old=mesh
    capacity=capacity?capacity*2:256
    mesh=new T.InstancedMesh(geo,material,capacity)
    if(canopy)mesh.userData.canopy=true
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.castShadow=mesh.receiveShadow=shadow
    if(old){
      mesh.instanceMatrix.array.set(old.instanceMatrix.array)
      mesh.instanceColor.array.set(old.instanceColor.array)
      old.removeFromParent();old.dispose()
    }
    scene.add(mesh)
  }
  return {
    push(a,i){
      if(count===capacity)grow()
      const m=mesh.instanceMatrix.array,c=mesh.instanceColor.array,k=count*16,j=count*3
      m[k]=m[k+10]=a[i+4];m[k+8]=a[i+5];m[k+2]=-a[i+5];m[k+5]=a[i+3]
      m[k+12]=a[i];m[k+13]=a[i+1];m[k+14]=a[i+2]
      c[j]=a[i+7];c[j+1]=a[i+8];c[j+2]=a[i+9]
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

export function visibleForest(scene,sections,size,near,material,lite,{detail,radius,tier},season,cachedMap){
  const far=woodland(near,material,tier,season,cachedMap)
  for(const cell of sections.values()){
    cell.buckets=cell.buckets.map((list,i)=>list.length?pack(list,i):null)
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
      group.updateForest=forestStream(group,sections,size,near,far,mat,lite||rear,distance,rear?Math.min(345,radius):radius,id>0)
      scene.add(group);groups[id]=group
    }
    if(active)active.visible=false
    active=groups[id];active.visible=true
    active.updateForest(cam)
  }
}
function forestStream(scene,sections,size,near,far,material,lite,detail,radius,split){
  // Leave only the maximum camera travel between culling updates outside
  // each fade. Fully invisible instances still cost vertex processing.
  const pad=lite?5:6
  const farMaterial=material.clone()
  farMaterial.onBeforeCompile=material.onBeforeCompile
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
        for(let j=0;j<models.length;j++){
          const data=cell.buckets[j],small=j>=2&&j<=4
          if(!data||small&&d>(detail+size*.75+6+pad)**2)continue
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
            if(!small&&r>(detail-27-pad)**2)distant[+(j===1)].push(data,i)
          }
        }
      }
    }
    for(const s of models)s.flush()
    for(const s of distant)s.flush()
  }
}
