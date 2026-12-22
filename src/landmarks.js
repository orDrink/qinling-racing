import {terrace} from './embankments.js'
import * as T from 'three'
import {current,widthAt,passStation,huangsha,onHuangsha,offset,points,at,peak} from './track.js'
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
  for(const [type,coords] of structures[onHuangsha()?'lake':current.key]||[]){
    if(current.key==='song'&&coords[0][1]<0)continue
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
  const qin=current.key==='qin',m=qin?current.length-182:onHuangsha()?passStation+16:current.key==='niu'?8610:peak+17,s=qin?1:-1
  const road=onHuangsha()?huangsha.points[m/2]:at(m),u=s*((onHuangsha()?3.6:widthAt(m))+4.95),p={...road,y:road.y+road.bank*u,bank:0}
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
    letters(scene,{...p,x,z},u,2.2,d,4.12,1.12,({qin:'秦 岭 头',lake:'黄 沙 岭',song:'黄 沙 岭',ma:'麻 街 岭',arrow:'铁 锁 关',niu:'黄 花 岭',nan:'殿 岭',wen:'文 公 岭'})[current.key],'#a72f1f','#bcb7a9')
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
    if(j===6||j===10){
      cube(b,q,0,h,2*r+2,.36,2*r+2,steel,-2)
      for(const sign of [-1,1]){
        const e=sign*(r+.94)
        cube(b,q,e,h+.36,.08,1.06,.08,steel,-2+e)
        cube(b,q,e,h+.36,.08,1.06,.08,steel,-2-e)
        for(const y of [.86,1.36]){
          cube(b,q,0,h+y,2*r+1.92,.06,.06,pale,-2+e)
          cube(b,q,e,h+y,.06,.06,2*r+1.92,pale,-2)
        }
        cube(b,q,e,h+.36,.115,3.45,.115,steel,-2)
        cube(b,q,e+sign*.14,h+1.51,.21,2.05,.49,pale,-2)
        cube(b,q,0,h+.36,.115,3.45,.115,steel,-2+e)
        cube(b,q,0,h+1.51,.49,2.05,.21,pale,-2+e+sign*.14)
      }
    }
  }
  // Equipment hut, service door, ladder and fenced equipment yard at the summit.
  cube(b,q,-5.51,.22,.08,2.5,1.2,dark,7)
  for(const a of [-.38,.38])cube(b,q,a,.22,.083,41.4,.08,steel,-2)
  for(let j=1;j<102;j++)cube(b,q,0,.22+j*.4,.82,.05,.05,steel,-2)
  for(let j=0;j<3;j++){
    cube(b,q,7,.22,1.8,1.62,1.27,steel,4.2+j*1.84)
    for(let i=0;i<6;i++)cube(b,q,6.08,.97+i*.105,.06,.046,.9,dark,4.2+j*1.84)
  }
  for(const sign of [-1,1]){
    for(let j=-5;j<=5;j++){
      if(sign<0&&Math.abs(j)<=1)continue
      cube(b,q,sign*9.89,.22,.105,1.39,.105,steel,j*2.2)
      if(j<5&&(sign>0||j< -2||j>=2))for(const h of [.67,1.55])
        cube(b,q,sign*9.89,h,.08,.07,2.2,steel,j*2.2+1.1)
    }
    for(const h of [.67,1.55])cube(b,q,0,h,19.8,.07,.08,steel,sign*11)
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
// A small forecourt with a splayed access, timber shelter and tiled eaves.
// The turnout stays outside both shoulders. Its props are interpretive.
function wayside(scene,space,season,m,side,title){
  const r=at(m),w=widthAt(m),p={...r,y:r.y+r.bank*w*side,bank:0}
  const b=new Batch(),u=side*(w+11),[x,y,z]=offset(p,u)
  space.block({...p,x,y:y-.6,z},25,47)
  terrace(space,{...p,x,y,z},16,38,4.8,-side,10.5,1.5)
  const plaster=col(0xe1d6c3),timber=col(0x783b25),roof=season===3?cap:col(0x34413e)
  const box=(a,h,d,W,H,D,c)=>cube(b,p,u+side*a,h,W,H,D,c,d)
  box(0,-12,0,16,12,38,stone);box(0,0,0,16,.09,38,concrete)
  for(let i=-4;i<4;i++){
    space.gates.add(m+i*2+(side>0))
    const lane=j=>offset(at(m+j*2),side*w,.018)
    const curb=j=>vertex(p,u-side*8,.093,j*2.6)
    b.quad(lane(i),curb(i),curb(i+1),lane(i+1),concrete)
  }
  for(const d of [-12,12]){
    box(0,.09,d,14,.14,.14,cap)
    for(let i=-2;i<=2;i++)box(i*2.65,.09,d,.09,.04,5.4,cap)
    box(0,.09,d*1.51,15,.54,.31,stone)
  }
  box(3,.09,0,6,.32,12,stone)
  // A road-facing entrance in front of the visitor building. Timber brackets
  // carry the curved eaves. The clear centre leads onto the stepped forecourt.
  const forest=current.key==='mu',old=current.key==='man'
  const beam=col(forest?0x563820:old?0x4b3430:0x862f21),trim=col(forest?0xd7b17a:0xe9c177)
  const height=forest?5.65:old?6.1:6.95
  const V=(a,y,d)=>vertex(p,u+side*a,y,d)
  for(let j=0;j<3;j++)box(-2.86+j*.49,.09+j*.108,0,.51,.12,7.28,j%2?stone:plaster)
  for(const k of [-1,1]){
    for(const d of [4.15,7.55]){
      box(-2.55,.09,k*d,1.21,.54,1.24,stone)
      box(-2.55,.62,k*d,.96,.31,1,plaster)
      box(-2.55,.91,k*d,.55,height-1.45,.54,beam)
      for(let j=0;j<3;j++)box(-2.55,height-1.13+j*.21,k*d,.76+j*.38,.19,.72+j*.48,j===1?trim:beam)
      box(-2.55,1.15,k*d,.61,.12,.61,trim)
      box(-2.55,height-1.68,k*d,.61,.12,.61,trim)
    }
    for(const z of [3.42,6.77]){
      box(-3.36,height-2,z*k,.06,1.37,.06,beam)
      box(-3.36,height-2.3,z*k,.41,.65,.41,forest?trim:col(0xcb3924))
      for(const h of [-2.34,-1.68])box(-3.36,height+h,z*k,.36,.08,.36,trim)
    }
    box(-2.55,1.05,k*5.85,.3,.28,3.07,beam)
    for(let j=0;j<7;j++)box(-2.55,.23,k*(4.58+j*.423),.16,.88,.12,beam)
    if(k===1)box(-2.55,height-.62,0,1.13,.21,16.6,beam)
    const canopy=(t,z,h=0)=>V(-2.55+k*t,height+.82-.93*t+.19*t*t+
      (forest?.1:.46)*Math.max(0,(Math.abs(z)-6.6)/2)**2+h,z)
    for(let j=-20;j<20;j++){
      const z=j*.43
      for(const a of [0,.96])b.quad(canopy(a,z),canopy(a,z+.43),canopy(a+.96,z+.43),canopy(a+.96,z),roof)
      b.quad(canopy(1.92,z),canopy(1.92,z+.43),canopy(1.92,z+.43,-.2),canopy(1.92,z,-.2),beam)
      b.quad(canopy(0,z,.045),canopy(0,z+.05,.045),canopy(1.94,z+.05,.045),canopy(1.94,z,.045),stone)
    }
  }
  box(-2.55,height+.78,0,.29,.24,15.7,roof)
  box(-3.15,height-1.89,0,.23,1.54,6.66,trim)
  const [sx,sy,sz]=V(-3.28,height-1.12,0)
  letters(scene,{x:sx,y:sy,z:sz,bank:0,yaw:p.yaw+side*Math.PI/2,c:0,s:1},0,0,1,6.5,1.39,title,'#ffe0a1',forest?'#24483e':old?'#452b23':'#792c20')
  const pavilion=current.key==='tian',town=current.key==='man'
  if(!pavilion)box(4,.4,0,3.5,3.7,10,town?cap:plaster)
  else{
    box(3,.4,0,.9,3.9,8,stone)
    for(const d of [-4.7,4.7])box(5,.4,d,.5,3.8,.5,timber)
  }
  if(town)for(const s of [-1,1]){
    // Stepped gables and red lanterns on the town approach.
    for(let j=0;j<3;j++){
      const d=s*5.1,h=4.28+j*.82
      box(3,.36,d,7.2-j*2,h,.35,cap)
      box(3,h+.36,d,7.45-j*2,.17,.49,roof)
    }
    for(const d of [1.28,3.72]){
      box(-.1,3.25,s*d,.07,.91,.07,timber)
      box(-.1,2.61,s*d,.56,.72,.56,col(0xbb311e))
      box(-.1,2.48,s*d,.31,.13,.31,yellow)
    }
  }
  for(const i of [-5,-2.5,0,2.5,5]){
    box(.4,.38,i,.34,3.68,.34,timber)
    box(.4,3.83,i,.88,.31,.47,timber)
    if(!pavilion)box(2.22,1.04,i*.83,.16,1.85,1.28,dark)
    else box(2.48,.83,i*.68,.28,2.75,.42,plaster)
  }
  for(const s of [-1,1]){
    const V=(a,d)=>vertex(p,u+side*(3+s*a),5.74-.36*a+.32*Math.max(0,Math.abs(d)-5),d)
    const span=town?5:6
    for(let j=-span;j<span;j++)b.quad(V(0,j),V(0,j+1),V(4.6,j+1),V(4.6,j),roof)
    box(3+s*4.53,3.89,0,.16,.25,span*2,timber)
    box(-3,.09,6*s,4,.42,1.17,stone)
    box(-3,.51,6*s,4.17,.1,1.22,timber)
  }
  box(3,5.72,0,.28,.2,town?10:12.5,roof)
  if(pavilion){
    for(const d of [-3,3]){
      box(3,4.62,d,.54,3,.54,stone)
      box(3,7.5,d,1.14,.28,1.14,roof)
    }
    box(3,6.68,0,.7,.48,8.8,timber)
    box(3,7.3,0,.82,.22,8.4,roof)
  }
  box(-5,.09,0,4.75,2.1,.65,stone)
  for(const d of [-1,1]){
    const [x,,z]=vertex(p,0,0,-d*.34)
    letters(scene,{...p,x,z},u-5*side,1.21,d,4.56,1.15,title,'#f7eacb','#255347')
  }
  b.draw(scene,vc(),true)
}
// The last paved clearing is the timing point. The higher scree is on foot.
function square(scene,season,space){
  const finish=current.length-24,p={...at(finish),bank:0},b=new Batch()
  const stone=col(0x918878),wood=col(0x834027),roof=season===3?cap:col(0x424942)
  const box=(u,z,y,w,d,h,t)=>cube(b,p,u,y,w,h,d,t,z)
  space.block({...p,y:p.y-.7},51,58)
  terrace(space,{...p,c:p.s,s:-p.c},47,39,6,-1,6)
  box(0,0,-13,39,47,12.94,stone)
  for(const side of [-1,1]){
    for(let m=-26;m<24;m+=2){
      const section=d=>{
        const lip=offset(at(finish+d),side*2.4)
        return [lip,vertex(p,side*(19.5-16*Math.max(0,(-d-18)/8)**2),-.018,d)]
      }
      const [a,c]=section(m),[b1,d]=section(m+2)
      b.quad(a,b1,d,c,col((m+26)%6===0?0xb6b1a5:0xbab6ac))
    }
    for(let j=-4;j<=5;j++){
      box(19*side,4*j,-.17,.35,.38,1.18,cap)
      if(j<5)for(const y of [.42,.87])box(19*side,4*j+2,y,.12,4,.1,stone)
    }
    for(const j of [-1,1])box(side*13,j*13,.02,9,.14,.026,cap)
    for(let k=0;k<=4;k++)box(side*(9+k*2.2),-10,.024,.1,5.9,.025,cap)
    box(12*side,21,.03,14,.5,.77,stone)
  }
  // Open timber lookout facing back down the concrete lane.
  for(const s of [-1,1])for(const j of [-1,1]){
    box(-12+s*2.9,6+j*2.9,0,.42,.42,4.25,wood)
    box(-12+s*2.9,6+j*2.9,0,.69,.69,.55,stone)
    const v=(x,z,h)=>vertex(p,-12+x*s,h,6+z*j)
    b.quad(v(0,0,6.7),v(4.3,0,4.17),v(4.3,4.3,4.65),v(0,4.3,4.17),roof)
    b.quad(v(0,0,6.84),v(4.3,4.3,4.73),v(4.2,4.1,4.38),v(0,0,6.56),stone)
  }
  box(-12,6,.01,7.8,7.8,.28,stone)
  box(-12,6,3.92,6.43,6.43,.38,wood)
  box(-12,6,6.55,.4,.4,.84,stone)
  box(11,6,0,8,2.1,.54,stone)
  box(11,6,.54,7.45,1.4,2.86,col(0x694735))
  for(const d of [-1,1]){
    const [x,,z]=vertex(p,0,0,6-d*.72)
    letters(scene,{...p,x,z},11,1.98,d,6.89,1.7,'显神寨广场','#f5d69c','#694735')
  }
  for(let j=-4;j<=4;j++){
    box(j*1.2,19,0,.48,.48,.1,dark)
    for(let i=0;i<4;i++)box(j*1.2,19,.1+i*.16,.37-i*.07,.37-i*.07,.16,i===2?cap:col(0xfa692b))
  }
  b.draw(scene,vc(),true).name='summit square'
}

export function summit(scene,season,space){
  if(current.key==='xiong')square(scene,season,space)
  if(current.key==='mu')wayside(scene,space,season,5912,1,'木王国家森林公园')
  if(current.key==='tian')wayside(scene,space,season,22672,1,'秦岭天竺山')
  if(current.key==='man')wayside(scene,space,season,15226,-1,'漫 川 古 镇')
  if(['lake','song','qin','ma','arrow','niu','nan','wen'].includes(current.key))crest(scene,season,space)
  if(current.key==='song')transmitter(scene,space)
}
export function landmarks(scene,season,space,driving,water){
  if(current.key==='lake'||current.key==='xiane')water.include(viaducts(scene,space).geometry)
  else if(current.key==='song')viaducts(scene,space)
  if(current.key==='ring')portals(scene,driving,season,space)
}
