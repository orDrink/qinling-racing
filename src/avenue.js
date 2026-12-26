import * as T from 'three'
import {Batch,col,vc,cube,vertex} from './geometry.js'
import {at,current,offset,mix,clamp} from './track.js'
import {facades,shops,banner,building,footway} from './avenueFronts.js'
import {streetLife,shelters,kerb as edge} from './avenueLife.js'
import {junctionActivity,mouth} from './signals.js'
import {distanceFade} from './transition.js'
import data from './avenueData.json'

export const intersections=data.roads
const bank=[[0,150,244],[160,123,247],[300,70,155],[430,57,115],[620,59,112],[910,74,127],
  [1395,66,135],[1704,83,147],[1996,87,158],[2331,105,163],[2538,86,154],[2672,63,134],[2827,58,130],
  [3352,59,126],[3602,60,124],[3752,115,185],[3985,218,296],[4464,267,347],[4857,275,322],[5194,237,297],[5550,229,293]]
function river(m){
  const j=bank.findIndex(a=>a[0]>m)
  if(j<1)return bank[j<0?bank.length-1:0].slice(1)
  const a=bank[j-1],b=bank[j],t=(m-a[0])/(b[0]-a[0])
  return [mix(a[1],b[1],t),mix(a[2],b[2],t)]
}
const ice=col(0xe3e6eb),ivory=col(0xf3f0db),slate=col(0x4b5660),sand=col(0xc2b8a6)
const stone=col(0xb0aea9),concrete=col(0x9b9d9f),cream=col(0xe3daca),glass=col(0x456979)
const asphalt=col(0x535860),metal=col(0x637584),amber=col(0xdfac5d),jade=col(0x286b6b)
const paving=[0xb4b2a9,0xafaba5,0xb0aea8,0xaba9a2].map(col)
const shift=(p,u,y,d=0)=>{
  const [x,h,z]=vertex(p,u,y,d)
  return {...p,x,y:h,z,bank:0}
}
const noise=i=>Math.abs(Math.sin(i*746.88+.245)*3758)%1
// One rippled surface for the whole high-detail pass. Keep the bank shade
// for both tiers, but skip these extra draws and fragment work on mobile.
function riverMaterial(scene){
  const mat=vc()
  const time=scene.children.find(o=>o.material?.uniforms?.time)?.material.uniforms.time??{value:0}
  mat.onBeforeCompile=s=>{
    s.uniforms.flow=time
    s.vertexShader='varying vec3 waterPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwaterPos=position;')
    s.fragmentShader='varying vec3 waterPos;uniform float flow;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eye=normalize(cameraPosition-waterPos);
      vec2 p=waterPos.xz;
      float swell=sin(dot(p,vec2(.26,.11))+flow*.59);
      float bend=sin(p.x*.51-p.y*.07)+sin(p.y*1.39+p.x*.61+flow*.21);
      float phase=dot(p,vec2(-1.21,3.04))+.91*swell+flow*.79+.83*bend;
      float fade=1.-smoothstep(.55,3.,fwidth(phase));
      float chop=sin(phase)*sin(p.x*.86-flow*.4+swell)+.6*sin(phase*.31+swell);
      float glint=smoothstep(1.11,1.56,chop)*fade*(.69+.15*bend);
      float sky=pow(1.-abs(eye.y),3.);
      outgoingLight+=outgoingLight.g*(vec3(.51,.68,.88)*(sky+.08*swell+.19*chop*fade)+vec3(2.6,2.64,2.46)*glint);
      #include <opaque_fragment>`)
  }
  return distanceFade(mat,640,830)
}
function closeToJunction(m,s,room=0){
  return intersections.some(a=>a.side===s&&Math.abs(m-a.m)<a.width/2+4+room)
}

// Details fit in the furniture strip between tree pits, leaving the
// tactile paving and cycle lanes unobstructed on both carriageways.
function streetFurniture(g,p,m,s,lite){
  const e=edge(s),u=e+s*1.52,b=g.detail
  const part=(x,y,z,w,h,d,c)=>cube(b,p,u+s*x,y+.157,w,h,d,c,z)
  if(shelters.includes(m)){
    for(const z of [-2.64,2.64]){
      part(.75,0,z,.17,2.73,.17,slate)
      part(.05,2.59,z,1.78,.15,.14,metal)
    }
    part(0,2.72,0,2.08,.16,6.84,jade)
    part(-1,2.62,0,.1,.24,6.87,cream)
    part(.77,.56,.77,.12,1.86,3.65,glass)
    part(.77,.39,-1.89,.13,2.08,1.45,ivory)
    part(.67,1.99,-1.89,.1,.42,1.42,jade)
    part(.62,.43,.83,.79,.11,3.51,col(0x966541))
    for(const z of [-.51,2.16])part(.64,0,z,.29,.45,.17,slate)
    banner(g.front,p,s,u+s*.68,1.72,.77,3.56,.64,10)
    if(!lite){
      for(let j=0;j<5;j++)part(.69,.77+j*.24,-1.89,.05,.063,1.18,j%2?jade:amber)
      part(.75,.53,.77,.14,.21,3.65,slate)
      part(.72,.61,.77,.17,.06,3.65,amber)
    }
  }else if(!lite&&(m+(s>0?0:64))%160===8){
    part(0,0,0,.47,.86,1.12,slate)
    for(const k of [-1,1]){
      part(-.235,.11,k*.27,.04,.55,.47,k<0?jade:metal)
      part(-.27,.55,k*.27,.04,.04,.19,cream)
    }
    part(0,1,0,.61,.09,1.29,metal)
    part(.15,.84,0,.12,.2,1.05,slate)
  }
}

export function avenue(scene,space,season){
  if(current.key!=='shang')return
  const lite=space.lite
  const grass=col([0x859d55,0x6c8645,0x9b914d,0xc4d1cc][season])
  const hedge=col([0x648249,0x486735,0x82703d,0xadbbb3][season])
  const canopy=space.canopy??=[],night=space.paneLight??={value:0}
  const parts=new Map(),visible=[]
  function group(m){
    const k=Math.floor(m/260)
    if(!parts.has(k))parts.set(k,{base:new Batch(),detail:new Batch(),housing:new Batch(),front:new Batch()})
    return parts.get(k)
  }
  const main=distanceFade(vc(),lite?335:640,lite?480:830)
  const detail=distanceFade(vc(),lite?134:265,lite?210:364)
  const walls=facades(night,lite,space.environment),retail=shops(night,lite,space.environment)
  const walks=[],pavers=lite?null:footway()
  const riverChunks=[],ripple=space.tier>=2?riverMaterial(scene):null
  const shallow=col(0x416c6d),deep=col(0x3f818e),lawn=grass.clone().lerp(hedge,.62)
  function show(batch,mat,cast,name){
    const mesh=batch.draw(scene,mat,cast)
    if(!mesh)return
    mesh.name=name
    mesh.geometry.computeBoundingBox()
    const box=mesh.geometry.boundingBox
    visible.push({mesh,box,r2:(mat.userData.fadeEnd+8)**2})
  }
  space.avenueView=cam=>{
    const {x,z}=cam.position
    for(const {mesh,box,r2} of visible){
      const dx=x-clamp(x,box.min.x,box.max.x),dz=z-clamp(z,box.min.z,box.max.z)
      mesh.visible=dx*dx+dz*dz<r2
    }
  }
  const trees=(p,u,y)=>canopy.push(offset(p,u,y))
  const end=current.length
  // Use the same sampled road edge as the carriageway. Flatten the outer
  // walking surface and drop the kerb on both sides of each opening.
  for(let m=0;m<end;m+=2){
    const p=at(m),q=at(m+2)
    const {base:b,detail:f}=group(m)
    for(const s of [1,-1]){
      const e=edge(s),gap=closeToJunction(m+1,s)
      const point=(road,x,h)=>offset(road,e+s*x,h-road.bank*s*x)
      const strip=(g,x,y,w,h,c)=>g.quad(point(p,x,y),point(q,x,y),point(q,w,h),point(p,w,h),c)
      if(m%10===0){
        space.clear(p,e+s*8,18,14)
        space.block(shift(p,e+s*8,-.8),17,15)
      }
      if(!gap){
        const h=closeToJunction(m+1,s,2)?.047:.157
        if(m%16===8&&!closeToJunction(m,s,6))streetFurniture(group(m),p,m,s,lite)
        strip(b,0,-.06,0,h,stone)
        strip(b,0,h,.23,h+.008,cream)
        const walk=lite?b:(walks[Math.floor(m/520)]??=new Batch())
        strip(walk,.23,h,5.9,h,paving[(m/2)%4])
        strip(b,5.9,h,6.04,h-.018,sand)
        strip(b,6.04,h-.018,6.04,-1.7,slate)
        if(m%16===0&&!closeToJunction(m,s,3)){
          const planter=shift(p,e+s*1.44,.157)
          cube(f,planter,0,0,1.72,.19,3.54,cream)
          cube(f,planter,0,.19,1.51,.23,3.32,hedge)
          canopy.push([...offset(p,e+s*1.44,.25),'street'])
          if(!lite&&m%80===16){
            for(const d of [-.87,.87])cube(f,planter,s*1.33,0,.46,.45,.14,slate,d)
            for(const u of [1.14,1.31,1.48])cube(f,planter,s*u,.45,.143,.062,2.12,col(0x956c49))
          }
        }
        if(lite)strip(f,3.26,h+.013,3.61,h+.013,amber)
      }
      if(s>0||m>4010){
        if(!gap){
          const plaza=m<1560||m>4540
          strip(b,6.02,.108,15,.02,plaza?stone:grass)
          strip(b,15,.02,17,-1.8,grass)
          if(!plaza&&m%12===0&&m>1640&&m<2110)trees(p,e+11,.05)
        }
      }
    }
    const [near,far]=river(m),[n2,f2]=river(m+2)
    const band=(x,y,v,h,a,d,c)=>b.quad(offset(p,-x,y),offset(q,-a,y),offset(q,-d,h),offset(p,-v,h),c)
    const park=m<3460
    if(park&&!closeToJunction(m+1,-1,1)){
      // A winding path through the wider part of the park. Split the
      // ground strip here so the two surfaces never compete in depth.
      const path=(d,n)=>mix(29,n-5,.51+.25*Math.sin(d*.042)+.06*Math.cos(d*.073))
      const x=path(m,near),v=path(m+2,n2)
      const hue=d=>grass.clone().lerp(lawn,.35+.22*Math.sin(d*.14)+.08*Math.cos(d*.42))
      const A=hue(m),B=hue(m+2)
      b.fade(offset(p,-28.68,.13),offset(q,-28.68,.13),offset(q,-v+1.1,.03),offset(p,-x+1.1,.03),A,grass,B)
      band(x-1.1,.03,x+1.1,.03,v-1.1,v+1.1,sand)
      b.fade(offset(p,-x-1.1,.03),offset(q,-v-1.1,.03),offset(q,-n2+5,-.14),offset(p,-near+5,-.14),grass,B,grass,A)
      if(!lite&&m%24===0&&Math.abs(m-2596)>12&&!closeToJunction(m,-1,9)){
        const spot=near-5-x>14?-(x+near-5)*.5:x>45?-(x+29)*.5:0
        if(spot){
          trees(p,spot,-.07)
          for(let i=-1;i<=1;i++){
            const radius=2.1+noise(m+i)*1.3
            const base=shift(p,spot+noise(m-i)*2,-.08,i*2.7)
            const ring=j=>vertex(base,radius*Math.cos(j*.785398),.18,radius*Math.sin(j*.785398))
            for(let j=0;j<8;j++)b.fade(ring(j),ring(j+1),offset(base,0,.86),offset(base,0,.86),hedge,lawn)
          }
        }
      }
      band(near-5,-.14,near-1,-.12,n2-5,n2-1,col(0xb78065))
      band(near-1,-.12,near,-.16,n2-1,n2,stone)
      if(m%14===0&&Math.abs(m-2596)>8){
        trees(p,-near+7,.12)
        if(!lite||m%28===0)trees(p,-34-(m%7),.07)
      }
      if(m%6===0)cube(f,p,-near+.63,-.14,.11,1.01,.11,metal)
      band(near-.63,.77,near-.63,.86,n2-.63,n2-.63,metal)
    }
    if(m%4===0)space.clear(p,-(near+far)/2,far-near+18,12)
    band(near,-.15,near+3,-4,n2,n2+3,concrete)
    band(near+3,-4,near+3,-8,n2+3,n2+3,stone)
    const water=ripple?(riverChunks[Math.floor(m/780)]??=new Batch()):b
    const row=(a,d,c,h)=>water.fade(offset(p,-a,-3.2),offset(q,-d,-3.2),offset(q,-h,-3.2),offset(p,-c,-3.2),shallow,deep)
    row(near+2.9,n2+2.9,(near+far)*.5,(n2+f2)*.5)
    row(far-2.9,f2-2.9,(near+far)*.5,(n2+f2)*.5)
    band(far-3,-4,far,-.18,f2-3,f2,stone)
    band(far,-.18,far+16,-.25,f2,f2+16,grass)
    if(m%19===0&&m<3500&&Math.abs(m-1489)>15&&Math.abs(m-2593)>7)trees(p,-far-8,-.15)
  }
  const streets=intersections.map(o=>sideRoad(o,space))
  const closures=new Batch()
  space.clear(at(830),76,116,176)
  space.clear(at(4220),-70,84,108)
  // Keep the paved central avenue out of procedural settlement placement.
  return ground=>{
    for(const road of streets)street(group(road.entry.m),road,ground,lite,closures)
    space.closures=closures.draw(scene,detail,true)
    junctionActivity(space,streets)
    for(const chunk of riverChunks)show(chunk,ripple,false,'Danjiang water')
    for(const batch of walks)show(batch,pavers,false,'Avenue paving')
    bridges(group,space,lite)
    const lots=homes(group,space,ground,season,streets)
    streetLife(space,group,lots,intersections)
    stadium(group(840),season,lite,canopy,hedge)
    fountain(group(4220),season,lite,canopy,hedge)
    for(const {base,detail:f,housing,front} of parts.values()){
      show(base,main,true,'Avenue streets')
      show(f,detail,true,'Avenue details')
      show(housing,walls,true,'Shangyang buildings')
      show(front,retail,false,'Shangyang shops')
    }
    parts.clear()
  }
}

// Side streets start normal to the same spline as the main road before
// following their mapped centreline. Taper the opening over the kerb return.
function sideRoad(entry,space){
  const {m,side:s,path,width}=entry,e=edge(s),a=at(m)
  const start=shift(a,e,0)
  const coords=[start,shift(a,e+s*6,0)]
  for(const [j,u] of path){
    const p=shift(at(j),u,0)
    if(Math.hypot(p.x-coords.at(-1).x,p.z-coords.at(-1).z)>4)coords.push(p)
  }
  // Two diagonal connections turn sharply at the first mapped vertex.
  // Round the lead-in while retaining the surveyed alignment.
  if(m===84||m===2457){
    const next=coords[m===84?2:3],from=coords[m===84?1:2]
    const L=Math.hypot(next.x-from.x,next.z-from.z)
    const reach=m===84?46:31,handle=shift(a,e+s*(6+reach*.43),0),join=coords[1],points=[]
    for(let i=1;i<=10;i++){
      const t=i/10
      const axis=k=>mix(mix(join[k],handle[k],t),mix(handle[k],mix(from[k],next[k],reach/L),t),t)
      points.push({x:axis('x'),z:axis('z')})
    }
    coords.splice(2,m===84?0:1,...points)
  }
  // The rest of OSM 290528487 turns northeast behind the riverside blocks.
  if(m===1489&&s<0)for(const [j,u] of [[1488.26,-222.58],[1487.78,-469.44],[1586.63,-584.92],[1767.95,-751.66]])
    coords.push(shift(at(j),u,0))
  const curve=new T.CatmullRomCurve3(coords.map(p=>new T.Vector3(p.x,0,p.z)))
  const L=curve.getLength(),length=entry.ramp||m===1489?L:Math.min(L,209),count=Math.ceil(length/3.5)
  const positions=[]
  for(let i=0;i<=count;i++){
    const d=length*i/count,t=d/L
    if(!entry.ramp&&d<7.6)continue
    const p=curve.getPointAt(t),v=curve.getTangentAt(t)
    const w=width/2+4*(1-clamp(d/6,0,1))**2
    const pose={x:p.x,z:p.z,y:start.y,c:-v.z,s:v.x,bank:0,w,d}
    if(d<12)space.block({...pose,y:start.y-1},w*2+3,8)
    else space.clear(pose,0,w*2+4,8)
    positions.push(pose)
  }
  if(!entry.ramp){
    const shoulders=[0,3,6].map(d=>{
      const w=width/2+(mouth(entry)-width/2)*(1-d/6)**2
      const pose={...shift(a,e+s*d,0),c:-a.s*s,s:a.c*s,w,d}
      space.block({...pose,y:start.y-1},w*2+3,8)
      return pose
    })
    positions.unshift(...shoulders)
  }
  if(m===1489&&s<0){
    const p=shift(at(1488.26),-218,0)
    for(let d=-190;d<=190;d+=10)space.clear(shift(p,0,0,d),0,32,16)
  }
  return {entry,positions,start,length}
}
function street(g,road,ground,lite,closures){
  const {entry,positions:line,start,length}=road,{m,side:s,ramp}=entry,b=g.base
  const bridge=m===1489&&s<0
  let prev=start.y
  for(const p of line){
    const t=clamp((p.d-6)/(length-6),0,1)
    const y=ground(p.x,p.z)??prev
    p.y=ramp?mix(start.y,at(3737).y+9.34,t*t*(3-2*t)):
      (bridge&&p.d<147)||p.d<11?start.y:clamp(y+.14,prev-.21,prev+.21)
    if(!ramp&&length>145&&length-p.d<17)p.y-=.17*(1-(length-p.d)/17)
    prev=p.y
  }
  // The first section is the exact side edge of the mouth.
  if(bridge){
    const approach=line.filter(p=>Math.abs(p.d-195.3)<15)
    const h=Math.max(...approach.map(p=>p.y))
    for(const p of line)p.y=mix(h,p.y,clamp((Math.abs(p.d-195.3)-13)/15,0,1))
  }
  const V=(p,k,h=0,pad=0)=>p.d===0||!ramp&&p.d<=6?
    offset(at(m-k*s*(p.w+pad)),edge(s)+s*p.d,h):offset(p,k*(p.w+pad),h)
  for(let j=1;j<line.length;j++){
    const a=line[j-1],p=line[j]
    const strip=(k,x,y,w,h,c)=>b.quad(V(a,k,y,x),V(p,k,y,x),V(p,k,h,w),V(a,k,h,w),c)
    b.quad(V(a,-1),V(a,1),V(p,1),V(p,-1),asphalt)
    // Kerb returns taper to the flared mouth. The walkable corners meet
    // both adjacent sidewalk edges at their lowered crossing height.
    if(!ramp&&p.d<=6){
      for(const k of [-1,1]){
        const corner=r=>V(r,k,.047,mouth(entry)-r.w)
        b.quad(V(a,k),V(p,k),corner(p),corner(a),stone)
      }
      continue
    }
    const crossing=bridge&&Math.abs((a.d+p.d)*.5-195.3)<9
    const elevated=ramp||bridge&&p.d<136
    if(crossing)continue
    for(const k of [-1,1]){
      strip(k,-.38,.022,-.23,.022,ivory)
      strip(k,0,0,0,bridge||ramp?-1.05:-3,concrete)
      if(ramp&&length-p.d<7)continue
      strip(k,0,0,.22,.18,stone)
      if(elevated){
        strip(k,.13,.16,.13,.85,concrete)
        strip(k,-.02,.85,.23,.85,ivory)
      }else{
        strip(k,.22,.18,1.91,.18,sand)
        strip(k,1.91,.18,1.91,-2.5,stone)
      }
    }
    if(j%2===0&&!ramp)b.quad(offset(a,-.065,.02),offset(p,-.065,.02),offset(p,.065,.02),offset(a,.065,.02),amber)
    if(elevated&&j%7===4&&p.d>21){
      cube(b,p,0,-15,1.34,13.65,2.22,stone)
      cube(b,p,0,-1.72,p.w*1.8,1,2.46,concrete)
    }
  }
  if(bridge)jiangbin(b,line,ground)
  const f=ramp?g.detail:closures
  for(const k of [-1,1]){
    const p=line[2],u=k*(p.w-.33)
    cube(f,p,u,0,.105,2.86,.105,metal)
    cube(f,p,u,1.9,.64,.64,.1,col(0xb34334))
    cube(f,p,u,2.16,.49,.12,.12,ivory)
  }
  if(!lite){
    // Thin closure booms stand clear of the cycle lane.
    const p=line[3]
    for(let j=-5;j<=5;j++)cube(f,p,j*p.w*.17,.73,p.w*.17,.19,.16,j%2?ivory:col(0xc43424))
    for(const k of [-1,1])cube(f,p,k*(p.w-.52),0,.15,1,.15,slate)
  }
}
// OSM 284971716 / 284971722. The bridge continues through the two
// carriageways on the opposite bank before climbing into the city.
function jiangbin(b,line,ground){
  const centre=shift(at(1488.26),-218,0)
  const h=line.find(pt=>pt.d>=195.3).y
  for(const k of [-1,1]){
    let prev
    for(let d=0;d<=192;d+=4){
      const p=shift(centre,0,0,k*d)
      const z=ground(p.x,p.z)??h
      p.y=d<16?h+.04:clamp(z+.21,prev.y-.32,prev.y+.32)
      if(prev){
        const strip=(x,t,y,v,c)=>b.quad(offset(prev,x,t),offset(p,x,t),offset(p,y,v),offset(prev,y,v),c)
        strip(-9,0,9,0,asphalt)
        if(d>8){
          strip(-.5,0,-.5,.29,stone)
          strip(-.5,.29,.5,.29,jade)
          strip(.5,.29,.5,0,stone)
          for(const s of [-1,1]){
            strip(s*9,0,s*9,.16,cream)
            strip(s*9,.16,s*10.8,.16,sand)
            strip(s*10.8,.16,s*10.8,-4,concrete)
            strip(s*8.56,.02,s*8.74,.02,ivory)
            if(d%8)strip(s*4.5,.02,s*4.65,.02,cream)
          }
          if(d%28===12){
            cube(b,p,0,.23,.19,7.4,.19,metal)
            cube(b,p,0,7.62,4,.14,.31,cream)
          }
        }
        if(d===12)for(let i=-8;i<=8;i++)strip(i-.26,.03,i+.26,.03,ivory)
      }
      prev=p
    }
  }
}
function bridges(group,space,lite){
  // The G242 crossing follows the projected mean of two separate bridge
  // centre lines (OSM ways 159520351 and 159520362).
  for(const pedestrian of [false,true]){
    const m=pedestrian?2600:3737,w=pedestrian?2.1:12.6
    const {base:b,detail:f}=group(m),origin=at(m)
    const y=origin.y+(pedestrian?.36:9.4)
    const line=[]
    const stop=pedestrian?Math.ceil(river(m)[1]+13):320
    for(let u=pedestrian?31:-185;u<=stop;u+=4){
      const p=shift(at(m-.043*u),-u,0)
      p.y=y
      line.push(p)
    }
    for(let j=1;j<line.length;j++){
      const a=line[j-1],p=line[j]
      const V=(q,d,h)=>vertex(q,0,h,d)
      const strip=(v,h,d,k,c)=>b.quad(V(a,v,h),V(p,v,h),V(p,d,k),V(a,d,k),c)
      strip(-w,0,w,0,pedestrian?col(0xb47048):asphalt)
      const bottom=pedestrian?-.46:-1.47
      strip(-w,bottom,w,bottom,stone)
      for(const k of [-1,1]){
        const u=k*w
        strip(u,bottom,u,.28,concrete)
        strip(u,.93,u,1.08,metal)
        if(j%2||pedestrian)cube(b,p,0,.1,.115,.87,.13,metal,u)
        if(!pedestrian){
          strip(k*(w-.41),.019,k*(w-.26),.019,ivory)
          if(j%6===2){
            cube(b,p,0,0,.14,7,.14,metal,u)
            cube(b,p,0,6.89,.37,.2,2.3,ivory,u-k)
          }
        }
      }
      if(!pedestrian){
        strip(-.2,0,-.2,.82,stone)
        strip(.2,0,.2,.82,stone)
        strip(-.2,.82,.2,.82,cream)
        if(j%3===1)for(const x of [-8,-4,4,8])strip(x,.018,x+.14,.018,ivory)
      }
      const along=(p.x-origin.x)*origin.c+(p.z-origin.z)*origin.s
      const support=pedestrian?j%6===3:
        (Math.abs(along-15)<1.9||Math.abs(along+29)<1.9||Math.abs(along)>49&&j%7===2)
      if(support){
        const depth=pedestrian?7:29
        cube(b,p,0,-depth,pedestrian?1.06:2.52,depth+bottom,w*1.19,concrete)
        cube(b,p,0,bottom-1.12,pedestrian?1.32:3.28,1.18,w*1.8,stone)
        if(!pedestrian&&!lite)cube(f,p,0,bottom-.24,3.42,.12,w*1.81,jade)
      }
    }
  }
}

function homes(group,space,ground,season,streets){
  const lots=[],lite=space.lite
  function add(m,u,w,d,angle,floors,type,id=0){
    const near=river(m),s=Math.sign(u),q=at(m)
    const p=shift(q,u,0),yaw=q.yaw+angle
    p.s=Math.sin(yaw);p.c=Math.cos(yaw)
    const half=.5*(Math.abs(Math.cos(angle))*w+Math.abs(Math.sin(angle))*d)
    const along=.5*(Math.abs(Math.cos(angle))*d+Math.abs(Math.sin(angle))*w)
    if(Math.abs(u)-half<Math.abs(edge(s))+6.6)return
    if(s<0&&-u-half<near[1]+12&&-u+half>near[0]-10)return
    if(closeToJunction(m,s,along+2)&&Math.abs(u)<55)return
    if(m>3400&&m<4130)return
    // A setback measured along the avenue alone fails on diagonal streets.
    // Check the whole oriented lot against the sampled road corridor.
    for(const road of streets){
      if(s!==road.entry.side||Math.abs(road.entry.m-m)>road.length+along+30)continue
      for(const pt of road.positions){
        const x=pt.x-p.x,z=pt.z-p.z
        if(Math.abs(x*p.c+z*p.s)<w*.5+pt.w+3&&Math.abs(x*p.s-z*p.c)<d*.5+pt.w+3)return
      }
    }
    for(const lot of lots){
      const dx=p.x-lot.p.x,dz=p.z-lot.p.z
      if(Math.abs(dx)>145||Math.abs(dz)>145)continue
      const c=Math.abs(lot.p.c*p.c+lot.p.s*p.s),v=Math.abs(lot.p.s*p.c-lot.p.c*p.s)
      if(2*Math.abs(dx*p.c+dz*p.s)<w+lot.w*c+lot.d*v+2&&
         2*Math.abs(dx*p.s-dz*p.c)<d+lot.d*c+lot.w*v+2&&
         2*Math.abs(dx*lot.p.c+dz*lot.p.s)<lot.w+w*c+d*v+2&&
         2*Math.abs(dx*lot.p.s-dz*lot.p.c)<lot.d+d*c+w*v+2)return
    }
    const sample=(a,b)=>{
      const [x,,z]=vertex(p,a*w/2,0,b*d/2)
      return ground(x,z)??q.y
    }
    const h=[sample(-1,-1),sample(1,-1),sample(-1,1),sample(1,1),sample(0,0)]
    if(Math.max(...h)-Math.min(...h)>16)return
    const street=Math.abs(u)<(s>0?45:64)&&Math.abs(angle)<.32
    p.y=street?q.y+.13:Math.max(...h)+.14
    space.clear(p,0,w+5,d+4)
    lots.push({p,w,d,m,s,street})
    const seed=Math.floor(noise(m*13+u+id)*83987)
    const depth=Math.max(1.6,p.y-Math.min(...h)+.66)
    if(street){
      // Meet the actual sidewalk samples even when the building turns.
      const curb=edge(s)+s*6,front=-s*(w/2-.07)
      const point=z=>offset(at(m+z/Math.cos(angle)-(curb-u)*Math.tan(angle)),curb,.16)
      const v=z=>vertex(p,front,.15,z)
      const a=d*.49
      group(m).base.fade(point(-a),point(a),v(a),v(-a),paving[seed%4],sand)
    }
    building(group(m),p,{m,u,w,d,n:floors||6,seed,type,season,lite,depth,angle})
  }
  for(const [m,u,w,d,a,n,id] of data.footprints)add(m,u,w,d,a,n||5+id%3,m>4300?'estate':'college',id)
  function row(start,end,s,u,step,w,d,floors,type,angle=0){
    for(let m=start;m<=end;m+=step){
      const r=noise(m+u),v=noise(m+u*3)
      let offset=s<0&&m<3500?-river(m)[1]-u:s*u
      if(s<0&&Math.abs(m-1488)<238)offset=u<70?-186:-255
      add(m,offset+s*(v-.5)*5,w*(.91+r*.16),d*(.89+v*.18),angle+(r-.5)*.095,
        Math.max(2,Math.round(floors*(.67+.53*r))),type)
    }
  }
  row(66,580,1,41,57,24,43,5,'college')
  row(28,675,1,92,74,37,57,6,'college')
  row(139,3350,-1,46,64,25,43,19,'tower')
  row(167,3350,-1,99,88,28,51,23,'tower')
  for(const m of [1411,1549,1615])for(const u of [-319,-396,-468])
    add(m,u,26,39,.11,13+Math.round(noise(m+u)*8),'tower')
  row(1005,1540,1,38,52,18,34,20,'tower')
  row(992,1515,1,88,69,24,46,25,'tower',.21)
  row(2182,3360,1,25,24,13,18,3,'old')
  row(2188,3370,1,52,29,16,20,4,'old',-.11)
  row(2200,3310,1,89,36,15,23,5,'old',.32)
  row(4184,4870,-1,139,63,17,47,6,'estate',.19)
  row(4326,4890,-1,49,47,13,36,6,'estate')
  row(4690,5485,1,34,49,19,34,22,'tower')
  row(4730,5440,1,97,59,24,41,25,'tower',.23)
  row(4830,5480,-1,58,64,24,45,18,'tower')
  row(4890,5470,-1,147,75,26,48,24,'tower',-.17)
  return lots
}

function stadium({base:b,front},season,lite,canopy,hedge){
  const p=shift(at(830),76,.2)
  const slab=(x,y,z,w,h,d,c)=>cube(b,p,x,y,w,h,d,c,z)
  const shell=season===3?ice:col(0xc8d0d4),rings=lite?32:56
  const V=(i,r,h)=>vertex(p,Math.cos(i*Math.PI*2/rings)*r,h,Math.sin(i*Math.PI*2/rings)*r)
  slab(1,-13,25,112,13,184,stone)
  for(const k of [-1,1]){
    for(const z of [22,36,50]){
      slab(-49,0,k*z,4,.28,11,cream)
      slab(-49,.28,k*z,3.6,.51,10.6,hedge)
      canopy.push(vertex(p,-49,.47,k*z))
    }
    for(const x of [-43,-29,-15,-1,13,27,41])canopy.push(vertex(p,x,.01,k*59))
    slab(-43,0,k*12,.72,5.4,.72,cream)
    slab(-43,0,k*9,.72,5.4,.72,cream)
  }
  for(let j=0;j<4;j++)slab(-47+j*1.5,0,0,1.5,.16*(j+1),24-2*j,cream)
  for(let i=0;i<rings;i++){
    const band=(r,h,t,k,c)=>b.quad(V(i,r,h),V(i+1,r,h),V(i+1,t,k),V(i,t,k),c)
    band(41,0,44,10,glass)
    band(43,2,43.3,2.7,cream)
    band(45,8,46,10,metal)
    band(46,10,48,12,ice)
    for(let k=0;k<5;k++){
      const theta=k*Math.PI/10,next=(k+1)*Math.PI/10
      band(48*Math.cos(theta),12+16*Math.sin(theta),48*Math.cos(next),12+16*Math.sin(next),i%3?shell:stone)
    }
    b.quad(V(i-.062,42,0),V(i+.062,42,0),V(i+.062,46,10),V(i-.062,46,10),cream)
  }
  slab(-43,5.4,0,7,.53,29,stone)
  slab(-45.5,6.1,0,1.02,2.24,20,jade)
  banner(front,p,1,-46.09,6.15,0,19.72,2.05,9)
  for(const z of [82,105]){
    slab(2,-10,z,34,10.16,20,col(0xa85844))
    for(const s of [-1,1]){
      slab(2+s*14,.16,z,.14,.025,15,ivory)
      slab(2,.16,z+7.5*s,28,.025,.14,ivory)
      slab(2+s*11,.16,z,6,.024,4.9,jade)
      slab(2+s*13.1,.16,z,.15,3.6,.15,metal)
      slab(2+s*12.4,3.18,z,.12,.96,1.74,ivory)
    }
    slab(2,.16,z,.13,.026,15,ivory)
  }
}
function fountain({base:b,detail:f},season,lite,canopy,hedge){
  const p=shift(at(4220),-70,.1),n=lite?24:40
  const v=(j,r,h)=>vertex(p,Math.cos(2*Math.PI*j/n)*r,h,Math.sin(2*Math.PI*j/n)*r)
  cube(b,p,0,-7,80,7,103,sand)
  for(const k of [-1,1]){
    for(let x=-32;x<=32;x+=16){
      cube(b,p,x,0,13,.27,5,cream,k*44)
      cube(b,p,x,.27,12.6,.44,4.6,hedge,k*44)
      canopy.push(vertex(p,x,.4,k*44))
      if(!lite)cube(f,p,x,0,4,.53,.54,stone,k*40)
    }
    for(const x of [-34,34])for(const z of [22,32])canopy.push(vertex(p,x,.01,k*z))
  }
  for(let i=0;i<n;i++){
    const band=(r,y,w,h,c)=>b.quad(v(i,r,y),v(i+1,r,y),v(i+1,w,h),v(i,w,h),c)
    band(38,.02,30,.02,i%2?sand:stone)
    band(30,.02,29,.7,cream)
    band(29,.7,26,.7,season===3?ice:col(0xb96d7e))
    band(26,.7,25,.31,stone)
    band(25,.31,9,.31,season===3?ice:col(0x4b9199))
    band(9,.31,3,7.4,col(0xb76379))
    band(3,7.4,8,10.2,col(0xdb91a2))
    band(8,10.2,0,10.4,cream)
    if(i%2===0&&!lite&&season!==3)f.quad(v(i,22,.37),v(i+.08,22,.37),v(i+.08,14,4.9),v(i,14,4.9),col(0xa3dae2))
  }
}
