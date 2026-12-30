// The same material can be rendered into the antialiased canvas and a
// single-sample offscreen target. Shader compilation may precede both.
const singleSample=new WeakMap()
export function trackSampleCoverage(renderer){
  singleSample.set(renderer,{
    get value(){return renderer.getRenderTarget()?.samples===0}
  })
}
export function fadeFragment(shader,renderer,alpha){
  const dither=`if(${alpha}<1. && ${alpha}<=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))) discard;`
  if(!renderer.getContext().getContextAttributes()?.antialias)return dither
  const coverage=`gl_FragColor.a=${alpha};`
  const mode=singleSample.get(renderer)
  if(!mode)return coverage
  shader.uniforms.singleSampleFade=mode
  shader.fragmentShader='uniform bool singleSampleFade;\n'+shader.fragmentShader
  return `if(singleSampleFade){${dither}}else{${coverage}}`
}

// Fade on the GPU, between CPU culling updates. Use sample coverage so
// overlapping foliage and guardrails still write depth in the opaque pass.
export function distanceFade(mat,start,end,instances=false,enter=0){
  const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey()
  mat.customProgramCacheKey=()=>[key,start,end,instances,enter].join(':')
  mat.userData.fadeEnd=end
  mat.alphaToCoverage=true
  mat.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer)
    const root=instances?'instanceMatrix[3].xz':'(modelMatrix * vec4(transformed,1.)).xz'
    const rise=enter?'smoothstep('+enter+'.0,'+(enter+13)+'.0, eyeRange)':'1.'
    shader.vertexShader='varying float distanceAlpha;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      float eyeRange=length(${root} - cameraPosition.xz);
      distanceAlpha=${rise} * (1.-smoothstep(${start}.0,${end}.0,eyeRange));
    `)
    // Tree cutouts already use an alpha test. Applying a second fractional
    // alpha to every overlapping crown turns distant stands pale. Keep the
    // surviving samples opaque and thin the whole stand with a fixed mask.
    const cut=instances?`
      if(distanceAlpha < 1. && distanceAlpha <= fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))) discard;
      gl_FragColor.a = 1.;
    `:fadeFragment(shader,renderer,'distanceAlpha')
    shader.fragmentShader='varying float distanceAlpha;\n'+shader.fragmentShader.replace('#include <opaque_fragment>','#include <opaque_fragment>\n'+cut)
  }
  return mat
}
