import {Vector4} from 'three'

// sRGB reflectance, not final display colours. Separate the forest floor
// from the canopy so a gap in red foliage never exposes an orange lawn.
// The last three crown colours are reserved for evergreens.
export const crowns=[
  [0xf0c7c9,0xdba0a5,0xc1c86a,0xaabd58,0x91af4e,0x739749,0x588044,0x4d7339,0x365c45,0x274a39,0x203d35],
  [0x768734,0x6e822d,0xa0ab46,0x869733,0x687e2c,0x506628,0x445c25,0x354f24,0x294637,0x193a31,0x152f27],
  [0x974737,0x843c35,0xab5b36,0xb77b3e,0xb99a4a,0x9c8848,0x79793b,0x4b6339,0x324f42,0x1d413b,0x163333],
  [0x9db0bc,0xb4bcc5,0xc9d8dd,0xb4c9d2,0x97afbd,0x9badb7,0x849ca9,0x7795a7,0x547586,0x3d606c,0x2f4a55]
]
export const floorTones=[
  [0x889d46,0x748f44,0x667e42,0x506a36,0x436337,0x344f34,0x26452f,0x223d31],
  [0x84913a,0x697d31,0x53692c,0x435924,0x364d22,0x2d4525,0x20382a,0x182f2a],
  [0x78573e,0x755d3b,0x7a653a,0x68633a,0x625b32,0x3c502f,0x2e4134,0x233837],
  [0xc9dbe1,0xbcd4e0,0xb1cbd7,0xa2becc,0xa1b9c4,0x91acbc,0x779aa9,0x628293]
]
export const mist=[0x9bb6c9,0x88acd0,0x9badc0,0xa6c6d7]
export const clearBlue=[0x246caf,0x1164ac,0x276695,0x145777]
export const sunTone=[0xffeed4,0xfff2dd,0xffe6c8,0xfff8e9]

// A shared band of scattered light on crowns and the DEM beneath them.
// Work in linear light before tone mapping. Compute height and distance
// at vertices only, leaving the standard fog to close the far horizon.
export function mountainAir(shader,weather,winter,trees=false,distant=!trees){
  shader.uniforms.airWeather=weather??{value:new Vector4(1,0,0,0)}
  const vary='varying vec2 valleyAir;\n'+(distant?'varying float crestShade;\n':'')
  shader.vertexShader=vary+'uniform vec4 airWeather;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    float depthAir=max(0.,-mvPosition.z-48.);
    float below=cameraPosition.y-${trees?'(instanceMatrix[3].y+position.y*instanceMatrix[1].y)':'position.y'};
    float airDay=airWeather.x*(1.-.58*airWeather.y);
    float fair=1.-max(airWeather.z,airWeather.w);
    float valley=smoothstep(18.,186.,below)*smoothstep(62.,400.,depthAir);
    ${distant?`
    // Keep the blue silhouettes of peaks and their tree lines together
    // even when the intervening valleys have filled with rain.
    float crest=1.-smoothstep(-110.,130.,below);
    crestShade=airWeather.x*airWeather.z*crest*smoothstep(402.,1032.,depthAir)
      *(1.-smoothstep(922.,4152.,depthAir));`:''}
    // A shallow inversion stays down in the valleys as the road climbs.
    valleyAir=vec2(depthAir/(depthAir+${winter?'1060.':'720.'}),valley)
      *airDay*vec2(.28+.72*fair,.38+.62*fair);
  `)
  shader.fragmentShader=vary+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 vapour=${winter?'vec3(.140,.286,.403)':'vec3(.018,.084,.195)'};
    vec3 veil=${winter?'vec3(.71,.835,.904)':'vec3(.46,.573,.715)'};
    outgoingLight=mix(outgoingLight,vapour,valleyAir.x*.82);
    outgoingLight=mix(outgoingLight,veil,valleyAir.y*${winter?'.33':'.27'});
    #include <opaque_fragment>`)
  if(distant)shader.fragmentShader=varyRidge+shader.fragmentShader.replace('#include <fog_fragment>',`
    #include <fog_fragment>
    #ifdef FOG_EXP2
      gl_FragColor.rgb-=fogFactor*fogColor*ridgeShade;
    #endif`)
}

const varyRidge='#define ridgeShade (crestShade*vec3(.248,.168,.125))\n'

// The shade of a copse varies over tens of metres. Reuse the same
// survey position for near and far instances and both race directions.
export function autumnIndex(idx,x,y,z,stand,grove,region=0){
  const band=.87*Math.sin(x*.025+z*.037+y*.051)+.55*Math.sin(z*.046-x*.013)+.64*grove
  return Math.max(0,Math.min(7,Math.floor(2.02+region+idx*.49+.72*stand+1.38*band)))
}
