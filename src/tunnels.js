const ringBores=[[4500,5028]],open=[]
export const tunnels=course=>course.key==='ring'?ringBores:course.tunnel||open

// Station is always measured from the map origin, also when driving back.
export function tunnelDepth(bores,m){
  let depth=-Infinity
  for(const [start,end] of bores)depth=Math.max(depth,Math.min(m-start,end-m))
  return depth
}
export function transition(depth,lo,hi){
  const t=Math.min(1,Math.max(0,(depth-lo)/(hi-lo)))
  return t*t*(3-2*t)
}

// Road UVs run one repeat per ten metres. Bake exposure once so that dry
// pavement and snow can both be visible in the same shot at a portal.
export function exposure(uv,bores){
  const values=new Uint8Array(uv.count)
  for(let i=0;i<uv.count;i++){
    const depth=tunnelDepth(bores,uv.getY(i)*10)
    values[i]=Math.round(255*(1-transition(depth,-2,10)))
  }
  return values
}
