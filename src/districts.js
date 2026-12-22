import {at,offset,points,clamp,mix} from './track.js'
import {Batch,vertex,cube,col,vc} from './geometry.js'

// The G312 alignment is surveyed. The secondary streets are scenery, with
// their own turning space, sidewalks and stair-stepped cuts into the slope.
const anchors=[1140,1370,1680,1910,2800,3070,3260,3650,3860,5630,5840,6060,6270,6480]
const kerb=col(0xbcb8ae),blacktop=col(0x47494c),concrete=col(0x928e83),white=col(0xf5f1df)
const lawn=col(0x779053),glass=col(0x384f5d),trim=col(0xdad7cf)
export function levelDistrict(space,x,z,ground){
  for(const plot of space.terraces||[]){
    const {p,depth,half}=plot,dx=x-p.x,dz=z-p.z
    if(Math.abs(dx)>240||Math.abs(dz)>240)continue
    const u=dx*p.c+dz*p.s,d=dx*p.s-dz*p.c
    if(u>=3&&u<=38&&Math.abs(d)<14){
      // The side road falls away from the banked shoulder. Keep the
      // terrain beneath the whole apron, including reverse-direction runs.
      ground=Math.min(ground,p.y+.35-Math.min(1,u/28))
    }
    if(u<14)continue
    const gap=Math.max(28-u,u-depth,Math.abs(d)-half)
    // Ramp in from the natural terrain, then feather up the outside faces.
    const t=clamp(1-gap/(u<28?14:31),0,1)
    if(t>0)ground=mix(ground,p.y-.44,t*t*(3-2*t))
    if(u<35&&Math.abs(d)<12)ground=Math.min(ground,p.y-.68)
  }
  return ground
}
export function districts(scene,space,materials,driving,season){
  const walls=materials.map(()=>new Batch()),base=new Batch()
  space.terraces=[]
  space.canopy??=[]
  const asphalt=(p,u,d,w,l,h=.016)=>cube(base,p,u,h-.12,w,.12,l,blacktop,d)
  for(const m of anchors){
    const road=at(m),p={...road,bank:0,y:road.y-1.15}
    const half=74,depth=178
    // Don't let two neighbourhoods meet through the inside of a bend.
    const corners=[30,depth].flatMap(u=>[-half,half].map(d=>vertex(p,u,0,d)))
    const occupied=space.terraces.some(({p:q})=>[p,q].every(a=>{
      const projected=v=>[(v[0]-a.x)*a.c+(v[2]-a.z)*a.s,(v[0]-a.x)*a.s-(v[2]-a.z)*a.c]
      const other=a===p?[30,depth].flatMap(u=>[-half,half].map(d=>vertex(q,u,0,d))):corners
      const v=other.map(projected)
      return !(v.every(([u])=>u<26)||v.every(([u])=>u>depth+4)||v.every(([,d])=>d>half+4)||v.every(([,d])=>d< -half-4))
    }))
    if(occupied)continue
    if(points.some(a=>{
      const dx=a.x-p.x,dz=a.z-p.z
      return Math.abs(dx*p.s-dz*p.c)<half+12&&Math.abs(dx*p.c+dz*p.s-104)<90
    }))continue
    space.terraces.push({p,half,depth,m})
    space.clear(p,104,167,164)
    const box=(u,y,d,w,h,l,c)=>cube(base,p,u,y,w,h,l,c,d)
    // A retaining skirt joins the graded bench on the valley side.
    box(104,-9,0,148,8.9,148,concrete)
    box(104,-.18,0,148,.18,148,season===3?col(0xd8dadd):lawn)
    for(const u of [38,104,170])asphalt(p,u,0,10,138)
    for(const d of [-64,0,64])asphalt(p,104,d,142,10,.031)
    // Match every two-metre segment of the shoulder, including camber.
    const edge=driving===1?4.39:12.55
    for(let j=-4;j<4;j++){
      const a=at(m+2*j),b=at(m+2*j+2)
      space.gates.add(m+2*j+1)
      const V=q=>offset(q,edge,driving===1?-.043:.018)
      const R=i=>vertex(p,33,.031,1.25*i)
      base.quad(V(a),V(b),R(j+1),R(j),blacktop)
      if(j===-4||j===3){
        const i=j===-4?j:j+1,A=V(j===-4?a:b),B=R(i)
        const lower=a=>[a[0],a[1]-7,a[2]]
        base.quad(A,B,lower(B),lower(A),concrete)
      }
    }
    // Carry the crosswalk over the slope of the approach.
    for(let j=-3;j<=3;j++){
      const A=offset(at(m+j*2),edge,driving===1?-.043:.018)
      const B=vertex(p,33,.031,1.25*j)
      const P=(t,d)=>[mix(A[0],B[0],t)+p.s*d,mix(A[1],B[1],t)+.036,mix(A[2],B[2],t)-p.c*d]
      base.quad(P(.28,-.39),P(.28,.39),P(.4,.39),P(.4,-.39),white)
    }
    for(const u of [38,104,170])for(const dir of [-1,1]){
      for(let d=14;d<57;d+=10)box(u,.038,d*dir,.17,.018,5,white)
      for(let j=-3;j<=3;j++)box(u+j*1.24,.047,dir*8,.56,.018,3,white)
    }
    for(const d of [-50,-18,18,50])for(const u of [45,111,163]){
      box(u,.05,d,.16,5.5,.16,glass)
      box(u-.48,5.5,d,1.18,.12,.38,white)
    }
    for(const u of [71,137])for(const d of [-32,32]){
      box(u,.01,d,56,.14,54,kerb)
      box(u,.14,d,51,.025,47,season===3?trim:lawn)
      box(u-17,.14,d,22,.045,4,concrete)
      const style=(m/10+(u>90?1:0)+(d>0?2:0))%4
      const floors=5+(Math.abs(m/10+u*3+d*3)%11),h=floors*3.15,w=18+style*2,l=28+style*3
      const block=walls[style],tint=col([0xf4eee2,0xd6dedc,0xe3c2a4,0xc4d3e2][style])
      const V=(a,y,b)=>vertex(p,u+a,y+.15,d+b)
      for(const s of [-1,1]){
        const x=s*w/2,z=s*l/2
        block.quad(V(x,0,z),V(-x,0,z),V(-x,h,z),V(x,h,z),tint,0,0,w/13,floors/8)
        block.quad(V(x,0,z),V(x,0,-z),V(x,h,-z),V(x,h,z),tint,0,0,l/13,floors/8)
        for(const side of [-1,1])box(u+x,0,d+side*12,.7,h,1.4,trim)
      }
      box(u,h,d,w+1,.56,l+1,trim)
      box(u,h+.55,d,w*.42,2.6,8,concrete)
      box(u-w/2,.18,d,.42,3.12,6.3,glass)
      box(u-w/2-1.5,3.3,d,3.7,.32,7.5,col(0x99513f))
      for(const a of [-21,21])for(const k of [-18,18])space.canopy.push(vertex(p,u+a,.15,d+k))
      for(let k=-3;k<=3;k++)box(u+20,.18,d+k*3,5.2,.025,.12,white)
    }
  }
  for(const [i,b] of walls.entries())b.draw(scene,materials[i],true)
  base.draw(scene,vc(),true)
}
