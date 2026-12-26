import {terrainSamples} from './terrainEdges.js'

// The graded mesh contains a mix of 2 m shoulders, clipped parcels and
// much larger DEM faces. Measure horizon angles, not raw elevation steps.
// For one-ring interior vertices each directed half-edge occurs just once.
// This also includes the actual extension strips beyond the baked DEM.
export function valleyShade(g){
  const p=g.attributes.position.array,n=g.attributes.normal.array,c=g.attributes.color.array
  const count=p.length/3,index=g.index.array
  const horizon=new Float32Array(count),degree=new Uint8Array(count)
  for(let j=0;j<index.length;j+=3){
    let i=index[j+2]
    for(let k=j;k<j+3;k++){
      const next=index[k],a=i*3,b=next*3
      const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
      // The dot with the local tangent normal vanishes on planar slopes.
      const h=(x*n[a]+y*n[a+1]+z*n[a+2])/Math.sqrt(1+x*x+y*y+z*z)
      horizon[i]+=n[a+1]<0?-h:h
      degree[i]++
      i=next
    }
  }
  for(let i=0,j=0;i<count;i++,j+=3){
    const a=horizon[i]/Math.max(3,degree[i])
    // Shade ravines and retain a weaker cool sky bounce from above.
    const shade=Math.min(.31,Math.max(-.115,a*2.1))
    c[j]*=1-shade*1.09;c[j+1]*=1-shade;c[j+2]*=1-shade*.73
  }
}

// Fracture planes cross the rock in world space so they continue across
// adjacent mesh tiles. Fade subpixel joints before they turn into moire.
const weathering=`
  vec3 strata(vec3 p, vec4 grain, float span){
    float vein=p.y+.169*p.x-.084*p.z;
    vec2 offset=grain.rb-.5;
    float h=vein+.41*offset.x+.16*offset.y;
    float seam=abs(fract(h*.92)-.5);
    float fissure=(1.-smoothstep(.013,.082,seam))*(1.-smoothstep(.085,.55,span));
    float bed=abs(fract((vein+.27*offset.x)*.227)-.5);
    float fold=1.-smoothstep(.015,.14,bed);
    float flank=1.-smoothstep(.021,.061,abs(fract(.412*p.x+.265*p.z+.12*p.y+.35*offset.x)-.5));
    flank*=(1.-smoothstep(.066,.39,span))*smoothstep(.22,.49,grain.b);
    float rust=smoothstep(.28,.67,grain.r);
    float stress=(1.-smoothstep(.58,2.65,span));
    float pits=grain.g-.35;
    vec3 stone=vec3(.945,.98,1.015)+vec3(.17,.033,-.105)*rust;
    stone*=1.+offset.y*.52+pits*.41+offset.x*.45;
    stone*=1.-.32*fissure-(.18+.19*grain.b)*flank-.24*fold*stress;
    stone+=vec3(.09,.08,.062)*stress*(1.-smoothstep(.0,.024,abs(bed-.083)));
    return stone;
  }
`

export function hillsideMaterial(ground,fine){
  if(fine)ground.defines={FINE_RELIEF:1}
  ground.onBeforeCompile=shader=>{
    terrainSamples(shader)
    const vary='centroid varying vec3 reliefPoint; centroid varying float steepness;\n'
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      reliefPoint=position;
      steepness=smoothstep(.095,.405,1.-abs(normal.y));`)
    shader.fragmentShader=vary+weathering+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 p=reliefPoint;
      vec2 soil=mat2(.61,.79,-.79,.61)*p.xz+vec2(p.y*.67,-p.y*.31);
      vec4 turf=texture2D(map,soil*.029);
      float grain=(turf.b-.5)*.34+(turf.a-.5)*.23;
      float moss=turf.r-.5;
      diffuseColor.rgb*=vec3(.91,.915,.925)+grain+vec3(.59,.36,.29)*moss;
      float distance2=dot(p-cameraPosition,p-cameraPosition);
      float exposed=steepness*(1.-smoothstep(60000.,800000.,distance2));
      // Derivatives must run in uniform flow, outside the rock branch.
      float span=length(fwidth(p));
      vec4 flakes=turf;
      #ifdef FINE_RELIEF
        vec4 detail=texture2D(map,soil*.135);
        vec4 broad=texture2D(map,soil*.0029);
        float grit=mix(detail.a-.5,detail.g-.36,steepness);
        diffuseColor.rgb*=1.+clamp(grit*.37+(broad.r-.5)*.47+(detail.b-.5)*.31,-.29,.29);
        flakes=mix(detail,turf,.42);
      #endif
      if(exposed>.015){
        diffuseColor.rgb*=mix(vec3(1.),strata(p,flakes,span),exposed);
      }`)
  }
}

// Retaining walls and adjoining natural cuts share their draw and fade.
// A negative V selects exposed stone instead of the masonry atlas.
export function cuttingMaterial(masonry,texture,fine){
  if(fine)masonry.defines={FINE_CUT:1}
  masonry.onBeforeCompile=shader=>{
    terrainSamples(shader)
    shader.uniforms.rockNoise={value:texture}
    const vary='centroid varying vec3 cutting;\n'
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncutting=position;')
    shader.fragmentShader=vary+'uniform sampler2D rockNoise;\n'+weathering+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 p=cutting;
      vec2 soil=mat2(.77,.63,-.63,.77)*p.xz+vec2(.35,-.96)*p.y;
      vec2 dx=dFdx(soil),dy=dFdy(soil),du=dFdx(vMapUv),dv=dFdy(vMapUv);
      float span=length(fwidth(p));
      if(vMapUv.y<-.5){
        vec4 rock=textureGrad(rockNoise,soil*.058,dx*.058,dy*.058);
        vec3 tint=strata(p,rock,span);
        #ifdef FINE_CUT
          vec4 flecks=textureGrad(rockNoise,soil*.28,dx*.28,dy*.28);
          tint*=.84+flecks.g*.32+(flecks.a-.42)*.52;
          float chipped=smoothstep(.42,.66,flecks.g+.23*(rock.b-.5));
          tint*=.93+.16*chipped;
        #endif
        diffuseColor.rgb*=tint;
      }else diffuseColor.rgb*=textureGrad(map,vMapUv,du,dv).rgb;`)
  }
}
