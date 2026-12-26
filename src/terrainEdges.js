import * as T from 'three'

// Quarter-metre packing can collapse two neighbours onto one column or
// round a very thin face across its longest edge. Retain the triangle order
// used by the field survey, and never modify the packed route buffers.
export function stitchTerrain(xyz,uv,ids,count){
  const parent=new Map()
  const root=i=>{while(parent.has(i))i=parent.get(i);return i}
  for(let j=0;j<count;j+=3){
    const a=ids[j],b=ids[j+1],c=ids[j+2]
    if(a===b||b===c||c===a)continue
    const u=xyz[b*3]-xyz[a*3],v=xyz[b*3+2]-xyz[a*3+2]
    const x=xyz[c*3]-xyz[a*3],z=xyz[c*3+2]-xyz[a*3+2]
    if(u*z-v*x!==0)continue
    for(const [i,k] of [[a,b],[a,c],[b,c]]){
      if(xyz[i*3]!==xyz[k*3]||xyz[i*3+2]!==xyz[k*3+2])continue
      const p=root(i),q=root(k)
      if(p!==q)parent.set(Math.max(p,q),Math.min(p,q))
    }
  }
  if(parent.size)for(let j=0;j<count;j++)ids[j]=root(ids[j])
  // The source triangulation winds clockwise when seen from above. For a
  // rounded sliver, move just the middle point toward its original side.
  for(let j=0;j<count;j+=3){
    let a=ids[j]*3,b=ids[j+1]*3,c=ids[j+2]*3
    if(a===b||b===c||c===a)continue
    const u=xyz[b]-xyz[a],v=xyz[b+2]-xyz[a+2],x=xyz[c]-xyz[a],z=xyz[c+2]-xyz[a+2]
    const area=u*z-v*x
    if(area>0)continue
    const ab=u*u+v*v,ac=x*x+z*z,bc=(x-u)**2+(z-v)**2
    if(bc>ab&&bc>=ac)[a,b,c]=[b,c,a]
    else if(ac>ab)[a,b,c]=[c,a,b]
    const dx=xyz[b]-xyz[a],dz=xyz[b+2]-xyz[a+2],len=Math.hypot(dx,dz)
    if(!len||area<-.28*len)continue
    const t=(.024-area/len)/len
    xyz[c]-=dz*t;xyz[c+2]+=dx*t
    uv[c/3*2]=xyz[c]/26;uv[c/3*2+1]=xyz[c+2]/26
  }
}

// At grazing angles the pixel centre may be outside a tiny triangle even
// though an MSAA sample is inside it. Interpolate lighting, colour and UVs
// at a covered location to avoid extrapolated black or bright edge pixels.
export function terrainSamples(shader){
  const qualify=source=>source.replace(/#include <(color_pars|normal_pars|uv_pars)_(vertex|fragment)>/g,
    (_,name,stage)=>T.ShaderChunk[name+'_'+stage].replace(/\bvarying\s/g,'centroid varying '))
  shader.vertexShader=qualify(shader.vertexShader)
  shader.fragmentShader=qualify(shader.fragmentShader)
}
