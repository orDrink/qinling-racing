import {waterUniforms,waves} from './water.js'
import {visibleRelief} from './mobile.js'
import * as T from 'three'
import {tailLevel} from './tailrace.js'
import {Batch,col,vc} from './geometry.js'
import {downstream} from './nanqin.js'
import {tunnels,tunnelDepth} from './tunnels.js'

// Trace the intersection of the *rendered* relief with each water level. This
// keeps reeds rooted on the bank even as the shore winds away from the road.
function shingle(shore,x,h,z,w,c){
  const v=(a,y,b)=>[x+w*a,h+y*w,z+b*w]
  const v1=v(-1,-.33,0),v2=v(.2,-.35,1),v3=v(1.17,-.35,-.2),v4=v(-.1,-.34,-1)
  const l=v(-.32,.39,.1),r=v(.49,.26,-.15)
  shore.quad(v1,v2,r,l,c);shore.quad(l,r,v3,v4,c)
  shore.quad(v1,l,v4,v4,c);shore.quad(v2,v3,r,r,c)
}
export function shoreline(scene,geo,season,xiane,nan=false){
  const pos=geo.attributes.position.array,idx=geo.index.array
  const shore=new Batch()
  const stem=col([0x91a24a,0x6f8439,0xc29143,0xb0a082][season])
  let state=303
  const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
  for(let j=0;j<idx.length;j+=3){
    const a=idx[j]*3,x=pos[a],z=pos[a+2]
    const pool=xiane&&z>1336-.15*(x+960)
    if(nan?(x<100||x>2195||z< -6440||z> -5010):xiane?(pool&&(x< -1040||x> -890||z>1674)||!pool&&x< -1180):z> -1450||x>540||z< -3590||x< -5100)continue
    const h=nan?-30:pool?-78.6:-40.65
    let A
    for(let k=0;k<3;k++){
      const i=idx[j+k]*3,b=idx[j+(k+1)%3]*3
      if((pos[i+1]>h)===(pos[b+1]>h))continue
      const f=(h-pos[i+1])/(pos[b+1]-pos[i+1])
      const X=pos[i]+f*(pos[b]-pos[i]),Z=pos[i+2]+f*(pos[b+2]-pos[i+2])
      if(!A){A=[X,Z];continue}
      const dx=A[0]-X,dz=A[1]-Z,d=Math.hypot(dx,dz)
      if(d<.2||d>22||rand()>.64)break
      // A few exposed groups of larger stones on the falling waterline.
      // Interpolate towards the highest vertex of this very triangle so
      // their roots always meet the bank, even at a steep reservoir inlet.
      if(scene.userData.waterLight?.fine&&d>1.6&&Math.sin(X*.71-Z*.43)>.18){
        let top=a
        for(let q=1;q<3;q++){
          const n=idx[j+q]*3
          if(pos[n+1]>pos[top+1])top=n
        }
        for(let r=0;r<4;r++){
          const t=.46+.39*Math.cos(j+r*4.12),s=.55+.45*Math.sin(r*8.7+X*1.36)
          const startX=X+t*dx,startZ=Z+t*dz,rise=pos[top+1]-h
          const f=Math.min(.78,(.22+1.49*s)/Math.max(.01,rise))
          const x=startX+(pos[top]-startX)*f,z=startZ+(pos[top+2]-startZ)*f
          if(nan&&downstream(x,z)>-11)continue
          const tint=col(season===3?0xd3d7d4:r%2?0x9d8b6a:0x918373)
          shingle(shore,x,h+rise*f,z,.27+.61*s,tint.multiplyScalar(.67+.42*t))
        }
      }
      for(let t=rand()*.65;t<d;t+=(nan?1.55:.58)+rand()*1.5){
        const x=X+t*dx/d,z=Z+t*dz/d
        if(nan&&downstream(x,z)>-11)continue
        if(Math.sin(x*.08+z*.14)>.08){
          const color=stem.clone().multiplyScalar(.68+rand()*.57)
          for(let i=-1;i<=1;i++){
            const size=.38+rand()*.97
            const v=(w,y)=>[x+w-z%1*y*.18+i*.13*(1+y),h+y,z+w*.7+i*.16*(1+y)]
            shore.quad(v(-.11,-.35),v(.14,-.35),v(.032,size),v(-.013,size+.11),color)
          }
        }else{
          const w=.24+rand()*.88
          const c=col(season===3?0xd0d7d8:0x9f937e).multiplyScalar(.49+rand()*.69)
          shingle(shore,x,h,z,w,c)
        }
      }
    }
  }
  if(shore.pos.length)shore.draw(scene,vc()).name='shoreline'
}

// Rasterize submerged terrain once in map space. Each byte encodes optical
// depth from the actual graded triangles. No screen-depth copy, transparency
// sorting or refraction camera is needed on mobile. Lake and dam pool use
// their own water levels, even though they share one texture.
function depthMap(land,key,level,compact){
  const nan=key==='nan',two=key==='xiane'
  const [x0,z0,dx,dz]=nan?[40,-6520,2270,1620]:two?[-5070,-2500,7030,4940]:[-5180,-3660,5850,2400]
  const w=compact?256:512,h=compact?144:288,sx=w/dx,sz=h/dz
  const rowLevel=two?Array.from({length:h},(_,j)=>tailLevel(z0+(j+.5)/sz)):null
  const depth=new Uint8Array(w*h).fill(255)
  const p=land.attributes.position.array,ii=land.index.array
  for(let k=0;k<ii.length;k+=3){
    const a=ii[k]*3,b=ii[k+1]*3,c=ii[k+2]*3
    const ax=(p[a]-x0)*sx-.5,bx=(p[b]-x0)*sx-.5,cx=(p[c]-x0)*sx-.5
    const left=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),right=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)))
    if(left>right)continue
    const az=(p[a+2]-z0)*sz-.5,bz=(p[b+2]-z0)*sz-.5,cz=(p[c+2]-z0)*sz-.5
    const top=Math.max(0,Math.ceil(Math.min(az,bz,cz))),bottom=Math.min(h-1,Math.floor(Math.max(az,bz,cz)))
    if(top>bottom)continue
    const ux=bx-ax,uz=bz-az,vx=cx-ax,vz=cz-az,det=ux*vz-uz*vx
    if(Math.abs(det)<1e-9)continue
    for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
      const u=((i-ax)*vz-(j-az)*vx)/det,v=((j-az)*ux-(i-ax)*uz)/det
      if(u<0||v<0||u+v>1)continue
      const elevation=p[a+1]*(1-u-v)+p[b+1]*u+p[c+1]*v
      const surface=two&&z0+(j+.5)/sz>1336-.15*(x0+(i+.5)/sx+960)?rowLevel[j]:level
      depth[i+j*w]=Math.min(255,Math.max(0,(surface-elevation)*19))
    }
  }
  const map=new T.DataTexture(depth,w,h,T.RedFormat)
  map.minFilter=map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return {bed:{value:map},bounds:{value:new T.Vector4(x0,z0,1/dx,1/dz)}}
}

// A single small colour pass for the reflected landscape. Reuse the actual
// ground, viaduct and dam geometry, excluding cars, UI, particles and shadows.
export function reservoirSurface(land,season,level,frame,key){
  const nan=level===-30,mirror=new T.Scene()
  mirror.background=col(0xbbcdd2)
  const plane={value:level}
  const reflected=new T.ShaderMaterial({
    uniforms:{level:plane},vertexColors:true,side:T.DoubleSide,
    vertexShader:`uniform float level;
      varying float height;
      varying vec3 tint;
      void main(){
        vec3 p=position;
        height=p.y-level;
        p.y=level-height;
        tint=color*(.65+.48*max(dot(normal,normalize(vec3(-.7,.8,.4))),0.));
        vec4 eye=modelViewMatrix*vec4(p,1.);
        tint=mix(tint,vec3(.46,.58,.66),smoothstep(45.,1450.,-eye.z));
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`varying float height;varying vec3 tint;
      void main(){if(height<0.)discard;gl_FragColor=vec4(tint,1.);}`
  })
  let lowerPool
  const include=g=>{
    const o=new T.Mesh(g,reflected)
    o.frustumCulled=false;mirror.add(o)
  }
  function includeTail(batch){
    lowerPool=batch.draw(mirror,reflected)
    lowerPool.frustumCulled=false
  }
  // Share the terrain attributes. Keep an independent lake-local index so
  // distant mountain passes never enter the reflection pass.
  let basin
  {
    basin=new T.BufferGeometry()
    for(const name of ['position','normal','color'])basin.setAttribute(name,land.getAttribute(name))
    const p=land.attributes.position.array,idx=land.index.array,ids=[]
    for(let k=0;k<idx.length;k+=3){
      const j=idx[k]*3
      // The main camera now streams its index on both quality settings.
      // Reflections also need mountains above the camera's upper plane.
      if(nan?p[j+2]<-4410&&p[j+2]>-7410&&p[j]>-680&&p[j]<3000:
         p[j]>-6400&&p[j]<2400&&p[j+2]>-5500&&p[j+2]<3300)ids.push(idx[k],idx[k+1],idx[k+2])
    }
    basin.setIndex(ids)
  }
  include(basin)
  // Build during loading, not on the first approach to the lake.
  const basinView=basin.index.count>12000?visibleRelief(basin,168,Infinity,null,false,plane):null
  // A low bank of real tree silhouettes in the existing reflection pass.
  // Do not retain the forest, render leaves or allocate a second target.
  let crowns
  if(frame.fine)frame.bankCanopy=sections=>{
    frame.bankCanopy=null
    const b=new Batch(),box=uniforms.bounds.value,shade=new T.Color()
    const {data,width,height}=uniforms.bed.value.image
    // Only include a cell if a neighbouring texel of the existing depth
    // map is submerged. This also culls low inland valleys behind the dam.
    const besideWater=(x,z)=>{
      const i=Math.floor((x-box.x)*box.z*width),j=Math.floor((z-box.y)*box.w*height)
      const reach=Math.ceil(107*box.z*width)
      for(let v=Math.max(0,j-reach);v<=Math.min(height-1,j+reach);v+=2)
        for(let u=Math.max(0,i-reach);u<=Math.min(width-1,i+reach);u+=2)
          if(data[v*width+u]>3)return true
      return false
    }
    for(const tile of sections.values()){
      if(tile.x<box.x-120||tile.x>box.x+1/box.z+120||
          tile.z<box.y-120||tile.z>box.y+1/box.w+120||!besideWater(tile.x,tile.z))continue
      for(const kind of [0,1,5,6])for(const [x,y,z,h,angle,tint] of tile.buckets[kind]){
        const local=key==='xiane'&&z>1336-.15*(x+960)?tailLevel(z):level
        if(y<local-.7||y>local+24||h<2.5)continue
        const r=h*(kind===1?.24:.34),dx=r*Math.cos(angle),dz=r*Math.sin(angle)
        shade.copy(tint).multiplyScalar(season===3?.68:.34)
        const crown=(a,c)=>b.quad([x,y+.13*h,z],[x+a,y+.51*h,z+c],
          [x,y+h,z],[x-a,y+.51*h,z-c],shade)
        crown(dx,dz)
        crown(-dz,dx)
      }
    }
    if(b.pos.length){
      crowns=b.draw(mirror,reflected)
      // The reflection shader moves them below the water plane.
      crowns.frustumCulled=false
    }
  }
  // Bin actual water triangles once. This deliberately overestimates the
  // visible area at bends, so a turn can't uncover a stale reflection.
  const pools=[],clip=new T.Matrix4(),frustum=new T.Frustum()
  function register(g){
    const cells=new Map(),p=g.attributes.position,v=new T.Vector3()
    for(let i=0;i<p.count;i+=3){
      const k=Math.floor(p.getX(i)/112)+8192*Math.floor(p.getZ(i)/112)
      let box=cells.get(k)
      if(!box){box=new T.Box3();cells.set(k,box);pools.push(box)}
      for(let j=i;j<i+3;j++)box.expandByPoint(v.fromBufferAttribute(p,j))
    }
    for(const box of cells.values())box.expandByScalar(9)
  }
  const views=[]
  const horizon=frame.mobile?1050:1650
  const uniforms={...waterUniforms(frame),haze:frame.haze,...depthMap(land,key,level,frame.mobile||frame.tier===0),
    mirrorVP:{value:new T.Matrix4()},level:plane,hasMirror:{value:false},reflection:{value:null},mirrorRange:{value:horizon},
    deep:{value:col(season===3?0x48675c:nan?0x447652:0x467558)},
    shoal:{value:col(season===3?0x879a87:nan?0x9bae74:0x93ad7d)}}
  // Huangsha's plane is much larger than its exposed surface. Reuse the
  // submerged cells from the depth bake rather than guessing from mileage.
  if(!nan&&key!=='xiane'){
    const {width,height,data}=uniforms.bed.value.image,b=uniforms.bounds.value
    const dx=1/(b.z*width),dz=1/(b.w*height)
    for(let j=0;j<height;j+=12)for(let i=0;i<width;i+=12){
      let wet=false
      for(let v=j;v<Math.min(j+12,height)&&!wet;v++)
        for(let u=i;u<Math.min(i+12,width);u++)if(data[v*width+u]){wet=true;break}
      if(wet)pools.push(new T.Box3(new T.Vector3(b.x+i*dx,level,b.y+j*dz),
        new T.Vector3(b.x+(i+12)*dx,level,b.y+(j+12)*dz)).expandByScalar(25))
    }
  }
  const material=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,defines:{...frame.fine&&{FINE_WATER:1},...key==='xiane'&&{TAILRACE:1}},
    vertexShader:`varying vec3 wp;
      void main(){
        wp=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
    fragmentShader:waves+`
      uniform float level;
      uniform mat4 mirrorVP;
      uniform bool hasMirror;
      uniform float mirrorRange;
      uniform sampler2D reflection,bed;
      uniform vec4 bounds;
      uniform vec3 deep,shoal,haze;
      varying vec3 wp;
      void main(){
        vec3 v=cameraPosition-wp;
        float d=max(.05,length(v));
        vec3 eye=v/d;
        vec2 q=wp.xz;
        vec3 wave=currentWave(q,d);
        float f=clamp(abs(eye.y)+wave.x*.125+wave.y*.075,0.,1.);
        float storm=hydro.z+hydro.w;
        float light=.049+.951*hydro.x;
        vec2 bedUV=(q-bounds.xy)*bounds.zw;
        float depth=texture2D(bed,bedUV).r;
        #ifdef TAILRACE
          // Avoid stretching the last shallow-water texels down the valley.
          depth=mix(depth,.55,smoothstep(.956,1.,bedUV.y));
        #endif
        float path=depth/(.68+.32*f);
        float clarity=exp(-3.1*path)*(1.-.76*storm);
        vec3 bottom=shoal;
        #ifdef FINE_WATER
          vec2 drift=q+wave.xy*(.46+depth*1.7);
          vec4 shelf=texture2D(waterNoise,drift*.009);
          float pebble=texture2D(waterNoise,drift*.36).g;
          bottom=mix(bottom,vec3(.33,.284,.164),.3+.37*shelf.b)*(.52+.56*shelf.r+.55*pebble);
        #endif
        vec3 body=mix(deep,bottom,clarity);
        body=mix(body,vec3(.093,.144,.097),hydro.z*.43);
        vec3 sky=mix(vec3(.232,.343,.289),vec3(.47,.505,.48),storm);
        float mirrorGap=abs(wp.y-level);
        if(hasMirror&&mirrorGap<2.){
          vec4 old=mirrorVP*vec4(wp,1.);
          vec2 uv=(old.xy/max(.001,old.w))*.5+.5;
          vec2 shift=wave.xy*vec2(.019,.039);
          vec3 hill=texture2D(reflection,clamp(uv+shift,vec2(.001),vec2(.999))).rgb;
          float valid=1.-smoothstep(.415,.5,max(abs(uv.x-.5),abs(uv.y-.5)));
          valid*=1.-smoothstep(mirrorRange*.62,mirrorRange,d);
          sky=mix(sky,hill*vec3(.78,.89,.79),valid*.90*(1.-smoothstep(.03,2.,mirrorGap)));
        }
        float fresnel=.087+.59*pow(1.-f,4.3);
        vec3 water=mix(body,sky,fresnel*(1.-.28*storm));
        water+=vec3(.045,.094,.081)*(wave.y+.19*wave.z);
        water*=daylightWater()*light*(1.-.18*storm);
        water+=sunGlitter(eye,wave.xy)*vec3(1.,.83,.61)*(.63+.33*fresnel);
        float mist=1.-exp(-pow(d*(.00066+.00145*storm),2.));
        // At the far shore water and land converge on the same light.
        water=mix(water,haze,mist);
        gl_FragColor=vec4(max(water,vec3(.001)),1.);
        #include <colorspace_fragment>
      }`
  })
  material.addEventListener('dispose',()=>{
    for(const v of views)v?.target.dispose()
    uniforms.bed.value.dispose();uniforms.waterNoise.value.dispose()
    crowns?.geometry.dispose()
    lowerPool?.geometry.dispose()
    basin.dispose();reflected.dispose()
  })
  return {material,include,includeTail,register,draw(gl,cam,car,t,quality,seat=0){
    uniforms.hasMirror.value=false
    if(!quality||tunnelDepth(tunnels(car.stage.course),car.m)>120)return
    cam.updateMatrixWorld()
    let nearest=Infinity
    if(pools.length){
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
      for(const box of pools)if(frustum.intersectsBox(box))
        nearest=Math.min(nearest,box.distanceToPoint(cam.position))
      if(nearest>=horizon)return
    }
    uniforms.hasMirror.value=true
    plane.value=car.stage.course.key==='xiane'&&car.z>1336-.15*(car.x+960)?-78.6:level
    if(lowerPool)lowerPool.visible=plane.value===-78.6
    if(frame.mobile||car.other)quality=1
    const width=quality>=3?960:quality>=2?640:nan?288:384
    const view=views[seat]??={target:new T.WebGLRenderTarget(width,width*9/16),last:-Infinity,matrix:new T.Matrix4(),angle:new T.Quaternion(),position:new T.Vector3()}
    uniforms.mirrorVP.value=view.matrix
    uniforms.reflection.value=view.target.texture
    const period=frame.mobile?1/12:car.other?1/16:quality>=3?1/48:quality>=2?1/32:nan?1/16:1/24
    // Reproject static shores through the saved matrix. In falling snow
    // their contrast is already attenuated by the water shader's mist.
    // A turn, camera cut, change of pool or 8 m of motion still wins.
    const snow=frame.hydro.value.w
    const interval=period*(pools.length&&nearest>380?2+2*snow:1)
    if(view.car===car&&view.camera===car.settings.camera&&view.target.width===width&&t>=view.last&&t-view.last<interval&&view.level===plane.value&&
       Math.abs(view.angle.dot(cam.quaternion))>.99905&&view.position.distanceToSquared(cam.position)<64)return
    view.target.setSize(width,width*9/16)
    view.car=car;view.camera=car.settings.camera;view.last=t;view.level=plane.value
    view.angle.copy(cam.quaternion);view.position.copy(cam.position)
    uniforms.mirrorVP.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    basinView?.(cam,false,seat)
    const previous=gl.getRenderTarget()
    gl.setRenderTarget(view.target)
    try{gl.render(mirror,cam)}finally{gl.setRenderTarget(previous)}
  }}
}
