import {vertex} from './geometry.js'
import {clamp,mix} from './track.js'

// Modify only heights. Triangle indices, plan coordinates and the sampler's
// spatial index remain valid throughout. Never flatten a complete valley.
export function benches(g){
  const pos=g.attributes.position.array,bins=new Map()
  const cell=(a,b)=>a+b*4096
  for(let i=0;i<pos.length;i+=3){
    const k=cell(Math.floor(pos[i]/16),Math.floor(pos[i+2]/16))
    let list=bins.get(k)
    if(!list)bins.set(k,list=[])
    list.push(i)
  }
  return (p,w,d,level,fade,fill,slope=0)=>{
    const r=Math.hypot(w,d)+fade
    for(let a=Math.floor((p.x-r)/16);a<=Math.floor((p.x+r)/16);a++)
      for(let b=Math.floor((p.z-r)/16);b<=Math.floor((p.z+r)/16);b++){
        const list=bins.get(cell(a,b))
        if(!list)continue
        for(const j of list){
          const dx=pos[j]-p.x,dz=pos[j+2]-p.z
          const dist=Math.max(0,Math.abs(dx*p.c+dz*p.s)-w,Math.abs(dx*p.s-dz*p.c)-d)
          if(dist>=fade)continue
          // A sloping cut limits the rise even when several road samples
          // overlap. Repeated flat cuts otherwise form a vertical cliff.
          const h=pos[j+1],t=slope?Math.max(0,dist/fade*4-3):dist/fade
          pos[j+1]=mix(clamp(h,level-fill,level+slope*dist),h,t*t*(3-2*t))
        }
      }
  }
}
export function plotRange(p,w,d,ground,step=3){
  const n=Math.ceil(w/step),l=Math.ceil(d/step)
  let low=Infinity,high=-Infinity
  for(let i=0;i<=n;i++)for(let j=0;j<=l;j++){
    const [x,,z]=vertex(p,w*(i/n-.5),0,d*(j/l-.5)),h=ground(x,z)
    if(h==null)continue
    low=Math.min(low,h);high=Math.max(high,h)
  }
  return {low,high}
}

// Cut walkable terraces into moderate slopes. Keep the steeper ridges open.
export function gradeBlocks(lots,ground,cut){
  for(const lot of lots){
    const {p,w,d}=lot
    const {low,high}=plotRange(p,w+2,d+2,ground,6)
    if(high-low>14||!Number.isFinite(low)){lot.skip=true;continue}
    const span=high-low
    p.y=lot.district?low+Math.min(1.6,span*.33)+.18:
      clamp(ground(p.x,p.z)??p.y,low+span*.28,low+span*.58)+.18
    cut(p,w/2+2.8,d/2+2.8,p.y-.32,7,2.1)
  }
}

export function foundation(lot,ground){
  const {p,w,d}=lot
  const {low,high}=plotRange(p,w+1,d+1,ground,1.8)
  if(!isFinite(low)||high-low>6.8)return
  p.y=high+.12
  return Math.max(1.4,p.y-low+1)
}
