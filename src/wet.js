// The coarse wetness field and the aggregate are locked to the road.
// Only the ripple phase advances. Tire paths stay less wet than their edges.
export const rainFilm=`
  #ifndef LOOSE_SURFACE
    if(wet>.003){
      float dist=length(vViewPosition);
      float nearFilm=1.-smoothstep(17.,81.,dist);
      float smoothFilm=smoothstep(.32,.81,noiseWet+.12*track+.31*(.57-rough));
      float film=climate.z*laneUV.z;
      #ifdef LINK_DECK
        film*=1.-carry*.76;
      #endif
      float gloss=film*(.20+.43*fresnel+.27*smoothFilm+.25*(.64-rough));
      float dusk=climate.y;
      vec3 reflection=mix(vec3(.023,.041,.079),vec3(.22,.31,.40),climate.x)
                      +vec3(.23,.079,.018)*dusk;
      vec3 worldRay=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      float sunDot=max(0.,dot(worldRay,solarAxis));
      reflection+=vec3(1.,.73,.38)*pow(sunDot,32.)*climate.x*.66;
      float breaks=clamp(.83+(grain-.12)*1.55+.25*(.58-rough),.42,1.);
      #ifdef FINE_SURFACE
        vec2 drops=roadPoint.xz*2.25;
        vec2 tile=floor(drops);
        vec3 seed=fract(vec3(tile.xyx)*vec3(.1031,.103,.0973));
        seed+=dot(seed,seed.yzx+33.33);
        seed=fract((seed.xxy+seed.yzz)*seed.zyx);
        vec2 cell=fract(drops)-(.31+.38*seed.xy);
        float tick=fract(filmClock.x*(1.42+.55*seed.x)+seed.z);
        float wave=length(cell)-tick*.26;
        float ripple=(1.-smoothstep(.006,.048,abs(wave)))*(1.-tick)*nearFilm;
        breaks=clamp(breaks+1.8*(aggregate-.118)-.31*ripple,.3,1.);
        outgoingLight+=ripple*vec3(.036,.05,.064)*film*(.25+climate.x);
        #ifdef PROJECTED_STREET
          if(streetAmount>.01){
            vec4 projected=streetVP*vec4(roadPoint,1.);
            vec2 suv=projected.xy/max(.01,projected.w)*.5+.5;
            // Fade on a crest or bank change as the surface departs
            // from the tangent plane used for this particular capture.
            float offPlane=abs(dot(vec4(roadPoint,1.),streetPlane));
            float mask=edgeFade(suv)*step(.01,projected.w)*(1.-smoothstep(.23,1.26,offPlane));
            float blur=.0014+.008*(1.-smoothFilm)+.004*rough;
            vec2 wobble=vec2(mineral.x*.019*closeUp,delta*.146+ripple*.027)+pores.rg*.006;
            suv+=wobble*(.44+.56*nearFilm);
            vec3 reflected=texture2D(streetImage,suv).rgb*.48;
            reflected+=(texture2D(streetImage,suv+vec2(.0012,blur)).rgb+
              texture2D(streetImage,suv-vec2(.0012,blur)).rgb)*.26;
            reflection=mix(reflection,reflected*vec3(.84,.9,.99),mask*streetAmount);
          }
        #endif
      #endif
      float blend=gloss*breaks*(.34+.66*filmClock.y);
      outgoingLight=mix(outgoingLight,reflection,clamp(.68*blend,0.,.68));
      // Forward-only sheen below the low beams. A second, short lobe
      // below each rear lamp stretches as the brakes come on.
      vec2 rel=roadPoint.xz-vehiclePose.xy;
      float ahead=dot(rel,vehiclePose.zw);
      float lateral=abs(dot(rel,vec2(-vehiclePose.w,vehiclePose.z)));
      float rear=-ahead-tailState.x;
      float lampBand=1.-smoothstep(.04,.38+.073*max(rear,0.),abs(lateral-tailState.y));
      float brake=lampBand*smoothstep(-.24,.18,rear)*(1.-smoothstep(.12,2.48+tailState.z*2.,rear));
      float beam=1.-smoothstep(.25,2.+.068*max(0.,ahead),abs(lateral-.84));
      beam*=smoothstep(1.8,4.,ahead)*(1.-smoothstep(8.,36.,ahead));
      vec3 spill=vec3(.69,.024,.006)*brake*(.17+.92*tailState.z)
               +vec3(.074,.101,.156)*beam*(1.-.69*climate.x);
      outgoingLight+=spill*film*breaks*(.42+.58*filmClock.y);
    }
  #endif
`
