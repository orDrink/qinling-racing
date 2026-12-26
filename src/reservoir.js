import * as T from 'three'
import {Batch,col,vc} from './geometry.js'

// Trace the intersection of the *rendered* relief with each water level. This
// keeps reeds rooted on the bank even as the shore winds away from the road.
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
      for(let t=rand()*.65;t<d;t+=(nan?1.55:.58)+rand()*1.5){
        const x=X+t*dx/d,z=Z+t*dz/d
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
          const v=(a,y,b)=>[x+w*a,h+y*w,z+b*w]
          const v1=v(-1,-.33,0),v2=v(.2,-.35,1),v3=v(1.17,-.35,-.2),v4=v(-.1,-.34,-1)
          const l=v(-.32,.39,.1),r=v(.49,.26,-.15)
          shore.quad(v1,v2,r,l,c);shore.quad(l,r,v3,v4,c)
          shore.quad(v1,l,v4,v4,c);shore.quad(v2,v3,r,r,c)
        }
      }
    }
  }
  if(shore.pos.length)shore.draw(scene,vc()).name='shoreline'
}

// A single small colour pass for the reflected landscape. Reuse the actual
// ground, viaduct and dam geometry, excluding cars, UI, particles and shadows.
export function reservoirSurface(land,season,level=-40.65){
  const nan=level===-30,mirror=new T.Scene(),target=new T.WebGLRenderTarget(nan?288:384,nan?162:216)
  mirror.background=col(0xadcbde)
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
  const include=g=>{
    const o=new T.Mesh(g,reflected)
    o.frustumCulled=false;mirror.add(o)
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
  include(basin||land)
  const views=[{target,last:-Infinity,matrix:new T.Matrix4()}]
  const uniforms={brightness:{value:1},rain:{value:0},mirrorVP:{value:new T.Matrix4()},time:{value:0},level:plane,hasMirror:{value:false},reflection:{value:null},
    deep:{value:col(season===3?0x598492:nan?0x22605c:0x166666)}}
  const material=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,
    vertexShader:`varying vec3 wp;varying vec4 clip;
      void main(){
        wp=(modelMatrix*vec4(position,1.)).xyz;
        clip=projectionMatrix*viewMatrix*vec4(wp,1.);
        gl_Position=clip;
      }`,
    fragmentShader:`uniform float time,level,brightness,rain;
      uniform mat4 mirrorVP;
      uniform bool hasMirror;
      uniform sampler2D reflection;
      uniform vec3 deep;
      varying vec3 wp;varying vec4 clip;
      void main(){
        vec3 eye=cameraPosition-wp;
        float d=length(eye),f=clamp(normalize(eye).y,0.,1.);
        vec2 q=wp.xz;
        float ripple=sin(q.x*1.52+sin(q.y*.56+time)+time*.9)+.7*sin(q.y*3.7+q.x*.73-time*.77)+.64*cos(q.x*3.72-q.y*2.6+time);
        vec2 cell=fract(q*1.8)-.5;
        float phase=fract(time*1.7+sin(dot(floor(q*1.8),vec2(11.1,3.72)))*31.);
        ripple+=rain*sin((length(cell)-phase*.48)*59.)*(1.-phase)*2.*(1.-smoothstep(10.,80.,d));
        float gloss=1.-smoothstep(.03,.46,f+.024*ripple);
        vec3 sky=vec3(.32,.56,.74);
        if(hasMirror&&abs(wp.y-level)<.5){
          vec4 old=mirrorVP*vec4(wp,1.);
          vec2 uv=(old.xy/max(.001,old.w))*.5+.5;
          vec2 wave=vec2(sin(q.y+time)*.002,ripple*.009);
          vec3 hill=texture2D(reflection,clamp(uv+wave,vec2(.001),vec2(.999))).rgb;
          sky=mix(sky,hill,.84*(1.-smoothstep(.44,.5,max(abs(uv.x-.5),abs(uv.y-.5)))));
        }
        vec3 water=mix(deep,sky,.23+.54*gloss);
        water+=(.011*ripple+.19*smoothstep(1.98,2.33,ripple))*(1.-.92*smoothstep(24.,215.,d));
        water=mix(water,vec3(.46,.61,.71),smoothstep(280.,1800.,d));
        gl_FragColor=vec4(water*brightness,1.);
        #include <colorspace_fragment>
      }`
  })
  material.addEventListener('dispose',()=>{for(const v of views)v.target.dispose();basin?.dispose();reflected.dispose()})
  return {material,include,draw(gl,cam,car,t,quality,seat=0){
    uniforms.time.value=t
    uniforms.rain.value=car.weather?.rain||0
    uniforms.brightness.value=.094+.906*(car.weather?.daylight??1)
    const near=car.stage.course.key==='nan'?car.m<3400:car.stage.course.key==='xiane'||car.m>8200
    uniforms.hasMirror.value=!!(quality&&near)
    if(!uniforms.hasMirror.value)return
    plane.value=car.z>1336&&car.stage.course.key==='xiane'?-78.6:level
    const width=quality>=3?960:quality>=2?640:nan?288:384
    const view=views[seat]??={target:new T.WebGLRenderTarget(width,width*9/16),last:-Infinity,matrix:new T.Matrix4()}
    uniforms.mirrorVP.value=view.matrix
    uniforms.reflection.value=view.target.texture
    const period=quality>=3?1/48:quality>=2?1/32:nan?1/16:1/24
    if(view.car===car&&view.camera===car.settings.camera&&view.target.width===width&&t-view.last<period&&view.level===plane.value)return
    view.target.setSize(width,width*9/16)
    view.car=car;view.camera=car.settings.camera;view.last=t;view.level=plane.value
    cam.updateMatrixWorld()
    uniforms.mirrorVP.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    gl.setRenderTarget(view.target)
    gl.render(mirror,cam)
    gl.setRenderTarget(null)
  }}
}
