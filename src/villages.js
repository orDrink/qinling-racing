import * as T from 'three'
import {current,points,offset,at} from './track.js'
import {Batch,col,vertex,vc,cube} from './geometry.js'
import {canvasMap} from './car.js'
import shoreLand from './data/xiane/land.bin'
import structures from './data/structures.json'

// Keep trees out of courtyards and off the secondary decks. Only index occupied cells.
export function clearings(){
  const cells=new Set(),key=(x,z)=>Math.floor(x/4)+Math.floor(z/4)*8192
  return {
    urban:new Map(),
    block(p,w,d){
      const pad={...p,w:w*.5+1,d:d*.5+1}
      for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
        const key=Math.floor(p.x/32)+i+(Math.floor(p.z/32)+j)*2048
        if(!this.urban.has(key))this.urban.set(key,[])
        this.urban.get(key).push(pad)
      }
      this.clear(p,0,w+4,d+4)
    },
    gates:new Set(),pads:new Map(),ends:[],
    clear(p,u,w,d){
      for(let i=-w/2;i<w/2+2;i+=2)for(let j=-d/2;j<d/2+2;j+=2){
        const [x,,z]=vertex(p,u+i,0,j)
        cells.add(key(x,z))
      }
    },
    occupied:(x,z)=>cells.has(key(x,z))
  }
}
const steel=col(0x586168),tile=col(0x454748),mortar=col(0xb4afa0),stone=col(0x827d73)
const wood=col(0x57352c),trim=col(0xe2ddd0),red=col(0xa21e13),glass=col(0x385565)
const wire=col(0x262329)
const sites={
  song:[[840,990],[1210,1380]],ma:[[90,360],[5120,5620],[6030,6990]],
  arrow:[[72,740],[1300,1740],[3230,3880],[4880,5370],[7180,7410]],
  lake:[[485,815],[1140,1680],[1870,2480],[5480,5710],[10012,10208],[10510,10960]],
  qin:[[45,760],[1150,2450],[2750,3660],[4150,4800],[5720,6060],[8200,8400]],
  xiane:[[1720,2140],[2590,3380],[4760,5190],[6590,6820]]
}
const lines={
  song:[[620,1560,1]],ma:[[90,440,1],[5130,7020,-1]],
  arrow:[[80,1850,-1],[3210,4120,1],[4830,5670,1],[6900,7630,-1]],
  lake:[[411,1790,1],[1820,2490,-1],[5400,5810,1],[9920,10260,1],[10468,11003,1]],
  qin:[[55,1060,1],[1220,2350,-1],[2580,4520,1],[5730,6700,1],[8030,8715,-1],[17020,17360,1]],
  xiane:[[110,420,1],[1680,2260,1],[2590,3540,1],[4690,5310,1],[6550,6910,1]]
}

function farmhouse(b,front,p,s,u,levels,rand,winter,shop){
  const w=6+rand()*1.6,d=8.5+rand()*2.7,h=levels*3.05
  const wall=col([0xf4eada,0xe0d8c5,0xd5b994,0xd9d3c2][Math.floor(rand()*4)])
  const tiles=[0x465158,0x333b40,0x81473a,0x46505e][Math.floor(rand()*4)]
  const roof=col(winter?0xdce4e9:tiles)
  const face=u-s*w/2
  const box=(x,y,a,width,height,depth,c)=>cube(b,p,x,y,width,height,depth,c,a)
  // Level stone plinth, gate and yard on the road-facing side.
  box(u-s*1.45,-5,0,w+3.8,5,d+1.6,stone)
  box(u-s*1.45,-.16,0,w+3.92,.19,d+1.72,mortar)
  box(u,0,0,w,h,d,wall)
  box(u,.02,0,w+.06,.55,d+.06,stone)
  for(const sign of [-1,1]){
    const far=sign*(d*.5+.52)
    box(face-s*1.55,0,far,3,.83,.22,wall)
    box(face-s*1.55,.82,far,3.13,.12,.36,tile)
    box(face-s*3,.01,far,.31,1.26,.34,mortar)
    box(face-s*3,1.25,far,.43,.13,.44,roof)
    // Plastered gable ends and the vent under each ridge.
    const V=(a,y)=>vertex(p,u+a,y,sign*d*.5)
    b.quad(V(-w*.5,h-.01),V(w*.5,h-.01),V(0,h+1.55),V(0,h+1.55),wall)
    box(u,h+.23,sign*(d*.5+.012),.82,.43,.05,steel)
    for(let floor=0;floor<levels;floor++){
      const y=floor*3.05+1.05
      box(u,y,sign*(d*.5+.035),1.74,1.37,.09,glass)
      box(u,y-.07,sign*(d*.5+.09),1.99,.11,.22,trim)
      box(u,y,sign*(d*.5+.09),.07,1.37,.04,trim)
    }
    // Roof planes project beyond the plaster with a separate fascia and ridge.
    const e=sign*(w*.5+.56)
    const V2=(x,y,k)=>vertex(p,u+x,y,k*(d*.5+.46))
    b.quad(V2(0,h+1.57,-1),V2(e,h-.1,-1),V2(e,h-.1,1),V2(0,h+1.57,1),roof)
    box(u+e,h-.24,0,.15,.17,d+.97,tile)
    for(const k of [-1,1])b.quad(V2(0,h+1.57,k),V2(e,h-.1,k),V2(e,h-.25,k),V2(0,h+1.4,k),tile)
    for(let z=-d*.5;z<=d*.5;z+=.63){
      const A=(x,y,a)=>vertex(p,u+x,y,z+a)
      b.quad(A(0,h+1.593,0),A(e,h-.079,0),A(e,h-.079,.047),A(0,h+1.593,.047),winter?trim:steel)
    }
  }
  box(u,h+1.48,0,.29,.24,d+1.25,tile)
  for(let f=0;f<levels;f++){
    if(f)box(u,3.05*f-.13,0,w+.24,.18,d+.25,mortar)
    for(let j=-1;j<=1;j++){
      const a=j*d*.32,y=1.01+f*3.05
      if(!j&&!f){
        box(face,.03,0,.22,2.4,1.85,wood)
        box(face-s*.09,.04,0,.07,2.28,.05,steel)
        for(const k of [-1,1])box(face-s*.09,.21,k*.99,.075,2.11,.16,red)
        box(face-s*.12,2.36,0,.13,.22,2.26,red)
        box(face-s*.42,.04,0,.88,.16,2.27,mortar)
      }else{
        box(face,y-.05,a,.13,1.48,1.98,steel)
        box(face-s*.09,y,a,.1,1.34,1.85,glass)
        box(face-s*.15,y,a,.05,1.37,.065,trim)
        box(face-s*.15,y+.94,a,.05,.065,1.89,trim)
        box(face-s*.14,y-.1,a,.29,.12,2.17,trim)
      }
    }
  }
  if(shop){
    const x=face-s*.44
    box(x,2.49,0,.22,.84,6.8,red)
    box(face-s*.78,2.41,0,1.6,.115,6.92,red)
    const V=(a,y)=>vertex(p,x-s*.12,y,-a*s)
    front.quad(V(-3.3,2.51),V(3.3,2.51),V(3.3,3.3),V(-3.3,3.3),col(0xffffff))
  }
  if(rand()<.56){
    box(u+.82,h+.75,-d*.31,.59,1.79,.73,col(0x825340))
    box(u+.82,h+2.49,-d*.31,.75,.2,.94,stone)
  }else{
    // Rooftop solar collector, raised tank and mounting legs.
    box(u-.6,h+1.72,1,.5,.48,2.25,trim)
    for(let k of [0,2])box(u-.6,h+1.15,k,.085,.65,.085,steel)
    for(let k=0;k<10;k++){
      const V=(x,y,t)=>vertex(p,u+x,h+y,.2*k+t)
      b.quad(V(-.61,1.82,0),V(-2.45,.72,0),V(-2.45,.72,.18),V(-.61,1.82,.18),col(0x2e485c))
    }
  }
}

function powerLine(tiles,lo,hi,s,space){
  const width=current.halfWidth
  let last=[]
  for(let m=lo;m<Math.min(hi,current.length);m+=38){
    if(space.gates.has(2*Math.round(m/2)+(s>0)))continue
    const b=tiles[Math.floor(m/160)],p=at(m),u=s*(width+2.03)
    cube(b,p,u,-1.95,.235,11.05,.235,mortar)
    cube(b,p,u,8.62,2.52,.13,.13,steel)
    cube(b,p,u,.5,.26,.48,.26,col(0x272f32))
    cube(b,p,u,.77,.27,.17,.27,col(0xf4ac26))
    for(let k=0;k<3;k++){
      const x=u+(k-1)*1.07
      cube(b,p,x,8.75,.12,.28,.14,glass)
      const [X,Y,Z]=offset(p,x,9.05)
      if(last[k]){
        const [a,h,c]=last[k]
        const v=(t,r)=>[a+(X-a)*t,h+(Y-h)*t-3.42*t*(1-t)+r,c+(Z-c)*t]
        for(let i=0;i<6;i++)b.quad(v(i/6,0),v((i+1)/6,0),v((i+1)/6,.033),v(i/6,.033),wire)
      }
      last[k]=[X,Y,Z]
    }
  }
}

// The lakeside road cuts through several spurs. A level yard there would
// require excavating a cliff. Reject plots whose uphill face is too steep.
function steepShore(x,z,y){
  const a=new Int16Array(shoreLand.buffer,shoreLand.byteOffset,shoreLand.length/2)
  for(let i=0;i<a.length;i+=4){
    const dx=a[i]*.25-x,dz=a[i+1]*.25-z
    if(dx*dx+dz*dz<6*6&&a[i+2]*.05>y+6)return true
  }
  return false
}
export function villages(scene,season,space){
  const key=current.key
  if(!sites[key])return
  let seed=8461
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const groups=Array.from({length:Math.ceil(points.length/80)},()=>new Batch()),front=new Batch(),plots=[]
  for(const [lo,hi] of sites[key])for(let m=lo;m<hi;m+=22+rand()*18){
    const index=Math.floor(m/2),p=points[index]
    if(key==='lake'&&(m>5400&&m<5800||m<570))continue
    if(Math.abs(p.bend)>.019||Math.abs(p.side)>(key==='xiane'?.38:.23))continue
    const s=key==='xiane'||key==='lake'&&m>10000?1:rand()>.5?1:-1
    const u=s*(current.halfWidth+8.7+rand()*3.2)
    const [x,,z]=offset(p,u)
    // Leave clearance to both legs of switchbacks and to adjacent plots.
    if(plots.some(q=>(q.x-x)**2+(q.z-z)**2<16**2))continue
    if(points.some(q=>(q.x-x)**2+(q.z-z)**2<(current.halfWidth+8.3)**2))continue
    if(key==='xiane'&&steepShore(x,z,p.y))continue
    plots.push({x,z})
    const base={...p,bank:0,y:p.y+s*p.bank*current.halfWidth+.18}
    const pad={...base,m:index*2,x:x-p.c*s*1.25,z:z-p.s*s*1.25,w:6,d:7.5}
    for(let j=index-16;j<=index+16;j++){
      if(!space.pads.has(j))space.pads.set(j,[])
      space.pads.get(j).push(pad)
    }
    space.clear(base,u-s*1.3,14,16)
    space.clear(base,u*.55,Math.abs(u),7)
    const b=groups[Math.floor(m/160)],lane=current.halfWidth*s
    for(let j=-2;j<2;j++){
      space.gates.add((index+j)*2+(s>0))
      const road=k=>offset(points[index+k],lane,.012)
      const drive=k=>vertex(base,u-s*6,.042,k*1.44)
      const L=drive(j),R=drive(j+1),a=road(j),e=road(j+1)
      b.quad(a,e,R,L,col(0xb1aba0))
      if(j===-2||j===1){
        const P=j<0?a:e,Q=j<0?L:R
        b.quad(P,Q,[Q[0],Q[1]-4,Q[2]],[P[0],P[1]-4,P[2]],stone)
      }
    }
    const shop=key==='qin'&&m<4200&&plots.length%5===1
    farmhouse(groups[Math.floor(m/160)],front,base,s,u,shop||rand()>.53?2:1,rand,season===3,shop)
  }
  for(const span of lines[key])powerLine(groups,...span,space)
  const mat=vc()
  space.houses=(i,g)=>groups[i].draw(g,mat,true)
  if(front.pos.length){
    const tex=canvasMap(1024,128,(c,w,h)=>{
      c.fillStyle='#99281d';c.fillRect(0,0,w,h)
      c.strokeStyle='#e7ae56';c.lineWidth=4;c.strokeRect(7,6,w-14,h-12)
      c.font='bold 83px Microsoft YaHei, sans-serif';c.textAlign='center';c.fillStyle='#fff0c7'
      c.fillText('黑 龙 口   豆 腐 干',w/2,94)
    })
    front.draw(scene,new T.MeshLambertMaterial({map:tex,side:T.DoubleSide}))
  }
}
export function streetBlocks(scene,space,material){
  const walls=material.map(()=>new Batch()),caps=new Batch()
  for(const [x,z,y,w,d,yaw] of structures.blocks){
    const p={x,y,z,c:Math.cos(yaw),s:Math.sin(yaw),bank:0}
    if(Math.abs(x+2256+(z+1659)*.36)<60)continue
    const b=walls[Math.abs(Math.round(x+z))%4]
    space.block(p,w,d)
    cube(caps,p,0,-4,w+.86,4,d+.86,mortar)
    const h=(2+Math.floor(Math.abs(Math.sin(x*4+z))*3))*3.15
    const wall=col([0xf1ede1,0xd5c2af,0xd0d3cb][Math.abs(Math.floor(x))%3])
    for(const s of [-1,1]){
      const W=w/2*s,D=d/2*s,V=(a,g,k)=>vertex(p,a,g,k)
      b.quad(V(-W,-6,D),V(W,-6,D),V(W,h,D),V(-W,h,D),wall,0,0,Math.round(w/3)/4,(h+6)/25.2)
      b.quad(V(W,-6,D),V(W,-6,-D),V(W,h,-D),V(W,h,D),wall,0,0,Math.round(d/3)/4,(h+6)/25.2)
    }
    cube(caps,p,0,h-.22,w+.49,.31,d+.49,stone)
    cube(caps,p,0,h,w*.3,1.9,d*.34,mortar)
  }
  walls.forEach((b,i)=>b.draw(scene,material[i],true));caps.draw(scene,vc(),true)
}
