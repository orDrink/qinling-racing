// Shared by road tiles and the adjoining paved surfaces. Both use the
// same camera history, rain clock and lights, including on mobile.
export const rainFilm=`
    if(water>.001){
      vec3 worldRay=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      float ripple=0.;
      vec2 slope=bed.ba*.005;
      #ifdef FINE_SURFACE
        slope+=mineral.xy*.006*closeUp;
      #endif
      #if defined(FINE_SURFACE) || defined(RAIN_VIEW) || defined(PAVED_SURFACE)
        if(climate.z>.01&&nearFilm>0.){
          // Offset adjacent rows. Each impact gets its own radius, quiet
          // interval and strength, with a second front only in deeper pools.
          vec2 drops=roadPoint.xz*2.45;
          drops.x+=.417*floor(drops.y);
          vec2 tile=floor(drops);
          vec3 seed=fract(vec3(tile.xyx)*vec3(.1031,.103,.0973));
          seed+=dot(seed,seed.yzx+33.33);
          seed=fract((seed.xxy+seed.yzz)*seed.zyx);
          float radius=.123+.142*seed.z;
          vec2 d=fract(drops)-(.5+(.88-2.*radius)*(seed.xy-.5));
          float tick=fract(filmClock.x*(.95+.65*seed.x)+seed.z)*(1.08+.83*seed.y);
          float wave=length(d)-tick*radius+.021*bed.g;
          float ring=1.-smoothstep(.003,.039,abs(wave));
          #ifndef COMPACT_ROAD
            ring+=.34*standing*(1.-smoothstep(.003,.028,abs(wave+.073)));
          #endif
          ring*=nearFilm*max(0.,1.-tick)*(.45+.55*seed.z);
          ripple=ring*(.067+.933*standing);
          slope+=d*wave*ring*(8.+16.*standing);
        }
      #endif
      float day=climate.x,twilight=climate.y;
      float horizon=1.-smoothstep(.025,.64,worldRay.y);
      vec3 greySky=mix(vec3(.13,.18,.24),vec3(.49,.56,.62),horizon);
      vec3 reflection=mix(vec3(.011,.022,.049),greySky,day)+vec3(.14,.054,.014)*twilight;
      float envStrength=filmClock.y;
      // Retain the cloudy sky where the captured view runs out.
      reflection*=.58+.42*smoothstep(-.04,.26,worldRay.y+bed.g*.022);
      #ifdef RAIN_VIEW
        float film=1.-standing;
        slope+=aggregate.ba*(.012+.019*film)+vec2(bed.g,stone)*vec2(.005,.024);
        float haze=smoothstep(.035,.32,worldRay.y+slope.y);
        #ifdef PAVED_SURFACE
          float flank=1.;
        #else
          float flank=smoothstep(.11,.49,abs(laneUV.x-.5));
        #endif
        vec3 verge=mix(vec3(.018,.033,.034),vec3(.078,.099,.12),haze);
        reflection=mix(verge*(.085+.915*day),reflection,
          clamp(.44+.49*haze-.25*flank+.14*aggregate.r+.1*bed.b,.18,.94));
        reflection=rainScene(reflection,roadPoint,worldRay,dist,slope,film);
        reflection=vergeReflection(reflection,roadPoint,dist,slope,day);
      #endif
      #ifdef PROJECTED_STREET
        if(streetAmount>.01){
          vec4 projected=streetVP*vec4(roadPoint,1.);
          vec2 suv=projected.xy/max(.01,projected.w)*.5+.5;
          float offPlane=abs(dot(vec4(roadPoint,1.),streetPlane));
          // At grazing angles a thin steel rail spans only a few texels.
          // Keep the sharp core and scatter the outer lobe over rough stone.
          float blur=.0011+(.003+.005*rough)*(1.-standing);
          suv+=(slope+vec2(bed.b,stone)*vec2(.004,.026)*(1.-standing))*(.35+.48*nearFilm);
          vec2 edge=(suv-.5)/(.5-blur);
          edge*=edge;
          float mask=(1.-smoothstep(.35,.99,dot(edge,edge)))*step(.01,projected.w)
            *(1.-smoothstep(.22,1.35,offPlane));
          // Sloping approaches and the edge of the capture have zero
          // weight. Avoid all three taps there, retaining the soft fade.
          if(mask>0.){
            vec3 reflected=texture2D(streetImage,suv).rgb*.58;
            reflected+=(texture2D(streetImage,suv+vec2(.0012,blur)).rgb+
              texture2D(streetImage,suv-vec2(.0012,blur)).rgb)*.21;
            reflection=mix(reflection,reflected*vec3(.92,.965,1.),mask*streetAmount);
          }
        }
      #endif
      // A diffuse penumbra surrounds each pool. Break the reflection
      // gradually over the wet aggregate, including in shallow puddles.
      float meniscus=4.*standing*(1.-standing)*nearFilm;
      float base=.079+.41*fresnel+.067*polished;
      float gloss=mix(base*wetGrain,.36+.52*fresnel,standing);
      #ifdef RAIN_VIEW
        gloss=mix((.061+.46*fresnel+.069*polished)*wetGrain,.36+.53*fresnel,standing);
        outgoingLight*=1.-water*(.22+.054*aggregate.r);
        ripple*=.89;
      #endif
      #ifdef LOOSE_SURFACE
        gloss*=.15+.85*max(loosePool,standing);
      #endif
      float smoothness=water*mix(.56,1.,envStrength);
      float blend=clamp(gloss*smoothness,0.,.92);
      outgoingLight*=1.-water*(.085+.13*meniscus+.042*bed.g);
      outgoingLight=mix(outgoingLight,reflection,blend);
      outgoingLight+=water*meniscus*(.015+.024*fresnel)*reflection;
      outgoingLight+=ripple*vec3(.13,.17,.20)*water*(.13+.87*day);

      // Reflect each active lamp about the road normal. The highlight is
      // narrow in azimuth but spreads along the asphalt towards the viewer.
      float breakup=clamp(.9+1.28*stone+1.34*bed.g+.29*bed.b,.06,1.62);
      float shine=smoothness*mix(breakup,.88+.33*bed.g,standing);
        if(day<.97&&dist<115.){
          float lamps=0.;
          #ifdef COMPACT_ROAD
          for(int lightIndex=1;lightIndex<3;lightIndex++){
          #else
          for(int lightIndex=0;lightIndex<4;lightIndex++){
          #endif
            vec4 lamp=roadLamps[lightIndex];
            vec3 toLight=lamp.xyz-roadPoint;
            float range2=max(1.,dot(toLight,toLight));
            vec3 aim=toLight*inversesqrt(range2);
            float az=aim.x*worldRay.z-aim.z*worldRay.x+.025*bed.b;
            float el=aim.y-worldRay.y+.018*bed.a;
            float lobe=1.+az*az*mix(315.,1450.,standing)+el*el*18.;
            lamps+=lamp.w*max(0.,dot(aim,worldRay))/(lobe*lobe*(1.+range2*.0016));
          }
          outgoingLight+=vec3(1.,.61,.255)*lamps*shine*(1.-day)*(.53+1.28*fresnel)
            *(1.-smoothstep(85.,115.,dist));
        }
      vec2 rel=roadPoint.xz-vehiclePose.xy;
      // High beams taper to zero at 36 m, including the outer lobe in 38 m.
      if(dot(rel,rel)<38.*38.){
        float ahead=dot(rel,vehiclePose.zw);
        float lateral=abs(dot(rel,vec2(-vehiclePose.w,vehiclePose.z)));
        float rear=-ahead-tailState.x;
        float lampBand=1.-smoothstep(.035,.29+.093*max(rear,0.),abs(lateral-tailState.y+.15*bed.b));
        float brake=lampBand*smoothstep(-.17,.21,rear)*(1.-smoothstep(.3,2.54+tailState.z*2.3,rear));
        float beam=1.-smoothstep(.25,1.27+.064*max(0.,ahead),abs(lateral-.84));
        beam*=smoothstep(1.8,4.,ahead)*(1.-smoothstep(8.,36.,ahead));
        vec3 spill=vec3(1.,.024,.008)*brake*(.21+.48*tailState.z)*(1.-.53*day)
                  +vec3(.087,.107,.133)*beam*(1.-.82*day);
        outgoingLight+=spill*shine;
      }
    }
`

// Lane coordinates describe traffic wear. Runoff, ice and rain impacts
// are in world space so tile changes and reverse driving cannot move them.
export const weatherSurface=`
  if(climate.z+climate.w>.001){
    float water=climate.z*laneUV.z;
    float snow=climate.w*laneUV.z;
    float dist=length(vViewPosition);
    float nearFilm=1.-smoothstep(15.,67.,dist);
    vec2 bedUV=roadPoint.xz*.0581;
    vec4 bed=texture2D(runoff,bedUV)-.5;
    float stone=clamp(delta*3.1,-.35,.35);
    float speck=bed.g+stone*.48;
    float basin=.5+bed.r+.31*(laneUV.w-.5);
    #ifdef FINE_SURFACE
      basin+=pores.a*.22;
      speck+=mineral.z*.34*closeUp;
    #endif
    #ifdef LINK_DECK
      water*=1.-carry*.76;
    #endif
    float loosePool=0.;
    #ifdef LOOSE_SURFACE
      // A dirt hollow retains brown, still water. Dry ridges stay porous.
      loosePool=hollow;
      basin+=.66*hollow-.33;
    #endif
    float shoulder=smoothstep(.37,.50,abs(laneUV.x-.5));
    float depth=basin+.055*shoulder+.13*(track-.55)-.12*speck;
    // A thin film is continuous. The deeper patches collect in low spots,
    // with ragged edges breaking up the large, nearly flat colour islands.
    #ifdef RAIN_VIEW
      vec4 aggregate=texture2D(runoff,roadPoint.zx*.29)-.5;
      depth+=.104*aggregate.r+.062*aggregate.g-.066*(1.-track);
      float standing=smoothstep(.535,.865,depth-.71*(1.-water));
    #else
      float standing=smoothstep(.502,.858,depth+.078*bed.g-.63*(1.-water));
    #endif
    float wetGrain=clamp(.91+stone*.57+bed.g*.57+.45*(.62-rough),.37,1.32);
    float polished=1.-track;
    if(snow>.001){
      // Each tyre tends to follow the existing grooves with some drift.
      // Displaced snow builds a low lip either side of the polished strip.
      #if defined(LOOSE_SURFACE) || defined(CEMENT_SURFACE)
        float lane=0.;
        float line=(laneUV.x-.5)*1.38;
      #else
        float lane=floor(laneUV.x*lanes);
        float line=fract(laneUV.x*lanes)-.5;
      #endif
      // Traffic settles into separate paths per lane. Use continuous
      // station and packed runoff values so the tracks cross tile seams.
      float drift=sin(laneUV.y*.89+lane*2.39);
      float wander=.045*drift+.061*(laneUV.w-.5)+.029*bed.r;
      float gap=abs(abs(line+wander)-(.226+.018*(laneUV.w-.5)));
      float drifted=clamp(.50+.28*drift+.56*bed.r+.62*(laneUV.w-.5),0.,1.);
      // Sorted snow grains, compacted tracks and a refrozen edge.
      // Use existing mineral and runoff channels, with no extra samplers.
      float grains=clamp(.52*bed.a+.36*bed.b+.58*stone,-.47,.47)*nearFilm;
      float ragged=gap+.057*speck+.034*bed.r+.023*grains+.046*(drifted-.5);
      float rutTop=smoothstep(.035,.126,ragged);
      float compactSnow=smoothstep(.013,.064,ragged);
      float lip=smoothstep(.075,.113,ragged)*(1.-smoothstep(.113,.164,ragged));
      float accumulation=.58*sqrt(snow)+.42*snow;
      float fill=accumulation+.23*shoulder+.61*bed.r+.39*speck+.16*lip+.23*(laneUV.w-.5);
      #ifdef LIT_AVENUE
        // Busier lanes have churned slush between the tyre paths.
        fill-=.28*(1.-shoulder);
      #endif
      float layer=smoothstep(.24,.92,fill-(.90-.43*drifted)*(1.-rutTop))*smoothstep(0.,.31,snow);
      float ridge=(.87+.14*lip+.23*bed.g+.26*stone+.12*bed.b)*(.8+.2*rutTop);
      // Recover incident irradiance so headlamps, light pools and tree
      // shadows still model the snow surface, even during a night stage.
      vec3 irradiance=(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)
        /max(diffuseColor.rgb,vec3(.012));
      // Snow scatters the low beams. Compress only the hot centre of the
      // light and keep the blue-grey skylight out of the wheel channels.
      irradiance/=1.+max(vec3(0.),irradiance-.54)*.94;
      float ledge=nearFilm*lip*(.19+.21*grains);
      float packed=(1.-rutTop)*smoothstep(.16,.73,basin+grains*.31);
      vec3 fresh=mix(vec3(.557,.703,.844),vec3(.924,.943,.945),
        clamp(.53+bed.r*.86+grains*.72+ledge,0.,1.))*ridge;
      fresh*=1.+grains*.29+ledge-.135*(1.-rutTop);
      vec3 slush=mix(vec3(.104,.12,.14),vec3(.41,.39,.363),
        clamp(.18+.51*compactSnow+.23*lip+.46*speck+.46*bed.r,0.,1.));
      slush*=.89+.47*grains+.24*compactSnow;
      vec3 frost=mix(slush,fresh,layer);
      float cover=clamp(snow*(.65+.35*rutTop)+.24*layer,0.,1.);
      outgoingLight=mix(outgoingLight,irradiance*frost,cover);
      // Melt and refreeze in the wheel channels. Loose powder is diffuse.
      polished=(1.-layer)*(.87-.32*compactSnow);
      water=snow*polished;
      standing=.28*packed+.48*smoothstep(.44,.72,basin-.13*speck);
    }
    ${rainFilm}
  }
`
