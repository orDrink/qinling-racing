import {turnout} from './turnouts.js'
import {portalFace} from './tunnelTrim.js'
import {masonry} from './masonry.js'
import {bankMaterial} from './water.js'
import {entrance,inscription,carvedName} from './entrance.js'
import {terrace} from './embankments.js'
import {bridgePier} from './spans.js'
import * as T from 'three'
import {current,widthAt,passStation,huangsha,onHuangsha,offset,points,at,peak} from './track.js'
import {Batch,col,vertex,vc,cube} from './geometry.js'
import {canvasMap} from './car.js'
import structures from './data/structures.json'
import {registration} from './passLoop.js'

const concrete=col(0xbab6a9),cap=col(0xdddcd3),stone=col(0x8b897e)
const dark=col(0x333f43),steel=col(0x738284),rust=col(0x634332),yellow=col(0xfbb421)
const jade=col(0x29756c)
function letters(scene,p,u,y,d,w,h,title,ink,base){
  const map=canvasMap(Math.round(192*w/h),192,(c,W,H)=>{
    c.fillStyle=base;c.fillRect(0,0,W,H)
    // Weathered aggregate and a shallow bevel around the inset lettering.
    let seed=817
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
    for(let i=0;i<W*22;i++){
      c.fillStyle=rand()>.48?'rgba(67,55,41,.24)':'rgba(254,248,218,.27)'
      c.fillRect(rand()*W,rand()*H,1+rand()*2,1+rand()*2)
    }
    c.lineWidth=5;c.strokeStyle='#70695d';c.strokeRect(3,3,W-6,H-6)
    c.strokeStyle='#d9d3c1';c.strokeRect(10,10,W-20,H-20)
    carvedName(c,W,H,title,ink)
    for(let i=0;i<W*6;i++){
      c.fillStyle=rand()>.5?'#43302b20':'#fff1cd20'
      c.fillRect(rand()*W,rand()*H,1,1)
    }
  })
  const plate=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map}))
  plate.rotation.y=-p.yaw+(d<0?Math.PI:0)
  plate.position.set(...offset(p,u,y));scene.add(plate)
}

// Secondary viaducts are seen from the course, never driven on.
export function viaducts(scene,space){
  const b=new Batch()
  for(const [type,raw] of structures[onHuangsha()||current.circuit?'lake':current.key]||[]){
    // The G242 approach is now the actual deck of the loop. The old
    // detached road model also crossed the same valley at a second level.
    if(type==='road'&&raw[0][1]<2000)continue
    let coords=raw
    const shore=current.key==='xiane'
    if(type==='rail'&&(shore||Math.abs(raw[0][0]-461)<2)){
      // OSM 159520677 joins the two former bridge fragments. Continue
      // through the hillside at both ends, in either survey frame.
      const more=[[548,-1909],[551,-2207],[560,-2287],[576,-2370],[597,-2452]]
      if(shore)more.push([723,-2833])
      coords=[...raw,...more.map(([x,z])=>[x+(shore?registration[0]:0),z+(shore?registration[1]:0),-10])]
    }
    if(current.key==='song'&&coords[0][1]<0)continue
    const flyover=type==='road'&&coords[0][1]>2000
    // Huangsha and Songduo share the actual ring-road viaduct and ramps.
    if(flyover&&(onHuangsha()||coords[0][0]>-1200))continue
    const rail=type==='rail',w=flyover?10.4:rail?3:5.25
    const path=coords.map(([x,z,y],i)=>{
      const [X,Z]=coords[Math.max(0,i-1)],[a,h]=coords[Math.min(i+1,coords.length-1)]
      const yaw=Math.atan2(a-X,Z-h)
      return {x,y,z,s:Math.sin(yaw),c:Math.cos(yaw),bank:0}
    })
    // Continue decks to buried abutments instead of leaving open sections in mid-air.
    for(const dir of [-1,1]){
      const a=dir===1?path[path.length-1]:path[0]
      let l=flyover?125:rail?34:22
      if(rail&&dir===1&&Math.abs(a.x-597)<3)continue
      if(rail&&dir===-1&&Math.abs(a.x-597)<3)continue
      while(l<340){
        const h=space.groundAt(a.x+dir*a.s*l,a.z-dir*a.c*l)
        if(h==null||h>a.y+1.35)break
        l+=14
      }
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
        bridgePier(b,a,0,w,-1.84,space.groundAt,space.mobile||space.modelLite)
      }
    }
    for(const a of [path[0],path[path.length-1]]){
      const dir=a===path[0]?-1:1
      if(rail&&Math.abs(a.x-597)<3)continue
      if(rail&&space.groundAt(a.x,a.z)>=a.y)continue
      if((flyover||rail)&&!points.some(q=>(q.x-a.x)**2+(q.z-a.z)**2<36**2)){
        const V=(x,y,d)=>vertex(a,x,y,d*dir)
        b.quad(V(-w,0,0),V(w,0,0),V(w,-4,35),V(-w,-4,35),dark)
        for(const k of [-1,1]){
          b.quad(V(k*w,-.02,0),V(k*w,-4,35),V(k*(w+18),-42,39),V(k*(w+18),-42,-6),col(0x7f7966))
          b.quad(V(k*w,0,0),V(k*w,.9,0),V(k*w,-3.1,35),V(k*w,-4,35),concrete)
        }
      }
      if(!points.some(q=>(q.x-a.x)**2+(q.z-a.z)**2<14**2))
        cube(b,a,0,-Math.max(3,a.y-(space.groundAt(a.x,a.z)??a.y-7)+2),w*2,Math.max(3,a.y-(space.groundAt(a.x,a.z)??a.y-7)+2)-.12,2.6,stone)
    }
  }
  const deck=vc()
  deck.userData.outdoor=true
  return b.draw(scene,deck,true)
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
    // Low discharge at the toe, widening across the stilling pool.
    const falls=(u,h,d)=>vertex(origin,12+u,h,-d)
    for(let j=0;j<19;j++){
      const a=j/9.5-1,c=(j+1)/9.5-1
      const edge=(x,d,h,w)=>falls(x*w,h,d)
      const color=col(j%4===0?0xc4d7cf:0xe5ede6)
      b.quad(edge(a,36,-44,1.12),edge(c,36,-44,1.12),edge(c,46,-50.14,2.43),edge(a,46,-50.14,2.43),color)
      const plume=x=>edge(x,49+6*(1-x*x)+.87*Math.cos(x*22),-50.19,5.8)
      b.fade(edge(a,46,-50.14,2.43),edge(c,46,-50.14,2.43),plume(c),plume(a),color,col(0x7eaca2))
    }
    // Visible overfall arcade with light spandrels and recessed sluices.
  for(let i=-25;i<=25;i+=10){
    const arch=(a,r)=>vertex(origin,i+r*Math.cos(a),-4.61+r*.81*Math.sin(a),-7.31)
    for(let j=0;j<14;j++){
      const a=j*Math.PI/14,c=(j+1)*Math.PI/14
      b.quad(arch(a,4.21),arch(c,4.21),arch(c,4.85),arch(a,4.85),cap)
      const top=t=>vertex(origin,i+4.85*Math.cos(t),-.09,-7.31)
      b.quad(arch(a,4.85),arch(c,4.85),top(c),top(a),concrete)
    }
    box(i+4.5,-6.62,7.12,.78,2.12,.47,cap)
    for(let j=0;j<6;j++){
      const u=i-4+j*1.63,k=.18+.15*Math.sin(i*2+j*.74)
      const edge=(d,h,x)=>vertex(origin,u+x,h,-d-.044)
      b.quad(edge(14,-16,0),edge(14,-16,k),edge(37,-47,k*1.6),edge(37,-47,0),col(0x777367))
    }
  }
  for(const u of [-30,30]){
    box(u,-6.8,4,3.15,10.06,7.51,cap)
    box(u,1.13,4,3.22,1.42,7.6,steel)
    box(u,3.24,4,3.8,.38,8.16,concrete)
  }
  for(let u=-76;u<64;u+=2)for(const d of [.04,6.9])box(u,.43,d,2,.08,.08,cap)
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
  const profile=[[-2.71,1],[-2.56,2.19],[-2.31,3.03],[-2.23,3.16],[-1.06,3.74],[-.91,3.76],[1.55,3.59],[1.72,3.52],[2.51,2.73],[2.57,2.64],[2.73,1]]
  for(let j=1;j<profile.length;j++){
    const [a,y]=profile[j-1],[k,h]=profile[j]
    const V=(x,Y,d)=>vertex(p,u+x,Y,d)
    b.quad(V(a,y,-.565),V(k,h,-.565),V(k,h,.565),V(a,y,.565),j%2?concrete:stone)
    for(const s of [-1,1]){
      const d=s*.66
      b.quad(V(a,1,d),V(k,1,d),V(k,Math.max(1,h-.095),d),V(a,Math.max(1,y-.095),d),concrete)
      b.quad(V(a,Math.max(1,y-.095),d),V(k,Math.max(1,h-.095),d),V(k,h,d-.095*s),V(a,y,d-.095*s),col(0xcac4b5))
    }
  }
  for(const d of [1,-1]){
    cube(b,p,u,1.57,4.32,1.26,.08,stone,-d*.676)
    cube(b,p,u,1.51,4.49,.095,.21,col(0x918878),-d*.68)
    const [x,,z]=vertex(p,0,0,-d*.723)
    letters(scene,{...p,x,z},u,2.2,d,4.12,1.12,({qin:'秦 岭 头',hsloop:'黄 沙 岭',lake:'黄 沙 岭',song:'黄 沙 岭',ma:'麻 街 岭',arrow:'铁 锁 关',niu:'黄 花 岭',nan:'殿 岭',wen:'文 公 岭',ji:'鸡 冠 岭'})[current.key],'#a72f1f','#bcb7a9')
  }
  for(const a of [-6.7,6.7]){
    cube(b,p,u,.31,6,.86,.29,stone,a)
    cube(b,p,u,1.17,6.2,.12,.39,season===3?cap:concrete,a)
  }
  if(current.key==='ji'){
    terrace(space,{...p,x:X,y:Y,z:Z},8.5,15,2.8,-s,7.5)
    for(const k of [-1,1]){
      cube(b,p,u+s*3.61,.31,1.04,.45,5.4,stone,k*3.72)
      for(let j=0;j<6;j++)cube(b,p,u+s*3.61,.76,.92,.31+.14*Math.cos(j*7),.88,season===3?cap:col(j%2?0x62784c:0x48603a),k*(1.52+j*.86))
    }
  }
  masonry(scene,b.draw(scene,vc(),true),space,p).name='summit square'
}

// A stylised broadcast mast on a cut-and-fill bench at the summit.
function transmitter(scene,space){
  const p=at(current.length-42),u=15,[x,y,z]=offset(p,u)
  const q={...p,x,y:y+.7,z,bank:0},b=new Batch()
  space.block({...q,y:q.y-.6},30,34)
  // Short access apron to the transmitter behind the finish approach.
  for(let j=-2;j<2;j++){
    const m=current.length-42+j*2
    space.closedEntry(m+1)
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
  b.draw(scene,vc(),true).name='summit square'
}
export function portals(scene,driving,space={}){
  const compact=space.mobile||space.modelLite
  // Both directions have the same arch and cornice, with each end culled
  // separately. The shared finish also picks up rain and snow on the caps.
  const finish=vc()
  finish.userData.outdoor=true
  for(const [m,d] of [[4500,1],[5028,-1]]){
    const b=new Batch(),p=at(m),u=-4.265*driving
    const {point,box,beam,arch,stack,marker}=portalFace(b,p,d,u,compact)
    const ashlar=col(0x928e81),base=col(0x706e66),joint=col(0x554f43)
    // A recessed stone frieze, a full-width drip and a stepped coping.
    box(0,6.84,20.38,2.15,1.54,concrete,.18)
    beam(0,6.85,20.46,.16,2.03,joint,.15)
    beam(0,7.01,20.56,.105,2.04,cap,.19)
    beam(0,8.8,20.75,.19,2.01,base,.19)
    beam(0,8.99,21,.17,2.12,stone,.2)
    beam(0,9.16,21.32,.2,2.31,cap,.19)
    box(0,7.12,9.24,1.66,.205,base,1.01)
    beam(0,7.08,9.48,.115,.35,concrete,1.12)
    for(const k of [-1,1]){
      const A=(x,y,z)=>point(k*x,y,z)
      b.quad(A(10,-4,-.1),A(23,-4,-.1),A(23,1,-.1),A(10,9.2,-.1),stone)
      for(let j=0;j<6;j++){
        const x=10+j*2.1,h=9-j*1.24
        box(k*(x+1.05),-1,2.1,h+1,1,concrete,0)
        beam(k*(x+1.05),h,2.26,.2,1.46,cap,0)
        box(k*x,-1,.39,h+1.07,1.36,stone,.15)
        if(!compact){
          box(k*(x+1.05),h-.19,1.79,.19,.09,base,.534)
          for(let y=.66;y<h-.55;y+=2.35){
            box(k*(x+1.05),y,.24,.16,.09,base,.53)
            box(k*(x+1.05),y+.03,.175,.09,.04,dark,.583)
          }
        }
      }
      // The outer pilasters stand proud of the headwall. Their lower
      // ashlar plinths clear the barrier, and the pipes stay outside it.
      box(k*9.46,-3,1.46,11.8,1.91,ashlar,.23)
      box(k*9.52,-3,1.92,4.35,3.38,base,.48)
      box(k*9.52,1.34,2.06,.146,3.48,concrete,.48)
      beam(k*9.46,6.64,1.62,.35,2.14,base,.3)
      box(k*9.46,6.99,1.77,.165,2.32,cap,.29)
      stack(k*9.87,1.46,6.66,1.176)
      box(k*6.68,7.48,4.18,.93,.15,base,.977)
      // Shallow-set glazed tiles repeat the green lining of the twin bores.
      const tiles=[jade,col(0x2f726c),col(0x296a65)]
      for(let i=0;i<8;i++){
        const x=4.637+.51*i
        b.quad(A(x,7.56,1.089),A(x+.493,7.56,1.089),
          A(x+.493,8.271,1.089),A(x,8.271,1.089),tiles[i%3])
      }
      for(const y of [7.56,8.25])box(k*6.68,y,4.08,.055,.087,concrete,1.09)
      const x=k*4.265
      arch(x,4.15,3.77,2.56,6,1.22,.45,6.88,8.53,ashlar)
      box(k*8.63,-.42,.44,4.19,1.96,cap,.22)
      box(k*8.72,3.64,.61,.19,2.22,concrete,.24)
      marker(k*8.63,.36,.387,-k,1.254)
      // Keep separate traffic signs for inbound and outbound carriageways.
      const lane=d===k
      beam(x,5.12,1.18,.93,.2,dark,1.27)
      beam(x,6.04,1.28,.081,.41,steel,1.29)
      for(const a of [-1,1])box(x+a*.38,6.09,.08,.34,.108,steel,1.14)
      const light=(a,y)=>point(x+a,y,1.391)
      const lit=col(lane?0x4cff9f:0xff4125).multiplyScalar(2.8)
      for(const a of [-1,1]){
        if(lane){
          b.quad(light(0,5.25),light(.31*a,5.56),light(.31*a,5.73),light(0,5.42),lit)
        }else{
          b.quad(light(0,5.51),light(.29*a,5.8),light(.29*a,5.95),light(0,5.66),lit)
          b.quad(light(0,5.51),light(.29*a,5.22),light(.29*a,5.37),light(0,5.66),lit)
        }
      }
      if(lane)b.quad(light(-.07,5.35),light(.07,5.35),light(.07,5.87),light(-.07,5.87),lit)
    }
    // The two bores meet on a single median pier and warning panel.
    box(0,-.38,.23,4.15,2.09,concrete,.16)
    marker(0,.33,.255,-1,1.25)
    const [x,,z]=vertex(p,0,0,-d*1.137)
    letters(scene,{...p,x,z},u,7.959,d,8.9,1.49,'西 施 坡 隧 道','#963521','#c4bfaf')
    masonry(scene,b.draw(scene,finish,true),space,p).name='Xishipo portal'
  }
}
// The visitor pavilion backs the stalls, clear of both entry tapers.
function wayside(scene,space,season,m,side,title){
  const forest=current.key==='mu',r=at(m),w=widthAt(m)
  const lot=turnout(m),u=side*(forest?67.5:lot.centre+lot.plaza.back+8)
  const p={...r,y:r.y+r.bank*w*side-.09,bank:0}
  const b=new Batch(),[x,y,z]=offset(p,u)
  if(lot.plaza){
    // Fit the actual footprint, including the uphill parking row and
    // the pavilion. A coarse DEM triangle could previously bridge
    // the entire forecourt even when its four corners were clear.
    const centre=lot.centre+13.5,[X,,Z]=offset(p,side*centre)
    const refine=space.refineStreet,grade=space.gradeRoads
    space.refineStreet=(x,z,l2)=>{
      const r=(x-X)**2+(z-Z)**2
      return r<39**2||r<78**2&&l2>64||!!refine?.(x,z,l2)
    }
    space.gradeRoads=(ground,cut,xyz)=>{
      grade?.(ground,cut,xyz)
      cut({...p,x:X,z:Z},22.4,21.5,y-.94,current.key==='tian'?55:19,Infinity,.56)
    }
  }
  space.block({...p,x,y:y-1.1,z},28,51)
  terrace(space,{...p,x,y,z},16,38,4.8,-side,19,1.5)
  const plaster=col(0xe1d6c3),timber=col(0x783b25),roof=season===3?cap:col(0x34413e)
  const box=(a,h,d,W,H,D,c)=>cube(b,p,u+side*a,h,W,H,D,c,d)
  box(0,-12,0,16,12,38,stone);box(0,0,0,16,.09,38,concrete)
  for(const d of [-18,18])box(0,.09,d,15,.54,.31,stone)
  box(3,.09,0,6,.32,12,stone)
  const V=(a,y,d)=>vertex(p,u+side*a,y,d)
  const finish=()=>{
    const gate=masonry(scene,b.draw(scene,vc(),true),space,p)
    gate.name='park visitor centre'
  }
  // Cut-stone caps, raised planter beds and a shallow relief course.
  for(const k of [-1,1]){
    box(0,.63,k*18,15.2,.12,.48,cap)
    for(let i=-3;i<=3;i++){
      const x=i*2.39
      box(x,.68,k*18,.36,.62,.36,stone)
      box(x,1.29,k*18,.44,.09,.44,cap)
    }
    box(-3,.09,k*16.05,8,.49,1.71,stone)
    box(-3,.58,k*16.05,8.14,.13,1.89,concrete)
    for(let i=0;i<9;i++)box(-6.56+.89*i,.7,k*16.05,.94,.42+.17*Math.cos(i*9),1.51,col(i%2?0x426536:0x557345))
  }
  entrance(scene,b,box,V,p,side,current.key,title,season===3)
  if(current.key==='tian'){
    // Keep the summit and the inscription visible above the approach.
    // Sample the finished bank for each root, including the outer wings.
    space.gateTrees=[]
    for(let i=0;i<10;i++){
      box(4.76+i*.34,.09,0,.35,.18*(10-i),7.8,concrete)
      for(const k of [-1,1])box(4.76+i*.34,.09,k*4.03,.35,.18*(11-i),.32,cap)
    }
    for(const k of [-1,1]){
      for(let j=0;j<(space.mobile?40:64);j++){
        const a=10.3+j%8*4.7+Math.cos(7.4*j),d=k*(5+4.7*Math.floor(j/8)+3*Math.sin(j*2.14))
        space.gateTrees.push(V(a,0,d))
      }
      for(let j=0;j<27;j++)space.gateTrees.push(V(-22+j%9*4.1,0,k*(21.9+4.5*Math.floor(j/9)+Math.sin(j*1.53))))
    }
  }
  if(current.key!=='man'){finish();return}
  box(4,.4,0,3.5,3.7,10,cap)
  for(const s of [-1,1]){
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
    box(2.22,1.04,i*.83,.16,1.85,1.28,dark)
  }
  for(const s of [-1,1]){
    const V=(a,d)=>vertex(p,u+side*(3+s*a),5.74-.36*a+.32*Math.max(0,Math.abs(d)-5),d)
    const span=5
    for(let j=-span;j<span;j++)b.quad(V(0,j),V(0,j+1),V(4.6,j+1),V(4.6,j),roof)
    box(3+s*4.53,3.89,0,.16,.25,span*2,timber)
    box(-3,.09,6*s,4,.42,1.17,stone)
    box(-3,.51,6*s,4.17,.1,1.22,timber)
  }
  box(3,5.72,0,.28,.2,10,roof)
  finish()
}
// Escarpments are short, irregular bands of bedrock rooted in the finished
// slope. Their backs and toes are buried, so there are no floating blocks.
function summitLedges(scene,space,season){
  const p={...at(current.length-24),bank:0},b=new Batch()
  const lite=space.mobile||space.modelLite
  const top=col(season===3?0xe0e4e1:0x968c76),face=col(0x766e63),base=col(0x49463c)
  const ledges=[[-15,38,7,2.3], [12,46,5,3.4],[-18,59,9,4.8],[-7,69,8,4.3],
    [17,79,8,6.6],[-20,95,14,7.3],[2,109,11,6.4],[14,132,12,9.5]]
  for(const [u,a,width,height] of ledges){
    const n=lite?5:10
    let prev
    for(let j=0;j<=n;j++){
      const f=j*2/n-1,k=j*17.13+a,dx=width*f
      const d=a+Math.sin(k)*1.11+Math.cos(dx*.28)*1.44+.22*dx
      const [x,,z]=vertex(p,u+dx,0,d)
      const h=(space.groundAt(x,z)??p.y)-p.y
      const r=height*(.83+.13*Math.sin(k*.46)+.14*Math.cos(k*.58))*(1-f*f)
      const v=(t,y)=>vertex(p,u+dx+y*.29,h+y,d+t)
      const row=[v(0,-2.2),v(.35+.48*Math.cos(k),r*(.44+.17*Math.sin(k))),
        v(1.4+.75*Math.sin(k),r*.92),v(2.1,r+.11),v(4.38,-1.8)]
      if(prev){
        const tone=face.clone().multiplyScalar(.91+.18*Math.sin(k))
        const seams=[base,tone,tone,top,face]
        for(let i=0;i<4;i++)
          b.fade(prev[i],row[i],row[i+1],prev[i+1],seams[i],seams[i+1])
      }
      prev=row
    }
  }
  const out=b.draw(scene,bankMaterial(scene))
  out.name='Xianshenzhai escarpment'
  out.receiveShadow=true
  const shrubs=space.banks??=[],trees=space.canopy??=[]
  for(let j=0;j<(lite?96:185);j++){
    const u=43*Math.sin(j*2.215),d=29+88*((j*.618)%1)**2
    const [x,,z]=vertex(p,u,0,d),y=space.groundAt(x,z)
    if(y==null||space.occupied(x,z)||space.nearLane(x,y,z))continue
    const patch=space.region.scree(x,z)
    if(patch<.27&&j%3===0)trees.push([x,y,z])
    else if(patch<.76||j%4===0)shrubs.push([x,y,z,3,1.1+.89*Math.cos(x)+.5*Math.abs(Math.sin(z*.17))])
  }
}

// Four-sided timber lookout. Build the hips, upturned eaves, brackets and
// round posts in the plaza batch. Omit individual tile ribs on mobile.
function lookout(b,p,compact,winter){
  const granite=col(0xa29b8e),lip=col(0xd3ccba),wood=col(0x853b24),red=col(0x9c3824)
  const edge=col(0x4b2c22),jade=col(0x285448),gold=col(0xc49451)
  const tile=col(winter?0xe0e7e6:0x354149),ridge=col(winter?0xbfcaca:0x536069)
  const box=(x,d,y,w,l,h,c)=>cube(b,p,-12+x,y,w,h,l,c,6+d)
  const v=(x,d,y)=>vertex(p,-12+x,y,6+d)
  const turn=(k,u,r,h)=>k===0?v(u,r,h):k===1?v(r,-u,h):k===2?v(-u,-r,h):v(-r,u,h)
  function drum(x,d,y,r,h,c,top=r){
    const n=compact?8:14
    const point=(i,r,h)=>v(x+r*Math.cos(i*2*Math.PI/n),d+r*Math.sin(i*2*Math.PI/n),h)
    for(let i=0;i<n;i++)
      b.quad(point(i,r,y),point(i,top,y+h),point(i+1,top,y+h),point(i+1,r,y),c)
  }
  box(0,0,-.07,8.02,8.02,.26,granite)
  box(0,0,.19,7.72,7.72,.17,lip)
  box(0,0,.36,7.53,7.53,.086,granite)
  for(const [z,h] of [[-4.52,.145],[-4.16,.288]])box(0,z,-.02,4.48,.38,h+.02,lip)
  for(const x of [-2.91,2.91])for(const d of [-2.91,2.91]){
    box(x,d,.44,.84,.84,.17,granite)
    drum(x,d,.61,.42,.22,lip,.29)
    drum(x,d,.83,.281,3.12,red,.229)
    for(const y of [.84,3.53])drum(x,d,y,.286,.098,edge)
    box(x,d,3.73,.79,.79,.18,edge)
    box(x,d,3.91,1.03,.57,.23,jade)
    box(x,d,4.14,.61,1.38,.19,wood)
    box(x,d,4.33,1.36,.85,.16,gold)
  }
  for(let k=0;k<4;k++){
    const beam=(x,d,y,w,l,h,c)=>k%2?box(d,x,y,l,w,h,c):box(x,d,y,w,l,h,c)
    const s=k<2?1:-1
    beam(0,s*2.91,3.66,5.71,.32,.37,wood)
    beam(0,s*2.91,4.03,6.55,.45,.21,edge)
    beam(0,s*2.91,4.24,7.15,.39,.16,jade)
    beam(0,s*3.09,3.77,5.41,.04,.056,gold)
    for(const sign of [-1,1]){
      const a=(u,y)=>turn(k,u*sign,3.04,y)
      b.quad(a(2.85,3.01),a(2.85,3.28),a(2.01,3.87),a(1.67,3.86),wood)
    }
    if(k!==2){
      beam(0,s*2.92,.86,5.41,.49,.14,wood)
      beam(0,s*3.09,1.48,5.42,.14,.12,edge)
      for(let i=-4;i<=4;i++){
        if(i%3===0)beam(i*.54,s*2.92,.44,.17,.31,.45,edge)
        beam(i*.54,s*3.09,.98,.086,.084,.51,wood)
      }
    }
    // Each roof surface is radial. Match corner positions exactly on
    // both adjacent faces, so the rising ridge has no gaps at the hips.
    const roof=(t,u,h=0)=>turn(k,4.57*t*u,4.57*t,7.35-4.19*t+1.09*t*t+.54*u**4*t**3+h)
    const m=compact?8:20,n=compact?4:7
    for(let j=0;j<m;j++){
      const a=2*j/m-1,c=2*(j+1)/m-1
      for(let i=0;i<n;i++){
        const l=i/n,r=(i+1)/n
        b.quad(roof(l,a),roof(l,c),roof(r,c),roof(r,a),j%2?tile:ridge)
        if(!compact&&j>0){
          b.quad(roof(l,a-.009,.025),roof(r,a-.009,.025),roof(r,a+.009,.025),roof(l,a+.009,.025),ridge)
        }
      }
      b.quad(roof(1,a),roof(1,c),roof(1,c,-.17),roof(1,a,-.17),ridge)
      b.quad(roof(1,a,-.17),roof(1,c,-.17),roof(1,c,-.30),roof(1,a,-.30),edge)
      b.quad(roof(1,a,-.30),roof(1,c,-.30),roof(.7,c,-.51),roof(.7,a,-.51),j%2?wood:edge)
    }
    for(let i=0;i<n;i++){
      const l=i/n,r=(i+1)/n
      for(const side of [-1,1]){
        const hip=t=>turn(k,4.57*t+.088*side,4.57*t-.088*side,7.45-4.19*t+1.09*t*t+.73*t**3)
        b.quad(roof(l,1),roof(r,1),hip(r),hip(l),ridge)
      }
    }
  }
  box(0,0,4.38,6.65,6.65,.19,edge)
  for(let j=-3;j<=3;j++)box(.81*j,0,4.27,.13,6.42,.12,wood)
  drum(0,0,7.23,.31,.34,ridge,.27)
  drum(0,0,7.57,.27,.21,gold,.13)
  drum(0,0,7.78,.14,.29,ridge,.006)
}

// The last paved clearing is the timing point. The higher scree is on foot.
function square(scene,season,space){
  const finish=current.length-24,p={...at(finish),bank:0},b=new Batch()
  const stone=col(0x918878),roof=season===3?cap:col(0x424942)
  const box=(u,z,y,w,d,h,t)=>cube(b,p,u,y,w,h,d,t,z)
  space.block({...p,y:p.y-.7},51,58)
  terrace(space,{...p,c:p.s,s:-p.c},47,39,6,-1,6)
  box(0,0,-13,39,47,12.94,stone)
  for(const side of [-1,1]){
    for(let m=-26;m<24;m+=2){
      const section=d=>{
        const lip=offset(at(finish+d),side*widthAt(finish+d))
        return [lip,vertex(p,side*(19.5-16*Math.max(0,(-d-18)/8)**2),-.018,d)]
      }
      const [a,c]=section(m),[b1,d]=section(m+2)
      const slab=col(0xc3bfb4)
      if(side>0)b.quad(a,c,d,b1,slab)
      else b.quad(a,b1,d,c,slab)
    }
    for(let j=-4;j<=5;j++){
      box(19*side,4*j,-.17,.35,.38,1.18,cap)
      if(j<5)for(const y of [.42,.87])box(19*side,4*j+2,y,.12,4,.1,stone)
    }
    for(const j of [-1,1])box(side*13,j*13,.02,9,.14,.026,cap)
    for(let k=0;k<=4;k++)box(side*(9+k*2.2),-10,.024,.1,5.9,.025,cap)
    box(12*side,21,.03,14,.5,.77,stone)
  }
  lookout(b,p,space.mobile||space.modelLite,season===3)
  box(11,6,0,9,2.8,.39,stone)
  box(11,6,.39,8.1,2.18,.25,cap)
  box(11,6,.64,7.6,1.62,2.84,roof)
  box(11,6,3.48,7.82,1.85,.12,col(0xb98a4c))
  box(11,6,3.6,8.26,2.06,.24,roof)
  for(const d of [-1,1])
    inscription(scene,vertex(p,11,2.07,6-d*.825),-p.yaw+(d<0?Math.PI:0),7.32,2.39,'显神寨广场','#233638')
  for(let j=-4;j<=4;j++){
    box(j*1.95,19,0,.37,.37,.64,dark)
    box(j*1.95,19,.64,.39,.39,.08,col(0xd1af65))
  }
  masonry(scene,b.draw(scene,vc(),true),space,p).name='summit square'
}

export function summit(scene,season,space){
  if(current.key==='jin')wayside(scene,space,season,9144,-1,'金丝峡 · 新开岭')
  if(current.key==='xiong')square(scene,season,space)
  if(current.key==='mu')wayside(scene,space,season,5912,1,'木王国家森林公园')
  if(current.key==='tian')wayside(scene,space,season,22672,1,'秦岭天竺山')
  if(current.key==='man')wayside(scene,space,season,15226,-1,'漫 川 古 镇')
  if(current.circuit||['lake','song','qin','ma','arrow','niu','nan','wen','ji'].includes(current.key))crest(scene,season,space)
  if(current.key==='song')transmitter(scene,space)
}
export function landmarks(scene,season,space,driving,water){
  if(current.key==='xiong')summitLedges(scene,space,season)
  if(space.gateTrees){
    space.canopy??=[]
    for(const [x,,z] of space.gateTrees){
      const y=space.groundAt(x,z)
      if(y!=null&&!space.nearLane(x,y,z))space.canopy.push([x,y,z])
    }
    space.gateTrees=null
  }
  if(current.circuit||current.key==='lake'||current.key==='xiane')water.include(viaducts(scene,space).geometry)
  else if(current.key==='song')viaducts(scene,space)
  if(current.key==='ring')portals(scene,driving,space)
}
