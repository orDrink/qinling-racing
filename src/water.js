import * as T from 'three'
import {natureMap} from './natural.js'

// One clock for all water, including split-screen, mirrors and replay.
// Map coordinates stay fixed when a render pass or camera changes.
export function waterFrame(scene,tier=0,mobile=false,sun={value:new T.Vector3(-.6,.72,.35)}){
  return scene.userData.waterLight??={
    fine:tier>=2&&!mobile,mobile,tier,hydro:{value:new T.Vector4(1,0,0,0)},
    waterTime:{value:0},sunWater:sun
  }
}
export function waterUniforms(state){
  const {hydro,waterTime,sunWater}=state
  return {hydro,waterTime,sunWater,waterNoise:{value:natureMap()}}
}

// Filtered, wind-stretched wave slopes. Distant ripples converge to zero
// instead of aliasing into a moving grid. Texture coordinates are in metres.
export const waves=`
  uniform vec4 hydro;
  uniform float waterTime;
  uniform vec3 sunWater;
  uniform sampler2D waterNoise;
  vec3 currentWave(vec2 q,float d){
    vec2 wind=vec2(.017,-.036)*waterTime;
    vec2 p=mat2(.89,-.45,.45,.89)*q;
    vec4 low=texture2D(waterNoise,p*vec2(.027,.085)+wind);
    vec2 slope=low.rb-.5;
    float small=0.;
    #ifdef FINE_WATER
      vec4 high=texture2D(waterNoise,vec2(p.x-p.y*.73,p.y+p.x*.32)*vec2(.062,.19)-wind.yx);
      slope+=vec2(high.b-.5,high.r-.5)*.55;
      small=high.a-.5;
      if(hydro.z>.01&&d<95.){
        vec2 cell=q*1.46;
        float phase=fract(waterTime*1.7+dot(floor(cell),vec2(.732,.449)));
        vec2 delta=fract(cell)-.5;
        float radius=length(delta);
        float ring=(radius-phase*.44);
        float amp=(1.-smoothstep(.012,.078,abs(ring)))*(1.-phase)*hydro.z;
        slope+=delta*amp*(1.-smoothstep(24.,88.,d));
      }
    #endif
    slope*=1.-smoothstep(24.,310.,d);
    return vec3(slope*(1.+hydro.z*.7),small);
  }
  float sunGlitter(vec3 eye,vec2 slope){
    vec3 n=normalize(vec3(slope.x*.32,1.,slope.y*.39));
    float facing=max(dot(reflect(-eye,n),sunWater),0.);
    return (pow(facing,48.)*.18+pow(facing,360.)*1.4)*hydro.x*(1.-.94*(hydro.z+hydro.w));
  }
  vec3 daylightWater(){
    return mix(vec3(.90,1.,1.),vec3(1.16,.87,.69),hydro.y);
  }
`

// River gradient and shoal colour are carried by the strip vertices. Reuse
// the standard material's lighting, bridge shadows, fog and distance fade.
export function riverMaterial(scene,clear=false){
  const frame=waterFrame(scene),uniforms=waterUniforms(frame)
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  mat.defines={...frame.fine&&{FINE_WATER:1},...clear&&{CLEAR_STREAM:1}}
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader='varying vec3 waterPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwaterPos=position;')
    shader.fragmentShader='varying vec3 waterPos;\n'+waves+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 v=cameraPosition-waterPos;
      float d=max(.01,length(v));
      vec3 eye=v/d;
      vec3 wave=currentWave(waterPos.xz,d);
      float face=clamp(abs(eye.y)+wave.y*.16,0.,1.);
      float sheen=pow(1.-face,4.);
      float storm=hydro.z+hydro.w;
      #ifdef FINE_WATER
        vec2 uv=waterPos.xz;
        vec4 bed=texture2D(waterNoise,uv*.034+wave.xy*.016);
        float stones=texture2D(waterNoise,uv*.37+wave.xy*.045).g;
        float bars=smoothstep(.37,.74,bed.r);
        #ifdef CLEAR_STREAM
          float through=(.16+.43*bars)*smoothstep(.04,.48,face);
        #else
          float through=bars*.23*smoothstep(.05,.65,face);
        #endif
        outgoingLight=mix(outgoingLight,vec3(.22,.27,.185)*(.36+stones*1.12)*(.065+hydro.x),through*(1.-storm*.8));
        outgoingLight*=.93+.21*bed.b+.07*wave.z;
      #endif
      float light=.058+.942*hydro.x;
      vec3 reflection=mix(vec3(.152,.251,.23),vec3(.32,.42,.44),sheen);
      outgoingLight=mix(outgoingLight,reflection*daylightWater()*light,(.08+.38*sheen)*(1.-storm*.38));
      outgoingLight+=light*vec3(.085,.124,.091)*wave.y;
      outgoingLight+=sunGlitter(eye,wave.xy)*vec3(1.,.88,.69)*(.65+.35*sheen);
      #include <opaque_fragment>`)
  }
  mat.addEventListener('dispose',()=>uniforms.waterNoise.value.dispose())
  return mat
}
