import * as T from 'three'
import {viewWindow} from './mobile.js'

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

function stream(scene,geo,material,shadow){
  let mesh,capacity=0,count=0
  function grow(){
    const old=mesh
    capacity=capacity?capacity*2:256
    mesh=new T.InstancedMesh(geo,material,capacity)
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

export function visibleForest(scene,sections,size,near,far,material,lite){
  for(const cell of sections.values()){
    cell.buckets=cell.buckets.map((list,i)=>list.length?pack(list,i):null)
  }
  const models=near.map(g=>stream(scene,g,material,!lite))
  const distant=far.map(g=>stream(scene,g,material,false))
  const update=viewWindow(lite?4:5),sphere=new T.Sphere()
  const radius=lite?485:870,detail=lite?74:145
  return cam=>{
    const frustum=update(cam)
    if(!frustum)return
    const {x,z}=cam.position
    const range=radius+size*.75
    for(let u=Math.floor((x-range)/size);u<=Math.floor((x+range)/size);u++){
      for(let v=Math.floor((z-range)/size);v<=Math.floor((z+range)/size);v++){
        const cell=sections.get(u+v*1000)
        if(!cell)continue
        const d=(cell.x-x)**2+(cell.z-z)**2
        if(d>range*range)continue
        for(let j=0;j<models.length;j++){
          const data=cell.buckets[j],small=j>=2&&j<=4
          if(!data||small&&d>(detail+size*.75)**2)continue
          for(let i=0;i<data.length;i+=stride){
            const dx=data[i]-x,dz=data[i+2]-z,r=dx*dx+dz*dz
            if(r>radius*radius)continue
            const h=data[i+3]
            // Stagger transitions instead of switching an entire grove at once.
            const limit=detail*(.92+.15*data[i+4]/data[i+6])
            const close=r<limit*limit
            if(small&&!close)continue
            if(lite||r>75**2){
              sphere.center.set(data[i],data[i+1]+.46*h,data[i+2])
              sphere.radius=h*1.1+6
              if(!frustum.intersectsSphere(sphere))continue
            }
            const batch=close?models[j]:distant[+(j===1)]
            batch.push(data,i)
          }
        }
      }
    }
    for(const s of models)s.flush()
    for(const s of distant)s.flush()
  }
}
