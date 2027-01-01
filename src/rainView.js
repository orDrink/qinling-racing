import {FramebufferTexture,LinearFilter,Matrix4,Vector2,Vector3,Vector4,Color,
  Scene,PerspectiveCamera,Mesh,MeshBasicMaterial,DoubleSide,WebGLRenderTarget} from 'three'
import {roadMirror} from './reflections.js'
import {tunnels,tunnelDepth} from './tunnels.js'

// A screen strip misses low objects beside the camera. Capture just the
// existing rail and cutting batches within 48 m of the car (two tiles at
// most), with unlit vertex colours and no shadow, traffic or terrain pass.
function vergeMirror(tier,uniforms){
  const scene=new Scene(),camera=new PerspectiveCamera(),vp=new Matrix4(),plane=new Vector4()
  const align=roadMirror(camera,vp,plane),clear=new Color()
  const material=new MeshBasicMaterial({side:DoubleSide,vertexColors:true})
  const width=tier>1?416:tier?320:224
  let target
  uniforms.vergeVP={value:vp}
  uniforms.vergePlane={value:plane}
  uniforms.vergeImage={value:null}
  uniforms.vergeMix={value:0}
  function draw(gl,cam,a,dir,tiles){
    uniforms.vergeMix.value=0
    if(!tiles||!align(cam,a.road,dir))return
    let n=0
    for(let i=Math.max(0,Math.floor((a.m-48)/160));i<=Math.floor((a.m+48)/160);i++){
      const deck=tiles[i]?.deck
      if(!deck)continue
      for(const mesh of deck.children){
        if(!mesh.userData.roadSteel&&!mesh.userData.roadCut)continue
        if(!scene.children[n])scene.add(new Mesh(mesh.geometry,material))
        const copy=scene.children[n++]
        copy.geometry=mesh.geometry
        copy.visible=true
      }
    }
    for(let i=n;i<scene.children.length;i++)scene.children[i].visible=false
    if(!n)return
    target??=new WebGLRenderTarget(width,width*9/16)
    const old=gl.getRenderTarget(),alpha=gl.getClearAlpha()
    gl.getClearColor(clear)
    try{
      gl.setRenderTarget(target)
      gl.setClearColor(0,0)
      gl.render(scene,camera)
    }finally{
      gl.setRenderTarget(old)
      gl.setClearColor(clear,alpha)
    }
    uniforms.vergeImage.value=target.texture
    uniforms.vergeMix.value=1
  }
  return {draw,dispose(){target?.dispose();material.dispose()}}
}

// Reuse a strip above the car before the cockpit and HUD for distant scenery.
export function rainView(tier){
  const vp=new Matrix4(),crop=new Vector4(),origin=new Vector2(),size=new Vector2()
  const lastEye=new Vector3(),lastDir=new Vector3(),dir=new Vector3()
  const uniforms={rainVP:{value:vp},rainCrop:{value:crop},rainStrip:{value:null},rainMix:{value:0}}
  const verge=vergeMirror(tier,uniforms)
  let frame,owner,last=-10,due=false,mode,stamp=0,ready=0
  const interval=1/(tier>1?20:tier?15:10)
  function prepare(gl,cam,a,t,enabled,rear,tiles){
    uniforms.rainMix.value=0
    uniforms.vergeMix.value=0
    due=false
    if(rear)return
    if(!gl||!enabled||a.other||a.flight||!(a.weather?.rain>.03)||
       a.stage&&tunnelDepth(tunnels(a.stage.course),a.m)>50){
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
      uniforms.vergeMix.value=ready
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
    verge.draw(gl,cam,a,dir,tiles)
    ready=uniforms.vergeMix.value
    stamp=t;due=true
    return true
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
  return {uniforms,prepare,capture,dispose(){frame?.dispose();verge.dispose()}}
}

export const rainUniforms=`
  uniform mat4 vergeVP;
  uniform vec4 vergePlane;
  uniform sampler2D vergeImage;
  uniform float vergeMix,rainMix;
  vec3 vergeReflection(vec3 base,vec3 point,float dist,vec2 slope,float day){
    if(vergeMix<=0.||dist>=40.)return base;
    vec4 clip=vergeVP*vec4(point,1.);
    vec2 uv=clip.xy/max(.01,clip.w)*.5+.5+slope*.23;
    vec2 edge=abs(uv-.5);
    float mask=(1.-smoothstep(.42,.495,max(edge.x,edge.y)))*step(.01,clip.w)
      *(1.-smoothstep(21.,40.,dist))
      *(1.-smoothstep(.22,1.35,abs(dot(vergePlane,vec4(point,1.)))));
    if(mask<=0.)return base;
    vec4 v=texture2D(vergeImage,uv);
    return base*(1.-mask*v.a)+v.rgb*(.073+.60*day)*mask;
  }
  uniform mat4 rainVP;
  uniform vec4 rainCrop;
  uniform sampler2D rainStrip;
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
