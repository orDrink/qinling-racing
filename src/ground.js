// Query the actual triangle under a world-space point after the yards,
// rivers and road cuts have been graded. Large mountain triangles go into
// coarser cells so that a single far ridge never fills thousands of bins.
export function groundSampler(geometry){
  const p=geometry.attributes.position.array,ids=geometry.index.array
  const grids=[12,96,768,6144].map(size=>({size,bins:new Map()}))
  for(let i=0;i<ids.length;i+=3){
    const a=ids[i]*3,b=ids[i+1]*3,c=ids[i+2]*3
    const x0=Math.min(p[a],p[b],p[c]),x1=Math.max(p[a],p[b],p[c])
    const z0=Math.min(p[a+2],p[b+2],p[c+2]),z1=Math.max(p[a+2],p[b+2],p[c+2])
    const span=Math.max(x1-x0,z1-z0)
    const {size,bins}=grids[span<24?0:span<192?1:span<1536?2:3]
    for(let x=Math.floor(x0/size);x<=Math.floor(x1/size);x++)
      for(let z=Math.floor(z0/size);z<=Math.floor(z1/size);z++){
        const key=x+z*4096
        let list=bins.get(key)
        if(!list){list=[];bins.set(key,list)}
        list.push(i)
      }
  }
  const colors=geometry.attributes.color?.array
  return (x,z,tint,face)=>{
    const eps=tint?1e-4:1e-5
    for(const {size,bins} of grids){
      const list=bins.get(Math.floor(x/size)+Math.floor(z/size)*4096)
      if(!list)continue
      for(const i of list){
        const a=ids[i]*3,b=ids[i+1]*3,c=ids[i+2]*3
        const dx=x-p[a],dz=z-p[a+2]
        const u=p[b]-p[a],v=p[b+2]-p[a+2],r=p[c]-p[a],s=p[c+2]-p[a+2]
        const det=u*s-v*r
        if(Math.abs(det)<1e-7)continue
        const t=(dx*s-dz*r)/det,w=(dz*u-dx*v)/det
        if(t< -eps||w< -eps||t+w>1+eps)continue
        // Optional offsets into the packed xyz/rgb arrays. The forest
        // shades these same vertices without a second ground query.
        if(face){face[0]=a;face[1]=b;face[2]=c}
        if(tint){
          const mix=k=>colors[a+k]*(1-t-w)+colors[b+k]*t+colors[c+k]*w
          tint.setRGB(mix(0),mix(1),mix(2))
        }
        return p[a+1]+t*(p[b+1]-p[a+1])+w*(p[c+1]-p[a+1])
      }
    }
  }
}
