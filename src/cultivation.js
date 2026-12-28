import {terrainSamples} from './terrainEdges.js'
import {natureMap} from './natural.js'

// Subplots and wetness are visual estimates on the mapped parcels. Reserve
// the spring water glint for level, lower ground on agricultural parcels.
// Orchards, nurseries, steep banks and yards stay dry.
export function crops(material,season,fine){
  material.map=natureMap()
  material.defines={CROP_YEAR:season,...fine&&{FINE_CROPS:1}}
  material.onBeforeCompile=shader=>{
    terrainSamples(shader)
    const common='centroid varying vec4 plot; centroid varying vec3 cropPoint; varying float fringe;\n'
    shader.vertexShader=common+'attribute vec3 cultivation; attribute float fieldMargin;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      plot=vec4(cultivation,smoothstep(.958,.999,abs(normal.y)));
      cropPoint=position;
      fringe=fieldMargin;`)
    shader.fragmentShader=common+shader.fragmentShader.replace('#include <map_fragment>',`
      // UVs are distances along a survey-aligned bed, in metres. The
      // packed bytes are crop type, position on a tread, terrace strength.
      vec2 coord=vMapUv;
      vec4 crop=texture2D(map,coord*.024);
      float speck=crop.b-.5;
      float green=crop.r-.5;
      float kind=plot.x,phase=plot.y/255.;
      float strength=plot.z/255.;
      float slope=1.-plot.w;
      float band=smoothstep(0.,.36,strength);
      float bank=1.-step(.5,kind);
      float yard=step(3.5,kind);
      float edge=mix(0.,1.-smoothstep(.282,.332,phase),band);
      // Long, offset plots on the valley floor. A narrower spacing and short
      // cross paths distinguish kitchen gardens. Filter before taking fract.
      float garden=1.-step(.5,abs(kind-2.));
      vec2 pitch=mix(vec2(16.,39.),vec2(7.,15.),garden);
      vec2 beds=(coord+vec2(green*.76,speck*.56))/pitch;
      beds.y+=.31*beds.x;
      vec2 widths=fwidth(beds)*pitch;
      vec2 boundary=(fract(beds)-.5)*pitch;
      vec2 sideFade=1.-smoothstep(vec2(.21),vec2(1.8),widths);
      vec2 path=(1.-smoothstep(vec2(.09),.28+widths*.42,abs(boundary)))*sideFade;
      vec2 gutter=(1.-smoothstep(vec2(.04),.21+widths*.45,abs(boundary-.32)))*sideFade;
      float reach=max(widths.x,widths.y);
      float level=1.-slope;
      float bedWeight=level*(1.-band);
      float border=max(path.x,path.y*.68)*bedWeight;
      float drain=max(gutter.x,gutter.y*.6)*bedWeight;
      // Bands follow the actual tread, so a survey boundary can fade into
      // a hillside without continuing a flat irrigation channel across it.
      float phaseWidth=fwidth(phase);
      float toe=smoothstep(.932-phaseWidth*.3,1.,phase)*band;
      float lip=(1.-smoothstep(.275,.322+phaseWidth*.28,phase))*band;
      vec2 bedID=floor(beds+.5);
      float plotTone=fract(dot(mod(bedID,17.),vec2(.381,.217)))-.5;
      plotTone*=bedWeight*(1.-smoothstep(1.,6.,reach));
      float seed=clamp(green+.42*speck,-.5,.5);
      // Crossfade two independently filtered row patterns on the move
      // into a terrace. Never stretch a cycle across the whole hillside.
      vec2 lines=vec2(coord.x*1.91,phase*13.)+speck*.21+green*.32;
      vec2 aa=fwidth(lines);
      vec2 furrow=(1.-smoothstep(vec2(.035),vec2(.21)+aa*.45,abs(fract(lines)-.5)))
        *(1.-smoothstep(vec2(.19),vec2(.82),aa));
      float groove=mix(furrow.x*level,furrow.y,band);
      vec3 albedo=diffuseColor.rgb;
      float variety=seed*(1.-band);
      albedo*=1.+vec3(.37,.24,.19)*variety+.42*speck+.42*green;
      #ifdef FINE_CROPS
        vec4 detail=texture2D(map,coord*.18);
        albedo*=.92+.87*(detail.a-.4)+.47*(detail.r-.5)+.24*(detail.g-.4);
      #endif
      if(bank>.5){
        // Cooler damp soil at the foot and a thin raised grass sill.
        albedo*=.57+1.68*phase+green*.48;
        albedo*=1.+.17*smoothstep(.18,.265,phase)*strength;
      }else if(yard<.5){
        #if CROP_YEAR == 3
          albedo*=1.+plotTone*.11;
        #else
          albedo*=1.+plotTone*vec3(.71,.33,.14);
          albedo*=1.+garden*.26*plotTone;
        #endif
        // Dark seedling rows break up at the edges of watered treads.
        float spring=0.;
        #if CROP_YEAR < 2
          float irrigated=1.-step(1.5,kind);
          float low=1.-smoothstep(200.,540.,cropPoint.y);
          spring=irrigated*low*level*(1.-edge)*smoothstep(.19,.58,crop.r+.41*plotTone+.25*variety);
          #if CROP_YEAR == 1
            spring*=.24;
          #endif
        #endif
        float view=abs(normalize(cameraPosition-cropPoint).y);
        vec3 water=mix(vec3(.34,.47,.52),vec3(.075,.13,.074),smoothstep(.04,.65,view));
        albedo=mix(albedo,water*(.94+speck*.29),spring*(.9-.52*groove));
        #if CROP_YEAR == 3
          albedo*=1.-.06*groove;
        #else
          albedo*=1.-(.22+.16*garden+.23*green)*groove;
        #endif
        if(kind>2.5){
          vec2 orchard=abs(fract(coord*.24)-.5);
          float tree=1.-smoothstep(.18,.34,length(orchard)+speck*.12);
          albedo*=1.-.48*tree*level*(1.-smoothstep(.35,.9,reach));
        }
        #if CROP_YEAR == 3
          vec3 dirt=vec3(.41,.39,.32);
        #else
          vec3 dirt=mix(vec3(.194,.115,.051),vec3(.39,.302,.127),crop.r);
        #endif
        albedo=mix(albedo,dirt*(.82+crop.a*.35),max(border,.45*lip));
        #if CROP_YEAR != 3
          // Wet channel at the inside edge, grass at the outside lip.
          float ditch=1.-smoothstep(.012,.036+phaseWidth*.49,abs(phase-.947+speck*.018));
          float bund=1.-smoothstep(.022,.058+phaseWidth*.47,abs(phase-.293+green*.031));
          float sharp=band*(1.-smoothstep(.025,.21,phaseWidth));
          albedo=mix(albedo,vec3(.066,.091,.023)*(1.+seed*.65),.74*bund*sharp);
          albedo=mix(albedo,vec3(.048,.047,.021),.68*ditch*sharp);
          #if CROP_YEAR == 2
            // Strands of straw left on the drier rows after harvesting.
            float stubble=smoothstep(.06,.12,albedo.b)*smoothstep(.16,.35,albedo.r-albedo.g);
            float swath=abs(fract(phase*4.6+.16*green)-.5);
            albedo*=1.+sharp*stubble*(.48*(1.-smoothstep(.043,.115,swath))-.11);
          #endif
        #endif
        albedo*=1.-.43*drain-.27*toe;
      }
      float cover=smoothstep(.04,.87,fringe+.35*green+.17*speck);
      vec3 verge=diffuseColor.rgb*(.91+.41*green+.28*speck);
      diffuseColor.rgb=mix(verge,albedo,cover);`)
  }
}
