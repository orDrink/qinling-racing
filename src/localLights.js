import {ShaderChunk} from 'three'

// Restrict just the local-light loops. Keep the sun, sky and material
// lighting untouched. Fall back to Three's default if its chunks change.
export function localLights(predicate){
  const code=ShaderChunk.lights_fragment_begin
  const start=code.indexOf('#if ( NUM_POINT_LIGHTS')
  const end=code.indexOf('#if ( NUM_DIR_LIGHTS')
  if(start<0||end<=start)return code
  return code.slice(0,start)+`
    if(${predicate}){
      ${code.slice(start,end)}
    }
  `+code.slice(end)
}

// Surface vertices are already in survey space. This bound remains valid
// for mirrored cameras, which can be far from the main camera position.
export function lightPavement(shader,uniform,point){
  shader.uniforms.localPool=uniform
  shader.fragmentShader='uniform vec3 localPool;\n'+shader.fragmentShader.replace(
    '#include <lights_fragment_begin>',
    localLights(`dot(${point}.xz-localPool.xy,${point}.xz-localPool.xy)<localPool.z`))
}
