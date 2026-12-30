import {col,vertex,cube} from './geometry.js'

const stone=col(0xc7c5bc),cap=col(0xafa99e),earth=col(0x51402f),bark=col(0x70503b)
const wood=col(0xab7850),steel=col(0x536167),coal=col(0x342d24)
const leaves=[0x558234,0x869543,0x436f35,0x71893d,0x435d2d].map(col)
const flowers=[0xffcf64,0xe99667,0xf6e3b4,0xd46156].map(col)

// Carry the courses round the foundation at about 20 cm per course.
// Very deep plinths have an untextured buried foot below the stonework.
export function stoneFace(b,a,c,d,e,tint=stone){
  const width=Math.hypot(c[0]-a[0],c[2]-a[2]),n=Math.max(1,Math.ceil(width/2.9))
  const height=Math.max(.06,(a[1]+c[1]-d[1]-e[1])*.5)
  const point=(p,q,t)=>[p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1]),p[2]+t*(q[2]-p[2])]
  let l=a,L=e
  for(let i=1;i<=n;i++){
    const r=point(a,c,i/n),R=point(e,d,i/n)
    const bottom=p=>[p[0],p[1]-2,p[2]]
    const A=height>2?bottom(l):L,B=height>2?bottom(r):R
    const u=.67+Math.min(.322,width/n*.121),v=1.246-Math.min(.24,height*.124)
    b.quad(l,r,B,A,tint,2.67,1.246,2+u,v)
    if(height>2)b.quad(A,B,R,L,earth)
    l=r;L=R
  }
}

export function lowWall(b,p,x,z,y,w,d,h){
  const at=(u,t,v)=>vertex(p,x+w*u*.5,y+t,z+d*v*.5)
  for(const s of [-1,1]){
    stoneFace(b,at(-1,h,s),at(1,h,s),at(1,0,s),at(-1,0,s))
    stoneFace(b,at(s,h,-1),at(s,h,1),at(s,0,1),at(s,0,-1))
  }
  cube(b,p,x,y+h,w+.07,.075,d+.08,cap,z)
}

// Irregular sprays of leaves with a recessed soil bed. These surfaces
// use normal vertex colours in the existing opaque house material.
export function shrub(b,p,x,y,z,r,h,seed,season,compact,bloom=false){
  const sin=Math.sin,cos=Math.cos,N=compact?6:10
  const winter=season===3
  const green=winter?col(0x869389):leaves[Math.abs(Math.floor(seed))%5]
  const light=winter?col(0xe1e8e8):green.clone().lerp(leaves[1],.37).multiplyScalar(1.18)
  const dark=green.clone().multiplyScalar(.43)
  const pt=(a,f,v)=>vertex(p,x+f*r*cos(a),y+v*h,z+f*r*sin(a))
  const st=pt(0,0,.25)
  for(let j=0;j<N;j++){
    const a=j*2.399+seed,t=.81+.18*sin(seed*9+j*17)
    const mid=pt(a,t,.43+.14*cos(a*5))
    const peak=pt(a,.58*t,t),rim=pt(a+1.18,t*.8,.36+.33*t)
    b.fade(st,pt(a-.63,t*.58,.04),mid,peak,dark,green,dark,light)
    b.fade(st,peak,rim,pt(a+1.7,.21,.18),green,green,light,dark)
    if(!compact){
      const tip=pt(a,.77,t+.17)
      b.fade(st,pt(a-.48,.63,.62),tip,pt(a+.4,.58,.51),dark,light)
    }
    if(bloom&&!winter&&j%3===0){
      const c=flowers[Math.abs(Math.round(seed))%4]
      const w=compact?.088:.107
      const petal=(u,v,t)=>[peak[0]+u*w,peak[1]+t*w,peak[2]+v*w]
      b.quad(petal(-.7,0,0),petal(0,-.7,.47),petal(.64,0,.25),petal(0,.67,.5),c)
      if(!compact)b.quad(petal(0,-.56,.1),petal(.58,0,.88),petal(.08,.64,.4),petal(-.5,0,.8),c)
    }
  }
}

export function planter(b,p,x,y,z,w,d,season,seed,compact){
  const h=y+.42
  lowWall(b,p,x,z,y-.15,w,d,.51)
  const top=(u,v)=>vertex(p,x+(w*.5-.071)*u,h+.018,z+(d*.5-.078)*v)
  b.quad(top(-1,-1),top(1,-1),top(1,1),top(-1,1),earth)
  const count=compact?4:7
  for(let i=0;i<count;i++){
    const t=(i+.5)/count-.5
    shrub(b,p,x+w*.17*Math.sin(i*12+seed),h+.018,z+t*d*.94,w*(compact?.37:.31),
      .31+.27*Math.sin(i*32+seed)**2,seed+2.12*i,season,compact,true)
  }
}

// A rack of split firewood, a lidded rain barrel, or produce crates.
// All options fit inside 1.55 x 1.2 metres. Keep the gate and bay clear.
export function provisions(b,p,x,y,z,seed,compact){
  const box=(u,t,v,w,h,d,c)=>cube(b,p,x+u,y+t,w,h,d,c,z+v)
  const at=(u,t,v)=>vertex(p,x+u,y+t,z+v)
  const kind=Math.abs(seed)%3
  if(kind===0){
    box(0,.01,0,1.39,.09,.84,coal)
    for(const k of [-1,1])box(k*.68,.02,0,.065,.88,.81,bark)
    for(let j=0;j<(compact?3:5);j++){
      const t=.1+j*(compact?.25:.15)
      for(let i=0;i<3;i++){
        const u=(i-1)*.437
        box(u,t,0,.416,compact?.231:.143,.74+.11*Math.cos(i+2*j),j%2?bark:wood)
        if(!compact)for(const k of [-1,1])
          box(u,t+.045,k*(.38+.055*Math.cos(i+2*j)),.345,.061,.037,cap)
      }
    }
    box(0,.88,0,1.54,.06,.94,steel)
  }else if(kind===1){
    const drum=col(seed%2?0x456d7a:0x42635f),n=compact?7:11
    const ring=(k,t,r)=>at(r*Math.cos(6.283*k/n),t,r*Math.sin(6.283*k/n))
    for(let i=0;i<n;i++){
      const band=(a,c,r,color)=>b.quad(ring(i,a,r),ring(i+1,a,r),ring(i+1,c,r),ring(i,c,r),color)
      band(0,.89,.32,drum)
      for(const t of compact?[.88]:[.04,.31,.61,.88])band(t,t+.034,.334,steel)
      b.quad(ring(i,.914,.334),ring(i+1,.914,.334),at(0,.923,.001),at(0,.923,0),cap)
    }
    if(!compact){
      box(.57,0,0,.075,.46,.62,bark)
      box(.57,.46,0,.081,.7,.03,wood)
    }
  }else{
    for(let i=0;i<3;i++){
      const x=i===0?-.39:.37,t=i===2?.45:.01
      box(x,t,0,.67,.4,.71,earth)
      for(const k of [-1,1]){
        for(const j of [-1,1])box(x+.32*k,t,j*.34,.066,.44,.07,wood)
        const rows=compact?1:3
        for(let j=0;j<rows;j++){
          const y=t+j*.14
          box(x,y,k*.369,.7,compact?.38:.106,.05,wood)
          box(x+k*.36,y,0,.046,compact?.38:.106,.69,wood)
        }
      }
    }
  }
}

export function sideBench(b,p,x,z,s,compact){
  for(const t of [-.59,.59]){
    const q=z+t
    for(const sign of [-1,1])cube(b,p,x+sign*.18,.11,.087,.4,.078,bark,q)
    cube(b,p,x+.17*s,.46,.064,.5,.077,bark,q)
  }
  for(const k of [-1,1])cube(b,p,x+.122*k,.51,.233,.069,1.49,wood,z)
  if(!compact)cube(b,p,x+.19*s,.73,.054,.193,1.5,wood,z)
}
