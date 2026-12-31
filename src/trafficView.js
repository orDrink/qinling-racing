import * as T from 'three'
import {models as vehicles} from './models.js'
import {trafficPose} from './suspension.js'
import {trafficAtlas,trafficColor,trafficModel} from './trafficModels.js'
import {surroundingGLSL} from './reflections.js'
import {fadeFragment} from './transition.js'

// Four vec4s per vehicle fit the WebGL 2 vertex uniform budget. The body
// shader uses the fourth for paint and track width, the ground pass for size.
const capacity=48
const bounds=vehicles.map(({size:[l,w,h]})=>Math.hypot(l*.5,w*.5,h*.5)+.65)

const motion=`
  attribute float carIndex;
  uniform vec4 fleet[${capacity*3}];
  uniform float roadDay;
  mat3 roadFrame(vec4 basis){
    float c=basis.x,s=basis.y,grade=basis.z,bank=basis.w;
    return mat3(c,bank,s, -c*bank-s*grade,1.,-s*bank+c*grade, -s,-grade,c);
  }
`

function bodyMaterial(poses,day,environment,colors,lite){
  const decals=trafficAtlas(lite)
  const paint=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,alphaToCoverage:true})
  paint.addEventListener('dispose',()=>decals.dispose())
  paint.customProgramCacheKey=()=>'traffic-'+!!environment
  paint.onBeforeCompile=(shader,renderer)=>{
    Object.assign(shader.uniforms,environment,{fleet:poses,roadDay:day,trafficPaint:colors,trafficAtlas:{value:decals}})
    shader.vertexShader=motion+`
      attribute vec3 carPart;
      uniform vec4 trafficPaint[${capacity}];
      varying vec4 signals;
      varying vec3 carPoint;
      varying vec2 arch;
    `+shader.vertexShader.replace('void main() {',`void main() {
      int slot=int(carIndex)*3;
      vec4 anchor=fleet[slot],controls=fleet[slot+2];
      vec4 tint=trafficPaint[int(carIndex)];
      float plate=floor(controls.x/256.);
      controls.x-=plate*256.;
      float doors=floor(controls.x*.5);
      controls.x-=doors*2.;
      doors*=.01;
      float blink=floor(controls.y*.5+.5);
      controls.y-=blink*2.;
      mat3 frame=roadFrame(fleet[slot+1]);
      vec3 point=position,dir=normal;
      if(carPart.x<0.){
        vec3 pivot=vec3(sign(position.x)*(tint.w-.117),carPart.yz);
        point-=pivot;
        if(carPart.x<-1.5){
          mat2 roll=mat2(controls.z,-controls.w,controls.w,controls.z);
          point.yz=roll*point.yz;
          dir.yz=roll*dir.yz;
        }
        if(carPart.z<0.){
          float a=controls.y,cs=cos(a),sn=sin(a);
          mat2 steer=mat2(cs,sn,-sn,cs);
          point.xz=steer*point.xz;
          dir.xz=steer*dir.xz;
        }
        point+=pivot;
      }
      if(carPart.x>8.5){
        point.z=mix(point.z,carPart.z+(point.z-carPart.z)*.22+carPart.y*.39,doors);
      }
      float flashing=blink==3.||blink==(position.x>0.?1.:2.)?abs(position.x):0.;
      signals=vec4(carPart.x,controls.x,anchor.w,carPart.x==2.?position.y:flashing);
      arch=carPart.x>6.5?carPart.yz:carPart.x>=0.&&carPart.y>.1?
        vec2(position.z-carPart.z,position.y-carPart.y)/carPart.y:vec2(2.);
      if(carPart.x==7.&&arch.y<.5){
        vec2 tile=floor(arch*vec2(2.,4.));
        vec2 cell=vec2(mod(plate,2.),floor(plate*.5));
        arch=arch*.5+(tile+cell)*vec2(.25,.125);
      }
      carPoint=anchor.xyz+frame*point;
    `).replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal=frame*dir;')
      .replace('#include <color_vertex>','#include <color_vertex>\nif(carPart.x==1.)vColor.rgb=tint.rgb;')
      .replace('#include <begin_vertex>','vec3 transformed=carPoint;')
    const fade=fadeFragment(shader,renderer,'signals.z')
    shader.fragmentShader=(environment?surroundingGLSL:'')+`
      varying vec4 signals;
      varying vec3 carPoint;
      varying vec2 arch;
      uniform float roadDay;
      uniform sampler2D trafficAtlas;
    `+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      if(signals.x<6.5&&dot(arch,arch)<.8649)discard;
    `).replace('#include <opaque_fragment>',`
      float part=signals.x,brake=signals.y,night=1.-roadDay;
      if(part>6.5&&part<8.5){
        vec3 ink=texture2D(trafficAtlas,arch).rgb;
        outgoingLight=ink*(part>7.5?1.19:.085+.88*roadDay);
      }else if(part>2.5&&part<8.5){
        if(part<3.5)outgoingLight+=vec3(1.,.94,.79)*(.12+1.9*night);
        else if(part<5.5)outgoingLight+=vec3(1.,.024,.006)*(brake*1.9+(part<4.5?.57:0.)*night);
        if(part>5.5&&signals.w>.1)outgoingLight=vec3(2.8,.69,.016);
      }else if(part>.5){
        vec3 eye=normalize(cameraPosition-carPoint);
        vec3 n=inverseTransformDirection(normal,viewMatrix);
        vec3 ray=reflect(-eye,n);
        float edge=1.-abs(dot(eye,n));
        vec3 sky=mix(vec3(.044,.061,.068),vec3(.39,.59,.78),smoothstep(.015,.51,ray.y));
        sky*=.038+.92*roadDay;
        ${environment?'sky=surround(sky,carPoint,ray,.78);':''}
        if(part==2.){
          float reflection=smoothstep(.76,1.38,signals.w)+smoothstep(1.45,2.83,signals.w);
          sky*=.56+.48*reflection;
        }
        float gloss=part>1.5?.72:.19;
        outgoingLight=mix(outgoingLight,sky,gloss*(.37+.61*edge*edge));
      }
      #include <opaque_fragment>
      ${fade}`)
  }
  return paint
}

// One transparent pass covers the contact shadows and the soft pools of
// light on the tarmac. The local tangent plane follows grade and camber.
function roadLighting(poses,day,sizes){
  const g=new T.BufferGeometry()
  const uv=[],slot=[],idx=[]
  for(let i=0;i<capacity;i++){
    const k=i*4
    uv.push(-1,0,-1, 1,0,-1, 1,0,1, -1,0,1)
    slot.push(i,i,i,i);idx.push(k,k+1,k+2,k,k+2,k+3)
  }
  g.setIndex(idx)
  g.setAttribute('position',new T.Float32BufferAttribute(uv,3))
  g.setAttribute('carIndex',new T.Uint8BufferAttribute(slot,1))
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{fleet:poses,roadDay:day,vehicleSizes:sizes},
    vertexShader:motion+`
      uniform vec2 vehicleSizes[${capacity}];
      varying vec4 falloff;
      varying vec2 dims;
      void main(){
        int slot=int(carIndex)*3;
        vec4 anchor=fleet[slot];
        float night=1.-roadDay;
        dims=vehicleSizes[int(carIndex)];
        float nearZ=-dims.y-.35-night*6.8;
        vec2 p=vec2(position.x*(dims.x+.46+(position.z<0.?night*2.:0.)),position.z<0.?nearZ:dims.y+.59);
        falloff=vec4(p,anchor.w,mod(fleet[slot+2].x,2.));
        vec3 world=anchor.xyz+roadFrame(fleet[slot+1])*vec3(p.x,.032,p.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        if(anchor.w<=0.)gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:`
      varying vec4 falloff;
      varying vec2 dims;
      uniform float roadDay;
      void main(){
        float x=abs(falloff.x),z=falloff.y;
        vec2 q=max(vec2(x,abs(z))-(dims-vec2(.24,.49)),0.);
        float shade=.64*(1.-smoothstep(.02,.55,length(q)));
        float night=1.-roadDay;
        float lamp=0.;
        if(night>0.){
          float beam=max(0.,-z-dims.y)/(.35+6.8*night);
          float front=1.-smoothstep(.09,1.,length(vec2((x-dims.x*.74)/(.52+1.97*beam),beam)));
          lamp=front*smoothstep(-.38,.07,-z-dims.y)*night*.27;
        }
        float tail=(1.-smoothstep(.03,.59,length(vec2(x-dims.x*.61,z-dims.y+.08))))*falloff.w*(.025+.146*night);
        float alpha=max(shade,max(lamp,tail));
        if(alpha<.003)discard;
        vec3 color=(vec3(.009,.011,.015)*shade+vec3(.86,.92,1.)*lamp+vec3(1.,.016,.002)*tail)/alpha;
        gl_FragColor=vec4(color,alpha*falloff.z);
        #include <colorspace_fragment>
      }`
  })
  return new T.Mesh(g,mat)
}

// Immutable CPU templates are bounded by the vehicle roster and three
// detail levels. GPU buffers and animated parts still belong to one scene.
const models=[]
function shapeFor(variant){
  const shape=models[variant]??=trafficModel(Math.floor(variant/3),variant%3)
  return shape
}
// A free list per variant handles reordered LAN snapshots and split views
// without copying vertex data for every change in traffic IDs.
function createFleet(scene,lite,environment){
  const day={value:1},poses={value:new Float32Array(capacity*12)}
  const settings=poses.value
  const colors={value:new Float32Array(capacity*4)},sizes={value:new Float32Array(capacity*2)}
  const slots=[],available=Array.from({length:vehicles.length*3},()=>[])
  const g=new T.BufferGeometry(),stride=lite?848:1280,vertices=capacity*stride
  const keys=['position','normal','color','carPart']
  for(const key of keys)g.setAttribute(key,new T.BufferAttribute(new Float32Array(vertices*3),3).setUsage(T.DynamicDrawUsage))
  const ids=new Uint8Array(vertices)
  for(let i=0;i<capacity;i++){
    ids.fill(i,i*stride,(i+1)*stride)
    slots.push({id:i,variant:-1,used:0,visible:false,count:0})
  }
  g.setAttribute('carIndex',new T.BufferAttribute(ids,1))
  g.setIndex(new T.BufferAttribute(new Uint16Array(vertices*1.5),1).setUsage(T.DynamicDrawUsage))
  const body=new T.Mesh(g,bodyMaterial(poses,day,environment,colors,lite)),light=roadLighting(poses,day,sizes)
  body.name='moving traffic';light.name='traffic lights and shadows'
  body.receiveShadow=true
  // The reflection pass unbinds its input textures. Include traffic in the
  // wet road image while keeping the transparent pools of light separate.
  for(const mesh of [body,light]){
    mesh.frustumCulled=false
    mesh.userData.skipReflection=mesh===light
    scene.add(mesh)
  }
  // Dwell updates can replace the whole snapshot (LAN). Keep door progress
  // by traffic ID, advancing by elapsed time only once across split views.
  const doors=new Map()
  let tick=0,changed=false,now=0
  function doorState(car){
    const target=car.doors?1:0
    let motion=doors.get(car.id)
    if(!motion){
      if(!target)return 0
      motion={open:0,updated:now}
      doors.set(car.id,motion)
    }
    const step=(now-motion.updated)/470
    motion.open+=Math.max(-step,Math.min(step,target-motion.open))
    motion.updated=now
    if(motion.open===0&&!target)doors.delete(car.id)
    return Math.round(100*motion.open)
  }
  function replace(slot,variant){
    const shape=shapeFor(variant)
    if(shape.count>stride)throw new Error('Traffic template exceeds slot size')
    const start=slot.id*stride*3
    for(const key of keys){
      const attr=g.attributes[key]
      if(key==='carPart'){
        const tags=shape.tags
        for(let i=0;i<tags.length;i+=3)for(let j=0;j<12;j+=3){
          const k=start+i*4+j
          const type=tags[i],u=tags[i+1]
          attr.array[k]=type
          if(type===7||type===8){
            // Half a tile across, a quarter down. Leave a margin for mipmaps.
            attr.array[k+1]=(u%2+(j===3||j===6?.985:.015))*.5
            attr.array[k+2]=1-((u>>1)+(j<6?.968:.032))*.25
          }else{
            attr.array[k+1]=u;attr.array[k+2]=tags[i+2]
          }
        }
      }else attr.array.set(shape.attributes[key].array,start)
      attr.addUpdateRange(start,shape.count*3)
      attr.needsUpdate=true
    }
    slot.count=shape.count
    slot.variant=variant
    changed=true
  }
  function write(car,opacity,index,distance){
    const lod=distance>(lite?54:106)?0:!lite&&distance<44?2:1
    const variant=index*3+lod
    let slot=available[variant].pop()
    if(!slot){
      for(const s of slots)if(s.used!==tick&&(!slot||s.used<slot.used))slot=s
      if(slot.variant>=0){
        const free=available[slot.variant]
        free.splice(free.indexOf(slot),1)
      }
      replace(slot,variant)
    }
    slot.used=tick
    const i=slot.id*12,size=vehicles[index].size
    trafficColor(index,car.variant).toArray(colors.value,slot.id*4)
    colors.value[slot.id*4+3]=sizes.value[slot.id*2]=size[1]*.5
    sizes.value[slot.id*2+1]=size[0]*.5
    const pose=trafficPose(car)
    settings[i]=car.x;settings[i+1]=pose.y;settings[i+2]=car.z;settings[i+3]=opacity
    settings[i+4]=Math.cos(car.yaw);settings[i+5]=Math.sin(car.yaw)
    settings[i+6]=pose.grade??0;settings[i+7]=pose.bank??0
    // The low bit carries brake intensity, then 7 bits for door travel,
    // then two plate bits. This leaves the vertex uniform count unchanged.
    settings[i+8]=(car.brake??0)+(index===8?2*doorState(car):0)+256*(car.id&3)
    settings[i+9]=(car.steer??0)+2*(car.blink||0)
    settings[i+10]=Math.cos(car.spin??0);settings[i+11]=Math.sin(car.spin??0)
  }
  function flush(){
    let visible=0
    for(const slot of slots){
      const on=slot.used===tick
      if(on){
        available[slot.variant].push(slot)
        visible++
      }else settings[slot.id*12+3]=0
      if(on!==slot.visible){changed=true;slot.visible=on}
    }
    body.visible=light.visible=visible>0
    if(!changed)return
    let n=0
    const indices=g.index.array
    for(const slot of slots)if(slot.visible){
      const base=slot.id*stride
      for(let j=base;j<base+slot.count;j+=4){
        indices[n++]=j;indices[n++]=j+1;indices[n++]=j+2
        indices[n++]=j;indices[n++]=j+2;indices[n++]=j+3
      }
    }
    g.setDrawRange(0,n)
    if(n){
      g.index.clearUpdateRanges();g.index.addUpdateRange(0,n)
      g.index.needsUpdate=true
    }
    changed=false
  }
  return {write,flush,begin(daylight){
    tick++;day.value=daylight;now=performance.now()
    if(tick%120===0)for(const [id,d] of doors)if(now-d.updated>3000)doors.delete(id)
  }}
}

// A stopped racer can have a bus right behind it. Fade that vehicle only
// where it intersects the chase camera boom. Work in the other car's
// yaw frame, respecting vertical separation on interchange decks.
function boomVisibility(eye,focus,car,index){
  if(!focus||focus.settings?.camera>=2)return 1
  const [length,width,height]=vehicles[index].size
  const c=Math.cos(car.yaw),s=Math.sin(car.yaw)
  const dx=focus.x-eye.x,dz=focus.z-eye.z
  const x=eye.x-car.x,z=eye.z-car.z
  const y=eye.y-car.y,dy=focus.road.y+focus.offset*focus.road.bank+focus.model.size[2]*.58-eye.y
  let clearance=1.15
  for(let i=0;i<=4;i++){
    const u=i*.18,a=x+dx*u,b=z+dz*u
    const forward=a*s-b*c,side=a*c+b*s
    const above=y+dy*u-(car.grade||0)*forward-(car.bank||0)*side
    const gap=Math.max(Math.abs(side)-width*.5,Math.abs(forward)-length*.5,above-height,-above)
    clearance=Math.min(clearance,gap)
  }
  const t=Math.max(0,clearance/1.15)
  return t*t*(3-2*t)
}

export function trafficView(scene,mobile,lite,environment){
  const small=mobile||lite,range=small?150:235,fade=small?38:58
  const frustum=new T.Frustum(),projection=new T.Matrix4(),sphere=new T.Sphere()
  let fleet
  return (cars,cam,daylight=1,focus)=>{
    if(!fleet){
      if(!cars?.length)return
      fleet=createFleet(scene,small,small?null:environment)
    }
    fleet.begin(daylight)
    let next=-1,nearest=(range+58)**2
    if(cars?.length){
      cam.updateMatrixWorld()
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
      for(let i=0;i<Math.min(capacity,cars.length);i++){
        const car=cars[i],alpha=car.alpha??1
        if(alpha<=0)continue
        const index=vehicles[car.modelIndex]&&!vehicles[car.modelIndex].trailer?car.modelIndex:(car.variant&15)%6
        sphere.center.set(car.x,car.y+vehicles[index].size[2]*.5,car.z)
        sphere.radius=bounds[index]+(1-daylight)*6.8
        const d=cam.position.distanceToSquared(sphere.center)
        // Build at most one approaching template before a distance switch.
        // Do not allocate a slot or submit it to the GPU until it is visible.
        if(d<nearest){
          const lod=d>(small?54:106)**2?0:!small&&d<44**2?2:1
          const want=index*3+lod
          if(!models[want]){next=want;nearest=d}
          else if(lod<(small?1:2)&&d<(lod===1?72:small?82:143)**2&&!models[want+1]){
            next=want+1;nearest=d
          }
        }
        if(d>=range*range||!frustum.intersectsSphere(sphere))continue
        const visibility=d<30*30?boomVisibility(cam.position,focus,car,index):1
        if(!visibility)continue
        const distance=Math.sqrt(d),t=Math.min(1,(range-distance)/fade)
        fleet.write(car,alpha*visibility*t*t*(3-2*t),index,distance)
      }
    }
    fleet.flush()
    if(next>=0&&!models[next])shapeFor(next)
  }
}
