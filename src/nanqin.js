// Axis of OSM way 159520695 in the Nanqin survey frame. Positive
// lateral distance points downstream. The crest is ten metres wide.
const length=Math.hypot(107,63)
export const damAxis={x:2112.5,z:-5625.5,y:-26,s:107/length,c:63/length,bank:0,length}
export const downstream=(x,z)=>(x-damAxis.x)*damAxis.c+(z-damAxis.z)*damAxis.s

// The surveyed water polygon extends under the embankment. Clip each
// triangle inside the solid core once, retaining the upstream shoreline.
// Keep the shared cut points identical regardless of edge winding.
export function basinTriangles(verts,level){
  const out=[]
  for(let i=0;i<verts.length;i+=3){
    const polygon=[]
    for(let j=0;j<3;j++){
      const a=verts[i+j],b=verts[i+(j+1)%3]
      const u=downstream(...a),v=downstream(...b)
      if(u<=0)polygon.push(a)
      if(u*v<0)polygon.push([(v*a[0]-u*b[0])/(v-u),(v*a[1]-u*b[1])/(v-u)])
    }
    for(let k=2;k<polygon.length;k++)for(const [x,z] of [polygon[0],polygon[k-1],polygon[k]])
      out.push(x,level,z)
  }
  return out
}
