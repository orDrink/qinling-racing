import {current,at,widthAt,offset} from './track.js'
import {Batch,col,cube,vertex,vc} from './geometry.js'
import {canvasMap} from './car.js'
import * as T from 'three'
import {stops,turnout,point,rampHeight,halfAccess,halfDeck} from './turnouts.js'
import {busStops,halfBay,bayWidth} from './bus.js'
import {parked,dispenser,shelter,seating,cycleRack} from './parking.js'
import {terrace,embankment} from './embankments.js'
import {canopyFootprint} from './surfaceCover.js'
import {masonry} from './masonry.js'

// Settlement nodes projected onto the driving line. Bounds are the visible
// built-up section of the road, not administrative boundaries.
const places={
  ji:[[18104,18616,'红岩寺','柞水方向']],
  mang:[[2530,2820,'三道河','蟒岭绿道'],[7670,7990,'何家塬','会峪河'],[12690,12850,'张河村','会峪河'],[16176,16580,'小宽坪','五色花海'],[14098,14410,'庙湾','会峪河'],[18976,19550,'北宽坪','商州区']],
  dan:[[78,268,'竹林关','丹凤县'],[15664,16068,'金丝峡镇','商南县']],
  qin:[[1210,2080,'黑龙口村','牧护关镇'],[2890,3610,'','']],
  ring:[[168,410,'陈塬街道','商州区'],[6330,6590,'大赵峪街道','商州区']],
  ma:[[6150,6790,'麻街镇','集镇路段']],
  arrow:[[164,642,'高耀镇','洛南县']],
  niu:[[17928,18272,'北沟口','黄花岭']],
  man:[[14760,15610,'漫川关镇','山阳县']],
  tian:[[4640,5330,'法官镇','山阳县']],
  nan:[[10480,11010,'松树咀','沿线村庄']],
  wen:[[17150,17880,'黄龙铺','村庄方向']],
  lake:[[1280,1620,'',''],[1860,2220,'','']],
  song:[[1280,1620,'',''],[1860,2220,'','']]
}
export function reserved(m,side){
  return busStops(current.key).some(([station,s])=>side===s&&Math.abs(m-station)<halfBay+15)||stops(current.key).some(([station,s])=>side===s&&Math.abs(m-station)<halfAccess+15)
}
export function highStreet(m){
  return current.key!=='ring'&&places[current.key]?.some(([a,b])=>m>=a&&m<b)
}
export function streetSigns(){
  const cards=[],key=current.key
  for(const [a,b,name,region] of places[key]||[]){
    if(!name)continue
    for(const d of [1,-1]){
      let m=d>0?a-64:b+64
      for(let t=0;t<15;t++,m-=d*6){
        if(m<38||m>current.length-38)break
        if([...(current.bridge||[]),...(current.tunnel||[])].some(([l,r])=>m>l-9&&m<r+9))continue
        if(Math.abs(at(m).bend)>.025||reserved(m,d))continue
        cards.push([m,d,name,region,'place'])
        break
      }
    }
  }
  for(const [m,s,kind,name] of stops(current.key)){
    const label=kind==='fuel'?'加油站':kind==='service'||kind==='camp'||kind==='forest'||kind==='visitor'?name:'P  停车区'
    cards.push([m-s*(kind==='fuel'?86:64),s,label,kind==='fuel'?'前方 50 m':'前方 50 m 右转','parking'])
  }
  for(const [m,s,name] of busStops(current.key))cards.push([m-s*68,s,name+'站','前方公交停靠区','bus'])
  return cards
}
export function restArea(scene,space){
  const signs=new Batch()
  for(const [m] of stops(current.key))layby(scene,space,signs,m)
  if(signs.pos.length){
    const map=canvasMap(1024,1024,c=>{
      c.textAlign='center'
      const text=['P   停车休息','加 油 站','天竺山服务区','北宽坪驿站','EV   充电区','便 民 商 店','休 息 大 厅','骑 行 补 给']
      for(let i=0;i<8;i++){
        c.fillStyle=['#124f81','#b02d26','#116055','#71472c'][i%4]
        c.fillRect(0,i*128,1024,128)
        c.fillStyle='#fff9e2'
        c.font='bold 93px Microsoft YaHei, sans-serif'
        c.fillText(text[i].split('').join(' '),512,i*128+97,945)
      }
    })
    signs.draw(scene,new T.MeshLambertMaterial({map,side:T.DoubleSide}))
  }
  for(const [m,s,name] of busStops(current.key))busBay(scene,space,m,s,name)
}
// The road edge, curb and level forecourt share the very same sections
// as the tyre and contact models. No duplicate shoulder under the apron.
function accessRamp(b,space,lot){
  const {s,m,p,rows,level}=lot
  const asphalt=col(0x676b6b),paint=col(0xf0eee1),kerb=col(0xb1ada1),gold=col(0xe8bc52)
  const V=(r,u,h=0)=>{
    const [x,z]=point(lot,u,r.d)
    return [x,rampHeight(lot,u,r.d)+h,z]
  }
  for(let i=-halfAccess;i<halfAccess;i+=2){
    space.gates.add(m+i+(s>0))
    const q=at(m+i),u=widthAt(m+i)
    space.clear(q,s*(u+5),13,7)
    const [x,,z]=offset(q,s*(u+5.1))
    space.block({...q,x,z,y:Math.min(q.y,level)-.79},12,6)
  }
  if(lot.branch){
    const [x,z]=point(lot,-13,0)
    space.block({...p,x,z,y:level-1.2},19,30)
  }
  const verges=[[],[]],lane=col(0x5a5d60),pad=lot.kind==='forest'?asphalt:col(0x787b7e)
  for(let i=1;i<rows.length;i++){
    let a=rows[i-1],c=rows[i]
    if(lot.branch&&Math.abs(a.d+c.d)<halfDeck*2){
      if(Math.abs(a.d)===halfDeck)a={...a,out:-6.5}
      if(Math.abs(c.d)===halfDeck)c={...c,out:-6.5}
    }
    const across=(r,t,h=0)=>V(r,r.u+(r.out-r.u)*t,h)
    const count=Math.max(1,Math.ceil(Math.max(a.out-a.u,c.out-c.u)))
    const tint=t=>lane.clone().lerp(pad,t*Math.min(1,(a.out-a.u)/8))
    for(let k=0;k<count;k++){
      const start=k/count,end=(k+1)/count
      b.fade(across(a,start),across(c,start),across(c,end),across(a,end),tint(start),tint(end))
    }
    // A turned-down lip seals sub-centimetre gaps between road and ramp
    // triangulations without laying a second horizontal face over the road.
    b.quad(V(a,a.u),V(c,c.u),V(c,c.u-.055,-.16),V(a,a.u-.055,-.16),lane)
    if(Math.abs((a.d+c.d)/2)<halfDeck)continue
    const line=(u,y,v,h,tint)=>b.quad(V(a,a.out+u,y),V(c,c.out+u,y),V(c,c.out+v,h),V(a,a.out+v,h),tint)
    line(-.33,.019,-.213,.019,paint)
    line(0,-.24,0,.14,kerb)
    line(0,.14,.28,.14,i%8<4?gold:kerb)
    line(.28,.14,.28,-.21,kerb)
    const verge=verges[+(c.d>0)]
    const edge=r=>[V(r,r.out+.27,.025),V(r,r.out+4)]
    if(!verge.length)verge.push(edge(a))
    verge.push(edge(c))
  }
  for(const v of verges)embankment(space,v)
  if(lot.branch){
    // Raised planted islands wrap the radius on both sides of the turn.
    // Use the ramp height at each vertex, including the stop bar.
    for(const strip of lot.islands){
      const k=Math.sign(strip[0].d)
      for(let j=1;j<strip.length;j++){
        const a=strip[j-1],c=strip[j]
        const kerbAt=(row,side,u,h)=>V(row,(side===1?row.left:row.right)+side*u,h)
        const line=(side,u,y,v,h,color)=>b.quad(kerbAt(a,side,u,y),kerbAt(c,side,u,y),kerbAt(c,side,v,h),kerbAt(a,side,v,h),color)
        for(const side of [-1,1]){
          line(side,-.09,-.06,-.09,.16,kerb)
          line(side,-.09,.16,.1,.16,j%6<3?kerb:paint)
          if(j<13||side<0)line(side,-.42,.026,-.31,.026,paint)
        }
        b.quad(V(a,a.left,.154),V(c,c.left,.154),V(c,c.right,.154),V(a,a.right,.154),col(j%6<3?0x748857:0x768957))
      }
      const e=strip.at(-1)
      b.quad(V(e,e.left,.16),V(e,e.right,.16),V(e,e.right,-2),V(e,e.left,-2),kerb)
      for(let j=0;j<12;j++){
        const a=e.right+(-6.5-e.right)*j/12,c=e.right+(-6.5-e.right)*(j+1)/12
        const R=(u,y,d=0)=>V({d:e.d+k*d},u,y)
        b.quad(R(a,0,-.2),R(c,0,-.2),R(c,.27,-.2),R(a,.27,-.2),kerb)
        b.quad(R(a,.27,-.2),R(c,.27,-.2),R(c,.27,.46),R(a,.27,.46),kerb)
        b.quad(R(a,.27,.46),R(c,.27,.46),R(c,-1.6,.46),R(a,-1.6,.46),kerb)
        const z=e.d+.14*k
        cube(b,p,s*(a+c)/2,rampHeight(lot,(a+c)/2,z)-p.y+.25,c-a+.014,.56+.15*Math.sin(j*7),.58,col(j%3?0x4b6639:0x648246),z)
      }
      // Low shrubs sit within the kerb rather than in the sight triangle.
      for(let j=0;j<5;j++){
        const row=strip[11],u=row.right+(row.left-row.right)*(.21+j*.14),d=row.d+.25*Math.cos(j*3)
        cube(b,p,s*u,rampHeight(lot,u,d)-p.y+.136,.95,.47+.14*Math.sin(j*2),1.11,col(j%3?0x546d45:0x728345),d)
      }
      const end=[V(e,e.left,.16),V({d:e.d+4*k},e.left,.01)]
      const shoulder=[end]
      for(let t=1;t<=16;t++){
        const u=e.left+(-6.5-e.left)*t/16
        shoulder.push([V(e,u,.14),V({d:e.d+k*4},u,.01)])
      }
      embankment(space,shoulder)
    }
    const xy=(u,d)=>V({d:s*d},u,.033)
    const stripe=(x,y,z,w,color)=>b.quad(xy(x,z),xy(y,z),xy(y,w),xy(x,w),color)
    for(let u=-21;u< -12;u+=.5)stripe(u,u+.5,-.074,.074,gold)
    for(let d=.5;d<4.6;d+=.5)stripe(-20.8,-20.42,d,d+.5,paint)
    for(const dir of [-1,1]){
      const x=-16.1,y=-dir*2.54
      stripe(x-1.34,x+1.34,y-.105,y+.105,paint)
      const tip=xy(x+2.42*dir,y)
      b.quad(xy(x+dir,y-.68),xy(x+dir,y+.68),tip,tip,paint)
    }
    for(const {u,d,r} of lot.beds){
      const R=(a,k,y)=>V({d:d+Math.sin(a)*k},u+Math.cos(a)*k,y)
      const N=space.mobile?14:24
      for(let j=0;j<N;j++){
        const a=j*2*Math.PI/N,c=(j+1)*2*Math.PI/N
        const arc=(x,y,X,Y,color)=>b.quad(R(a,x,y),R(c,x,y),R(c,X,Y),R(a,X,Y),color)
        arc(r+.29,.034,r+.39,.034,paint)
        arc(r,-.025,r,.19,kerb)
        arc(r,.19,r-.18,.19,j%4<2?kerb:gold)
        arc(r-.18,.19,.61,.47,col(0x435936))
        arc(.61,.47,0,.68,col(0x6d883e))
      }
      space.canopy??=[]
      const [x,z]=point(lot,u,d)
      space.canopy.push([x,rampHeight(lot,u,d)+.42,z,'street'])
      // A return arrow curves around the planted end, back to the throat.
      const k=Math.sign(d)
      const arrow=(a,r)=>V({d:d+k*r*Math.sin(a)},u+r*Math.cos(a),.041)
      for(let j=0;j<14;j++){
        const a=1.1+j*.069
        b.quad(arrow(a,4.04),arrow(a+.069,4.04),arrow(a+.069,4.24),arrow(a,4.24),paint)
      }
      const a=k*s>0?2.05:1.11,tip=arrow(a+k*s*.34,4.15)
      b.quad(arrow(a,3.49),arrow(a,4.8),tip,tip,paint)
    }
  }
  if(!lot.branch)for(let i=5;i<rows.length-5;i+=9){
    const a=rows[i],c=rows[i+4]
    if(Math.min(a.out-a.u,c.out-c.u)<2.4)continue
    b.quad(V(a,a.u+1.34,.021),V(c,c.u+1.34,.021),V(c,c.u+1.46,.021),V(a,a.u+1.46,.021),paint)
  }
  if(lot.kind==='forest'){
    const boundary=20.5-lot.centre,w=boundary+6.5
    cube(b,p,s*(boundary-6.5)/2,-10,w,10.07,27,asphalt)
    for(const k of [-1,1])cube(b,p,s*(boundary-6.5)/2,.07,w,.22,.3,kerb,k*13.35)
    space.block({...p,y:p.y-1},15,34)
  }
}

function visitorSquare(b,lot,box,space){
  const {p,s,plaza}=lot,{first,pitch,count,row,half,front,back,stop}=plaza
  const kerb=col(0xb9b9ac),paint=col(0xe5e2d5),slate=col(0x575c60),stone=col(0xa8a799)
  const brass=col(0xd4ac58),green=col(0x415935),metal=col(0x354243)
  function slab(u,d,w,l,h,tint){
    const v=(x,z)=>vertex(p,s*(u+x*w/2),h,d+z*l/2)
    b.quad(v(-1,-1),v(1,-1),v(1,1),v(-1,1),tint)
  }
  const c=(front+back)/2
  // Recessed stone carpet on the gate axis. Level with the turning lane.
  slab(c,0,back-front,8.4,.075,slate)
  const n=space.mobile?12:24,m=space.mobile?4:8
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    const tone=stone.clone().multiplyScalar(.9+.057*Math.sin(i*43+j*13))
    slab(front+(i+.5)*24/n,((j+.5)/m-.5)*7.9,24/n-.021,7.9/m-.021,.083,tone)
  }
  for(const k of [-1,1]){
    slab(c,k*4.07,24,.054,.084,brass)
    slab(c,k*row,23,5.62,.077,col(0x646b6b))
    slab(c,k*17.51,23,.09,.091,paint)
    for(let i=0;i<=count;i++){
      const a=first+(i-.5)*pitch
      slab(a,k*row,.105,5.69,.09,paint)
      slab(a,k*(row-2.77),.6,.14,.091,paint)
      if(i===count)continue
      const u=a+pitch/2
      box(u,.08,k*stop,1.54,.13,.2,slate)
      for(const q of [-1,1])box(u+q*.43,.083,k*stop,.33,.14,.216,brass)
    }
    // Both side rows terminate in planting, with no secondary exits.
    box(front+.12,.06,k*(half+halfDeck)/2,.24,.24,half-halfDeck,kerb)
    box(c,.05,k*(half-.58),24,.34,1.16,kerb)
    box(c,.39,k*(half-.58),23.76,.05,.96,green)
    for(let i=0;i<23;i++){
      const u=front+.79+1.02*i
      box(u,.44,k*(half-.58),1.04,.35+.18*Math.sin(i*8),.84,col(i%4?0x566841:0x6b823d))
    }
    for(const u of [-5.5,5.2,16.6]){
      box(u,.38,k*18.4,.26,1.08,.26,slate)
      box(u,1.4,k*18.4,.13,4.12,.13,metal)
      box(u,5.43,k*17.65,.16,.19,1.73,metal)
      box(u,5.34,k*17.1,.55,.13,1.01,paint)
    }
    for(const u of [-1.1,10.65]){
      const [x,z]=point(lot,u,k*18.47)
      space.canopy.push([x,lot.level+.42,z,'street'])
    }
  }
  // A contrasting pedestrian crossing and low bollards below the steps.
  for(let i=-12;i<=12;i++)slab(15.64,i*.86,1.85,.38,.102,paint)
  box(back-.29,.07,0,.58,.14,2*half,kerb)
  for(let i=-6;i<=6;i++){
    box(back-.29,.21,i*2.45,.31,.62,.31,slate)
    box(back-.29,.76,i*2.45,.33,.06,.33,brass)
  }
}

function layby(scene,space,signs,m){
  const lot=turnout(m),{s,p,kind,name}=lot,b=new Batch()
  accessRamp(b,space,lot)
  if(kind==='forest'){
    const mesh=b.draw(scene,vc(),true)
    mesh.name='Muwang access'
    mesh.userData.turnoutStation=m
    return
  }
  const wall=col(0x827c72),base=col(0x787b7e),white=col(0xf3f0d8),dark=col(0x263441),gold=col(0xefb32f)
  const box=(u,h,d,w,v,l,c)=>cube(b,p,s*u,h,w,v,l,c,d)
  if(lot.plaza){
    const {front,back,half}=lot.plaza,w=back-front,c=(front+back)/2
    const [x,z]=point(lot,c,0),square={...p,x,z}
    space.block({...square,y:p.y-.84},w+6,half*2+5)
    terrace(space,square,w,2*half,5.3,-s,halfDeck,1.4)
    box(c,-12,0,w,12,2*half,wall)
    box(c,0,0,w,.07,2*half,col(0x74787b))
  }else{
    space.block({...p,y:p.y-.84},30,42)
    terrace(space,p,13,27,4,-s,halfDeck,1.28)
    box(0,-8,0,13,8,27,wall)
    box(0,0,0,13,.07,27,base)
  }
  for(const {u,d,angle,id} of lot.cars)parked(b,p,s*u,.098,d,angle,id,space.modelLite)
  const fuel=kind==='fuel',service=kind==='service',camp=kind==='camp'
  const type=fuel?1:service?2:camp?3:0
  const trim=col([0x21537b,0xb33229,0x146357,0x764e34][type])
  const panel=(u,h,d,w,v,slot)=>{
    const V=(k,a)=>vertex(p,s*u,h+a,d-s*k*w/2)
    signs.quad(V(-1,0),V(1,0),V(1,v),V(-1,v),col(0xffffff),0,(7-slot)/8+.002,1,(8-slot)/8-.002)
  }
  // An entrance marker, painted one-way arrows and zebra approach.
  const entry=-s*(lot.plaza?12.78:11.92)
  const post=lot.plaza?-8.84:-4.89
  box(post,.08,entry,.23,3.66,.31,dark)
  box(post,2.7,entry+s*1.36,.29,1.24,3.32,trim)
  panel(post-.17,2.91,entry+s*1.36,3.26,.84,type)
  box(post,2.68,entry+s*1.36,.32,.074,3.38,gold)
  if(fuel)for(const z of [-8.1,8.1]){
    box(-2.69,.078,z,.23,.014,1.68,white)
    const v=(x,d)=>vertex(p,s*(-2.69+x),.093,z+s*d)
    b.quad(v(-.65,.45),v(.65,.45),v(0,1.63),v(0,1.63),white)
  }
  if(lot.plaza){
    visitorSquare(b,lot,box,space)
  }else if(camp){
    seating(b,p,s,4.6,-.38)
    cycleRack(b,p,s)
    panel(1.185,2.37,-8,4.08,.59,7)
    for(const d of [-8,7]){
      box(2.61,.42,d,2.34,.28,6.27,dark)
      for(const u of [1.6,3.6])for(const v of [-2,2])box(u,.1,d+v,.34,.71,.72,dark)
      box(2.6,.67,d,2.61,2.55,6.89,white)
      box(2.6,3.22,d,2.46,.28,6.65,white)
      box(2.6,3.5,d,1.06,.17,1.05,wall)
      box(1.27,1.21,d,.1,.19,6.72,col(0x217262))
      for(const v of [-1.79,.28])box(1.27,1.76,d+v,.08,1.02,1.64,dark)
      box(1.28,.75,d+2.41,.1,2.24,.99,base)
      box(-.15,2.97,d,3,.09,5.94,col(0xd6aa67))
      for(let j=-4;j<=4;j++)box(-1.65,2.82,d+j*.63,.058,.22,.62,j%2?white:trim)
      box(.83,.08,d+2.41,.98,.21,.95,wall)
      box(.99,.28,d+2.41,.69,.19,.95,base)
      for(const v of [-2.86,2.86])box(-1.56,.09,d+v,.07,2.89,.07,white)
    }
    for(let i=-1;i<=1;i++)box(2.42+i,.1,0,.68,i?.44:.8,2.71,col(0x926440))
  }else if(fuel||service){
    // Leave a clear forecourt by the road. A service stop has dedicated
    // charging stalls and a lounge instead of a second petrol pump.
    for(const d of [-6.2,6.2]){
      const pillar=service?5.64:.7
      box(pillar,.08,d,.53,5.24,.59,white)
      box(pillar,.08,d,.61,1.05,.66,dark)
      box(pillar,3.7,d,.63,.52,.69,trim)
      for(const a of [-1,1]){
        if(fuel)dispenser(b,p,s,.66,d+a*1.45,true,space.modelLite)
        box(.63,.08,d+a*2.75,1.28,.15,.21,gold)
        box(.6,5.06,d+a*1.54,5.91,.14,.38,white)
      }
      if(service){
        dispenser(b,p,s,5.02,d,false,space.modelLite)
        for(const x of [-1,1])box(2.56,.079,d+x*1.85,5.34,.016,.11,white)
      }
    }
    if(service){
      seating(b,p,s,2.36,-1.43)
    }
    box(.78,5.23,0,10.2,.27,20.2,white)
    box(.78,5.51,0,10.26,.86,20.24,trim)
    box(.78,6.37,0,10.31,.09,20.25,gold)
    panel(-4.37,5.56,0,6.58,.79,type)
    box(4.72,.08,0,2.89,3.41,7.46,white)
    box(3.24,.23,0,.17,2.48,7.03,col(0x39545e))
    for(let j=-4;j<=4;j++)box(3.13,.24,j*.857,.14,2.42,.093,dark)
    box(3.04,2.66,0,1.07,.18,7.51,dark)
    for(const a of [-1,1]){
      box(3.05,1.04,a*.14,.07,.54,.04,white)
      box(3.11,2.09,a*1.93,.12,.094,2.22,gold)
    }
    panel(3.21,2.84,0,4.85,.62,type+4)
    if(!space.modelLite)for(let j=0;j<7;j++)box(-.93,.079,(j-3)*.44,1.97,.019,.22,white)
  }else{
    shelter(b,p,s,2.54,7.89,5.78,space.modelLite)
    box(2.94,.074,8.22,5.49,.007,5.43,col(0x337868))
    box(-.27,3.25,7.89,.1,.73,4.64,trim)
    panel(-.34,3.32,7.89,4.56,.62,4)
    dispenser(b,p,s,5.21,8.21,false,space.modelLite)
    for(let i=-4;i<=4;i++)box(2.96,.083,i*2.74,5.5,.014,.115,white)
    for(let i=-4;i<4;i++){
      const d=(i+.5)*2.74
      box(5.13,.082,d,.24,.15,1.48,gold)
    }
    const [x,,z]=vertex(p,s*1.5,0,11.76)
    seating(b,{...p,x,z,c:p.s,s:-p.c},1,0,0)
  }
  if(!lot.plaza)for(const end of [-1,1]){
    box(0,.08,end*13,12.9,.37,.58,wall)
    for(let j=-4;j<=4;j++){
      box(.6+j*1.25,.44,end*13,1.22,.57+.14*Math.cos(m+j),.66,col(j%3?0x486044:0x68824e))
    }
    const light=end===-s?-.92:-5.8
    box(light,.08,end*12.15,.14,5.2,.14,dark)
    box(light+.55,5.28,end*12.15,1.33,.16,.53,white)
  }
  if(!lot.plaza)box(6.14,.08,0,.41,.62,26,wall)
  const mesh=b.draw(scene,vc(),true)
  if(lot.plaza)masonry(scene,mesh,space,p)
  mesh.name=name||'roadside parking'
  mesh.userData.turnoutStation=m
  if(fuel||service)canopyFootprint(mesh.material,p,s,.78,0,10.2,20.2,5.18)
  else if(!camp&&!lot.plaza)canopyFootprint(mesh.material,p,s,2.54,7.89,5.58,5.78,3.43)
  mesh.userData.sites=[{p,w:13,d:27}]
}

function busBay(scene,space,m,s,name){
  const b=new Batch(),r=at(m),W=widthAt(m)
  const pavement=col(0x595b5c),cream=col(0xefece1),gold=col(0xffbf36),base=col(0xaaa599)
  const green=col(0x10655d),dark=col(0x203540),glass=col(0x41646a),wood=col(0xb27446)
  const edge=(d,u,h)=>{
    const p=at(m+d)
    return offset(p,s*(widthAt(m+d)+u),h)
  }
  const margin=d=>bayWidth(m+d,s,current.key)
  const verge=[]
  for(let j=-halfBay;j<halfBay;j++){
    const a=margin(j),c=margin(j+1),p=at(m+j)
    if(!(j%2))space.gates.add(m+j+(s>0))
    space.clear(p,s*(W+3.5),10,5)
    const strip=(l,v,h,k,color)=>b.quad(edge(j,a+l,h),edge(j,a+v,k),edge(j+1,c+v,k),edge(j+1,c+l,h),color)
    b.quad(edge(j,0,0),edge(j,a,0),edge(j+1,c,0),edge(j+1,0,0),pavement)
    strip(0,0,0,.165,base)
    strip(0,.23,.165,.165,Math.floor(j/3)%2?cream:gold)
    const w=d=>.78+2.57*Math.min(1,margin(d)/3)
    b.quad(edge(j,a+.23,.16),edge(j,a+w(j),.16),edge(j+1,c+w(j+1),.16),edge(j+1,c+.23,.16),j%3?base:col(0xb9b5aa))
    if(a>3.6&&c>3.6)strip(.44,.78,.172,.172,gold)
    if(a>1.1&&c>1.1)strip(-.31,-.18,.022,.022,gold)
    if(Math.abs(j)<11&&j%3===0)strip(-3.86,-3.71,.021,.021,gold)
    if(j===-11||j===10)b.quad(edge(j,.32,.023),edge(j,3.97,.023),edge(j+.15,3.97,.023),edge(j+.15,.32,.023),gold)
    verge.push([edge(j,a+w(j),.16),edge(j,a+w(j)+3,0)])
  }
  verge.push([edge(halfBay,.78,.16),edge(halfBay,3.78,0)])
  embankment(space,verge)
  const [x,y,z]=edge(0,4.18,.16),p={...r,x,y,z,bank:0}
  space.block({...p,y:y-1.2},11,36)
  const box=(u,h,d,w,v,l,c)=>cube(b,p,s*u,h,w,v,l,c,d*s)
  for(const d of [-5,-2.5,0,2.5,5]){
    box(2.82,-.25,d,.118,3.5,.118,dark)
    box(1.84,3.03,d,2.36,.096,.09,dark)
  }
  for(const d of [-3.75,-1.25,1.25,3.75]){
    box(2.81,.43,d,.052,2.43,2.34,glass)
    box(2.77,1.48,d,.026,.09,2.33,cream)
    for(const u of [1.65,1.88,2.11])box(u,.54,d,.19,.09,2.35,wood)
    for(const k of [-.84,.84])box(1.89,-.1,d+k,.34,.65,.102,dark)
  }
  for(let j=0;j<4;j++)
    box(.71+j*.66,3.12+.07*Math.sin(j*.96),0,.67,.14,11.5-j*.04,green)
  box(.39,3.07,0,.08,.09,11.5,gold)
  for(const d of [-3.6,0,3.6])box(1.55,3,d,.29,.06,2.2,cream)
  box(1,-.15,-7,.11,3.14,.11,dark)
  box(1,1,-7,.23,1.84,.85,cream)
  box(1,2.51,-7,.25,.51,.94,green)
  const print=canvasMap(192,448,(c,w,h)=>{
    c.fillStyle='#f9f6e9';c.fillRect(0,0,w,h)
    c.fillStyle='#0b554c';c.fillRect(0,0,w,102)
    c.fillStyle='#ffbc2d';c.fillRect(0,100,w,6)
    c.textAlign='center';c.fillStyle='#fff'
    c.font='bold 41px Microsoft YaHei';c.fillText('1 路',96,48)
    c.font='bold 26px Microsoft YaHei';c.fillText('商 洛 公 交',96,87)
    c.fillStyle='#153838';c.font='bold 38px Microsoft YaHei';c.fillText(name,96,167,171)
    c.fillStyle='#15836f';c.fillRect(19,207,154,6)
    for(let j=0;j<5;j++){
      c.fillStyle=j===2?'#ca4a2b':'#156156'
      c.beginPath();c.arc(24+36*j,210,j===2?11:7,0,Math.PI*2);c.fill()
    }
    c.font='bold 23px Microsoft YaHei';c.fillText('港 湾 停 靠 站',96,262)
    c.fillStyle='#19615a';c.fillRect(19,286,154,3)
    c.font='26px Microsoft YaHei';c.fillText('先下后上',96,341);c.fillText('有序乘车',96,387)
  })
  const V=(d,h)=>vertex(p,s*.862,h,d*s)
  const face=new Batch()
  face.quad(V(-6.55,1.02),V(-7.45,1.02),V(-7.45,3.01),V(-6.55,3.01),cream)
  face.draw(scene,new T.MeshLambertMaterial({map:print,side:T.DoubleSide}))
  const mesh=b.draw(scene,vc(),true)
  mesh.name=name+' · bus bay'
  mesh.userData.bay=[m,s]
  canopyFootprint(mesh.material,p,s,1.7,0,2.65,11.5,3.08)
}
