import {at,offset,current} from './track.js'
import {col,vertex,cube} from './geometry.js'
import {approachAt} from './interchange.js'
import {kerb} from './signals.js'
export {kerb}

export const shelters=[232,840,1240,2280,2712,3160,4536,5128,5336]
const hash=i=>Math.abs(Math.sin(i*746.88+.245)*3758)%1
const white=col(0xe6e3d8),asphalt=col(0x666b6c),concrete=col(0xb2b4b2),slate=col(0x50595e)
const busy=m=>m<1560||m>2150&&m<3370||m>4270
const laidBy=s=>s===1?[[50,1540],[2160,3370],[4630,5480]]:[[4310,5480]]

// A slot must clear the projection of every nearby facade, including
// the entrance steps. Test in lot coordinates to handle oblique streets.
function lotClearance(lot,p,halfWidth,halfLength){
  const a=lot.p,dx=p.x-a.x,dz=p.z-a.z
  const c=Math.abs(a.c*p.c+a.s*p.s),s=Math.abs(a.c*p.s-a.s*p.c)
  if(Math.abs(dx*a.s-dz*a.c)>lot.d*.5+halfLength*c+halfWidth*s+.75)return Infinity
  return Math.abs(dx*a.c+dz*a.s)-lot.w*.5-halfLength*s-halfWidth*c
}

export function streetLife(space,group,lots,intersections){
  const clear=(m,margin)=>m>26+margin&&m<current.length-29-margin&&
    Math.abs(m-3737)>20+margin&&!approachAt(m,1,margin+3)&&!approachAt(m,-1,margin+3)&&!intersections.some(a=>Math.abs(a.m-m)<a.width/2+11+margin)
  let serial=220000
  const emit=(kind,p,u,h,direction,length=0,turn=0)=>{
    const id=serial++,[x,y,z]=offset(p,u,h)
    space.activity?.({id,kind,x,y,z,yaw:p.yaw+(direction<0?Math.PI:0)+turn,length,
      grade:p.grade*direction,bank:p.bank*direction,variant:Math.floor(hash(id)*20)})
  }
  for(const s of [1,-1]){
    const e=kerb(s)
    // Consecutive bays share one level apron. Their road-facing edge
    // sits behind the entire sidewalk, never over the tactile strip.
    for(const [begin,end] of laidBy(s)){
      let next=begin
      for(let m=begin;m<end;m+=2){
        if(m<next||!clear(m,5)||shelters.some(d=>Math.abs(d-m)<9))continue
        const u=e+s*7.98,p=at(m),width=3.16,step=6.6
        let n=0,h=.185
        const count=hash(m)>.63?3:2
        for(let i=0;i<count;i++){
          const j=m+i*step,q=at(j)
          if(j>end||!clear(j,5)||shelters.some(d=>Math.abs(d-j)<9))break
          const [x,y,z]=vertex(p,u,0,i*step),point={...p,x,z}
          const [cx,,cz]=offset(q,u)
          if(Math.hypot(x-cx,z-cz)>.24)break
          let height=h,allowed=true
          for(const lot of lots){
            if(Math.abs(lot.m-j)>100||lot.s!==s)continue
            const distance=lotClearance(lot,point,width/2,step/2)
            if(distance<2.58){allowed=false;break}
            if(distance!==Infinity&&lot.street)height=Math.max(height,lot.p.y+.18-y)
          }
          if(!allowed||height>.385)break
          h=height
          n++
        }
        if(!n)continue
        const b=group(m).base,L=step*n,first=-step/2,last=first+L
        const v=(x,d,r=0)=>vertex(p,u+s*x,h+d*p.grade+r,d)
        const rect=(a,t,w,l,y,c)=>b.quad(v(a,t,y),v(a+w,t,y),v(a+w,t+l,y),v(a,t+l,y),c)
        rect(-width/2,first,width,L,0,asphalt)
        for(const side of [-1,1]){
          const edge=side*width/2,d=side<0?first:last
          b.quad(v(edge,first),v(edge,last),v(edge,last,-.48),v(edge,first,-.48),concrete)
          b.quad(v(-width/2,d),v(width/2,d),v(width/2,d,-.48),v(-width/2,d,-.48),concrete)
          rect(side*1.32-.045,first+.11,.09,L-.22,.015,white)
        }
        for(let i=0;i<=n;i++){
          const d=i*step+first
          rect(-1.36,d+(i===n?-.19:.09),2.72,.10,.015,white)
          if(i===n||i>0&&hash(m+i*15)<.23)continue
          const [x,y,z]=v(0,i*step)
          emit('car',{...p,x,y,z},0,.006,s)
        }
        next=m+L+15+hash(m*4)*20
      }
    }

    // Reserve the apron between successive 16 m tree pits. Shelters
    // and litter bins use this strip too, so each site has one use.
    for(let m=40;m<current.length-36;m+=16){
      if(!clear(m,4))continue
      if(shelters.includes(m)){
        for(const d of [-.92,.52]){
          const p=at(m+d)
          emit('person',p,e+s*1.12,.158,1,0,(-1.57+d*.36)*s)
        }
      }else if((m+(s>0?0:64))%160!==8&&busy(m)&&hash(12*m+s)<.108){
        const p=at(m),b=group(m).detail
        const u=e+s*1.49
        for(const d of [-1.14,1.14]){
          emit('cycleRack',at(m+d),u,.159,s)
          if(!space.lite){
            for(const k of [-1,1])cube(b,p,u+s*.42,.157,.07,.68,.07,slate,d+k*.36)
            cube(b,p,u+s*.42,.81,.073,.073,.79,slate,d)
          }
        }
      }
    }

    // A moving actor occupies its full corridor, including the turn
    // at both ends. Bound the tangent error against the actual spline
    // and the grade at 2 m intervals before committing to its length.
    function corridor(m,ride){
      const p=at(m),r=hash(m+s*1029)
      const u=ride?e-s*1.405:e+s*(3.96+.46*r)
      const h=ride?.01:.16
      const [x,y,z]=offset(p,u,h)
      const target=ride?Math.round(22+r*58):Math.round(7+6*r)
      const safe=d=>{
        const q=at(m+d)
        const [a,b,c]=offset(q,u,h)
        const dx=a-x,dz=c-z
        const drift=Math.abs(dx*p.c+dz*p.s)
        const altitude=Math.abs(b-y-(dx*p.s-dz*p.c)*p.grade)
        return drift<(ride?.17:.19)&&altitude<(ride?.055:.044)
      }
      let span=0
      for(let d=2;d<=target*.5+3;d+=2){
        if(!safe(d)||!safe(-d)||!clear(m,d+2))break
        span=2*(d-2)
      }
      if(span<(ride?14:5))return false
      if(!ride){
        const point={...p,x,z}
        if(lots.some(l=>l.s===s&&Math.abs(l.m-m)<100&&lotClearance(l,point,.64,span/2+1)<1.55))return false
      }
      const kind=ride?(hash(m/27)>.51?'scooter':'bike'):'walk'
      emit(kind,p,u,h,ride?s:hash(m*73)>.5?1:-1,span)
      return true
    }
    for(const ride of [true,false]){
      let next=s>0?48:73
      for(let m=next;m<current.length-28;m+=4){
        if(m<next||!clear(m,ride?11:5)||!corridor(m,ride))continue
        next=m+(ride?86:34)+hash(m*17)*(ride?26:22)+(busy(m)?0:19)
      }
    }
  }
}
