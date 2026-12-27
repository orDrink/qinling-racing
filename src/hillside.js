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

// Follow changes in mineral density instead of drawing two families of
// equally spaced joints across every slope. The channels are mip-filtered
// world-space fields. A seam can split or taper out as the rock changes.
const weathering=`
  vec3 stoneTint(vec4 mass,vec4 grain,float span,out float relief){
    vec3 vein=vec3(mass.r-.50,mass.b-.50,grain.b-.50);
    float weather=dot(vein,vec3(1.,.42,.24));
    float grainSize=1.-smoothstep(.055,.52,span);
    float fracture=(1.-smoothstep(.006,.052,abs(weather)))
                   *smoothstep(-.11,.22,grain.r-.43+vein.y*.55)*grainSize;
    float plane=smoothstep(-.11,.18,weather)-.5;
    float pits=grain.g-.42;
    float patina=smoothstep(-.28,.15,vein.x-.53*vein.y);
    vec3 rock=mix(vec3(.88,.97,1.09),vec3(1.11,1.,.83),patina);
    relief=.083*plane+.043*vein.z+.018*pits-.012*fracture;
    rock*=.99+.31*plane+.42*vein.z+(.34*pits+.34*(grain.a-.5)-.33*fracture)*grainSize;
    return rock;
  }
  // A tilted exposure cuts the beds at a slightly different angle from
  // one valley to the next. The broad field bends the finer bands.
  vec2 beds(vec3 p){
    return vec2(.031*p.x-.019*p.z+.005*p.y,.014*p.x+.009*p.z+.102*p.y);
  }
`

// Perturb only the light response. Work in the tangent plane of the
// actual face, including vertical cuts, without a tangent vertex buffer.
// Limit the slope at silhouettes or at the boundary of two materials.
function rockNormals(shader){
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
    #include <normal_fragment_begin>
    vec3 dX=-dFdx(vViewPosition),dY=-dFdy(vViewPosition);
    vec3 tu=cross(dY,normal),tv=cross(normal,dX);
    float det=dot(dX,tu);
    vec3 tilt=dFdx(heightField)*tu+dFdy(heightField)*tv;
    float limit=max(1e-8,max(abs(det),2.15*length(tilt)));
    normal=normalize(normal-tilt*(sign(det)/limit));`)
}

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
      float span=length(fwidth(p));
      float heightField=0.;
      vec4 flakes=turf;
      vec4 mass=turf;
      #ifdef FINE_RELIEF
        vec4 broad=texture2D(map,soil*.0029);
        vec4 detail=texture2D(map,soil*.135+(broad.rb-.5)*.21);
        float grit=mix(detail.a-.5,detail.g-.42,steepness);
        diffuseColor.rgb*=1.+clamp(grit*.37+(broad.r-.5)*.57+(detail.b-.5)*.31,-.29,.29);
        flakes=mix(detail,turf,.42);
        vec2 bed=beds(p)+(broad.rb-.5)*.32;
        vec2 du=dFdx(bed),dv=dFdy(bed);
        if(exposed>.015)mass=textureGrad(map,bed,du,dv);
        heightField=.008*grit+.025*(turf.b-.5);
      #endif
      if(exposed>.015){
        float stone;
        diffuseColor.rgb*=mix(vec3(1.),stoneTint(mass,flakes,span,stone),exposed);
        heightField+=stone*exposed;
      }
      heightField*=1.-smoothstep(1000.,28000.,distance2);`)
    if(fine)rockNormals(shader)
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
      // Use distance along the surveyed cut so no road orientation can
      // collapse a vertical face into one stretched texture column.
      vec2 soil=mat2(.86,.51,-.51,.86)*vec2(vMapUv.x,p.y);
      vec2 dx=dFdx(soil),dy=dFdy(soil),du=dFdx(vMapUv),dv=dFdy(vMapUv);
      float span=length(fwidth(p));
      float heightField=0.;
      #ifdef FINE_CUT
        vec2 bed=vec2(.047*vMapUv.x+.013*p.y,beds(p).y);
        vec2 tx=dFdx(bed),ty=dFdy(bed);
      #endif
      if(vMapUv.y<-.5){
        vec4 rock=textureGrad(rockNoise,soil*.058,dx*.058,dy*.058);
        vec4 mass=rock,flecks=rock;
        #ifdef FINE_CUT
          mass=textureGrad(rockNoise,bed+(rock.rg-.5)*vec2(.057,.008),tx,ty);
          flecks=textureGrad(rockNoise,soil*.28,dx*.28,dy*.28);
        #endif
        diffuseColor.rgb*=stoneTint(mass,mix(rock,flecks,.59),span,heightField);
        heightField*=1.-smoothstep(.14,.68,span);
      }else diffuseColor.rgb*=textureGrad(map,vMapUv,du,dv).rgb;`)
    if(fine)rockNormals(shader)
  }
}
