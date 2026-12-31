import {terrainSamples} from './terrainEdges.js'
import {mountainAir} from './seasonLight.js'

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

export function hillsideMaterial(ground,fine,weather,winter,reservoir=0){
  ground.defines={...ground.defines,...fine&&{FINE_RELIEF:1},AIR_WINTER:+winter}
  if(reservoir)ground.defines.SHORE_BASIN=reservoir
  ground.onBeforeCompile=shader=>{
    terrainSamples(shader)
    const vary='centroid varying vec3 reliefPoint; centroid varying float steepness;\n'+
      (fine?'centroid varying float crossBed;\n':'')
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      reliefPoint=position;
      steepness=smoothstep(.095,.405,1.-abs(normal.y));
      #ifdef FINE_RELIEF
        // The first bedding projection collapses as its horizontal axis
        // approaches the face normal. Blend in its perpendicular section.
        crossBed=smoothstep(.39,.89,abs(dot(normal.xz,vec2(.853,-.523))));
      #endif`)
    shader.fragmentShader=vary+weathering+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      #ifdef FOG_EXP2
        // Preserve the *depth* of the DEM even past the visible horizon.
        // At 2.8 optical depths only 0.04% of its colour can reach the eye.
        if(fogDensity*vFogDepth>2.8){
          gl_FragColor=vec4(fogColor*(1.-ridgeShade),1.);
          return;
        }
      #endif`).replace('#include <map_fragment>',`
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
        // Stop sampling the gravel mip chain once a footprint already
        // contains several whole stones. Keep the broad colour variation.
        vec2 stepX=dFdx(soil),stepY=dFdy(soil);
        vec4 detail=vec4(.5,.42,.5,.5);
        if(distance2<160000.){
          vec4 local=textureGrad(map,soil*.135+(broad.rb-.5)*.21,stepX*.135,stepY*.135);
          detail=mix(local,detail,smoothstep(62500.,160000.,distance2));
        }
        float grit=mix(detail.a-.5,detail.g-.42,steepness);
        diffuseColor.rgb*=1.+clamp(grit*.37+(broad.r-.5)*.57+(detail.b-.5)*.31,-.29,.29);
        flakes=mix(detail,turf,.42);
        vec2 bed=beds(p)+(broad.rb-.5)*.32;
        vec2 du=dFdx(bed),dv=dFdy(bed);
        vec2 sideBed=vec2(.019*p.x+.031*p.z-.006*p.y,.086*p.y-.009*p.x+.016*p.z)+(broad.br-.5)*.28;
        vec2 sx=dFdx(sideBed),sy=dFdy(sideBed);
        if(exposed>.015){
          mass=textureGrad(map,bed,du,dv);
          float blend=crossBed*(1.-smoothstep(14400.,78400.,distance2));
          if(blend>.01){
            vec4 crossRock=textureGrad(map,sideBed,sx,sy);
            mass=mix(mass,crossRock,blend);
            flakes=mix(flakes,crossRock,.46*blend);
          }
        }
        heightField=.008*grit+.025*(turf.b-.5);
        // One extra sample only at arm's length from a cut or verge.
        // The shared tile stores gravel boundaries, mineral variation
        // and fine grains. Warp the deposits along the falling slope.
        float nearSoil=(1.-smoothstep(196.,2209.,distance2))*(1.-smoothstep(.045,.19,span));
        if(nearSoil>.001){
          vec2 silt=soil*.46+vec2(turf.b,detail.r)*.135;
          vec4 gritBed=textureGrad(map,silt,stepX*.46,stepY*.46);
          float bare=1.-smoothstep(.88,1.26,vColor.g/max(.01,vColor.r));
          float deposit=smoothstep(.36,.72,turf.r+.38*(detail.b-.5)+.22*bare);
          float chip=smoothstep(.24,.59,gritBed.g)-.47;
          float chips=chip*(.34+.66*deposit);
          float dust=gritBed.a-.5;
          vec3 aggregate=mix(vec3(.80,.88,.96),vec3(1.18,1.03,.82),gritBed.b);
          vec3 wash=vec3(.92,.90,.84)+(chips*.69+dust*.42+(gritBed.r-.5)*.28);
          diffuseColor.rgb*=mix(vec3(1.),wash*aggregate,nearSoil*(.49+.31*bare+.18*exposed));
          heightField+=nearSoil*(.012*chips+.0035*dust);
        }
      #endif
      if(exposed>.015){
        float stone;
        diffuseColor.rgb*=mix(vec3(1.),stoneTint(mass,flakes,span,stone),exposed);
        heightField+=stone*exposed;
      }
      #ifdef SHORE_BASIN
        vec4 gravelBank=vec4(0.);
        // Paint the actual bank, not a horizontal strip. The same elevation
        // interval exposes a wide fan on a gravel bar and a thin seam on rock.
        #if SHORE_BASIN == 1
          float beach=p.y+30.;
          bool basin=p.x>100.&&p.x<2200.&&p.z> -6440.&&p.z< -5010.&&
            dot(p.xz-vec2(2112.5,-5625.5),vec2(.507,.862))< -3.;
        #elif SHORE_BASIN == 2
          float beach=p.y+40.65;
          bool basin=p.x> -1180.&&p.z<1336.-.15*(p.x+960.)&&p.z> -2500.;
          if(p.z>1360.&&p.z<2742.&&p.x> -1400.&&p.x< -866.){
            beach=p.y+78.6+.0155*clamp(p.z-1675.,0.,378.)+.0025*max(0.,p.z-2053.);
            basin=true;
          }
        #else
          float beach=p.y+40.65;
          bool basin=p.x> -5100.&&p.x<540.&&p.z> -3590.&&p.z< -1450.;
        #endif
        if(basin&&beach>-.8&&beach<7.){
          // Damp pebbles at the water's edge, ochre gravel above, then
          // isolated patches of silt. Reuse the existing filtered grain.
          float scatter=flakes.g-.43+.62*(flakes.a-.5);
          float bar=sin(.049*p.x+.117*p.z)+.72*sin(.072*p.x-.083*p.z);
          float fan=clamp(3.48+1.08*bar+4.6*moss+2.75*grain+.76*scatter-1.05*steepness,1.1,5.4);
          float dry=smoothstep(.02,.89,beach+.44*scatter);
          float margin=1.-smoothstep(fan-.93,fan+.94,beach);
          #if SHORE_BASIN == 2
            // Only the wet toe of the low alluvial bench exposes gravel.
            // Fade before the far river turns beyond the detailed survey.
            if(p.z>1360.)margin*=(1.-smoothstep(.12,.71,beach))*(1.-smoothstep(2140.,2700.,p.z));
          #endif
          vec3 sand=mix(vec3(.114,.084,.047),vec3(.426,.294,.13),dry);
          sand=mix(sand,vec3(.286,.229,.143),.42*steepness+.52*smoothstep(.45,.76,turf.b));
          sand*=clamp(.95+.72*scatter+.7*grain,.46,1.47);
          #if AIR_WINTER
            margin*=1.-.74*smoothstep(.13,2.52,beach);
          #endif
          gravelBank=vec4(sand,.85*margin);
          heightField+=margin*scatter*.021;
        }
      #endif
      heightField*=1.-smoothstep(1000.,28000.,distance2);`).replace('#include <color_fragment>',`
      #include <color_fragment>
      #ifdef SHORE_BASIN
        diffuseColor.rgb=mix(diffuseColor.rgb,gravelBank.rgb,gravelBank.a);
      #endif`)
    if(fine)rockNormals(shader)
    mountainAir(shader,weather,winter)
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
      // The cross-section coordinate continues over ledges where a
      // vertical projection alone would stretch an entire layer flat.
      float bankStep=-1.-vMapUv.y;
      vec2 soil=mat2(.86,.51,-.51,.86)*vec2(vMapUv.x,p.y+.29*bankStep);
      vec2 dx=dFdx(soil),dy=dFdy(soil),du=dFdx(vMapUv),dv=dFdy(vMapUv);
      float span=length(fwidth(p));
      float heightField=0.;
      #ifdef FINE_CUT
        vec2 bed=vec2(.047*vMapUv.x+.013*p.y,beds(p).y+.007*bankStep);
        vec2 tx=dFdx(bed),ty=dFdy(bed);
      #endif
      if(vMapUv.y<-.5){
        vec4 rock=textureGrad(rockNoise,soil*.058,dx*.058,dy*.058);
        vec4 mass=rock,flecks=rock;
        #ifdef FINE_CUT
          mass=textureGrad(rockNoise,bed+(rock.rg-.5)*vec2(.09,.036),tx,ty);
          flecks=textureGrad(rockNoise,soil*.28,dx*.28,dy*.28);
        #endif
        vec3 tone=stoneTint(mass,mix(rock,flecks,.59),span,heightField);
        float cap=smoothstep(3.4,6.8,bankStep+2.3*(rock.r-.5)+1.2*(flecks.b-.5));
        #ifdef FINE_CUT
          // Winding sediment follows elevation, breaking up in rougher
          // rock. Reuse the mineral samples instead of another texture.
          float layer=p.y*1.32+.093*vMapUv.x+.24*bankStep+.77*mass.r+.38*rock.g+.14*flecks.r;
          float seam=1.-smoothstep(.014,.12,abs(fract(layer)-.5));
          float vein=seam*smoothstep(.32,.69,mass.b)*(1.-smoothstep(.04,.32,span));
          tone*=1.-.29*vein+.14*(flecks.g-.42);
          heightField-=.014*vein;
        #endif
        diffuseColor.rgb*=mix(tone,vec3(.81,.93,.74)+.37*(rock.b-.5),cap);
        heightField*=(1.-smoothstep(.11,.63,span))*(.79-.49*cap);
      }else diffuseColor.rgb*=textureGrad(map,vMapUv,du,dv).rgb;`)
    if(fine)rockNormals(shader)
  }
}
