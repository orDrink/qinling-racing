import * as T from 'three'
import {current,offset,points,at,peak} from './track.js'
import {Batch,col,vertex,vc,cube} from './geometry.js'
import {canvasMap} from './car.js'
import structures from './data/structures.json'

const concrete=col(0xbab6a9),cap=col(0xdddcd3),stone=col(0x8b897e)
const dark=col(0x333f43),steel=col(0x738284),rust=col(0x634332),yellow=col(0xfbb421)
const jade=col(0x29756c)
function letters(scene,p,u,y,d,w,h,title,ink,base){
  const map=canvasMap(1024,192,(c,W,H)=>{
    c.fillStyle=base;c.fillRect(0,0,W,H)
    c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle'
    c.font='bold 145px Microsoft YaHei, sans-serif';c.fillText(title,W/2,H*.54,W*.94)
  })
  const plate=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map}))
  plate.rotation.y=-p.yaw+(d<0?Math.PI:0)
  plate.position.set(...offset(p,u,y));scene.add(plate)
}

// Secondary viaducts are seen from the course, never driven on.
export function viaducts(scene,space){
  const b=new Batch()
  for(const [type,coords] of structures[current.key]||[]){
    const flyover=type==='road'&&coords[0][1]>2000
    if(flyover&&coords[0][0]>-1200)continue
    const rail=type==='rail',w=flyover?10.4:rail?3:5.25
    const path=coords.map(([x,z,y],i)=>{
      const [X,Z]=coords[Math.max(0,i-1)],[a,h]=coords[Math.min(i+1,coords.length-1)]
      const yaw=Math.atan2(a-X,Z-h)
      return {x,y,z,s:Math.sin(yaw),c:Math.cos(yaw),bank:0}
    })
    // Continue decks to buried abutments instead of leaving open sections in mid-air.
    for(const dir of [-1,1]){
      const a=dir===1?path[path.length-1]:path[0]
      const l=flyover?125:rail?34:22
      const end={...a,x:a.x+dir*a.s*l,z:a.z-dir*a.c*l,y:a.y-(flyover?6:0)}
      if(dir===1)path.push(end);else path.unshift(end)
    }
    for(let i=1;i<path.length;i++){
      const p=path[i-1],q=path[i],dx=q.x-p.x,dz=q.z-p.z
      const len=Math.hypot(dx,dz),count=Math.max(1,Math.round(len/32))
      const between=t=>({x:p.x+dx*t,y:p.y+(q.y-p.y)*t,z:p.z+dz*t,s:dx/len,c:-dz/len,bank:0})
      const ribbon=(u,v,y,z,color)=>b.quad(offset(p,u,y),offset(q,u,y),offset(q,v,z),offset(p,v,z),color)
      ribbon(-w,w,0,0,dark);ribbon(-w+.8,w-.8,-1.84,-1.84,stone)
      for(const side of [-1,1]){
        const edge=side*w
        ribbon(edge,edge,0,-.54,cap)
        ribbon(edge,edge-side*.8,-.54,-.82,concrete)
        ribbon(edge-side*.8,edge-side*.8,-.82,-1.84,stone)
        ribbon(edge,edge,0,.39,concrete)
        ribbon(edge,edge,.87,1.01,rail?steel:cap)
        ribbon(edge,edge,.59,.66,steel)
        if(rail)ribbon(side*.73,side*.73,.03,.19,rust)
        for(let k=0;k<len;k+=3)cube(b,between(k/len),edge,.39,.105,.55,.105,steel)
      }
      if(flyover)ribbon(0,0,0,1,concrete)
      space.clear(between(.5),0,w*2+1,len)
      for(let j=0;j<count;j++){
        const a=between(j/count)
        if(points.some(q=>(q.x-a.x)**2+(q.z-a.z)**2<11**2))continue
        cube(b,a,0,-55,rail?2.65:3.31,52,2.34,concrete)
        cube(b,a,0,-3.38,w*1.54,1.43,3.17,stone)
        for(const k of [-1,1])cube(b,a,k*w*.46,-1.98,.76,.27,.9,dark)
      }
    }
    for(const a of [path[0],path[path.length-1]]){
      const dir=a===path[0]?-1:1
      if((flyover||rail)&&!points.some(q=>(q.x-a.x)**2+(q.z-a.z)**2<36**2)){
        const V=(x,y,d)=>vertex(a,x,y,d*dir)
        b.quad(V(-w,0,0),V(w,0,0),V(w,-4,35),V(-w,-4,35),dark)
        for(const k of [-1,1]){
          b.quad(V(k*w,-.02,0),V(k*w,-4,35),V(k*(w+18),-42,39),V(k*(w+18),-42,-6),col(0x7f7966))
          b.quad(V(k*w,0,0),V(k*w,.9,0),V(k*w,-3.1,35),V(k*w,-4,35),concrete)
        }
      }
      if(!points.some(q=>(q.x-a.x)**2+(q.z-a.z)**2<14**2))
        cube(b,a,0,-44,w*2,43.88,2.6,stone)
    }
  }
  return b.draw(scene,vc(),true)
}

export function reservoirWorks(scene,origin,b){
  // Recessed gates, service stair landings, maintenance handrails and stoplog grooves.
  const box=(x,y,d,w,h,l,c)=>cube(b,origin,x,y,w,h,l,c,-d)
  for(let i=-25;i<=25;i+=10){
    box(i,-6.7,4,8.78,5.66,.73,jade)
    for(let y=-6.2;y<=-1.4;y+=1.26)box(i,y,4.45,8.6,.15,.24,dark)
    for(const s of [-1,1])box(i+s*4.02,-6.7,4.56,.32,5.7,.37,steel)
    box(i,-.1,3.6,3.71,.37,2.47,stone)
    box(i,.2,3.6,2.6,1.65,1.78,jade)
    box(i,1.85,3.6,2.82,.13,2.04,cap)
  }
  for(const s of [-1,1]){
    for(const u of [-50,47]){
      for(let i=-2;i<=2;i++)box(u+i*1.05,1.3,3.56+s*2.32,.1,1.72,.16,cap)
      box(u,1.22,3.56+s*2.3,6.28,.15,.47,concrete)
    }
    const v=(d,y,u=0)=>vertex(origin,(30.12+u)*s,y,-d)
    for(const [d,y,a,h] of [[6,-6.7,10,-9],[10,-9,14,-16],[14,-16,37,-47],[37,-47,45,-50]]){
      b.quad(v(d,y-1),v(a,h-1),v(a,h+3.25),v(d,y+3.25),concrete)
      b.quad(v(d,y+3.25),v(a,h+3.25),v(a,h+3.25,1.4),v(d,y+3.25,1.4),cap)
    }
    for(let i=0;i<10;i++){
      const h=-10.5-3.68*i,d=7+i*2.21
      box(s*51,h,d,37,.26,.65,stone)
    }
  }
  for(let u=-76;u<76;u+=2)for(const d of [.04,6.9])box(u,.43,d,2,.08,.08,cap)
  for(let j=0;j<28;j++)box(32,-49+j*1.46,8+Math.max(0,39-j*1.46)*.6,.95,.75,.45,j%2?cap:col(0xb23125))
  const p={...origin,yaw:Math.atan2(origin.s,origin.c)}
  box(0,.93,6.9,22,3,.32,cap)
  const f=vertex(p,0,0,-7.07)
  letters(scene,{...p,x:f[0],z:f[2]},0,2.41,1,21.5,2.94,'二 龙 山 水 库','#9a2617','#e0dfd3')
  // Floating safety boom upstream, following the long axis of the crest.
  for(let j=-17;j<=17;j++){
    const d=-37+4*Math.cos(j*.17)
    box(j*3,-12.47,d,1.45,.43,.59,j%4?yellow:col(0xd44c1a))
    box(j*3,-12.36,d,3.2,.07,.068,dark)
  }
}

function crest(scene,season,space){
  const qin=current.key==='qin',m=qin?current.length-182:peak+17,s=qin?1:-1
  const road=at(m),u=s*(current.halfWidth+4.95),p={...road,y:road.y+road.bank*u,bank:0}
  const b=new Batch()
  space.clear(p,u,9,17)
  const [X,Y,Z]=offset(p,u)
  space.block({...p,x:X,y:Y,z:Z},9,17)
  cube(b,p,u,-6,8.44,6.15,15,stone)
  cube(b,p,u,.14,8.65,.17,15.1,concrete)
  for(let i=0;i<2;i++)cube(b,p,u,.29+i*.36,6.5-i*.6,.37,2.34-i*.43,stone)
  // Local stone silhouette and inset plaque read from either side of the pass.
  const profile=[[-2.71,1],[-2.28,3.14],[-1.06,3.74],[1.65,3.57],[2.55,2.7],[2.73,1]]
  for(let j=1;j<profile.length;j++){
    const [a,y]=profile[j-1],[k,h]=profile[j]
    const V=(x,Y,d)=>vertex(p,u+x,Y,d)
    b.quad(V(a,y,-.66),V(k,h,-.66),V(k,h,.66),V(a,y,.66),j%2?concrete:stone)
    for(const d of [-.66,.66])b.quad(V(a,1,d),V(k,1,d),V(k,h,d),V(a,y,d),concrete)
  }
  for(const d of [1,-1]){
    const [x,,z]=vertex(p,0,0,-d*.681)
    letters(scene,{...p,x,z},u,2.2,d,4.12,1.12,({qin:'秦 岭 头',lake:'黄 沙 岭',ma:'麻 街 岭',arrow:'铁 锁 关'})[current.key],'#a72f1f','#bcb7a9')
  }
  for(const a of [-6.7,6.7]){
    cube(b,p,u,.31,6,.86,.29,stone,a)
    cube(b,p,u,1.17,6.2,.12,.39,season===3?cap:concrete,a)
  }
  b.draw(scene,vc(),true)
}

// A stylised broadcast mast on a cut-and-fill bench at the summit.
function transmitter(scene,space){
  const p=at(current.length-42),u=15,[x,y,z]=offset(p,u)
  const q={...p,x,y:y+.7,z,bank:0},b=new Batch()
  space.block({...q,y:q.y-.6},30,34)
  // Short access apron to the transmitter behind the finish approach.
  for(let j=-2;j<2;j++){
    const m=current.length-42+j*2
    space.gates.add(m+1)
    const A=offset(at(m),current.halfWidth,.012),B=offset(at(m+2),current.halfWidth,.012)
    const foot=i=>vertex(q,-9.92,.23,i*1.55)
    const C=foot(j+1),D=foot(j)
    b.quad(A,B,C,D,concrete)
    if(j===-2||j===1){
      const left=j===-2?A:B,right=j===-2?D:C
      b.quad(left,right,[right[0],right[1]-6,right[2]],[left[0],left[1]-6,left[2]],stone)
    }
  }
  cube(b,q,0,-13,20,13,23,stone)
  cube(b,q,0,0,20.2,.22,23.2,concrete)
  cube(b,q,0,.22,11,4.3,5.5,cap,7)
  cube(b,q,0,4.52,11.5,.34,6,steel,7)
  for(const a of [-4,-2,0,2,4])cube(b,q,a,1.43,1.5,1.8,.15,jade,4.22)
  letters(scene,q,0,3.84,1,8,.93,'松 朵 峰   ·   戴 云 山','#942c24','#f6ebd8')
  const red=col(0xd63d2e),pale=col(0xf3efe0)
  for(let j=0;j<12;j++){
    const r=3.9-j*.27,t=r-.27,h=.22+j*3.45,paint=j%4<2?red:pale
    const pt=(a,d,k,e)=>vertex(q,a*(k?t:r),h+k*3.45+e,d*(k?t:r)-2)
    for(const a of [-1,1])for(const d of [-1,1]){
      const A=pt(a,d,0,0),B=pt(a,d,1,0)
      for(const axis of [0,2]){
        const shift=v=>v.map((x,i)=>i===axis?x+.21:x)
        b.quad(A,B,shift(B),shift(A),paint)
      }
      for(const [c,f] of [[-a,d],[a,-d]]){
        b.quad(A,pt(c,f,1,0),pt(c,f,1,.135),pt(a,d,0,.135),paint)
      }
      if(a===1)cube(b,q,0,h,2*r,.19,.15,paint,d*r-2)
      if(d===1)cube(b,q,a*r,h,.15,.19,2*r,paint,-2)
    }
    if(j===6||j===10)cube(b,q,0,h,2*r+2,.36,2*r+2,steel,-2)
  }
  for(let i=0;i<6;i++)cube(b,q,0,41.55+i*2,.45,2.02,.45,i%2?pale:red,-2)
  b.draw(scene,vc(),true)
}
export function portals(scene,driving,season,space){
  const b=new Batch()
  const bank=col([0x73864c,0x526a3a,0x887247,0xdde2e3][season])
  // Continuous terrain shell along the actual tunnel axis. Tie both mouths
  // to the arch ring, feather the sides below the DEM and plant the crest.
  space.canopy??=[]
  const cover=(m,t)=>{
    const p=at(m),edge=Math.min(m-4500,5028-m)
    const f=Math.min(1,edge/56),r=Math.abs(t)
    const base=9.13-Math.max(0,r-10)*.77
    const rise=17+5*Math.sin(m*.043+t*.053)+2*Math.cos(m*.11-t*.13)
    const h=base+rise*f*(1-Math.min(1,r/49))
    return vertex(p,t-4.265*driving,h,edge===0?(m===4500?.8:-.8):0)
  }
  for(let m=4500;m<5028;m+=4)for(let x=-54;x<54;x+=3){
    const a=cover(m,x)
    b.quad(a,cover(m,x+3),cover(m+4,x+3),cover(m+4,x),bank.clone().multiplyScalar(.92+.11*Math.sin(m+x*7)))
    if(Math.abs(x)<23&&m>4501&&m<5027&&Math.cos(x*35+m*7)>.05)space.canopy.push(a)
  }
  for(const [m,d] of [[4500,1],[5028,-1]]){
    const p=at(m),u=-4.265*driving
    const box=(x,y,w,h,l,c,a)=>cube(b,p,x,y,w,h,l,c,a*d)
    // Stone-faced portal, projecting cornice and radial segmented arch rings.
    box(u,6.45,20.4,2.48,1.5,concrete,.2)
    box(u,8.84,20.9,.35,1.9,stone,.12)
    box(u,9.16,21.29,.19,2.02,cap,.12)
    box(u,6.57,20.6,.21,1.92,stone,.11)
    // Close the DEM road cut over the crown and taper the retaining wings.
    const V=(x,y,z)=>vertex(p,u+x,y,z*d)
    for(const k of [-1,1]){
      const A=(x,y,z)=>V(k*x,y,z)
      b.quad(A(10,-4,.1),A(23,-4,.1),A(23,1,.1),A(10,9.2,.1),stone)
      for(let j=0;j<6;j++){
        const x=10+j*2.1,h=9-j*1.24
        box(u+k*(x+1),-1,2.12,h+1,1,concrete,0)
        box(u+k*(x+1),h,2.26,.2,1.46,cap,0)
        box(u+k*x,-1,.39,h+1.07,1.36,stone,-.15)
      }
      const x=u+k*4.265
      box(u+9.27*k,-.5,1.71,7.42,1.96,stone,0)
      box(u+k*9.42,-3,2.12,4.4,3.35,concrete,-.5)
      for(let i=0;i<18;i++){
        const V=(j,y)=>{
          const ang=Math.PI*j/18
          const top=y===2
          return vertex(p,x+Math.cos(ang)*(y===1?4.46:4.16),top?6.65:3.77+Math.sin(ang)*(y===1?2.86:2.56),-d*(y===2?.84:1.02))
        }
        const inner=j=>vertex(p,x+4.15*Math.cos(j*Math.PI/18),3.77+2.56*Math.sin(j*Math.PI/18),d*.34)
        b.quad(V(i,0),V(i+1,0),inner(i+1),inner(i),stone)
        b.quad(V(i,0),V(i+1,0),V(i+1,1),V(i,1),i%2?cap:concrete)
        b.quad(V(i,1),V(i+1,1),V(i+1,2),V(i,2),stone)
      }
      for(const a of [-1,1]){
        box(x+4.26*a,-.42,.37,4.27,1.85,cap,-.14)
        for(let j=0;j<6;j++)box(x+4.26*a,.35+j*.37,.37,.36,.1,j%2?yellow:dark,-1.13)
      }
      const lane=d===k
      box(x,5.18,1.04,.88,.14,dark,-1.22)
      const light=(a,y)=>vertex(p,x+a,y,-d*1.31)
      const lit=col(lane?0x4cff9f:0xff4125).multiplyScalar(2.8)
      for(const a of [-1,1]){
        b.quad(light(0,5.32),light(.28*a,5.59),light(.28*a,5.74),light(0,5.47),lit)
        if(!lane)b.quad(light(0,5.47),light(.28*a,5.2),light(.28*a,5.05),light(0,5.32),lit)
      }
    }
    const [x,,z]=vertex(p,0,0,-d*.62)
    letters(scene,{...p,x,z},u,7.81,d,8.9,1.72,'西 施 坡 隧 道','#963521','#bbb6a9')
  }
  b.draw(scene,vc(),true)
}
export function landmarks(scene,season,space,driving,water){
  if(water)water.include(viaducts(scene,space).geometry)
  if(['lake','qin','ma','arrow'].includes(current.key))crest(scene,season,space)
  if(current.key==='song')transmitter(scene,space)
  if(current.key==='ring')portals(scene,driving,season,space)
}
