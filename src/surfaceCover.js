import {Vector4} from 'three'
import {rainUniforms} from './rainView.js'
import {mirrorUniforms} from './reflections.js'
import {rainFilm} from './wet.js'
import {lightPavement} from './localLights.js'

// Match world-space runoff to the racing surface. A mixed batch can include
// roads, shelters and walls; the triangle slope decides what collects snow.
const paved=new Set(['Muwang access','Avenue streets','Avenue paving','Avenue continuation',
  'road continuation','fork road','G4015 interchange','Beikuanping footbridge',
  'Danjiang arches','summit square','park visitor centre'])
const terrain=new Set(['terrain','graded slopes','tunnel hillside','fields','riverbank'])

export function canopyFootprint(mat,p,side,u,d,width,length,clearance){
  mat.userData.roof={
    roofOrigin:{value:new Vector4(p.x+p.c*side*u+p.s*d,p.z+p.s*side*u-p.c*d,p.y+clearance,side*d)},
    roofOffset:{value:u},
    roofFrame:{value:new Vector4(p.c*side,p.s*side,width*.5,length*.5)}
  }
}

export function surfaceCover(scene,climate,map,paint,rail,covered,{strip,probe,compact,lights,localPool}){
  const runoff={value:map}
  const wetHeader=`
    #define PAVED_SURFACE
    ${compact?'#define COMPACT_ROAD':''}
    ${strip?'#define RAIN_VIEW\n'+rainUniforms:probe?'#define PROJECTED_STREET\n'+mirrorUniforms:''}
    uniform vec2 filmClock;
    uniform vec4 roadLamps[4],vehiclePose;
    uniform vec3 tailState;
  `
  function apply(mat,kind,station=false){
    if(!mat||mat.userData.precipitation)return
    const roof=mat.userData.roof,ground=kind==='ground'
    const reflect=!ground&&kind!=='trim'
    const galvanized=mat===rail&&!!mat.map
    const original=mat.onBeforeCompile,key=mat.customProgramCacheKey()
    mat.userData.precipitation=true
    mat.customProgramCacheKey=()=>[key,'cover',kind,station,!!roof,!!strip,!!probe,compact,galvanized].join(':')
    mat.onBeforeCompile=function(s,renderer){
      original.call(this,s,renderer)
      lightPavement(s,localPool,'outdoor')
      Object.assign(s.uniforms,{climate,runoff},roof)
      if(reflect)Object.assign(s.uniforms,lights,strip,probe)
      const varying='varying vec4 outdoor;\n'
      s.vertexShader=varying+(station?'attribute float exposure;\n':'')+s.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        outdoor=vec4(position,smoothstep(${ground?'.38,.94':'.79,.983'},abs(normal.y)));
        ${station?'outdoor.w*=exposure;':''}
      `)
      const uniforms='uniform vec4 climate;uniform sampler2D runoff;\n'+(roof?'uniform vec4 roofOrigin,roofFrame;uniform float roofOffset;\n':'')
      s.fragmentShader=varying+uniforms+(reflect?wetHeader:'')+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float exposedTop=outdoor.w;
        float snowLayer=0.;
        vec4 coverBed=vec4(0.);
        float tread=0.;
        if(exposedTop*(climate.z+climate.w)>.001){
          coverBed=texture2D(runoff,outdoor.xz*.0581)-.5;
          vec2 groundFilm=coverBed.rg;
          ${roof?`
            vec2 dir=roofFrame.xy,xy=outdoor.xz-roofOrigin.xy;
            vec2 uvRoof=vec2(dot(xy,dir),dot(xy,vec2(-dir.y,dir.x)));
            vec2 border=abs(uvRoof)-roofFrame.zw;
            float shelter=1.-smoothstep(-.48,.16,max(border.x,border.y));
            exposedTop*=1.-.956*shelter*step(outdoor.y,roofOrigin.z);
            ${kind==='bay'?`
              float longitudinal=abs(uvRoof.y);
              float approach=smoothstep(8.,32.,longitudinal);
              float offsetBay=uvRoof.x+roofOffset+2.08+approach*4.16;
              float wheel=abs(abs(offsetBay)-.93+.16*groundFilm.y);
              tread=(1.-smoothstep(.11,.52,wheel))*(1.-smoothstep(14.,30.,longitudinal));
            `:`
              // A service aisle runs between pump islands and the road.
              float along=abs(uvRoof.y-roofOrigin.w);
              float gap=abs(abs(uvRoof.x+roofOffset+2.7)-.83+groundFilm.y*.19);
              tread=(1.-smoothstep(.08,.56,gap))*(1.-smoothstep(10.,15.,along));
            `}
          `:''}
          // Uniform across the entire pass. Skip frost, crust and paint
          // shading in rain, including on the full terrain mesh.
          diffuseColor.rgb*=1.-exposedTop*climate.z*(.32+.24*groundFilm.x+.22*groundFilm.y);
          if(climate.w>0.){
            float powder=climate.w*exposedTop;
            float fall=powder+.36*groundFilm.x+.51*groundFilm.y-.34*tread;
            snowLayer=clamp(powder*(.46+.52*smoothstep(.24,1.14,fall)-.35*tread),0.,1.);
            ${ground?'':`
              // Retain hints of reflective paint and rolled slush. In deep
              // snow the pedestrian markings are faint but still readable.
              float paintTint=smoothstep(.47,.84,max(diffuseColor.r,diffuseColor.g));
              snowLayer*=.94-.24*paintTint;
            `}
            float crust=clamp(.52+.63*coverBed.a+.42*groundFilm.x-.34*tread,0.,1.);
            vec3 frost=mix(vec3(.47,.606,.737),vec3(.795,.862,.923),crust)
              *(.94+.29*groundFilm.y+.17*groundFilm.x+.12*coverBed.b);
            ${ground?`
              // Retain the underlying terraces, diffuse rock bands and scree.
              frost*=.69+.43*sqrt(clamp(diffuseColor.g*2.,0.,1.));
              snowLayer*=.90;
            `:''}
            diffuseColor.rgb=mix(diffuseColor.rgb,frost,snowLayer);
          }
        }
      `).replace('#include <opaque_fragment>',`
        ${reflect?`
        if(climate.z*exposedTop>.001 && dot(vViewPosition,vViewPosition)<14400.){
          vec3 roadPoint=outdoor.xyz;
          vec4 bed=coverBed;
          float dist=length(vViewPosition);
          float nearFilm=1.-smoothstep(15.,67.,dist);
          float water=climate.z*exposedTop*(1.-smoothstep(80.,120.,dist));
          vec3 eye=normalize(vViewPosition);
          float fresnel=1.-clamp(dot(eye,normal),0.,1.);
          fresnel*=fresnel;
          fresnel*=fresnel;
          // Pavers and paint retain more diffuse texture than tarmac.
          // Road markings share the same batch as cycle lanes and kerbs.
          float pale=smoothstep(.15,.62,max(diffuseColor.r,diffuseColor.g));
          vec4 aggregate=texture2D(runoff,roadPoint.zx*.29)-.5;
          float stone=aggregate.g*.63;
          float rough=.59+.29*pale+.21*stone;
          float depth=.55+bed.r-.12*bed.g+.104*aggregate.r+.062*aggregate.g-.066*tread;
          float standing=smoothstep(.535,.865,depth-.71*(1.-water))*(1.-.51*pale);
          float wetGrain=clamp(.97+stone*.57+bed.g*.57-.28*pale,.37,1.32);
          float polished=.24+.63*tread;
          outgoingLight*=1.+water*(stone*.54-.17*standing);
          ${rainFilm}
        }`:''}
        ${galvanized?`
          // Rolled steel occupies a dedicated strip of the fitting atlas.
          // Its facets reflect the sky at grazing angles and darker earth
          // below. Retain local illumination in shade and inside tunnels.
          if(vMapUv.x>.075&&vMapUv.x<.253){
            vec3 eyeDir=normalize(vViewPosition);
            float sheen=1.-abs(dot(eyeDir,normal));
            float sky=smoothstep(-.27,.52,inverseTransformDirection(reflect(-eyeDir,normal),viewMatrix).y);
            outgoingLight*=vec3(.94,.981,1.)+vec3(.25,.31,.36)*sky
              +vec3(.38,.42,.49)*sheen*sheen*(1.-snowLayer);
          }
        `:''}
        if(climate.w>0.)outgoingLight/=1.+max(outgoingLight-.53,vec3(0.))*snowLayer;
        #include <opaque_fragment>
      `)
    }
  }
  // The main road tiles are streamed after this pass. Their shared paint
  // and guardrail materials must be installed even on a cold start.
  apply(paint,'paved',covered)
  apply(rail,'paved',covered)
  scene.traverse(o=>{
    const m=o.material
    if(!o.isMesh||!m?.isMeshLambertMaterial||m.userData.asphalt||m.userData.precipitation)return
    const data=o.userData
    if(data.bay)apply(m,'bay')
    else if(terrain.has(o.name))apply(m,'ground')
    else if(data.crossing||data.deck||data.sites||paved.has(o.name)||m.userData.outdoor)apply(m,'paved')
    else if(o.name==='Avenue details'||o.name==='Xiane shopfronts'||o.name==='Xiane street fittings')apply(m,'trim')
  })
}
