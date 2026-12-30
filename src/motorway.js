import * as T from 'three'
import {at,offset,clamp} from './track.js'
import {Batch,col,vc,cube,vertex} from './geometry.js'
import {cone} from './markers.js'
import {flyoverPier} from './spans.js'
import {distanceFade} from './transition.js'

// Simplified OSM ramp centre lines in the same metre grid as G4015.
// First station = physical nose, then normal traffic direction (+1 west),
// then increasing/decreasing station as the ramp leaves the through road.
// Heights between surveyed decks are fitted grades, not survey elevations.
const junctions=[
  // Ways 1233628873-79, 1233628888 and 1233628891. The paired loop
  // runs under the short bridge at chainage 4.02 km.
  {stem:[[4404,-348,466],[4445,-331,467.5],[4492,-295,470],[4532,-244,472],[4557,-180,474],[4563,-90,477],
      [4576,-51,478],[4608,-20,480],[4667,4,483],[4732,-4,485],[4937,-46,488],[5161,-98,490]],
   arms:[
    [4110,-1,-1,[[4247,-326,466],[4326,-340,464],[4360,-343,465]]],
    [3576,1,1,[[4495,-674,477],[4340,-590,473],[4228,-538,469],[4199,-520,468],[4180,-492,467],[4173,-458,466],[4182,-415,465],[4205,-382,464],[4241,-358,463],[4287,-350,463],[4330,-352,464]]],
    [3926,1,-1,[[4298,-466,473],[4296,-500,471],[4279,-523,470],[4252,-534,469],[4223,-528,468],[4199,-510,467],[4184,-482,466],[4181,-450,465],[4189,-418,464],[4210,-388,463.5],[4244,-365,463],[4288,-358,463],[4330,-361,464]]],
    [3798,-1,1,[[4366,-464,473],[4354,-425,470.6],[4360,-394,468.6],[4378,-374,467]]]
   ]},
  // Ways 1233628800-13. Eastbound on-ramp loops OVER the collector
  // from the eastbound off-ramp, both going below the motorway.
  {stem:[[-3085,994,512],[-3082,981,512],[-3064,962,512],[-3030,947,512],[-2924,956,511],
      [-2873,955,510],[-2828,936,509],[-2775,888,508],[-2696,812,506],[-2662,794,505],[-2619,802,504],
      [-2580,837,503],[-2559,878,502]],junction:true,
   arms:[
    [11842,1,1,[[-2992,1039,515],[-3036,1034,514],[-3055,1029,513],[-3072,1017,512.5]]],
    [12192,-1,-1,[[-3214,1142,519],[-3180,1155,517],[-3137,1158,515],[-3115,1152,513.8],[-3100,1142,513],[-3088,1124,511.8],[-3082,1102,510.8],[-3085,1069,510],[-3086,1022,511]]],
    [11650,-1,1,[[-2791,1022,513],[-2923,1093,509],[-2985,1119,507],[-3069,1153,506],[-3108,1163,505.5],[-3124,1161,505.5],[-3136,1151,505.6],[-3141,1137,506],[-3133,1102,507.5],[-3127,1072,509],[-3113,1051,510],[-3096,1020,511.3]]],
    [12154,1,-1,[[-3174,1070,518],[-3142,1052,516],[-3124,1032,514],[-3108,1016,513]]]
   ]}
]
const white=col(0xf8f8ef),ash=col(0xc6c8c6),zinc=col(0xabb5ba),beam=col(0x767f87),gold=col(0xffb931)
const half=3.25,nose=6.55+half,taper=146,split=48
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
const point=([x,z,h])=>new T.Vector3(x,h-800,z)
const shift=(p,u)=>({...p,x:p.x+p.c*u,y:p.y+p.bank*u,z:p.z+p.s*u})
function sample(p,controls,end,lite){
  // Force the first tangent to share the road bank and the end tangent
  // to hit the collector edge exactly, in either direction of travel.
  const curve=new T.CatmullRomCurve3([new T.Vector3(p.x,p.y,p.z),
    new T.Vector3(...vertex(p,0,p.grade*9,9)),...controls.map(point),
    ...(end?[new T.Vector3(...vertex(end,0,-end.grade*8,-8)),new T.Vector3(end.x,end.y,end.z)]:[])])
  const n=Math.ceil(curve.getLength()/(lite?6:4)),a=curve.getSpacedPoints(n)
  // Bound the grade through the last tight bends of the trumpet loop.
  // Keep both terminal planes fixed while relaxing the profile.
  if(end)for(let k=0;k<8;k++){
    const h=a.map(v=>v.y)
    for(let i=1;i<n;i++)a[i].y=(h[i-1]+2*h[i]+h[i+1])*.25
  }
  return a.map((v,i)=>{
    if(i===0)return p
    if(i===n&&end)return end
    const t=a[Math.min(i+1,n)].clone().sub(a[i-1]),l=Math.hypot(t.x,t.z)
    return {x:v.x,y:v.y,z:v.z,c:-t.z/l,s:t.x/l,grade:t.y/l,bank:p.bank*(1-smooth(i*6/n))}
  })
}
// The western spur (1233628814-16) runs beneath the viaduct to a
// T-junction on G345 (550850493). Retain one exact opening on the skew.
function nationalRoad(lite){
  const c=.104,s=Math.sqrt(1-c*c)
  const p={x:-2552,z:933,y:501-800,s,c,bank:0,grade:0}
  const joint={...shift(p,-13.5),c:-s,s:c}
  const side=(k,controls)=>{
    const [x,y,z]=vertex(p,0,0,k*16)
    return sample({x,y,z,c:k*c,s:k*s,grade:0,bank:0},controls,null,lite)
  }
  const west=side(-1,[[-2639,942,502],[-2682,956,503],[-2718,980,504],[-2752,1025,503],
    [-2809,1123,501],[-2900,1179,499],[-3034,1244,498],[-3090,1252,498],[-3165,1239,499]])
  const east=side(1,[[-2478,924,501],[-2422,895,501],[-2408,872,502],[-2379,800,502],
    [-2380,758,502],[-2396,726,503],[-2450,683,507],[-2520,637,510]])
  return {center:p,joint,index:west.length-1,line:[...west.reverse().map(q=>({...q,s:-q.s,c:-q.c})),...east]}
}
export function motorwayPlans(lite){
  return junctions.map(({stem,arms,junction})=>{
    const [x,z,y]=stem[0],[X,Z,Y]=stem[1],dist=Math.hypot(X-x,Z-z)
    const end={x,z,y:y-800,s:(X-x)/dist,c:(z-Z)/dist,bank:0,grade:(Y-y)/dist}
    const cross=junction?nationalRoad(lite):null
    const tee=cross?.joint
    const trunk=sample(end,stem.slice(1),tee,lite)
    const paths=arms.map(([m,side,dir,controls],i)=>{
      const p=shift(at(m),(side===1?0:-14)+side*nose)
      for(const k of ['s','c','bank','grade'])p[k]*=dir
      const line=sample(p,controls,shift(end,[3,1,-1,-3][i]*half),lite)
      return {m,side,dir,line}
    })
    return {paths,trunk,cross}
  })
}

export function planMotorway(space){
  const plans=motorwayPlans(space.lite),cells=new Map(),open=space.motorwayOpen=new Map()
  space.trafficRoads=[]
  space.trafficRoads.interchanges=plans
  const key=(x,z)=>Math.floor(x/16)+Math.floor(z/16)*4096
  const clear=(p,w)=>{
    space.clear(p,0,w*2+10,14)
    const k=key(p.x,p.z),entry={p,w}
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const t=k+i+j*4096
      if(!cells.has(t))cells.set(t,[])
      cells.get(t).push(entry)
    }
  }
  for(const {paths,trunk,cross} of plans){
    if(cross)clear(cross.center,20)
    for(const p of cross?.line??[])clear(p,6)
    for(const p of trunk)clear(p,13)
    for(const arm of paths){
      const {m,side,dir,line}=arm
      for(const p of line)clear(p,half)
      for(let d=-taper;d<0;d+=2){
        const station=m+d*dir+(dir<0?-2:0)
        open.set(station+(side>0),arm)
        if(d%6===0)clear(shift(at(station),side===1?9:-23),5)
      }
    }
  }
  // Refine only under the approaches. Keep the valley floor underneath
  // viaducts and cap high triangles independently of the bridge surface.
  space.refineStreet=(x,z,l2)=>{
    if(l2<110)return false
    const list=cells.get(key(x,z))
    if(!list)return false
    if(l2>625)return true
    return list.some(({p,w})=>(p.x-x)**2+(p.z-z)**2<(w+6)**2)
  }
  const supports=space.motorwaySupport=(x,y,z)=>!cells.get(key(x,z))?.some(({p,w})=>
    y-p.y>4&&(x-p.x)**2+(z-p.z)**2<(w+5)**2)
  space.gradeRoads=(ground,cut,positions)=>{
    for(const {paths,trunk,cross} of plans){
      if(cross)cut(cross.center,16,18,cross.center.y-1,38,Infinity,.78)
      for(const p of cross?.line??[])cut(p,8,5,p.y-.9,45,Infinity,.78)
      for(const p of trunk)cut(p,15,5,p.y-.9,54,Infinity,.74)
      for(const {line} of paths)for(const p of line)cut(p,8,5,p.y-1,64,Infinity,.76)
    }
    for(const [k,{side}] of open){
      const m=k-(side>0)
      if(m%6)continue
      const p=shift(at(m),side>0?9:-23)
      cut(p,6.8,5,p.y-.8,50,Infinity,.76)
    }
    // Check the actual faces, including long, thin triangles with all
    // three vertices outside the road cut. Lower only protruding faces.
    const face=[0,0,0]
    const protect=(p,w)=>{
      for(const u of [-w,0,w]){
        const [x,y,z]=offset(p,u)
        if(ground(x,z,null,face)>y-.36)for(const i of face)
          positions[i+1]=Math.min(positions[i+1],y-.86)
      }
    }
    for(const {paths,trunk,cross} of plans){
      if(cross)protect(cross.center,10)
      for(const p of cross?.line??[])protect(p,5.5)
      for(const p of trunk)protect(p,9)
      for(const {line} of paths)for(const p of line)protect(p,half)
    }
  }
  space.buildRoads=(scene,ground)=>{
    const barriers=[]
    for(const {paths,trunk,cross} of plans){
      // Keep these outside the streamed road tiles. A change of traffic
      // settings must also affect tiles built after the race has started.
      const closure=new Batch()
      // The 44 cm bases clear the player's full 6.10 m shoulder and
      // stop before the narrowing parapet would cut the last cone.
      for(const {m,side,dir} of paths)for(let d=space.lite?8:6;d<118;d+=space.lite?8:6)
        cone(closure,at(m-dir*d),side>0?6.36:-20.36,space.lite)
      const cones=closure.draw(scene,distanceFade(vc(),155,210))
      cones.name='G4015 race closure'
      barriers.push(cones)
      const road=new Batch(),trim=new Batch()
      trim.fitted=!space.mobile&&space.models>=2
      for(const arm of paths)drawLane(road,trim,arm.line,ground,supports,space.lite,false)
      drawLane(road,trim,trunk,ground,supports,space.lite,true)
      if(cross)drawLane(road,trim,cross.line,ground,supports,space.lite,true,cross.index)
      const deck=distanceFade(vc(),space.lite?295:500,space.lite?405:680)
      ;(space.linkDecks??=[]).push({deck})
      const mesh=road.draw(scene,deck)
      mesh.geometry.setAttribute('uv',new T.Float32BufferAttribute(road.uv,2))
      const rail=trim.draw(scene,distanceFade(vc(),space.lite?295:500,space.lite?405:680))
      rail.name=mesh.name='G4015 interchange'
    }
    space.signals=(_,enabled)=>{for(const group of barriers)group.visible=!enabled}
  }
}

function drawLane(road,trim,line,ground,supports,lite,trunk,opening=-1){
  const width=d=>opening>=0?5.5:trunk?13-5*smooth(d/115):half
  let d=0
  for(let i=1;i<line.length;i++){
    const p=line[i-1],q=line[i],next=d+Math.hypot(p.x-q.x,p.z-q.z)
    const w=width(d),v=width(next)
    const strip=(l,r,L,R,h,t,c)=>trim.quad(offset(p,l,h),offset(p,r,t),offset(q,R,t),offset(q,L,h),c)
    road.quad(offset(p,-w),offset(p,w),offset(q,v),offset(q,-v),ash,0,d/10,1,next/10)
    if(!lite)strip(-w,w,-v,v,-1.28,-1.28,beam)
    for(const s of [-1,1]){
      const a=w*s,b=v*s,u=trunk?w-.88:1.875,r=trunk?v-.88:1.875
      if(i===opening+1&&s===-1)continue
      strip(s*u-.08,s*u+.08,s*r-.08,s*r+.08,.022,.022,white)
      // No rail across a common merge area. The outer parapets continue
      // along the two edges of the four-lane collector.
      strip(a,a,b,b,-1.28,0,beam)
      if(!trunk&&i>line.length-4)continue
      strip(a,a-.13*s,b,b-.13*s,0,.81,zinc)
      if(!lite)strip(a-.13*s,a-.37*s,b-.13*s,b-.37*s,.81,.81,white)
      if(!lite&&i%4===0)cube(trim,p,a-.22*s,.81,.15,.15,.12,gold)
    }
    if(trunk){
      strip(-.105,.105,-.105,.105,.024,.024,gold)
      if(opening<0&&d<90&&i%3)for(const s of [-1,1])strip(s*w/2-.08,s*w/2+.08,s*v/2-.08,s*v/2+.08,.02,.02,white)
    }
    if(i===opening+1)tee(road,trim,p,lite)
    if(Math.floor(d/28)!==Math.floor(next/28)){
      const depth=p.y-(ground(p.x,p.z)??p.y)
      if(depth>1.25&&supports(p.x,p.y,p.z)){
        if(trim.fitted&&depth>2.1)flyoverPier(trim,p,-depth-1,-1.28,w*1.62,1.65,1.87)
        else{
          cube(trim,p,0,-depth-1,1.65,depth-.1,1.87,zinc)
          if(!lite)cube(trim,p,0,-2,w*1.62,.84,1.92,beam)
        }
      }
    }
    d=next
  }
}

// Two swept returns connect the 16 m approach to G345, with the stop
// pair set back on the incoming half only. No continuous kerb at the tee.
function tee(road,trim,p,lite){
  const v=(x,d,h=0)=>vertex(p,-5.5-d,h,16+x)
  const n=lite?5:9
  let w=16,d=0
  for(let i=1;i<=n;i++){
    const a=i/n*Math.PI/2,b=16-8*Math.sin(a),e=8-8*Math.cos(a)
    road.quad(v(-w,d),v(w,d),v(b,e),v(-b,e),ash,0,d/10,1,e/10)
    for(const s of [-1,1]){
      trim.quad(v(s*w,d,-1.28),v(s*w,d,.81),v(s*b,e,.81),v(s*b,e,-1.28),zinc)
      trim.quad(v(s*(w-.86),d,.02),v(s*(w-1.04),d,.02),v(s*(b-1.04),e,.02),v(s*(b-.86),e,.02),white)
    }
    w=b;d=e
  }
  for(const k of [0,1]){
    const u=3.8+k*.52
    trim.quad(v(-7.1,u,.024),v(-.2,u,.024),v(-.2,u+.24,.024),v(-7.1,u+.24,.024),white)
  }
}

// Append to the host carriageway's existing batches. Offset at each end
// uses an absolute station so a streamed tile boundary cannot open a seam.
export function motorwayMouth(arm,m,p,q,road,marks,rail,bridge,lite,ground){
  const {m:start,side:s,dir}=arm,origin=s===1?0:-14,x=u=>origin+s*u
  const row=station=>{
    const d=(station-start)*dir,t=smooth((d+taper)/(taper-split)),f=smooth((d+split)/split)
    const line=3.64+3.75*t+(nose+1.875-7.39)*f
    return {d,wall:6.1+(8.54-6.1)*t+(13.05-8.54)*f,line,inside:line-3.75}
  }
  const a=row(m),b=row(m+2)
  const band=(batch,l,r,L,R,h,t,color)=>batch.quad(offset(p,x(l),h),offset(p,x(r),t),offset(q,x(R),t),offset(q,x(L),h),color,0,m/10,1,(m+2)/10)
  band(road,3.75,a.wall,3.75,b.wall,0,0,ash)
  const paint=(u,v)=>band(marks,u-.09,u+.09,v-.09,v+.09,.021,.021,white)
  paint(a.line,b.line)
  if(Math.max(a.d,b.d)>-split){
    paint(3.64,3.64);paint(a.inside,b.inside)
    if(m%4===0&&Math.min(a.inside,b.inside)>4.22){
      const inner=dir===1?a:b,outer=dir===1?b:a
      const P=dir===1?p:q,Q=dir===1?q:p
      marks.quad(offset(P,x(3.85),.024),offset(P,x(4.21),.024),
        offset(Q,x(outer.inside-.18),.024),offset(Q,x(Math.max(4.21,inner.inside-.47)),.024),white)
    }
  }else if(m%6<4&&a.line>4)paint(3.64,3.64)
  if(a.d===0||b.d===0){
    const n=a.d===0?p:q
    cube(rail,n,x(6.5),.015,.73,.82,.94,gold)
    for(const y of [.2,.53])cube(rail,n,x(6.5),y,.75,.105,.96,beam)
  }
  const l=a.wall,r=b.wall
  band(rail,l,l-.15,r,r-.15,-1.67,.86,zinc)
  band(rail,l-.15,l-.4,r-.15,r-.4,.86,.86,white)
  if(bridge)band(rail,6.1,l,6.1,r,-1.68,-1.68,beam)
  else{
    const toe=(v,u)=>{
      const f=offset(v,x(u+3.5),-1)
      f[1]=(ground(f[0],f[2])??f[1])-.35
      return f
    }
    marks.fade(offset(p,x(l),-.03),offset(q,x(r),-.03),toe(q,r),toe(p,l),beam,col(0x58663e))
  }
}
