import {mirrorUniforms,surroundingGLSL} from './reflections.js'
import {fleet} from './fleet.js'
import {profiles,coachwork} from './coachwork.js'
import {fascias} from './fascias.js'
import * as T from 'three'
import {models} from './models.js'
import {tunnels,tunnelDepth,transition} from './tunnels.js'
import {mergeGeometries,toCreasedNormals} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export function canvasMap(w,h,draw){
  const cv=document.createElement('canvas')
  cv.width=w;cv.height=h
  draw(cv.getContext('2d'),w,h)
  const tex=new T.CanvasTexture(cv)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}
function lacquer(color,strength,shininess,environment){
  const m=new T.MeshPhongMaterial({color,shininess,specular:0x999088,side:T.DoubleSide})
  const detailed=!!environment.streetImage
  m.customProgramCacheKey=()=>['lacquer',strength,detailed].join('-')
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,environment)
    s.vertexShader='varying vec3 bodyPosition;\n'+s.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nbodyPosition=(modelMatrix*vec4(transformed,1.)).xyz;')
    s.fragmentShader=(detailed?mirrorUniforms+surroundingGLSL:'')+'uniform vec4 finishState;varying vec3 bodyPosition;uniform vec4 centreline,ceiling;uniform vec2 forwardXZ;uniform vec3 vegetation;uniform vec3 skyLight;\n'+s.fragmentShader
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 refl=inverseTransformDirection(reflect(-normalize(vViewPosition), normal),viewMatrix);
      float incidence=clamp(dot(normalize(vViewPosition),normal),0.,1.);
      float fres=pow(1.-incidence,4.);
      vec3 v=bodyPosition-centreline.xyz;
      vec2 rt=vec2(-forwardXZ.y,forwardXZ.x);
      float side=dot(refl.xz,rt);
      float along=dot(refl.xz,forwardXZ);
      float height=max(refl.y,0.);
      float ridge=.14+.065*sin(8.*refl.x+2.*refl.z)+.044*cos(24.*refl.z);
      float detail=finishState.w;
      float avenue=finishState.x;
      float dusk=finishState.z;
      float scale=(avenue>.5?17.:9.)/max(.22,abs(side));
      float station=centreline.w+dot(v.xz,forwardXZ)+scale*along;
      float canopy=.045*sin(station*1.6)+.027*cos(station*4.83);
      ridge+=detail*canopy;
      float city=avenue*detail*smoothstep(.14,.53,abs(side));
      float windowBand=0.;
      if(city>.001){
        float block=floor(station/31.);
        float wallHeight=.31+.34*fract(sin(block*83.3)*165.7);
        ridge=mix(ridge,wallHeight,city);
        vec2 panes=abs(fract(vec2(station*.29,(v.y+refl.y*scale)*.32))-.5);
        windowBand=(1.-smoothstep(.28,.4,panes.x))*(1.-smoothstep(.16,.33,panes.y));
      }
      float sky=smoothstep(ridge-.035,ridge+.027,refl.y);
      vec3 cloud=mix(vec3(.88,.9,.97),vec3(.094,.29,.56),smoothstep(.04,.96,height));
      cloud=mix(cloud,vec3(.51,.57,.66),finishState.y*.82);
      cloud+=vec3(.28,.1,.022)*dusk*(1.-height);
      vec3 surroundings=vegetation*(.85+.24*sin(36.*refl.z)+.33*canopy);
      surroundings=mix(surroundings,mix(vec3(.33,.29,.23),vec3(.042,.081,.13),windowBand),city);
      vec3 panorama=mix(surroundings,cloud,sky)*skyLight;
      panorama=mix(panorama,vec3(.058,.061,.067)*skyLight,smoothstep(.03,.32,-refl.y));
      float illumination=(1.-skyLight.x)*city*(1.-sky)*smoothstep(.01,.19,refl.y);
      panorama+=vec3(.97,.55,.26)*windowBand*illumination*.64;
      vec3 sunRay=normalize(vec3(-62.,66.-43.*dusk,32.+16.*dusk));
      float sparkle=max(0.,dot(sunRay,refl));
      panorama+=skyLight*vec3(1.,.87,.59)*(pow(sparkle,46.)*.51+pow(sparkle,410.)*2.)*sky*(1.-finishState.y);
      ${detailed?`
      panorama=surround(panorama,bodyPosition,refl,.91);
      if(streetAmount>.01){
        vec4 atRay=streetVP*vec4(bodyPosition+refl*35.,1.);
        vec2 screen=atRay.xy/max(.01,atRay.w)*.5+.5;
        float inside=step(.1,atRay.w)*edgeFade(screen)*smoothstep(-.12,.09,refl.y);
        vec3 local=texture2D(streetImage,clamp(screen,.002,.998)).rgb;
        panorama=mix(panorama,local*(1.+1.5*(1.-skyLight.x)),inside*.91*streetAmount);
      }`:''}
      // Ceiling stores the local exposure, lamp height, offset and pitch.
      if(ceiling.x>0.){

        vec2 hit=v.xz+refl.xz*((ceiling.y-v.y)/max(.025,refl.y));
        float crossRoad=abs(dot(hit,vec2(-forwardXZ.y,forwardXZ.x)));
        float overhead=dot(hit,forwardXZ)+centreline.w;
        float halfLamp=ceiling.w==8. ? .95 : 1.955;
        float lamp=(1.-smoothstep(.105,.39,abs(crossRoad-ceiling.z)))*
          (1.-smoothstep(halfLamp-.2,halfLamp+.2,abs(mod(overhead+.5*ceiling.w,ceiling.w)-.5*ceiling.w)))*step(.07,refl.y);
        panorama=mix(panorama,vec3(.085,.119,.134)+vec3(1.7,1.78,1.61)*lamp,ceiling.x);
      }
      float coat=${strength.toFixed(2)}*(.105+.75*fres+.072*(1.-incidence)+.061*finishState.y);
      outgoingLight=outgoingLight*(1.-.36*coat)+panorama*coat;
      #include <opaque_fragment>`)
  }
  return m
}
// Share one lighting state across the body, glazing and printed vinyl.
// Headlights, brake lamps and electronic destination boards stay self-lit.
export function makeCar(model=0,season=2,compact=false,probe,detail=1){
  const skyLight={value:new T.Vector3(1,1,1)},tone={value:new T.Vector3(1,1,1)}
  const environment={skyLight,centreline:{value:new T.Vector4()},forwardXZ:{value:new T.Vector2()},ceiling:{value:new T.Vector4(0,0,0,0)},
    vegetation:{value:new T.Color([0x344328,0x243522,0x472e1c,0x787f88][season])}}
  const finishState=environment.finishState={value:new T.Vector4(0,0,0,0)}
  if(probe)Object.assign(environment,probe)
  const car=buildCar(model,season,environment,compact,detail),seen=new Set()
  car.root.userData.skipReflection=!compact
  const animate=car.animate
  car.animate=(speed,brake,back,dt,road,m=0,course)=>{
    if(road){
      environment.centreline.value.set(road.x,road.y,road.z,m)
      environment.forwardXZ.value.set(road.s,-road.c)
      const cover=course?transition(tunnelDepth(tunnels(course),m),-3,6):0
      if(course?.key==='ring')environment.ceiling.value.set(cover,5.59,2.33,6)
      else environment.ceiling.value.set(cover,5.68,2,8)
    }
    animate(speed,brake,back,dt)
  }
  car.root.traverse(part=>{
    const mat=part.material
    if(!mat||seen.has(mat)||mat.transparent||mat.userData.luminous||mat.isMeshBasicMaterial&&!mat.map)return
    seen.add(mat)
    const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey()
    mat.customProgramCacheKey=()=>key+'-vehicle-light'
    mat.onBeforeCompile=function(shader,gl){
      compile.call(this,shader,gl)
      shader.uniforms.vehicleTone=tone
      shader.fragmentShader='uniform vec3 vehicleTone;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
        'outgoingLight*=vehicleTone;\n#include <opaque_fragment>')
    }
  })
  car.light=(weather,road,station,detailed=true)=>{
    const {daylight=1,dusk=0,rain=0,snow=0}=weather||{}
    finishState.value.set(road?.urban?1:0,rain,dusk,detailed?1:0)
    const outside=daylight*(1-.56*rain-.41*snow)
    const bore=road?transition(tunnelDepth(tunnels(road),station),-7,7):0
    const day=outside*(1-bore)
    skyLight.value.set(.023+.977*day+.18*dusk,.036+.964*day,Math.max(.045,.085+.915*day-.17*dusk))
    const t=Math.max(daylight,bore*.92)
    tone.value.set(.26+.74*t,.31+.69*t,.43+.57*t)
  }
  return car
}
function buildCar(model,season,environment,compact,detail){
  const fine=detail===2&&!compact,portable=detail===0&&!compact
  const spec=models[model]
  if(spec.fleet)return fleet(spec,canvasMap,(color,amount,gloss)=>lacquer(color,amount,gloss,environment),fine)
  const root=new T.Group(), body=new T.Group()
  root.add(body)
  const shape=profiles[model]
  const [sx,sy,sz]=spec.scale
  // Work in a common design space. Keep wheels circular in world space.
  body.scale.set(sx,sy,sz)
  const rear=spec.base/sz/2+shape.shift,front=rear-spec.base/sz
  const axles=[front,rear]
  const radius=shape.radius
  const paint=lacquer(spec.paint,.79,72,environment), glass=lacquer(0x09121c,1.13,130,environment)
  const mat=(color,shininess=9)=>new T.MeshPhongMaterial({color,shininess,side:T.DoubleSide,specular:0x272524})
  const trim=mat(0x14171c),black=mat(0x08090c),grey=mat(0x393f43),alloy=mat(0x9a9fa2,55),tire=mat(0x17191c,3)
  const red=mat(0x750615),lamp=new T.MeshBasicMaterial({color:0xff3120,side:T.DoubleSide}),white=new T.MeshBasicMaterial({color:0xe1f5ff,side:T.DoubleSide})
  const mesh=(g,m,x=0,y=0,z=0,parent=body)=>{
    let obj=new T.Mesh(g,m);obj.position.set(x,y,z);parent.add(obj);return obj
  }
  function box(m,x,y,z,w,h,d,r=0,parent=body){
    return mesh(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),m,x,y,z,parent)
  }
  function cyl(m,x,y,z,r,d,axis='x',parent=body,seg=20){
    const o=mesh(new T.CylinderGeometry(r,r,d,seg),m,x,y,z,parent)
    if(axis==='x')o.rotation.z=Math.PI/2
    if(axis==='z')o.rotation.x=Math.PI/2
    return o
  }
  const strip=(m,rows)=>{
    const a=[]
    for(let i=1;i<rows.length;i++)for(let j=1;j<rows[i].length;j++){
      let p=rows[i-1],q=rows[i]
      a.push(...p[j-1],...q[j-1],...q[j],...q[j],...p[j],...p[j-1])
    }
    let g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.computeVertexNormals()
    return mesh(g,m)
  }
  // A thin stroke following a three dimensional feature line.
  function line(m,points,width,axis=[0,1,0]){
    const d=axis.map(v=>v*width/2)
    return strip(m,points.map(p=>[p.map((v,i)=>v-d[i]),p.map((v,i)=>v+d[i])]))
  }
  const surface={fine,strip,line,box,cyl,mesh,paint,trim,black,glass,grey,alloy,red,lamp,white,model,shape,body,axles,sx,sy,sz,radius}
  const stop=coachwork(surface)
  const {reverse,wing}=fascias(surface,canvasMap)
  function merge(group){
    const mats=new Set(group.children.map(c=>c.material).filter(Boolean))
    for(const m of mats){
      const objs=group.children.filter(c=>c.material===m)
      if(objs.length<2)continue
      const gs=objs.map(c=>{
        c.updateMatrix()
        let g=c.geometry.index?c.geometry.toNonIndexed():c.geometry
        g.deleteAttribute('uv')
        group.remove(c);return g.applyMatrix4(c.matrix)
      })
      mesh(mergeGeometries(gs),m,0,0,0,group)
    }
  }
  merge(body)
  if(wing)merge(wing)
  merge(reverse)
  // Shape the two bumper corners together with their trim. The moving wing
  // and the wheels stay in their own coordinate systems.
  const noseInset=[.58,.74,.31,.69,.46,.42][model],tailInset=[.39,.54,.42,.57,.48,.42][model]
  for(const group of [body,reverse])for(const part of group.children){
    if(!part.isMesh)continue
    part.updateMatrix()
    const g=part.geometry.applyMatrix4(part.matrix)
    part.position.set(0,0,0);part.rotation.set(0,0,0);part.scale.set(1,1,1)
    const p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      const t=Math.max(0,Math.min(1,(Math.abs(z)-1.795)/.34))
      if(!t)continue
      const corner=Math.max(0,Math.abs(x)-.61)
      const inset=z<0?noseInset:tailInset
      const upper=Math.max(0,y-(z<0?.51:.62)),lower=Math.max(0,.369-y)
      const end=t*(upper*inset+lower*.53+corner*corner*.74)
      p.setXYZ(i,x-Math.sign(x)*t*corner*(.138+lower*1.14+upper*.21),y,z-Math.sign(z)*end)
    }
    if(part.material===paint||part.material===glass||part.material===alloy){
      // Recalculate after bending the bumpers. Share highlights only
      // across shallow creases, retaining door gaps and lamp recesses.
      part.geometry=toCreasedNormals(g,.86)
    }else g.computeVertexNormals()
  }
  const wheels=[],uprights=[]
  // A compact wheel has a single material and carries its trim colours
  // on the vertices. Keep it separate from the hub so steering still works.
  const rubber=compact||portable?new T.MeshPhongMaterial({vertexColors:true,shininess:12,side:T.DoubleSide}):null
  const caliper=mat([0xcf2a0f,0xe6a727,0xdc2416,0x225cf1,0xb91b0c,0x47484c][model])
  for(const side of [-1,1])for(const z of axles){
    const pivot=new T.Group(),w=new T.Group()
    root.add(pivot);pivot.add(w)
    pivot.position.set((.971*sx-.112)*side,radius,z*sz)
    // Keep the caliper fixed to the upright as the disc and wheel turn.
    w.scale.set(1,radius/.344,radius/.344)
    wheels.push(w);uprights.push(pivot)
    // Race opponents retain the full body and moving lamps.
    if(portable){
      // The rotating tyre, rim, disc and model-specific spokes share one
      // mobile draw. Keep a bevel on the tyre silhouette seen edge-on.
      const profile=[[.232,-.108],[.323,-.108],[.344,-.079],[.344,.079],[.323,.108],[.232,.108]]
      mesh(new T.LatheGeometry(profile.map(([a,b])=>new T.Vector2(a,b)),24).rotateZ(Math.PI*.5),tire,0,0,0,w)
      cyl(black,0,0,0,.245,.213,'x',w,20)
      cyl(grey,side*.111,0,0,.181,.012,'x',w,18)
      mesh(new T.TorusGeometry(.24,.01,3,20),model===0?grey:alloy,side*.122,0,0,w).rotation.y=Math.PI/2
      const count=[6,5,7,5,10,6][model]
      for(let i=0;i<count;i++){
        const a=2*Math.PI*i/count
        box(model?alloy:grey,side*.136,.141*Math.cos(a),.141*Math.sin(a),.022,.204,model===3?.081:.041,0,w).rotation.x=a-.09
      }
      cyl(trim,side*.147,0,0,.073,.022,'x',w,12)
      cyl(model===0?red:alloy,side*.162,0,0,.035,.012,'x',w,8)
    }else if(compact){
      cyl(tire,0,0,0,.344,.22,'x',w,18)
      cyl(grey,side*.111,0,0,.251,.012,'x',w,16)
      for(let i=0;i<5;i++)box(alloy,side*.13,0,0,.024,.462,.035,0,w).rotation.x=Math.PI*i/5
      cyl(alloy,side*.14,0,0,.077,.023,'x',w,8)
    }
    if(compact||portable){
      for(const obj of w.children){
        const colors=new T.BufferAttribute(new Float32Array(obj.geometry.attributes.position.count*3),3)
        for(let i=0;i<colors.count;i++)obj.material.color.toArray(colors.array,i*3)
        obj.geometry.setAttribute('color',colors)
        obj.material=rubber
      }
      merge(w)
      continue
    }
    const ring=(m,x,r,tube)=>mesh(new T.TorusGeometry(r,tube,6,fine?48:32),m,side*x,0,0,w).rotation.y=Math.PI/2
    // Revolve a rounded sidewall, shoulder and three recessed rain channels.
    const tread=[[.251,-.109],[.307,-.113],[.334,-.102],[.344,-.082]]
    for(const x of [-.047,0,.047])tread.push([.344,x-.006],[.337,x-.003],[.337,x+.003],[.344,x+.006])
    tread.push([.344,.082],[.334,.102],[.307,.113],[.251,.109])
    const tyre=new T.LatheGeometry(tread.map(([r,x])=>new T.Vector2(r,x)),fine?60:36)
    mesh(tyre.rotateZ(Math.PI*.5),tire,0,0,0,w)
    ring(tire,.111,.308,.0025)
    ring(trim,.109,.286,.004)
    ring(tire,.112,.268,.0021)
    cyl(black,side*.111,0,0,.265,.009,'x',w,32)
    cyl(grey,side*.117,0,0,.202,.009,'x',w,28)
    ring(grey,.122,.178,.006)
    ring(alloy,.122,.196,.0024)
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8
      cyl(black,side*.122,.165*Math.cos(a),.165*Math.sin(a),.006,.002,'x',w,6)
    }
    ring(model===0?grey:alloy,.129,.248,.012)
    if(fine){
      ring(alloy,.134,.254,.0032)
      ring(alloy,.12,.208,.0024)
      ring(trim,.12,.132,.0034)
      for(let j=0;j<28;j++){
        const a=j*Math.PI/14
        cyl(black,side*.122,.145*Math.cos(a),.145*Math.sin(a),.0045,.002,'x',w,5)
      }
    }
    box(caliper,side*.126,.01,z<0?.153:-.153,.018,.154,.061,.009,pivot)
    const n=[6,5,7,5,10,6][model]
    for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n
      function spoke(m,offset,twist,width,x=.146,r=.149,length=.207){
        const angle=a+offset
        box(m,side*x,Math.cos(angle)*r,Math.sin(angle)*r,.019,length,width,0,w).rotation.x=angle+twist
        if(fine&&length>.16)box(alloy,side*(x+.0102),Math.cos(angle)*r,Math.sin(angle)*r,.002,length*.94,.006,0,w).rotation.x=angle+twist
      }
      if(!model)spoke(grey,0,-.065,.055)
      if(model===1||model===2||model===5){
        const f=model===1?.15:.087
        for(const s of [-1,1])spoke(alloy,s*f,s*f*.73,model===1?.028:.018)
        spoke(grey,0,0,.06,.14,.104,.11)
      }
      if(model===3){
        spoke(trim,0,-.23,.13,.142,.161,.167)
        spoke(alloy,.21,-.18,.033)
        spoke(alloy,-.12,.47,.028,.15,.206,.096)
      }
      if(model===4){
        spoke(grey,0,.16,.068,.14,.16,.173)
        spoke(alloy,.105,.16,.029)
      }
    }
    cyl(trim,side*.152,0,0,.073,.017,'x',w)
    for(let j=0;j<5;j++)cyl(alloy,side*.164,.056*Math.sin(j*1.257),.056*Math.cos(j*1.257),.007,.01,'x',w,6)
    cyl(model===0?red:alloy,side*.163,0,0,.036,.014,'x',w)
    merge(w)
  }
  let lift=0,extended=false
  function animate(speed,brake,back,dt){
    lamp.color.set(brake?0xffac86:0xff2d19)
    if(fine)lamp.color.multiplyScalar(brake?3.2:1.49)
    red.emissive.set(brake?0xf21908:0x470109)
    reverse.visible=back;stop.visible=brake
    if(wing){
      if(speed>25||brake&&speed>17)extended=true
      if(speed<16)extended=false
      lift+=(Number(extended)-lift)*(1-Math.exp(-dt*5))
      wing.position.y=.939+lift*.15
      wing.rotation.x=-.045-lift*(brake?.27:.145)
    }
  }
  root.traverse(o=>{if(o.isMesh){
    // Detail inside the wheel or on the body is already covered by the
    // silhouette of the shell, glass and tyres in the depth pass.
    o.castShadow=o.material===paint||o.material===glass||o.material===tire||o.material===rubber
    o.receiveShadow=true
  }})
  const shade=canvasMap(128,256,(ctx,w,h)=>{
    // Keep the falloff soft on WebViews without Canvas filter support.
    ctx.scale(w/2,h/2)
    const g=ctx.createRadialGradient(1,1,.18,1,1,1)
    g.addColorStop(0,'#000');g.addColorStop(.58,'#000d')
    g.addColorStop(.85,'#0004');g.addColorStop(1,'#0000')
    ctx.fillStyle=g;ctx.fillRect(0,0,2,2)
  })
  const ao=mesh(new T.PlaneGeometry(2.86,5.66),new T.MeshBasicMaterial({map:shade,transparent:true,opacity:.63,depthWrite:false}),0,.035,0,root)
  ao.rotation.x=-Math.PI/2
  // Keep the contact shadow out of the light's shadow map.
  root.traverse(o=>{if(o.material?.transparent)o.castShadow=o.receiveShadow=false})
  return {root,body,paint,wheels,uprights,animate,radius,wing,stop,reverse}
}
