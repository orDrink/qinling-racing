import * as T from 'three'

// One static seed per particle. Each eye samples the same moving world field,
// including after a pause, a camera change or a second split-screen draw.
export function precipitation(scene,level,compact,portals){
  const count=compact?1120:level<2?1840:level===2?2640:3360
  const geo=new T.InstancedBufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0],3))
  geo.setIndex([0,1,2,0,2,3])
  let state=6413
  const seeds=Float32Array.from({length:count*4},(_,i)=>{
    state=(Math.imul(state,1664525)+1013904223)>>>0
    return i%4===3?(i-.5)/(count*4):state/4294967296
  })
  geo.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4))
  const fall=new T.Vector4(),velocity=new T.Vector3(),portal=new T.Vector4()
  const pixelScale={value:.002},viewport=new T.Vector4()
  const mat=new T.ShaderMaterial({
    uniforms:{fall:{value:fall},velocity:{value:velocity},portal:{value:portal},
      pixelScale,span:{value:compact?34:46}},
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec4 seed;
      uniform vec4 fall,portal;
      uniform vec3 velocity;
      uniform float pixelScale,span;
      varying vec4 tint;
      varying vec2 uvDrop;
      void main(){
        bool snow=fall.y>.5;
        float t=fall.x;
        float size=fract(dot(seed.xyz,vec3(17.35,74.1,12.44)));
        vec3 wind=snow?vec3(.53,-1.12-1.65*size,.18):vec3(1.46,-14.-7.*size,.42);
        vec3 drift=wind*t;
        if(snow){
          vec2 phase=seed.zx*6.2832+t*vec2(1.08,1.64);
          drift.xz+=sin(phase)*vec2(.49,.32);
          wind.xz+=cos(phase)*vec2(.5292,.5248);
        }
        // Wrap independently of road elevation. Fade all six boundary
        // faces before a particle reappears on the other side of the box.
        vec3 box=vec3(span,18.,span);
        vec3 delta=(fract(seed.xyz+(drift-cameraPosition)/box+.5)-.5)*box;
        vec3 eye=mat3(viewMatrix)*delta;
        float d=-eye.z;
        float edge=max(max(abs(delta.x),abs(delta.z))/span,abs(delta.y)/18.);
        float fade=(1.-smoothstep(.40,.5,edge))*smoothstep(1.1,3.8,d);
        // A projected tip cannot extend past the tunnel mouth, including
        // when the chase camera and the driver are on opposite sides.
        if(portal.z!=0.||portal.w!=0.){
          float inside=dot(cameraPosition.xz+delta.xz-portal.xy,portal.zw);
          fade*=1.-smoothstep(-1.15,-.38,inside);
        }
        if(fade<=0.){
          gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
        // Project the relative velocity onto the image plane. Approaching
        // flakes move radially and a lateral skid tilts the rain streaks.
        vec3 flow=mat3(viewMatrix)*(wind-velocity);
        vec2 travel=flow.xy+eye.xy*(flow.z/d);
        float speed=length(travel);
        vec2 along=speed>.001?travel/speed:vec2(0.,1.);
        vec2 side=vec2(along.y,-along.x);
        float px=d*pixelScale;
        float radius=snow?.014+.022*size:.003+.005*size;
        radius=clamp(radius,px*.86,px*(snow?4.6:1.56));
        float reach=min((snow?.0016:.008)*speed,d*(snow?.0025:.022));
        eye.xy+=along*position.y*(radius+reach)+side*position.x*radius;
        gl_Position=projectionMatrix*vec4(eye,1.);
        uvDrop=position.xy;
        float coverage=.14+.86*fall.z;
        fade*=smoothstep(0.,.1,coverage-seed.w)*smoothstep(.0,.2,fall.z);
        float light=mix(.45,1.,fall.w);
        float alpha=snow?.53+.40*size:.18+.22*size;
        tint=vec4((snow?vec3(.94,.97,1.):vec3(.68,.79,.92))*light,fade*alpha);
      }`,
    fragmentShader:`
      varying vec4 tint;
      varying vec2 uvDrop;
      void main(){
        float mask=1.-smoothstep(.035,1.,dot(uvDrop,uvDrop));
        gl_FragColor=vec4(tint.rgb,tint.a*mask);
        #include <colorspace_fragment>
      }`
  })
  const field=new T.Mesh(geo,mat)
  field.name='precipitation'
  field.frustumCulled=field.visible=false
  field.userData.skipReflection=true
  field.onBeforeRender=(gl,_,cam)=>{
    gl.getCurrentViewport(viewport)
    pixelScale.value=2/(Math.max(1,viewport.w)*cam.projectionMatrix.elements[5])
  }
  scene.add(field)
  return (a,t,enabled,depth,rain,snow,day,c,s)=>{
    const storm=rain+snow
    // Includes the longer chase arm on a semi-trailer.
    field.visible=enabled&&storm>.01&&depth<51
    if(!field.visible)return
    const mouth=portals.find(p=>Math.abs(a.m-p.m)<51)
    if(mouth)portal.set(mouth.x,mouth.z,mouth.s*mouth.dir,-mouth.c*mouth.dir)
    else portal.set(0,0,0,0)
    fall.set(t,snow>0?1:0,storm,day)
    velocity.set(a.u*s+a.v*c,0,a.v*s-a.u*c)
    geo.instanceCount=Math.ceil(count*(.14+.86*storm))
  }
}
