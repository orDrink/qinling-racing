import * as T from 'three'
import {natureMap} from './natural.js'
import {Batch,vc} from './geometry.js'
import {surroundingGLSL} from './reflections.js'

// One clock for all water, including split-screen, mirrors and replay.
// Map coordinates stay fixed when a render pass or camera changes.
export function waterFrame(scene,tier=0,mobile=false,sun={value:new T.Vector3(-.6,.72,.35)}){
  return scene.userData.waterLight??={
    fine:tier>=2&&!mobile,mobile,tier,hydro:{value:new T.Vector4(1,0,0,0)},
    waterTime:{value:0},sunWater:sun,haze:{value:scene.fog?.color||new T.Color(0xb4cad4)}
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
// Consecutive cross sections share a station measured downstream, even
// where the channel makes a hairpin. No separate polygons for foam.
export class River extends Batch{
  flow=[]
  segment(a,b,depth,edge,run,next){
    for(let i=0;i<3;i++){
      const p=a[i],q=a[i+1],r=b[i+1],s=b[i]
      const l=i?depth:edge,h=i===2?edge:depth
      this.fade(p,s,r,q,l,h)
      this.flow.push(p[3],run,s[3],next,r[3],next,q[3],run)
    }
  }
  surface(scene,clear){
    if(!this.pos.length)return
    const mesh=this.draw(scene,riverMaterial(scene,clear,true))
    mesh.geometry.setAttribute('riverUV',new T.Float32BufferAttribute(this.flow,2))
    mesh.name='mapped river'
    return mesh
  }
}

// Wet gravel and dry banks use one world-space material, also on steep
// embankments. Share the terrain noise, including its filtered mip chain.
export function bankMaterial(scene){
  const mat=vc(),tile=natureMap(),fine=waterFrame(scene).fine
  mat.defines=fine?{BANK_GRAIN:1}:{}
  mat.onBeforeCompile=s=>{
    s.uniforms.bankGrain={value:tile}
    s.vertexShader='varying vec3 bankPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbankPos=position;')
    s.fragmentShader='varying vec3 bankPos; uniform sampler2D bankGrain;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 bp=bankPos.xz;
      vec4 gravel=texture2D(bankGrain,bp*.115);
      diffuseColor.rgb*=.52+.53*gravel.g+.43*gravel.b;
      #ifdef BANK_GRAIN
        vec3 n=abs(inverseTransformDirection(normalize(vNormal),viewMatrix));
        vec4 side=texture2D(bankGrain,vec2(bankPos.x+bankPos.z,bankPos.y)*.115);
        diffuseColor.rgb*=mix(.61+.72*side.g,1.,n.y);
        vec4 grit=texture2D(bankGrain,bp*.56+bankPos.y*vec2(.063,.117));
        diffuseColor.rgb*=.63+.53*grit.a+.23*grit.g;
      #endif`)
  }
  mat.addEventListener('dispose',()=>tile.dispose())
  return mat
}
export function riverMaterial(scene,clear=false,flow=false){
  const frame=waterFrame(scene),uniforms=waterUniforms(frame)
  const probe=frame.fine&&frame.environment
  if(probe)Object.assign(uniforms,probe)
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  mat.defines={...frame.fine&&{FINE_WATER:1},...clear&&{CLEAR_STREAM:1},...flow&&{RIVER_FLOW:1},...probe&&{BANK_REFLECTION:1}}
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms)
    const vary='varying vec3 waterPos;\n'+(flow?'varying vec2 flowUV;\n':'')
    shader.vertexShader=vary+(flow?'attribute vec2 riverUV;\n':'')+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwaterPos=position;'+(flow?'flowUV=riverUV;':''))
    shader.fragmentShader=vary+waves+(probe?surroundingGLSL:'')+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 v=cameraPosition-waterPos;
      float d=max(.01,length(v));
      vec3 eye=v/d;
      vec3 wave=currentWave(waterPos.xz,d);
      float shoal=0.;
      float riffle=0.;
      #ifdef RIVER_FLOW
        float bank=abs(flowUV.x);
        shoal=smoothstep(.51,1.,bank+.08*wave.x);
        #ifdef FINE_WATER
          vec2 downstream=vec2(flowUV.x*.64,(flowUV.y-waterTime*1.18)*.128);
          vec4 drift=texture2D(waterNoise,downstream+wave.xy*.023);
          float reach=1.-smoothstep(47.,155.,d);
          wave.xy+=(drift.br-.5)*(.35+.46*shoal)*reach;
          riffle=reach*smoothstep(.58,.84,drift.g+.13*wave.x)*smoothstep(.69,.97,bank);
        #endif
      #endif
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
        vec3 bottom=mix(vec3(.18,.266,.129),vec3(.323,.356,.216),shoal)*(.36+stones*1.12);
        outgoingLight=mix(outgoingLight,bottom*(.065+hydro.x),min(.81,through+shoal*.27*face)*(1.-storm*.8));
        outgoingLight*=.93+.21*bed.b+.07*wave.z;
      #endif
      float light=.058+.942*hydro.x;
      // Suspended sediment softens the blue contribution of the sky light.
      // Retain bridge shadows and the river-specific depth gradient.
      outgoingLight*=vec3(1.19,1.01,.68);
      vec3 minerals=mix(vec3(.154,.289,.155),vec3(.304,.413,.23),shoal);
      outgoingLight=mix(outgoingLight,minerals*light,(.29+.18*shoal)*(1.-storm*.49));
      vec3 reflection=mix(vec3(.145,.227,.155),vec3(.45,.53,.49),sheen)*daylightWater()*light;
      #ifdef RIVER_FLOW
        // The waterline is already in the strip UVs. Distort its reflected
        // silhouette by the same waves used for the specular highlight.
        float shade=smoothstep(.62,.93,bank+.22*wave.y+.09*wave.x+.19*sheen);
        reflection=mix(reflection,vec3(.042,.093,.048)*light,.86*shade);
      #endif
      #ifdef BANK_REFLECTION
        vec3 ray=reflect(-eye,normalize(vec3(wave.x*.16,1.,wave.y*.19)));
        reflection=surround(reflection,waterPos,ray,.95*(1.-smoothstep(43.,145.,d)));
        reflection*=vec3(1.,1.,.86);
      #endif
      outgoingLight=mix(outgoingLight,reflection,(.17+.51*sheen)*(1.-storm*.38));
      outgoingLight=mix(outgoingLight,vec3(.65,.72,.64)*light,.52*riffle);
      outgoingLight+=light*vec3(.085,.124,.091)*wave.y;
      outgoingLight+=sunGlitter(eye,wave.xy)*vec3(1.,.88,.69)*(.65+.35*sheen);
      #include <opaque_fragment>`)
  }
  mat.addEventListener('dispose',()=>uniforms.waterNoise.value.dispose())
  return mat
}
