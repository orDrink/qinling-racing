import {FramebufferTexture,LinearFilter,Matrix4,Vector2,Vector3,Vector4} from 'three'

// On phones reuse a strip of the rendered scene above the car, before the
// cockpit and HUD. No CPU readback, second scene pass or depth texture.
export function rainView(tier){
  const vp=new Matrix4(),crop=new Vector4(),origin=new Vector2(),size=new Vector2()
  const lastEye=new Vector3(),lastDir=new Vector3(),dir=new Vector3()
  const uniforms={rainVP:{value:vp},rainCrop:{value:crop},rainStrip:{value:null},rainMix:{value:0}}
  let frame,owner,last=-10,due=false,mode,stamp=0
  const interval=1/(tier>1?20:tier?15:10)
  function prepare(gl,cam,a,t,enabled,rear){
    uniforms.rainMix.value=0
    due=false
    if(rear)return
    if(!gl||!enabled||a.other||a.flight||!(a.weather?.rain>.03)){
      owner=null
      return
    }
    gl.getDrawingBufferSize(size)
    const width=Math.min(1536,size.x),height=Math.min(480,Math.floor(size.y*.47))
    if(!width||!height)return
    const x=Math.floor((size.x-width)/2),y=Math.floor(size.y*.52)
    cam.getWorldDirection(dir)
    const age=t-last
    if(owner===a&&mode===a.settings.camera&&age>=0&&age<.25&&
      dir.dot(lastDir)>.966&&cam.position.distanceToSquared(lastEye)<81&&
      frame?.image.width===width&&frame.image.height===height){
      uniforms.rainMix.value=1
      if(age<interval)return
    }
    // A dynamic resolution change invalidates the old crop. Only allocate
    // when it is time to capture, never for dry, snowy or split-screen views.
    if(frame?.image.width!==width||frame.image.height!==height){
      frame?.dispose()
      frame=new FramebufferTexture(width,height)
      frame.minFilter=frame.magFilter=LinearFilter
      uniforms.rainStrip.value=frame
    }
    origin.set(x,y)
    stamp=t;due=true
  }
  function capture(gl,cam,a){
    if(!due)return
    due=false
    gl.copyFramebufferToTexture(frame,origin)
    const {width,height}=frame.image
    crop.set(size.x/width,size.y/height,-origin.x/width,-origin.y/height)
    vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    lastEye.copy(cam.position);cam.getWorldDirection(lastDir)
    owner=a;mode=a.settings.camera;last=stamp
  }
  return {uniforms,prepare,capture,dispose:()=>frame?.dispose()}
}

export const rainUniforms=`
  uniform mat4 rainVP;
  uniform vec4 rainCrop;
  uniform sampler2D rainStrip;
  uniform float rainMix;
  // Reproject into the last strip, fading toward the sky at its border.
  vec3 rainScene(vec3 cloud,vec3 point,vec3 ray,float dist,vec2 slope,float film){
    if(rainMix<=.01||dist>=112.)return cloud;
    vec3 sampleAt=point+ray*clamp(1.62*dist+8.,10.,72.);
    vec4 projected=rainVP*vec4(sampleAt,1.);
    vec2 sceneUV=projected.xy/max(.01,projected.w)*.5+.5;
    vec2 uv=sceneUV*rainCrop.xy+rainCrop.zw;
    uv+=slope*vec2(.63,1.2);
    vec2 spread=vec2(.002,.005+.024*film);
    // Evaluate support AFTER distortion, including both blur taps. A
    // rounded footprint blends into the sky without rectangular corners.
    vec2 edge=(uv-.5)/(.5-spread);
    edge*=edge;
    float mask=(1.-smoothstep(.14,.98,dot(edge,edge)))*step(.01,projected.w);
    if(mask<=0.)return cloud;
    vec3 image=texture2D(rainStrip,uv).rgb;
    image=.54*image+.23*(texture2D(rainStrip,uv-spread).rgb+texture2D(rainStrip,uv+spread).rgb);
    return mix(cloud,image*image*vec3(.81,.87,.92),rainMix*mask*(1.-smoothstep(57.,112.,dist)));
  }
`
