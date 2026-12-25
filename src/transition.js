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
    const coverage=renderer.getContext().getContextAttributes()?.antialias
    const cut=coverage?'gl_FragColor.a = distanceAlpha;':`
      // A fixed pattern for non-multisampled WebViews, with no time jitter.
      if(distanceAlpha < 1. && distanceAlpha <= fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))) discard;
    `
    shader.fragmentShader='varying float distanceAlpha;\n'+shader.fragmentShader.replace('#include <opaque_fragment>','#include <opaque_fragment>\n'+cut)
  }
  return mat
}
