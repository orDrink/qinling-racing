import * as T from 'three'
import {Batch} from './geometry.js'
import {parked,parkedGlass} from './parking.js'
import {surroundingGLSL} from './reflections.js'
import {streetAttributes,streetMotion,streetPerson} from './streetPeople.js'
import {distanceFade} from './transition.js'

const slots=24,pi=Math.PI
const seed=id=>(Math.imul(id,0x9e3779b1)>>>0)/4294967296

// Both legs use the same time integral. Walkers stop to turn while riders
// ease down into a semicircle at each end of the surveyed clear strip.
export function actorPose(a,t,out,i=0){
  if(a.pose)return a.pose(t,out,i)
  const {kind,id,length=0,grade=0,bank=0}=a
  const s=Math.sin(a.yaw),c=Math.cos(a.yaw)
  let along=0,across=0,angle=0,phase=0,effort=0
  if(length>0){
    const foot=kind==='walk',r=foot?0:.52,line=length-2*r
    const speed=(foot?1.17:kind==='bike'?3.1:4.15)*(.88+seed(id)*.24)
    const turn=foot?1.24:1.7,slow=pi*r/turn,ramp=Math.min(line/(2*speed),foot?.54:1.12)
    const time=(line+(speed-slow)*ramp)/speed,half=time+turn
    const clock=(t+seed(id+27)*2*half)%(2*half),leg=clock<half?0:1,sign=1-leg*2
    const u=clock-leg*half,edge=Math.min(u,time-u)
    let distance
    if(u<time){
      const dv=(speed-slow)*Math.min(1,edge/ramp)
      const d=edge*(slow+dv)-dv*.5*Math.min(edge,ramp)
      distance=u<=time*.5?d:line-d
      along=sign*(distance-line*.5)
      across=sign*r
      effort=foot?dv/speed:(slow+dv)/speed
    }else{
      const f=(u-time)/turn,theta=pi*(foot?f*f*(3-2*f):f)
      along=sign*(line*.5+r*Math.sin(theta))
      across=sign*r*Math.cos(theta)
      angle=-theta
      distance=line+r*theta
      effort=slow/speed
    }
    angle-=leg*pi
    const path=2*(line+pi*r),cycle=foot?1.16:kind==='bike'?4.15:1.50796
    phase=2*pi*((distance/path+leg*.5)*Math.round(path/cycle)+seed(id+47))
  }
  out[i]=a.x+s*along+c*across
  out[i+1]=a.y+grade*along+bank*across
  out[i+2]=a.z-c*along+s*across
  out[i+3]=phase
  const cos=Math.cos(angle),sin=Math.sin(angle)
  out[i+4]=c*cos-s*sin
  out[i+5]=s*cos+c*sin
  out[i+6]=effort
  out[i+7]=grade*cos+bank*sin
  out[i+8]=bank*cos-grade*sin
  return out
}

function template({kind,id,variant},lite,cache){
  const n=(variant??Math.floor(seed(id+715)*256))%(kind==='car'?16:8)
  const key=kind+n
  if(!cache.has(key)){
    if(kind==='car'){
      const b=new Batch()
      parked(b,{x:0,y:0,z:0,s:0,c:1,bank:0},0,0,0,0,n,lite)
      const g=b.draw(new T.Group(),new T.MeshLambertMaterial()).geometry
      if(!lite){
        const coat=new Float32Array(g.attributes.position.count)
        const color=g.attributes.color.array
        for(let k=0;k<coat.length;k++){
          const r=color[k*3],green=color[k*3+1],blue=color[k*3+2]
          const glass=Math.abs(r-parkedGlass.r)+Math.abs(green-parkedGlass.g)+Math.abs(blue-parkedGlass.b)<.0001
          coat[k]=glass?1:green>.026?.38:0
        }
        g.setAttribute('coat',new T.BufferAttribute(coat,1))
      }
      cache.set(key,g)
    }else cache.set(key,streetPerson(kind,n,lite))
  }
  return cache.get(key)
}

// One draw per occupied cell. Keep the bind pose on the GPU and update
// three vec4s per actor, including when the street is seen in a mirror.
function assemble(cell,cache,lite,range,sun,environment){
  const shapes=cell.list.map(a=>template(a,lite,cache))
  const count=shapes.reduce((n,g)=>n+g.attributes.position.count,0)
  const g=new T.BufferGeometry(),index=new (count>65535?Uint32Array:Uint16Array)(shapes.reduce((n,g)=>n+g.index.count,0))
  const attributes=['position','normal','color','stride']
  if(!lite)attributes.push('coat')
  g.setAttribute('slot',new T.BufferAttribute(new Uint8Array(count),1))
  for(const key of attributes){
    const size=key==='coat'?1:key==='stride'?4:3
    g.setAttribute(key,new T.BufferAttribute(new Float32Array(count*size),size))
  }
  let base=0,offset=0
  shapes.forEach((shape,k)=>{
    const n=shape.attributes.position.count
    for(const key of attributes){
      const src=shape.attributes[key]
      if(src)g.attributes[key].array.set(src.array,base*src.itemSize)
    }
    g.attributes.slot.array.fill(k,base,base+n)
    for(const idx of shape.index.array)index[offset++]=idx+base
    base+=n
  })
  g.setIndex(new T.BufferAttribute(index,1))
  g.boundingBox=cell.box
  g.boundingSphere=cell.box.getBoundingSphere(new T.Sphere())
  const poses={value:cell.poses=new Float32Array(slots*12)}
  const paint=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
  for(const mat of [paint,depth]){
    mat.customProgramCacheKey=()=> 'street-life-'+lite+'-'+!!environment
    mat.onBeforeCompile=shader=>{
      shader.uniforms.streetPose=poses
      shader.vertexShader=streetAttributes+'\nattribute float slot; uniform vec4 streetPose['+slots*3+'];\n'+shader.vertexShader
        .replace('void main() {',`void main() {
          int actor=int(slot)*3;
          vec4 anchor=streetPose[actor],basis=streetPose[actor+1];
          float phase=anchor.w,effort=basis.z,c=basis.x,s=basis.y,grade=basis.w,bank=streetPose[actor+2].x;
          mat3 frame=mat3(c,bank,s, -c*bank-s*grade,1.,-s*bank+c*grade, -s,-grade,c);`)
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=frame*objectNormal;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n'+streetMotion+'\ntransformed=anchor.xyz+frame*transformed;')
      if(!lite&&mat===paint){
        Object.assign(shader.uniforms,environment,{streetDay:sun})
        shader.vertexShader='attribute float coat; varying vec4 enamel;\n'+shader.vertexShader.replace(
          '#include <project_vertex>', 'enamel=vec4(transformed,coat);\n#include <project_vertex>')
        shader.fragmentShader=(environment?surroundingGLSL:'')+'varying vec4 enamel; uniform float streetDay;\n'+shader.fragmentShader.replace(
          '#include <opaque_fragment>',`
          if(enamel.w>0.){
            vec3 v=normalize(cameraPosition-enamel.xyz);
            vec3 ray=reflect(-v,inverseTransformDirection(normal,viewMatrix));
            float f=1.-abs(dot(v,inverseTransformDirection(normal,viewMatrix)));
            vec3 sheen=mix(vec3(.044,.071,.079),vec3(.45,.64,.81),smoothstep(.02,.48,ray.y))*(.04+.96*streetDay);
            ${environment?'sheen=surround(sheen,enamel.xyz,ray,.85);':''}
            float glazing=step(.9,enamel.w);
            float base=mix(.28,.115,glazing);
            outgoingLight=mix(outgoingLight,sheen,enamel.w*(base+.58*f*f));
          }
          #include <opaque_fragment>`)
      }
    }
  }
  paint.addEventListener('dispose',()=>depth.dispose())
  const mesh=new T.Mesh(g,distanceFade(paint,lite?83:157,range))
  mesh.customDepthMaterial=depth
  mesh.name='street life'
  mesh.castShadow=!lite
  mesh.receiveShadow=true
  return mesh
}

export function streetLife(scene,records,lite,environment){
  if(!records.length)return
  const cache=new Map(),cells=[],grid=new Map(),range=lite?134:222,sun={value:1}
  for(const a of records){
    const key=(a.crossing?'cross':'')+Math.floor(a.x/132)+':'+Math.floor(a.z/132)
    let cell=grid.get(key)
    if(!cell||cell.list.length===slots){
      cell={list:[],box:new T.Box3()}
      grid.set(key,cell)
      cells.push(cell)
    }
    cell.list.push(a)
    const r=(a.length||0)*.5
    const dx=Math.abs(Math.sin(a.yaw))*r+3,dz=Math.abs(Math.cos(a.yaw))*r+3,dy=Math.abs(a.grade||0)*r+3
    cell.box.expandByPoint(new T.Vector3(a.x-dx,a.y-dy,a.z-dz))
    cell.box.expandByPoint(new T.Vector3(a.x+dx,a.y+dy,a.z+dz))
  }
  function create(cell,t){
    cell.mesh=assemble(cell,cache,lite,range,sun,environment)
    cell.created=t
    scene.add(cell.mesh)
  }
  return (cam,t,day,traffic=false)=>{
    sun.value=day
    let pending,closest=range+(lite?44:72),built=false
    for(const cell of cells){
      if(cell.list[0].crossing&&!traffic){
        if(cell.mesh)cell.mesh.visible=false
        continue
      }
      const d=cell.box.distanceToPoint(cam.position)
      if(d>range+8){
        if(!cell.mesh){
          if(d<closest){pending=cell;closest=d}
          continue
        }
        cell.mesh.visible=false
        if(d>range+160&&Math.abs(t-(cell.last??cell.created))>2){
          scene.remove(cell.mesh)
          cell.mesh.geometry.dispose()
          cell.mesh.material.dispose()
          cell.mesh=cell.poses=cell.last=null
        }
        continue
      }
      if(!cell.mesh){
        create(cell,t)
        built=true
      }
      cell.mesh.visible=true
      if(cell.last===t)continue
      for(let k=0;k<cell.list.length;k++)actorPose(cell.list[k],t,cell.poses,k*12)
      cell.last=t
    }
    // Spread geometry assembly over the approach. Only visible cells
    // generate poses and GPU uploads, with the original fade distances.
    if(pending&&!built){
      create(pending,t)
      pending.mesh.visible=false
    }
  }
}
