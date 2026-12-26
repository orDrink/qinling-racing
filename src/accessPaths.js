import {col,vertex} from './geometry.js'
import {mix} from './track.js'

const paving=col(0xb9afa0),brick=col(0x9b9288),stem=col(0x776f64)

// Doorways and shared courtyard walks. Use pavements as destinations,
// never the centre of a vehicle lane. Keep the original ground intact.
export function walkwayAnchors(space,line,width,level,ground){
  const sites=space.walkwayAnchors??=[]
  for(let i=0;i<line.length;i++){
    const p=line[i]
    for(const side of [-1,1]){
      const [x,y,z]=vertex(p,side*width,0)
      const h=ground?ground(x,z):y
      if(h!=null&&Number.isFinite(h))sites.push({x,y:h+level,z})
    }
  }
}

export function linkPremises(space,lots,ground,batch,blocked){
  const targets=space.walkwayAnchors??[]
  const active=lots.filter(l=>!l.skip&&Number.isFinite(l.p.y))
  const queue=[]
  for(const lot of active){
    if(lot.street||lot.connected)continue
    const {p,w,d}=lot,limit=Math.max(w,d)*.5+53
    let nearest=Infinity
    const candidates=[]
    for(const q of targets){
      const x=q.x-p.x,z=q.z-p.z
      if(Math.abs(x)>limit||Math.abs(z)>limit)continue
      const lateral=x*p.c+z*p.s,along=x*p.s-z*p.c
      const front=Math.abs(lateral)-w*.5>Math.abs(along)-d*.5
      const sx=front?Math.sign(lateral)*w*.5:0,sz=front?0:Math.sign(along)*d*.5
      const distance=Math.hypot(lateral-sx,along-sz)
      if(distance<1.2||distance>54||Math.abs(p.y-q.y)>distance*.44+.4)continue
      const cost=distance+Math.abs(p.y-q.y)*2
      if(cost>nearest+9)continue
      nearest=Math.min(cost,nearest)
      candidates.push({q,sx,sz,cost})
    }
    candidates.sort((a,b)=>a.cost-b.cost)
    queue.push({lot,candidates})
  }
  // Attach the nearest buildings first. A house behind the first row may
  // use a branch from a completed path if the direct line is obstructed.
  queue.sort((a,b)=>(a.candidates[0]?.cost??99)-(b.candidates[0]?.cost??99))
  const branches=[]
  for(const {lot,candidates} of queue){
    const {p,w,d}=lot
    for(const q of branches){
      const dx=q.x-p.x,dz=q.z-p.z
      if(Math.abs(dx)>42||Math.abs(dz)>42)continue
      const x=dx*p.c+dz*p.s,z=dx*p.s-dz*p.c
      const isFront=Math.abs(x)-w*.5>Math.abs(z)-d*.5
      const sx=isFront?Math.sign(x)*w*.5:0,sz=isFront?0:Math.sign(z)*d*.5
      const cost=Math.hypot(x-sx,z-sz)+4+2*Math.abs(p.y-q.y)
      if(cost<36)candidates.push({q,sx,sz,cost})
    }
    candidates.sort((a,b)=>a.cost-b.cost)
    for(const {q,sx,sz} of candidates.slice(0,8)){
      const [x,y,z]=vertex(p,sx,.073,sz)
      const L=Math.hypot(q.x-x,q.z-z)
      if(L<1.4||Math.abs(q.y-y)>.47*L)continue
      const s=(q.x-x)/L,c=(z-q.z)/L
      const n=Math.ceil(L/2.3),rows=[]
      const nearby=active.filter(a=>a!==lot&&Math.hypot(a.p.x-x,a.p.z-z)<L+Math.hypot(a.w,a.d)*.5+3)
      for(let i=0;i<=n;i++){
        const t=i/n,r={x:mix(x,q.x,t),z:mix(z,q.z,t),s,c,bank:0}
        if(blocked?.(lot,r)||nearby.some(a=>{
          const dx=r.x-a.p.x,dz=r.z-a.p.z
          return Math.abs(dx*a.p.c+dz*a.p.s)<a.w*.5+1.1&&Math.abs(dx*a.p.s-dz*a.p.c)<a.d*.5+1.1
        })||space.nearRiver?.(r,1.3,1.4))break
        let floor=-Infinity
        for(const k of [-.91,0,.91]){
          const xx=r.x+k*c,zz=r.z+k*s
          floor=Math.max(floor,ground(xx,zz)??-Infinity)
        }
        if(!Number.isFinite(floor))break
        r.y=Math.max(floor+.076,mix(y,q.y,t)-.32*Math.sin(t*Math.PI))
        if(!i)r.y=y
        if(i===n)r.y=q.y+.01
        if(r.y-floor>2.46||r.y-floor<-.18||i&&Math.abs(r.y-rows[i-1].y)>.56*L/n)break
        rows.push(r)
      }
      if(rows.length<=n)continue
      const b=batch(lot)
      for(let i=1;i<=n;i++){
        const a=rows[i-1],r=rows[i],profile=(p,k,dy=0)=>vertex(p,k*(.93+.18*(p===rows[0])),dy)
        b.quad(profile(a,-1),profile(a,1),profile(r,1),profile(r,-1),i%5?paving:brick)
        for(const k of [-1,1])b.quad(profile(a,k),profile(r,k),profile(r,k,-2.65),profile(a,k,-2.65),stem)
        space.clear(r,0,2.9,3.4)
        if(i%3===1)branches.push(r)
      }
      lot.connected=true
      break
    }
  }
}
