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
    const common='centroid varying vec4 plot; centroid varying vec3 cropPoint;\n'
    shader.vertexShader=common+'attribute vec3 cultivation;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      plot=vec4(cultivation,smoothstep(.958,.999,abs(normal.y)));
      cropPoint=position;`)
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
      float zones=coord.x*.064+.075*green;
      float fw=fwidth(zones);
      float berm=(1.-smoothstep(.003,.012+fw*.27,abs(fract(zones)-.5)))
        *(1.-smoothstep(.017,.095,fw));
      float reach=max(fw,fwidth(coord.y)*.033);
      // Keep narrow irrigation berms on level ground. On the slopes
      // follow the mapped terrace contour, never a rectangular lattice.
      float level=1.-slope;
      float border=mix(berm*level,edge,band);
      float seed=clamp(green+.42*speck,-.5,.5);
      // Crossfade two independently filtered row patterns on the move
      // into a terrace. Never stretch a cycle across the whole hillside.
      vec2 lines=vec2(coord.x*1.91,phase*13.)+speck*.18;
      vec2 aa=fwidth(lines);
      vec2 furrow=(1.-smoothstep(vec2(.035),vec2(.21)+aa*.45,abs(fract(lines)-.5)))
        *(1.-smoothstep(vec2(.19),vec2(.82),aa));
      float groove=mix(furrow.x*level,furrow.y,band);
      vec3 albedo=diffuseColor.rgb;
      float variety=seed*(1.-band);
      albedo*=1.+vec3(.37,.24,.19)*variety+.42*speck+.42*green;
      #ifdef FINE_CROPS
        vec4 detail=texture2D(map,coord*.14);
        albedo*=.96+.5*(detail.a-.4)+.34*(detail.r-.5);
      #endif
      if(bank>.5){
        albedo*=.79+.32*phase+green*.25;
      }else if(yard<.5){
        // Dark seedling rows break up at the edges of watered treads.
        float spring=0.;
        #if CROP_YEAR < 2
          float irrigated=1.-step(1.5,kind);
          float low=1.-smoothstep(200.,540.,cropPoint.y);
          spring=irrigated*low*(1.-slope)*(1.-edge)*smoothstep(.15,.56,crop.r+.37*variety);
          #if CROP_YEAR == 1
            spring*=.24;
          #endif
        #endif
        float view=abs(normalize(cameraPosition-cropPoint).y);
        vec3 water=mix(vec3(.35,.49,.49),vec3(.09,.17,.12),view);
        albedo=mix(albedo,water*(.94+speck*.29),spring*(.88-.47*groove));
        #if CROP_YEAR == 3
          albedo*=1.-.06*groove;
        #else
          albedo*=1.-(.21+.17*green)*groove;
        #endif
        if(kind>2.5){
          vec2 orchard=abs(fract(coord*.24)-.5);
          float tree=1.-smoothstep(.18,.34,length(orchard)+speck*.12);
          albedo*=1.-.51*tree*level*(1.-smoothstep(.08,.18,reach));
        }
        albedo*=1.-.29*border;
      }
      diffuseColor.rgb=albedo;`)
  }
}
