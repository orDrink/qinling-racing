// Query the actual triangle under a world-space point after the yards,
// rivers and road cuts have been graded. Large mountain triangles go into
// coarser cells so that a single far ridge never fills thousands of bins.
export function groundSampler(geometry){
  const p=geometry.attributes.position.array,ids=geometry.index.array
  const grids=[12,96,768,6144].map(size=>({size,bins:new Map()}))
  // Count cell memberships in one pass. Store (triangle offset, cell)
  // pairs in temporary 32 KiB pages instead of growing a JS array per cell.
  const pageSize=4096,pages=[],counts=[]
  let next=0,page
  for(let i=ids.length-3;i>=0;i-=3){
    const a=ids[i]*3,b=ids[i+1]*3,c=ids[i+2]*3
    const x0=Math.min(p[a],p[b],p[c]),x1=Math.max(p[a],p[b],p[c])
    const z0=Math.min(p[a+2],p[b+2],p[c+2]),z1=Math.max(p[a+2],p[b+2],p[c+2])
    const span=Math.max(x1-x0,z1-z0)
    const {size,bins}=grids[span<24?0:span<192?1:span<1536?2:3]
    for(let x=Math.floor(x0/size);x<=Math.floor(x1/size);x++)
      for(let z=Math.floor(z0/size);z<=Math.floor(z1/size);z++){
        const key=x+z*4096
        let cell=bins.get(key)
        if(cell===undefined){cell=counts.length;counts.push(0);bins.set(key,cell)}
        counts[cell]++
        const j=2*(next++&(pageSize-1))
        if(!j)pages.push(page=new Uint32Array(2*pageSize))
        page[j]=i;page[j+1]=cell
      }
  }
  // Fill each range backwards, restoring source order at shared edges and
  // overlapping surfaces. Only start and faces survive alongside the maps.
  const start=new Uint32Array(counts.length+1),faces=new Uint32Array(next)
  for(let j=0,k=0;j<counts.length;j++)start[j]=k+=counts[j]
  start[counts.length]=next
  for(let k=0;k<pages.length;k++){
    const block=pages[k],size=Math.min(block.length,(next-k*pageSize)*2)
    for(let j=0;j<size;j+=2)faces[--start[block[j+1]]]=block[j]
  }
  const colors=geometry.attributes.color?.array
  return (x,z,tint,face)=>{
    const eps=tint?1e-4:1e-5
    for(let level=0;level<grids.length;level++){
      const {size,bins}=grids[level]
      const cell=bins.get(Math.floor(x/size)+Math.floor(z/size)*4096)
      if(cell===undefined)continue
      for(let j=start[cell],last=start[cell+1];j<last;j++){
        const i=faces[j]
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
