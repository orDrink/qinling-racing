import * as T from 'three'

// Only the main desktop view owns these targets. Sample the resolved depth
// buffer of the normal colour pass, never draw the world a second time.
const vertexShader=`
  varying vec2 tex;
  void main(){
    tex=position.xy*.5+.5;
    gl_Position=vec4(position.xy,0.,1.);
  }`
const common=`
  varying vec2 tex;
  uniform sampler2D picture,zBuffer,mask,glare;
  uniform vec2 pixel,focal,limits;
  uniform vec4 sun;
  uniform vec3 weather;
  uniform bool contact,scatter;
  float eyeZ(vec2 uv){
    float z=texture2D(zBuffer,uv).x;
    return limits.x/(1.-z*(1.-limits.x/limits.y));
  }`
// Estimate the angle between opposing horizons. Sloping pavement has
// opposite gradients which cancel. Reject neighbours across depth breaks
// so a close vehicle cannot cast a black halo onto the far road.
const gather=common+`
  float slope(vec2 uv,float z,float scale){
    float h=z-eyeZ(uv);
    return h*inversesqrt(h*h+scale*scale)*(1.-smoothstep(.55,2.1,abs(h)));
  }
  float pair(vec2 d,float z,float radius){
    return max(0.,slope(tex+d,z,radius)+slope(tex-d,z,radius)-.09);
  }
  vec3 highlights(vec2 uv){
    vec3 c=texture2D(picture,uv).rgb;
    float peak=max(c.r,max(c.g,c.b));
    float threshold=mix(.39,.84,weather.x);
    return min(c,vec3(4.))*smoothstep(threshold*.75,threshold*1.45,peak);
  }
  void main(){
    float occlusion=0.;
    if(contact){
      float z=eyeZ(tex);
      if(z<105.){
        vec2 unit=focal/max(.3,z);
        float r=clamp(18.*pixel.y/unit.y,.105,1.);
        vec2 d=r*unit;
        occlusion=pair(vec2(.52*d.x,0.),z,r*.52)+pair(vec2(0.,.52*d.y),z,r*.52)
          +pair(vec2(.707*d.x,.707*d.y),z,r)+pair(vec2(.707*d.x,-.707*d.y),z,r);
        occlusion=clamp(.202*occlusion,0.,.63)*(1.-smoothstep(48.,105.,z));
      }
    }
    vec3 bright=vec3(0.);
    if(scatter){
      #ifdef COMPACT_OPTICS
        // A single centre tap at 3:1 would skip narrow headlamps and
        // flicker at rooflines. Four bilinear taps span the full footprint.
        vec2 d=pixel*(2./3.);
        bright=.25*(highlights(tex+d)+highlights(tex-d)
          +highlights(tex+vec2(d.x,-d.y))+highlights(tex+vec2(-d.x,d.y)));
      #else
        bright=highlights(tex);
      #endif
      // A distant clear patch close to the projected sun contributes
      // forward scattering. Foreground ridges and buildings occlude it.
      if(sun.z>.001){
        vec2 ray=(sun.xy-tex)*vec2(focal.y/focal.x,1.);
        float angle=length(ray);
        if(angle<.73){
          float trans=0.;
          vec2 stepUV=(sun.xy-tex)*.125;
          for(int i=0;i<8;i++){
            vec2 v=tex+stepUV*(.5+float(i));
            trans+=smoothstep(1400.,4100.,eyeZ(v));
          }
          #ifdef COMPACT_OPTICS
            // Keep the eight horizon tests. Also reject a bright shaft
            // whose coarse centre lands on the car or a nearby wall.
            trans*=smoothstep(30.,340.,eyeZ(tex));
          #endif
          bright+=vec3(1.,.79,.5)*sun.z*(.28*exp(-4.2*angle)*trans+2.*exp(-45.*angle)*step(5.,trans));
        }
      }
    }
    gl_FragColor=vec4(bright*.25,occlusion);
  }`
const diffuse=common+`
  void main(){
    // In compact mode finish the broad blur here, at low resolution.
    #ifdef COMPACT_OPTICS
      vec2 h=pixel*6.;
    #else
      vec2 h=pixel*3.;
    #endif
    vec3 b=texture2D(mask,tex).rgb*4.;
    b+=2.*(texture2D(mask,tex+vec2(h.x,0.)).rgb+texture2D(mask,tex-vec2(h.x,0.)).rgb
          +texture2D(mask,tex+vec2(0.,h.y)).rgb+texture2D(mask,tex-vec2(0.,h.y)).rgb);
    b+=texture2D(mask,tex+h).rgb+texture2D(mask,tex-h).rgb
      +texture2D(mask,tex+vec2(-h.x,h.y)).rgb+texture2D(mask,tex+vec2(h.x,-h.y)).rgb;
    gl_FragColor=vec4(b/16.,1.);
  }`
// Both filters are linear in their source textures. Reconstruct the
// final filter at the mask's resolution, packing visibility into alpha.
// The full-resolution tone mapper then reads a single filtered sample.
const finishMask=common+`
  void main(){
    vec4 result=vec4(0.);
    if(contact){
      vec2 delta=pixel*1.6;
      vec4 shade=vec4(texture2D(mask,tex+delta).a,texture2D(mask,tex-delta).a,
        texture2D(mask,tex+vec2(delta.x,-delta.y)).a,texture2D(mask,tex+vec2(-delta.x,delta.y)).a);
      result.a=.47*texture2D(mask,tex).a+.1325*dot(shade,vec4(1.));
    }
    if(scatter){
      vec2 r=pixel*6.;
      result.rgb=.50*texture2D(glare,tex).rgb+.125*(texture2D(glare,tex+r).rgb+texture2D(glare,tex-r).rgb
          +texture2D(glare,tex+vec2(-r.x,r.y)).rgb+texture2D(glare,tex+vec2(r.x,-r.y)).rgb);
    }
    gl_FragColor=result;
  }`
const composite=common+`
  #ifdef COMPACT_OPTICS
    uniform bool smoothEdges;
    // Resolve high contrast diagonals along their tangent in the existing
    // composite. No extra full-size copy, no filter on low-contrast asphalt.
    vec3 edgeColor(vec3 c){
      vec2 d=pixel*.5;
      const vec3 luma=vec3(.25,.5,.25);
      float nw=dot(texture2D(picture,tex+vec2(-d.x,d.y)).rgb,luma);
      float ne=dot(texture2D(picture,tex+d).rgb,luma);
      float sw=dot(texture2D(picture,tex-d).rgb,luma);
      float se=dot(texture2D(picture,tex+vec2(d.x,-d.y)).rgb,luma);
      float hi=max(max(nw,ne),max(sw,se)),lo=min(min(nw,ne),min(sw,se));
      float range=hi-lo;
      if(range<max(.016,hi*.16))return c;
      vec2 axis=vec2(sw+se-nw-ne,ne+se-nw-sw);
      vec2 stepUV=axis*(pixel*.95)/max(.01,max(abs(axis.x),abs(axis.y)));
      vec3 pairColor=.5*(texture2D(picture,tex+stepUV).rgb+texture2D(picture,tex-stepUV).rgb);
      float delta=abs(dot(pairColor-c,luma));
      return mix(c,pairColor,.62*(1.-smoothstep(.72*range,1.4*range,delta)));
    }
  #endif
  void main(){
    vec3 c=texture2D(picture,tex).rgb;
    #ifdef COMPACT_OPTICS
      if(smoothEdges)c=edgeColor(c);
    #else
      vec4 filtered=texture2D(mask,tex);
    #endif
    if(contact){
      #ifdef COMPACT_OPTICS
        float a=texture2D(mask,tex).a;
      #else
        float a=filtered.a;
      #endif
      c*=1.-a*vec3(1.,.96,.89)/(1.+c*.92);
    }
    if(scatter){
      #ifdef COMPACT_OPTICS
        vec3 bloom=texture2D(glare,tex).rgb*8.;
      #else
        vec3 bloom=filtered.rgb*8.;
      #endif
      c+=bloom*(.101-.054*weather.x+.022*weather.z);
      // Gentle contrast in linear light. Keep dark asphalt readable at
      // night and roll bright clouds and lamp filaments into display white.
      float y=dot(c,vec3(.213,.715,.072));
      c=mix(vec3(y),c,1.025-.048*weather.y);
      c*=1.+.092*(smoothstep(.054,.39,y)-.49);
      vec3 roll=max(c-.68,0.);
      c=min(c,.68)+.32*(1.-exp(-3.125*roll));
    }
    gl_FragColor=vec4(max(c,0.),1.);
    #include <colorspace_fragment>
  }`

export function desktopOptics(gl,compact=false){
  const ctx=gl.getContext()
  // Smaller targets retain multisample coverage. A context without
  // compatible multisampled targets falls back to direct drawing.
  const samples=type=>Array.from(ctx.getInternalformatParameter(ctx.RENDERBUFFER,type,ctx.SAMPLES)||[])
  const depth=samples(ctx.DEPTH_COMPONENT24)
  const formats=samples(ctx.RGBA8).filter(n=>depth.includes(n)&&n>=2)
  if(!formats.length)return null
  const floats=gl.extensions.has('EXT_color_buffer_float')?samples(ctx.RGBA16F).filter(n=>depth.includes(n)&&n>=2):[]
  const tex=(name,value)=>[name,{value}]
  const uniforms=Object.fromEntries([
    tex('picture',null),tex('zBuffer',null),tex('mask',null),tex('glare',null),
    tex('pixel',new T.Vector2()),tex('limits',new T.Vector2()),tex('focal',new T.Vector2()),
    tex('contact',true),tex('scatter',true),tex('sun',new T.Vector4()),tex('weather',new T.Vector3()),
    tex('smoothEdges',false)
  ])
  const screen=new T.Scene(),eye=new T.Camera(),light=new T.Vector3()
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  const programs=[gather,diffuse,composite,finishMask].map(fragmentShader=>new T.ShaderMaterial({
    defines:compact?{COMPACT_OPTICS:1}:{},
    uniforms,vertexShader,fragmentShader,depthTest:false,depthWrite:false,blending:T.NoBlending
  }))
  const quad=new T.Mesh(geo,programs[0])
  quad.frustumCulled=false;screen.add(quad)
  const divisor=compact?3:2
  let frame,mask,glare,filtered
  function clear(){
    frame?.dispose();mask?.dispose();glare?.dispose();filtered?.dispose()
    frame=mask=glare=filtered=null
    uniforms.picture.value=uniforms.mask.value=uniforms.glare.value=uniforms.zBuffer.value=null
  }
  function resize(w,h,outputPixels){
    // Never switch back to expensive MSAA or a wider colour format when
    // dynamic resolution steps down under load on a large Retina display.
    const area=compact&&outputPixels?outputPixels:w*h
    const single=compact&&area>=3000000
    const hdr=floats.length&&area<=4800000
    if(frame?.width===w&&frame?.height===h&&uniforms.smoothEdges.value===single&&
       (frame.texture.type===T.HalfFloatType)===!!hdr)return
    clear()
    // A Retina-sized MSAA world requires both multisample colour/depth
    // attachments and resolved textures. Sample the original textures directly.
    uniforms.smoothEdges.value=single
    frame=new T.WebGLRenderTarget(w,h,{
      type:hdr?T.HalfFloatType:T.UnsignedByteType,
      colorSpace:hdr?T.LinearSRGBColorSpace:T.SRGBColorSpace,
      depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType),
      samples:single?0:Math.min(...(hdr?floats:formats))
    })
    mask=new T.WebGLRenderTarget(Math.ceil(w/divisor),Math.ceil(h/divisor),{depthBuffer:false})
    glare=new T.WebGLRenderTarget(Math.ceil(mask.width/2),Math.ceil(mask.height/2),{depthBuffer:false})
    if(!compact)filtered=new T.WebGLRenderTarget(mask.width,mask.height,{depthBuffer:false})
    uniforms.pixel.value.set(1/w,1/h)
    uniforms.picture.value=frame.texture
    uniforms.zBuffer.value=frame.depthTexture
  }
  function pass(index,target){
    quad.material=programs[index]
    gl.setRenderTarget(target)
    gl.render(screen,eye)
  }
  function draw(scene,cam,sky,weather,effects,outputPixels){
    resize(gl.domElement.width,gl.domElement.height,outputPixels)
    uniforms.contact.value=!!effects.occlusion
    uniforms.scatter.value=!!effects.atmosphere
    const {daylight=1,dusk=0,rain=0,snow=0}=weather||{}
    uniforms.weather.value.set(daylight,dusk,rain)
    uniforms.limits.value.set(cam.near,cam.far)
    const fx=.5*cam.projectionMatrix.elements[0],fy=.5*cam.projectionMatrix.elements[5]
    uniforms.focal.value.set(fx,fy)
    const old=gl.getRenderTarget()
    try{
      gl.setRenderTarget(frame)
      gl.render(scene,cam)
      light.copy(sky).transformDirection(cam.matrixWorldInverse)
      const front=Math.max(.01,-light.z)
      const power=daylight*(.44+.56*dusk)*(1.-.94*Math.max(rain,snow))
      uniforms.sun.value.set(.5+fx*light.x/front,.5+fy*light.y/front,front>.41?power:0,0)
      uniforms.mask.value=uniforms.glare.value=null
      pass(0,mask)
      uniforms.mask.value=mask.texture
      if(effects.atmosphere){
        pass(1,glare)
        uniforms.glare.value=glare.texture
      }
      if(filtered){
        pass(3,filtered)
        uniforms.mask.value=filtered.texture
      }
      pass(2,old)
    }finally{gl.setRenderTarget(old)}
  }
  return {draw,dispose(){clear();geo.dispose();for(const m of programs)m.dispose()}}
}
