// Junctions are measured in the Huangshaling survey frame. Widths and
// elevations are blended out to the in-game deck, never applied to timing.
import {mix} from './track.js'

// Round each guide polygon, then sample it by horizontal distance. Using
// the same stations for paving, paint and terrain avoids slivers on bends.
function rounded(nodes,step){
  let points=nodes
  for(let j=0;j<4;j++){
    const next=[nodes[0]]
    for(let i=1;i<points.length;i++)for(const t of [.25,.75])
      next.push(points[i-1].map((x,k)=>mix(x,points[i][k],t)))
    next.push(nodes.at(-1))
    points=next
  }
  let d=0
  const chain=points.map(([x,z],i)=>i?d+=Math.hypot(x-points[i-1][0],z-points[i-1][1]):0)
  const n=Math.ceil(d/step),out=[]
  for(let i=0,j=1;i<=n;i++){
    const m=d*i/n
    while(j<chain.length-1&&chain[j]<m)j++
    const f=(m-chain[j-1])/(chain[j]-chain[j-1])
    const [x,z,y,width]=points[j-1].map((x,k)=>mix(x,points[j][k],f))
    out.push({x,z,y,width,bank:0,m})
  }
  for(let i=0;i<=n;i++){
    const a=out[Math.max(0,i-1)],b=out[Math.min(i+1,n)],len=Math.hypot(b.x-a.x,b.z-a.z)
    out[i].c=(a.z-b.z)/len;out[i].s=(b.x-a.x)/len
  }
  return out
}
const end=(p,w)=>[p.x,p.z,p.y,w]

// South fork. Image landmarks are the railway, the NE corner of the field
// and the boundary between the village and the old road. The G242 through
// movement hugs the long side of the island and the village leg is shorter.
export function southJunction(road,loop,old,race){
  const join=12136,top=old.points[1898/2],base=old.points[1798/2]
  const main=rounded([end(loop.points[join/2],6.05),[-789.8,2074.4,-30.53,5.72],
    [-809.3,2084.6,-31.46,5.37],[-821.6,2091.4,-32.15,5.14],[-840.1,2103.3,-33.68,4.95],
    [-857.8,2117.4,-35.14,4.45],[-870.9,2132.6,-36.23,3.82],end(base,3.6)],1.5)
  if(race)return main.reverse().map(p=>({...p,c:-p.c,s:-p.s}))
  road.splice(road.findIndex(p=>p.m===join))
  for(const p of main){p.m+=join;road.push(p)}
  const turn=rounded([end(top,3.12),[-842,2061,-32.73,3.08],[-839.7,2068.6,-32.94,3.02],
    [-833.4,2076.5,-32.79,2.96],[-825.5,2084.9,-32.57,2.95],[-820.8,2091.7,-32.14,3.05]],.7)
  for(const p of turn){
    // The old road and connector share the same tangent initially. A
    // flare there would protrude as a spur beyond the uphill shoulder.
    // Widen only where the short arm meets the G242 edge.
    const d=turn.at(-1).m-p.m
    p.width+=4.84*Math.max(0,1-d/13.6)**2.15
  }
  return turn
}

// North bridge approach. Cross the railway *south* of the old road and
// continue over the river. The climbing loop retains its own timed turn.
export function northJunction(road,loop,old){
  const join=7942
  const rows=rounded([end(old.points[10450/2],3.8),[502.4,-1820.6,-25.84,4.43],
    [511,-1810.6,-25.83,5.65],[522,-1796.4,-25.56,5.96],
    [531.5,-1782.2,-25.2,6.05],[541.6,-1767.3,-24.92,6.05],
    [555.6,-1749,-24.58,6.05],[573.5,-1728,-24.21,6.05],end(loop.points[join/2],6.05)],1.42)
  const origin=join-rows.at(-1).m
  for(const p of rows){p.m+=origin;p.deck=p.x>=540}
  if(!road)return rows
  road.splice(0,road.findIndex(p=>p.m===join)+1,...rows)
}
