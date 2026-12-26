import * as T from 'three'
import {Batch} from './geometry.js'
import {parked,parkedGlass} from './parking.js'
import {surroundingGLSL} from './reflections.js'

// Three vec4s per car fit the WebGL 2 vertex uniform budget on phones.
// The geometry stays resident when id order changes or the camera switches.
const capacity=48
const lamp=new T.Color(0xfffae6),tail=new T.Color(0xd13525)
const rubber=new T.Color(0x181a1c)
const origin={x:0,y:0,z:0,c:1,s:0,bank:0}
const same=(rgb,i,c)=>Math.abs(rgb[i]-c.r)+Math.abs(rgb[i+1]-c.g)+Math.abs(rgb[i+2]-c.b)<.0001

// Convert the shared parking model just once for each variant. Locate each
// hub from the tyre contact patch so the hatch and the van keep their own
// wheelbase. The tyres steer with the wheels, but only the rims roll, to
// avoid vertical hopping of the polygonal contact patches.
function template(variant,lite){
  const shell=new Batch()
  parked(shell,origin,0,0,0,0,variant,lite)
  const {pos,color}=shell
  let axle=0,outer=0,radius=0
  for(let i=0;i<pos.length;i+=3){
    if(pos[i+1]>.0001||Math.abs(pos[i])<=outer)continue
    outer=Math.abs(pos[i]);axle=Math.abs(pos[i+2])
  }
  for(let i=0;i<pos.length;i+=3){
    if(Math.abs(Math.abs(pos[i])-outer)<.0001&&Math.abs(Math.abs(pos[i+2])-axle)<.0001)
      radius=Math.max(radius,pos[i+1]*.5)
  }
  const tags=[],batch=new Batch()
  for(let i=0;i<pos.length;i+=12){
    const a=pos.slice(i,i+3),b=pos.slice(i+3,i+6),c=pos.slice(i+6,i+9),d=pos.slice(i+9,i+12)
    const points=[a,b,c,d]
    // Replace the static rectangular shadow with a feathered footprint.
    if(points.every(v=>Math.abs(v[1]-.008)<.0001))continue
    const centre=a[2]<0?-axle:axle
    const wheel=points.some(v=>Math.abs(v[0])>=outer-.0001)&&points.every(v=>
      Math.abs(v[0])>.61&&Math.hypot(v[1]-radius,v[2]-centre)<=radius+.0001)
    const hub=wheel&&points.every(v=>Math.hypot(v[1]-radius,v[2]-centre)<radius*.71)
    // -2 rim, -1 tyre, 0 matte, 1 paint, 2 glass, 3 headlamp, 4 tail, 5 brake.
    const part=wheel?hub?-2:-1:same(color,i,parkedGlass)?2:same(color,i,lamp)?3:
      same(color,i,tail)?4:color[i+1]>.026?1:0
    batch.quad(a,b,c,d,new T.Color().fromArray(color,i))
    tags.push(part,radius,centre)
    if(part===-1&&centre<0&&points.every(v=>Math.abs(Math.abs(v[0])-outer)<.0001)){
      // Line the front wheel well. The opening stays on the body when a
      // sharply steered wheel tucks its trailing edge in behind the door.
      const inset=points.map(([x,y,z])=>[x-Math.sign(x)*.229,y,z])
      batch.quad(...inset,rubber)
      tags.push(0,0,0)
    }
    if(part===2&&a[0]<0&&b[0]>0&&a[2]>0){
      // High-mounted stop lamp follows the rake of the back glass.
      const lens=(x,f)=>[x,a[1]+f*(d[1]-a[1]),a[2]+f*(d[2]-a[2])+.012]
      batch.quad(lens(-.183,.06),lens(.183,.06),lens(.183,.15),lens(-.183,.15),tail)
      tags.push(5,0,0)
    }
  }
  // Batch.draw computes the same crease normals as the stationary cars.
  const material=new T.MeshBasicMaterial()
  const g=batch.draw(new T.Group(),material).geometry
  material.dispose()
  return {attributes:g.attributes,tags,count:g.attributes.position.count}
}

const motion=`
  attribute float carIndex;
  uniform vec4 fleet[${capacity*3}];
  uniform float roadDay;
  mat3 roadFrame(vec4 basis){
    float c=basis.x,s=basis.y,grade=basis.z,bank=basis.w;
    return mat3(c,bank,s, -c*bank-s*grade,1.,-s*bank+c*grade, -s,-grade,c);
  }
`

function bodyMaterial(poses,day,environment){
  const paint=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,alphaToCoverage:true})
  paint.customProgramCacheKey=()=>'traffic-'+!!environment
  paint.onBeforeCompile=(shader,renderer)=>{
    Object.assign(shader.uniforms,environment,{fleet:poses,roadDay:day})
    shader.vertexShader=motion+`
      attribute vec3 carPart;
      varying vec4 signals;
      varying vec3 carPoint;
      varying vec2 arch;
    `+shader.vertexShader.replace('void main() {',`void main() {
      int slot=int(carIndex)*3;
      vec4 anchor=fleet[slot],controls=fleet[slot+2];
      float blink=floor(controls.y*.5+.5);
      controls.y-=blink*2.;
      mat3 frame=roadFrame(fleet[slot+1]);
      vec3 point=position,dir=normal;
      if(carPart.x<0.){
        vec3 pivot=vec3(sign(position.x)*.84,carPart.yz);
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
      float flashing=blink==3.||blink==(position.x>0.?1.:2.)?abs(position.x):0.;
      signals=vec4(carPart.x,controls.x,anchor.w,flashing);
      arch=carPart.x>=0.&&carPart.y>.1?
        vec2(position.z+abs(carPart.z),position.y-carPart.y)/carPart.y:vec2(2.);
      carPoint=anchor.xyz+frame*point;
    `).replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal=frame*dir;')
      .replace('#include <begin_vertex>','vec3 transformed=carPoint;')
    const fade=renderer.getContext().getContextAttributes()?.antialias?
      'gl_FragColor.a=signals.z;':
      'if(signals.z<1.&&signals.z<=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))) discard;'
    shader.fragmentShader=(environment?surroundingGLSL:'')+`
      varying vec4 signals;
      varying vec3 carPoint;
      varying vec2 arch;
      uniform float roadDay;
    `+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      if(dot(arch,arch)<.8649)discard;
    `).replace('#include <opaque_fragment>',`
      float part=signals.x,brake=signals.y,night=1.-roadDay;
      if(part>2.5){
        if(part<3.5)outgoingLight+=vec3(1.,.94,.79)*(.12+1.9*night);
        else outgoingLight+=vec3(1.,.024,.006)*(brake*1.9+(part<4.5?.57:0.)*night);
        if(signals.w>.61)outgoingLight=vec3(2.8,.69,.016);
      }else if(part>.5){
        vec3 eye=normalize(cameraPosition-carPoint);
        vec3 n=inverseTransformDirection(normal,viewMatrix);
        vec3 ray=reflect(-eye,n);
        float edge=1.-abs(dot(eye,n));
        vec3 sky=mix(vec3(.044,.061,.068),vec3(.39,.59,.78),smoothstep(.015,.51,ray.y));
        sky*=.038+.92*roadDay;
        ${environment?'sky=surround(sky,carPoint,ray,.78);':''}
        float gloss=part>1.5?.68:.19;
        outgoingLight=mix(outgoingLight,sky,gloss*(.37+.61*edge*edge));
      }
      #include <opaque_fragment>
      ${fade}`)
  }
  return paint
}

// One transparent pass covers the contact shadows and the soft pools of
// light on the tarmac. The local tangent plane follows grade and camber.
function roadLighting(poses,day){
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
    uniforms:{fleet:poses,roadDay:day},
    vertexShader:motion+`
      varying vec4 falloff;
      void main(){
        int slot=int(carIndex)*3;
        vec4 anchor=fleet[slot];
        float night=1.-roadDay;
        float nearZ=-2.47-night*6.8;
        vec2 p=vec2(position.x*(position.z<0.?1.35+night*2.:1.39),position.z<0.?nearZ:2.71);
        falloff=vec4(p,anchor.w,fleet[slot+2].x);
        vec3 world=anchor.xyz+roadFrame(fleet[slot+1])*vec3(p.x,.032,p.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        if(anchor.w<=0.)gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:`
      varying vec4 falloff;
      uniform float roadDay;
      void main(){
        float x=abs(falloff.x),z=falloff.y;
        vec2 q=max(vec2(x,abs(z))-vec2(.72,1.63),0.);
        float shade=.64*(1.-smoothstep(.02,.55,length(q)));
        float night=1.-roadDay;
        float beam=max(0.,-z-2.12)/(.35+6.8*night);
        float front=1.-smoothstep(.09,1.,length(vec2((x-.71)/(.52+1.97*beam),beam)));
        float lamp=front*smoothstep(1.74,2.19,-z)*night*.27;
        float tail=(1.-smoothstep(.03,.59,length(vec2(x-.49,z-2.04))))*falloff.w*(.025+.146*night);
        float alpha=max(shade,max(lamp,tail));
        if(alpha<.003)discard;
        vec3 color=(vec3(.009,.011,.015)*shade+vec3(.86,.92,1.)*lamp+vec3(1.,.016,.002)*tail)/alpha;
        gl_FragColor=vec4(color,alpha*falloff.z);
        #include <colorspace_fragment>
      }`
  })
  return new T.Mesh(g,mat)
}

// Keep a free list per variant, not per traffic ID. Cars can leave the
// simulation, be reordered by LAN snapshots or swap views without copying
// vertex data. Only a previously unseen mix of silhouettes needs new slots.
function createFleet(scene,lite,environment){
  const day={value:1},poses={value:new Float32Array(capacity*12)}
  const settings=poses.value
  const models=[],slots=[],available=Array.from({length:16},()=>[])
  const g=new T.BufferGeometry(),stride=lite?448:848,vertices=capacity*stride
  const keys=['position','normal','color','carPart']
  for(const key of keys)g.setAttribute(key,new T.BufferAttribute(new Float32Array(vertices*3),3).setUsage(T.DynamicDrawUsage))
  const ids=new Uint8Array(vertices)
  for(let i=0;i<capacity;i++){
    ids.fill(i,i*stride,(i+1)*stride)
    slots.push({id:i,variant:-1,used:0,visible:false,count:0})
  }
  g.setAttribute('carIndex',new T.BufferAttribute(ids,1))
  g.setIndex(new T.BufferAttribute(new Uint16Array(vertices*1.5),1).setUsage(T.DynamicDrawUsage))
  const body=new T.Mesh(g,bodyMaterial(poses,day,environment)),light=roadLighting(poses,day)
  body.name='moving traffic';light.name='traffic lights and shadows'
  body.receiveShadow=true
  // The reflection pass unbinds its input textures. Include traffic in the
  // wet road image while keeping the transparent pools of light separate.
  for(const mesh of [body,light]){
    mesh.frustumCulled=false
    mesh.userData.skipReflection=mesh===light
    scene.add(mesh)
  }
  let tick=0,changed=false
  function replace(slot,variant){
    const shape=models[variant]??=template(variant,lite)
    if(shape.count>stride)throw new Error('Traffic template exceeds slot size')
    const start=slot.id*stride*3
    for(const key of keys){
      const attr=g.attributes[key]
      if(key==='carPart'){
        const tags=shape.tags
        for(let i=0;i<tags.length;i+=3)for(let j=0;j<12;j+=3){
          const k=start+i*4+j
          attr.array[k]=tags[i];attr.array[k+1]=tags[i+1];attr.array[k+2]=tags[i+2]
        }
      }else attr.array.set(shape.attributes[key].array,start)
      attr.addUpdateRange(start,shape.count*3)
      attr.needsUpdate=true
    }
    slot.count=shape.count
    slot.variant=variant
    changed=true
  }
  function write(car,opacity){
    const variant=car.variant&15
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
    const i=slot.id*12
    settings[i]=car.x;settings[i+1]=car.y;settings[i+2]=car.z;settings[i+3]=opacity
    settings[i+4]=Math.cos(car.yaw);settings[i+5]=Math.sin(car.yaw)
    settings[i+6]=car.grade??0;settings[i+7]=car.bank??0
    settings[i+8]=car.brake??0;settings[i+9]=(car.steer??0)+2*(car.blink||0)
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
  return {write,flush,begin(daylight){tick++;day.value=daylight}}
}

export function trafficView(scene,mobile,lite,environment){
  const small=mobile||lite,range=small?150:235,fade=small?38:58
  const frustum=new T.Frustum(),projection=new T.Matrix4(),sphere=new T.Sphere()
  let fleet
  return (cars,cam,daylight=1)=>{
    if(!fleet){
      if(!cars?.length)return
      fleet=createFleet(scene,small,small?null:environment)
    }
    fleet.begin(daylight)
    if(cars?.length){
      cam.updateMatrixWorld()
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
      sphere.radius=3.4+(1-daylight)*6.8
      for(let i=0;i<Math.min(capacity,cars.length);i++){
        const car=cars[i],alpha=car.alpha??1
        if(alpha<=0)continue
        sphere.center.set(car.x,car.y+.85,car.z)
        const d=cam.position.distanceToSquared(sphere.center)
        if(d>=range*range||!frustum.intersectsSphere(sphere))continue
        const t=Math.min(1,(range-Math.sqrt(d))/fade)
        fleet.write(car,alpha*t*t*(3-2*t))
      }
    }
    fleet.flush()
  }
}
