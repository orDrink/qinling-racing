import {cycleWidth} from './cycleways.js'
import {foundation} from './benches.js'
import {junctionBlocks} from './interchangeBlocks.js'
import * as T from 'three'
import {at,widthAt,offset,current,clamp} from './track.js'
import {Batch,vertex,cube,col,vc} from './geometry.js'
import {parked} from './parking.js'
import {resident,pavement} from './residents.js'
import {reserved} from './streets.js'
import {walkwayAnchors,linkPremises} from './accessPaths.js'
import {roofCore,shadeWall} from './buildingDetails.js'
import {facadeDetails} from './closeFacades.js'
import {masonry} from './masonry.js'
import {townStreets,townMouth,townAsphalt as road,courtyard,townWalks,plantedFronts} from './huangshaStreets.js'

// Visual survey of the Shangzhou valley. Coordinates are metres along the
// alignment and signed metres across it. Each row has its own bearing and
// spacing. Height, minor streets and obscured footprints are interpretive.
// [station, setback, copies, stride, cross, along, floors, yaw, type]
const housing=0,shops=1,hall=2,tower=3,court=4,village=5
const huangsha=[
  // Bridgehead, sports court and compact blocks around the cross street.
  [84,-23,4,25,15,21,4,0,shops],[89,25,5,21,19,18,4,0,shops],
  [71,-61,1,0,24,38,0,.04,court],[115,-55,3,25,23,19,5,.06,housing],
  [73,61,6,22,22,17,3,.03,village],[94,100,9,19,24,15,3,-.07,village],
  [128,-98,1,0,45,37,2,.08,hall],[172,-99,1,0,45,19,2,.08,hall],
  [231,-26,3,24,23,20,5,0,shops],[232,25,3,20,18,16,3,0,shops],
  [245,-76,2,29,55,18,6,.04,housing],[232,61,3,24,24,19,3,-.09,village],
  [304,-27,1,0,20,19,13,0,tower],[341,-27,1,0,21,36,7,.04,housing],
  // The staggered comb of pale roofs ends at a bend. Keep an open strip
  // for planted entrances and step back with the hill.
  [304,44,4,23,46,14,6,.03,housing],[399,51,3,25,59,15,7,-.04,housing],
  [477,62,2,27,78,16,7,-.03,housing],
  [300,102,6,23,33,18,3,.03,village],[370,144,6,25,28,19,4,-.07,village],
  [402,-26,1,0,15,72,9,.04,housing],[461,-36,1,0,19,28,12,.07,tower],
  [540,72,1,0,87,16,7,-.08,housing],
  // Long blue courtyard workshops and the last pair before the viaduct.
  [619,43,1,0,14,73,2,.01,hall],[619,75,1,0,14,67,2,.01,hall],
  [667,58,1,0,46,12,2,.05,hall],[703,24,4,18,15,15,3,.025,village],
  [801,54,1,0,29,46,0,.04,court],[866,37,2,32,21,22,11,.02,tower],
  [904,70,1,0,18,56,5,.03,housing]
]
const northRing=[
  // Leave the west bank to the existing OSM footprints, and preserve
  // open slopes between the Dan River, valley crossings and tunnel.
  [998,63,2,31,25,19,2,-.19,hall],
  [2080,-68,2,25,23,17,3,.14,village],
  [2190,47,3,25,19,18,5,-.11,housing],[2184,97,4,32,45,17,7,-.12,housing],
  [2280,57,3,27,29,18,3,-.26,village],
  [2846,110,2,48,53,18,8,-.32,housing],
  [2992,82,3,57,21,36,16,-.19,tower],[2968,149,5,48,49,18,8,-.29,housing],
  [3163,61,3,49,29,17,8,.02,housing],[3180,104,4,36,37,17,7,.04,housing],
  [3343,79,3,27,22,18,4,.15,village],
  [3700,-84,3,28,19,16,2,-.21,village],[3740,153,1,0,27,42,0,.19,court],
  [4030,-68,4,26,24,18,3,-.17,village],[4172,-105,4,34,44,19,4,.02,village],
  [4140,81,1,0,47,64,0,.09,court],[4162,157,3,37,47,24,2,-.06,hall],
  [5256,110,4,37,46,17,6,.24,housing],[5320,50,3,29,18,21,3,.08,village],
  [5396,-82,4,31,22,22,3,.19,village],[5410,161,4,37,37,19,6,-.08,housing],
  // East-side compounds, terraced roofs and scattered valley houses.
  [6170,83,3,41,31,19,3,-.08,village],[6200,148,4,37,59,17,5,-.03,housing],
  [6342,53,5,34,24,22,4,-.01,housing],[6352,106,4,46,36,25,3,.11,village],
  [6540,74,3,26,41,18,2,-.12,hall],[6630,110,4,29,51,19,4,.08,village],
  [6735,-80,4,24,22,17,3,.18,village]
]
const stone=col(0x968d81),pale=col(0xe6e1d4),glass=col(0x3a515e),slate=col(0x525963)
const cream=col(0xfaf2db),path=col(0xc2bcb0)
const garden=col(0x587251),blue=col(0x50779a),snow=col(0xe4e8e9)
const plaster=[0xf8f1e3,0xded9cd,0xefe4d2,0xf5efe6,0xe4e4db,0xe1d5c5].map(col)
const trim=[0x86553e,0x52666f,0x997452,0x586877].map(col)

// A bend can bring two otherwise separate rows together. Project both
// footprints onto the four local axes, allowing for eaves and balconies.
function overlaps({p,w,d},{p:q,w:a,d:b}){
  const dx=q.x-p.x,dz=q.z-p.z
  if(Math.abs(dx)>130||Math.abs(dz)>130)return false
  const c=Math.abs(p.c*q.c+p.s*q.s),s=Math.abs(p.c*q.s-p.s*q.c)
  return 2*Math.abs(dx*p.c+dz*p.s)<w+a*c+b*s+2&&
    2*Math.abs(dx*p.s-dz*p.c)<d+a*s+b*c+2&&
    2*Math.abs(dx*q.c+dz*q.s)<a+w*c+d*s+2&&
    2*Math.abs(dx*q.s-dz*q.c)<b+w*s+d*c+2
}

// Only grade walkable foregrounds. More distant foundations are fitted to
// the final triangulated terrain instead of flattening a whole hillside.
export function districts(scene,space,materials,season,shopMap){
  const details=facadeDetails(scene,space)
  const ring=current.key==='ring',lots=[],parts=new Map(),mat=vc()
  space.canopy??=[]
  const group=m=>{
    const key=Math.floor(m/610)
    if(!parts.has(key))parts.set(key,{base:new Batch(),signs:new Batch(),walls:materials.map(()=>new Batch()),sites:[]})
    return parts.get(key)
  }
  for(const [start,u,count,step,w,d,floors,angle,type] of ring?northRing:huangsha){
    for(let i=0;i<count;i++){
      const m=start+i*step,r=at(m),id=(m*7+Math.abs(u)+i*16)%113
      const s=Math.sign(u),near=type===shops
      const yaw=r.yaw+angle,[x,,z]=offset(r,u)
      const p={x,z,y:r.y+r.bank*s*widthAt(m)+.15,bank:0,c:Math.cos(yaw),s:Math.sin(yaw)}
      if(lots.some(other=>overlaps({p,w,d},other))||space.roadConflict?.(p,w+3,d+3))continue
      if(near){
        // A DEM face can span the whole rear corner of a shop. Extend the
        // cut behind it without filling the pavement on the downhill side.
        const [cx,,cz]=vertex(p,s*4,0)
        space.block({...p,x:cx,z:cz,city:true},w+17,d+14)
      }
      space.clear(p,0,w+5,d+4)
      const levels=floors+(type===shops||type===village?id%3-1:type===tower?i%3*2-2:
        type===housing&&count>2?(id>>2)%3-1:0)
      lots.push({m,s,p,w,d,levels,id,type,actor:2200000+lots.length*8})
    }
  }
  junctionBlocks(space,ring,current.points,overlaps,lots)
  ;(space.blocks??=[]).push(...(ring?lots:lots.filter(l=>l.district)))
  const lanes=ring?[]:townStreets(space)
  return ground=>{
    const h=(p,u,d)=>{
      const [x,,z]=vertex(p,u,0,d)
      return ground(x,z)??p.y
    }
    for(const lot of lots){
      if(lot.skip)continue
      const {p,m,w,d,type}=lot
      if(lot.district){
        const depth=foundation(lot,ground)
        if(!depth){lot.skip=true;continue}
        roadsideBlock(group(lot.district),lot,depth,season,space)
        continue
      }
      if(ring){
        const depth=foundation(lot,ground)
        if(!depth){lot.skip=true;continue}
        const g=group(m)
        g.sites.push({p,w,d})
        if(type===court){
          cube(g.base,p,0,-depth,w,depth,d,stone)
          sports(g,p,w,d,()=>p.y)
        }else{
          building(g,lot,depth,space,season,details)
          // A paved apron, planted edge and entrance steps distinguish the
          // foot of each apartment row from the surrounding hillside.
          const u=-lot.s*(w/2+1.22),sid=lot.actor
          const clear=!reserved(m,lot.s)
          cube(g.base,p,0,-.4,w+1.53,.41,d+1.41,stone)
          cube(g.base,p,u,-.45,2.64,.52,d+.85,path)
          for(const k of [-1,1]){
            const l=d*.3,z=k*d*.315
            // Exchange just one planter on wide aprons for a parallel
            // bay. Neither the entrance steps nor another lot may overlap.
            const lane=u-lot.s*.82
            if(clear&&k===-1&&l>6.4&&type!==hall&&
              resident(space,sid,'car',p,lane,z,.07,lot.id%2*Math.PI,0,space.blocks)){
              cube(g.base,p,lane,-.55,3.1,.62,6.21,path,z)
              for(const a of [-1,1])cube(g.base,p,lane,.07,2.94,.013,.095,pale,z+a*2.93)
              space.clear(p,lane,4,d+1)
              continue
            }
            cube(g.base,p,u,.07,1.28,.33,l,stone,z)
            cube(g.base,p,u,.4,1.17,.38,l-.18,season===3?snow:garden,z)
            if(d>14)space.canopy.push(vertex(p,u,.62,z))
          }
          for(let j=0;j<3;j++)cube(g.base,p,u-lot.s*(1.5+j*.32),-.79,.36,.79-j*.13,3.86,stone)
          if(clear&&type!==hall){
            if(lot.id%4!==0)resident(space,sid+1,'person',p,u,.165*d-.77,.07,lot.s*1.22)
            if(d>18&&lot.id%3!==0)resident(space,sid+2,'cycleRack',p,u,-.165*d+1.22,.07)
          }
        }
        continue
      }
      const levels=[h(p,0,0)]
      for(const a of [-1,1])for(const k of [-1,1])levels.push(h(p,w*a/2,d*k/2))
      levels.sort((a,b)=>a-b)
      if(type!==shops){
        // Entrances follow the lane at the foot of each slope, even on
        // transverse slabs extending up the hillside.
        const threshold=h(p,-lot.s*w/2,0)
        p.y=Math.min(levels[2]+.22,threshold+.36)
      }
      const depth=Math.max(2,p.y-levels[0]+1.6)
      const g=group(m)
      if(type===court)sports(g,p,w,d,h)
      else{
        building(g,lot,depth,space,season,details)
        if(m>=295&&m<550&&(type===housing||type===tower))
          entranceCourt(g.base,lot,h,space,season)
      }
    }
    for(const [m,line] of lanes){
      street(group(m).base,line,h,space,season)
      walkwayAnchors(space,line,3.83,.1)
    }
    if(!ring){
      townWalks(space,group,ground,lanes)
      const sites=space.walkwayAnchors??=[]
      for(let m=670;m<1460;m+=5)for(const k of [-1,1]){
        const [x,,z]=offset(at(m),k*(widthAt(m)+cycleWidth(m,current.key)+2.22))
        const y=ground(x,z)
        if(y!=null&&!space.gates.has(m+(k>0)))sites.push({x,y:y+.08,z})
      }
    }
    for(const lot of lots)lot.street=lot.type===shops||lot.type===court
    // On the bend a pavement on the opposite bank may be closer than
    // the one behind the house. Never bridge across the running lanes.
    linkPremises(space,lots,ground,lot=>group(lot.district??lot.m).base,(lot,q)=>{
      if(space.onSideLane?.(q))return true
      const start=Math.max(0,Math.floor(lot.m/2)-55)
      const end=Math.min(current.n-1,start+110)
      for(let j=start;j<=end;j+=2){
        const a=current.points[j],dx=q.x-a.x,dz=q.z-a.z
        if(Math.abs(dx)>25||Math.abs(dz)>25||Math.abs(dx*a.s-dz*a.c)>2.5)continue
        const u=dx*a.c+dz*a.s
        const margin=widthAt(2*j)+cycleWidth(2*j,current.key)+1.7
        if(Math.abs(u)<margin||ring&&Math.abs(u+8.53*space.orientation)<5.5)return true
      }
      return false
    })
    // Reserve courtyard trees after the footpaths, before fields and the
    // forest are seeded. Both respect the same occupied-cell mask.
    if(ring)for(const lot of lots)if(lot.district&&!lot.skip)compoundPlanting(lot,space,ground)
    space.onSideLane=null
    if(!ring)plantedFronts(space,group,ground,lots,season)
    details?.flush()
    const signs=shopMap&&new T.MeshLambertMaterial({map:shopMap,side:T.DoubleSide})
    for(const {base,signs:panels,walls,sites} of parts.values()){
      const mesh=base.draw(scene,mat,true)
      if(!space.mobile&&space.tier>=2)masonry(scene,mesh,space,null,false,true)
      mesh.name='Shangzhou district'
      mesh.userData.sites=sites
      if(signs&&panels.pos.length)panels.draw(scene,signs).name='Shangzhou shop signs'
      walls.forEach((batch,i)=>batch.draw(scene,materials[i],true))
    }
  }
}

// Keep the skyline and the visible gables in the existing district batches.
// Reuse the window sheet. No additional actors or per-frame updates.
function roadsideBlock(g,{p,w,d,id,levels,roof},depth,season,space){
  const {base:b,walls,sites}=g,wall=walls[[0,1,3,0,3,1,0][id%7]]
  sites.push({p,w,d})
  const W=w*.5,D=d*.5,H=3.13*levels
  const v=(x,y,z)=>vertex(p,x,y,z)
  const tint=plaster[id%plaster.length]
  const cap=season===3?snow:roof?col(0x864f46):id%3?col(0x888984):slate
  // Ground-floor bays continue down a sloping lot. A full-depth concrete
  // plinth would leave a blank wall up to two storeys tall downhill.
  const lower=Math.floor((depth+.21)/3.12),base=.46-lower*3.12
  cube(b,p,0,-depth,w+.28,depth+base,d+.28,stone)
  // Embed the edge of the raised footway all the way down to the grade.
  // The old thin slab showed daylight along its downhill lip.
  const edge=trim[id%4],lite=space.mobile||space.modelLite
  const u=(id%4)*.25,t=((id*3+1)%8)*.125
  cube(b,p,0,-depth,w+1.53,depth+.012,d+1.53,stone)
  cube(b,p,0,.012,w+1.66,.048,d+1.66,path)
  for(const k of [-1,1]){
    const x=k*W,z=k*D
    wall.quad(v(-x,base,z),v(x,base,z),v(x,H,z),v(-x,H,z),tint,u,t-lower/8,u+Math.round(w/3.24)/4,t+levels/8)
    shadeWall(wall,.7,1)
    wall.quad(v(x,base,z),v(x,base,-z),v(x,H,-z),v(x,H,z),tint,u,t-lower/8,u+Math.round(d/3.24)/4,t+levels/8)
    shadeWall(wall,.63,1)
    const long=w>=d
    const box=(a,y,along,width,h,depth,c)=>long?
      cube(b,p,along,y,width,h,depth,c,k*(D+a)):
      cube(b,p,k*(W+a),y,depth,h,width,c,along)
    // A stairwell and inset lobby break up the long repetitive elevation.
    box(.12,.06,0,3.14,H-.15,.48,edge)
    box(.36,.07,0,2.26,H-.68,.065,glass)
    box(.57,2.65,0,3.67,.21,1.33,pale)
    if(!lite){
      box(.41,.07,0,.13,2.59,.08,stone)
      for(let j=1;j<levels;j++)box(.41,j*3.13,0,2.39,.27,.11,edge)
      const span=Math.max(W,D)
      for(const s of [-1,1])box(0,.061,s*(span-.32),.36,H-.13,.49,pale)
    }
  }
  if(!roof&&id%3===1){
    for(const k of [-1,1]){
      const x=k*(W+.51),z=k*(D+.41)
      b.quad(v(x,H,-z),v(x,H,z),v(0,H+1.4,z),v(0,H+1.4,-z),cap)
      b.quad(v(W,H,k*D),v(-W,H,k*D),v(0,H+1.4,k*D),v(0,H+1.4,k*D),tint)
    }
    cube(b,p,0,H+1.31,.22,.18,d+.95,pale)
  }else{
    cube(b,p,0,H-.12,w+.53,.38,d+.53,pale)
    cube(b,p,0,H+.26,w-.38,.23,d-.38,cap)
    cube(b,p,W*.43,H+.49,3.46,1.59,3.18,stone,D*.37)
  }
}

function compoundPlanting({p,w,d,id},space,ground){
  const low=space.banks??=[],n=space.mobile||space.modelLite?3:6
  for(const s of [-1,1])for(let j=0;j<n;j++){
    const phase=id*72+j*31.71+s*4.2
    const along=((j+.5+.19*Math.sin(phase))/n-.5)*Math.max(w,d)
    if(Math.abs(along)<3)continue
    const cross=s*(Math.min(w,d)/2+6.2+1.71*Math.cos(phase))
    const [x,,z]=w>d?vertex(p,along,0,cross):vertex(p,cross,0,along)
    const q={...p,x,z}
    if(space.occupied(x,z)||space.nearLane(x,null,z)||space.nearRiver(q,5,5)||
        space.roadConflict?.(q,5,5))continue
    const y=ground(x,z)
    if(!Number.isFinite(y)||Math.abs(y-p.y)>6)continue
    if((id+j)%3===0)low.push([x,y,z,3,2.18+.46*Math.sin(phase)])
    else space.canopy.push([x,y,z,'street'])
    space.clear(q,0,3.2,3.2)
  }
}

// Apartment doors on the uphill side open onto small raised landings.
// Embed the skirts in the triangulated slope and leave the centre clear.
function entranceCourt(b,{p,s,w,id,actor},h,space,season){
  const u=-s*w*.5,side=(a,z)=>h(p,u-s*a,z)-p.y
  const box=(a,y,z,W,H,D,color)=>cube(b,p,u-s*a,y,W,H,D,color,z)
  const depth=Math.max(.56,-Math.min(side(1.94,-2.44),side(1.94,2.44))+.24)
  box(.92,-depth,0,1.96,depth+.095,4.95,stone)
  box(.96,.095,0,2.04,.048,5.03,path)
  const fall=clamp(.144-side(2.3,0),.12,.68)
  for(let k=0;k<3;k++){
    const top=.134-fall*(k+1)*.25
    box(2.13+k*.31,top-depth,0,.317,depth,3.48,k===0?stone:path)
  }
  for(const k of [-1,1]){
    box(.27,-.08,k*1.92,.41,2.98,.34,accentStone)
    box(.54,.16,k*1.92,.18,2.69,.12,pale)
    box(.244,2.28,k*.89,.11,.095,1.79,pale)
    box(.24,.13,k*.13,.1,2.2,.07,stone)
    if(!space.mobile&&!space.modelLite)box(.316,.87,k*.23,.085,.6,.046,pale)
    box(1.39,.144,k*2.04,.71,.45,.69,accentStone)
    box(1.39,.594,k*2.04,.82,.52,.81,season===3?snow:garden)
  }
  if(id%3!==0)resident(space,actor+3,'person',p,u-s*1.12,id%2?1.06:-1.06,.143,-s*1.57)
}
const accentStone=col(0x6b6460)

// Short shared courtyards between the shop rows, open to the pavement.
function street(b,line,h,space,season){
  const v=(p,u,y)=>vertex(p,u,y)
  const foot=(p,u)=>vertex(p,u,Math.min(-.31,h(p,u,0)-p.y-.27))
  townMouth(b,line[0],space.lite)
  for(let i=1;i<line.length;i++){
    const p=line[i-1],q=line[i]
    const strip=(u,a,y,color)=>b.quad(v(p,u,y),v(q,u,y),v(q,a,y),v(p,a,y),color)
    strip(-3.1,3.1,0,road)
    for(const k of [-1,1]){
      strip(3.1*k,3.31*k,.1,pale)
      strip(3.31*k,4.18*k,.1,i%3?path:plaster[1])
      for(const x of [3.1,4.18]){
        const u=x*k
        b.quad(v(p,u,.1),v(q,u,.1),foot(q,u),foot(p,u),stone)
      }
    }
  }
  courtyard(b,line.at(-1),season,space.lite)
}

function sports({base:b},p,w,d,h){
  const v=(x,z,y)=>vertex(p,x,h(p,x,z)-p.y+y,z)
  const tile=(x,z,a,l,y,c)=>b.quad(v(x,z,y),v(a,z,y),v(a,l,y),v(x,l,y),c)
  const green=col(0x43776d),clay=col(0xaa5a45)
  for(let i=-5;i<5;i++)for(let j=-8;j<8;j++){
    tile(i*w/10,j*d/16,(i+1)*w/10,(j+1)*d/16,.21,i< -4||i>=4||j< -7||j>=7?clay:green)
  }
  for(const k of [-1,1]){
    for(let i=-6;i<6;i++){
      tile(k*.35*w,i*d/16,k*.35*w+.14,(i+1)*d/16,.26,cream)
      if(i>=-4&&i<4){
        tile(i*w/10,k*d*.375,(i+1)*w/10,k*d*.375+.14,.26,cream)
        if(k>0)tile(i*w/10,0,(i+1)*w/10,.13,.27,cream)
      }
    }
    const z=k*.386*d,y=h(p,0,z)-p.y
    cube(b,p,0,y,.14,3.56,.19,glass,z)
    cube(b,p,0,y+2.93,1.91,1.19,.1,cream,z-k*.11)
    cube(b,p,0,y+3.07,.54,.09,.52,clay,z-k*.37)
  }
}

function building(g,{p,w,d,m,s,levels,id,type,actor},depth,space,season,details){
  const {base:b,walls,signs}=g,W=w/2,D=d/2,shop=type===shops,shed=type===hall
  const high=type===tower,short=type===village,accent=trim[id%4],cap=season===3?snow:slate
  const H=levels*3.12,wall=plaster[id%plaster.length]
  const V=(x,y,z)=>vertex(p,x,y,z)
  const box=(x,y,z,a,v,l,c)=>cube(b,p,x,y,a,v,l,c,z)
  const batch=walls[high&&id%3!==0?2:shed?0:short?(id%2?0:1):[0,1,3,0][id%4]]
  const slot=(Math.floor(m/18)+(s>0?3:0))%8
  const compact=space.mobile||space.modelLite
  const basement=shop?0:Math.max(0,Math.floor((depth-1.3)/3.12)*3.12)
  box(0,-depth,0,w+.34,depth+.43-basement,d+.34,stone)
  if(!space.mobile&&!space.modelLite&&!shed){
    // Ground-floor shadow course, downpipes and clips at the exposed
    // corners. Retain the existing window atlas and facade batches.
    box(0,.43-basement,0,w+.45,.13,d+.45,slate)
    for(const k of [-1,1]){
      const X=k*(W+.12),Z=-k*(D-.81)
      box(X,.55-basement,Z,.14,H+basement-.71,.14,slate)
      for(let y=1.31;y<H;y+=6.24)box(X,y,Z,.22,.1,.24,pale)
      box(X,.43-basement,Z,.24,.67,.22,accent)
    }
  }
  if(!shed&&!high&&!space.modelLite&&d>=14&&(shop||short||id%3!==1)){
    // Recess the balcony on one side, keeping the other half open above
    // the doorway. Its front guard, side cheeks and soffit share the wall
    // batch. Leave shop awnings and the pitched end walls unobstructed.
    const count=Math.round(d/3.28),span=d/count
    const z=(id%2?1:-1)*span*(count/2-1.4),r=span*.86
    const face=(x,y,a)=>V(-s*(W+x),y,z+a)
    const open=id%3===0
    for(let j=1;j<Math.min(levels,space.mobile?4:7);j++){
      const y=j*3.12+(shop&&j===1?.49:.16),width=id%3===1?.79:1.03
      const rail=(a,h)=>face(width,y+h,a)
      b.quad(rail(-r,0),rail(r,0),face(.05,y,r),face(.05,y,-r),slate)
      b.quad(rail(-r,0),rail(r,0),rail(r,.17),rail(-r,.17),pale)
      const height=open?.38:.91
      b.fade(rail(-r,.17),rail(r,.17),rail(r,height),rail(-r,height),slate,id%2?glass:accent)
      b.quad(rail(-r,.91),rail(r,.91),rail(r,.98),rail(-r,.98),pale)
      for(const k of [-1,1]){
        const side=k*r
        b.quad(rail(side,0),rail(side,.99),face(.04,y+.99,side),face(.04,y,side),stone)
      }
      const dividers=open?9:4
      for(let i=1;i<dividers;i++){
        const a=r*(i*2/dividers-1),post=(x,h)=>face(width+.024,y+h,a+x)
        b.quad(post(-.034,.15),post(.034,.15),post(.034,.94),post(-.034,.94),pale)
      }
    }
  }
  for(const k of [-1,1]){
    const x=k*W,z=k*D
    // Offset by whole apartments to vary curtains, railings and occupied
    // windows between adjacent blocks without cutting through a sill.
    // Whole atlas cycles separate the night occupancy seeds while the
    // repeated colour map still starts at an intact window.
    const u=((id+3*k)&3)/4+id%13,v=((id*3+k)&7)/8+id%5
    batch.quad(V(x,-basement,z),V(-x,-basement,z),V(-x,H,z),V(x,H,z),wall,u,v-basement/24.96,u+Math.round(w/3.28)/4,v+levels/8)
    shadeWall(batch,.66,1)
    batch.quad(V(x,-basement,z),V(x,-basement,-z),V(x,H,-z),V(x,H,z),wall,u,v-basement/24.96,u+Math.round(d/3.28)/4,v+levels/8)
    shadeWall(batch,.72,1)
    if(!short&&!shed)for(const side of [-1,1])box(x*.97,-basement,side*D,.77,H+basement,.49,accent)
    if(high){
      box(x,0,0,.79,H+1.3,d*.27,accent)
      box(0,0,z,w*.27,H+1.3,.67,pale)
    }
  }
  if(shed||short&&id%2===1){
    const rise=shed?1.77:1.36
    for(const k of [-1,1]){
      const x=k*(W+.65),z=k*(D+.56)
      b.quad(V(x,H,-z),V(x,H,z),V(0,H+rise,z),V(0,H+rise,-z),shed&&season!==3?blue:cap)
      b.quad(V(W,H,k*D),V(-W,H,k*D),V(0,H+rise,k*D),V(0,H+rise,k*D),wall)
      box(x,H-.28,0,.12,.32,d+1.1,cap)
    }
    box(0,H+rise-.1,0,.23,.18,d+1.38,pale)
    if(shed)for(let z=4-D;z<D-3;z+=9){
      box(-s*W,0,z,.23,4.7,5,glass)
      box(-s*(W+1),4.62,z,2.19,.25,5.5,blue)
    }
    return
  }
  box(0,H-.14,0,w+.83,.48,d+.8,pale)
  box(0,H+.34,0,w-.56,.19,d-.55,cap)
  roofCore(b,p,0,H+.53,0,w,d,id,stone,pale,space.modelLite||space.mobile,high)
  if(!space.modelLite&&high){
    for(const k of [-1,1]){
      box(k*(W+.29),H+.74,0,.37,.22,d*.29,pale)
      box(k*W,.09,D*.53,.49,H+.12,1.32,stone)
    }
  }
  if(!space.modelLite&&w>32&&season!==3){
    for(let i=-1;i<=1;i++)for(const k of [-1,1]){
      const x=k*(W-4.33)+i*2.49,z=(id%3-1)*D*.36
      box(x,H+.55,z,2.27,.24,2.81,slate)
      box(x,H+.79,z,2.18,.09,2.68,glass)
      box(x,H+.88,z+1.14,2.28,.35,.34,pale)
    }
  }
  if(!short){
    // Vertical stair bays and recessed balcony ribbons break up the long
    // residential slabs. Both faces remain readable on the return run.
    for(let x=shop?s*(id%3)*.81:8-W;x<W-3;x+=15){
      for(const k of [-1,1]){
        // The lift core protrudes past the foundation. Return its plinth
        // to ground level on downhill plots instead of leaving a gap.
        const cap=shop?.31+.26*(id%3):.92
        box(x,-depth,k*D,2.84,H+cap+depth,1.67,accent)
        box(x,.68,k*(D+.84),1.48,H-.95,.07,glass)
        if(!shop)continue
        const v=(a,y,gap)=>V(a,y,k*(D+gap))
        // Landing windows catch the sky. Recesses and sills are kept
        // within the same district mesh, even at the street corner.
        for(let j=0;j<levels;j++){
          const y=.84+j*3.12
          b.fade(v(x-.67,y,.89),v(x+.67,y,.89),v(x+.67,y+1.61,.89),v(x-.67,y+1.61,.89),slate,col(0x829298))
          b.quad(v(x-.84,y-.11,.92),v(x+.84,y-.11,.92),v(x+.84,y,.92),v(x-.84,y,.92),pale)
          if(!compact)b.quad(v(x-.04,y,.91),v(x+.04,y,.91),v(x+.04,y+1.62,.91),v(x-.04,y+1.62,.91),stone)
        }
        // Carry each shop around the visible gable. Keep the fascia the
        // same aspect ratio as the long front, cropping the display only.
        const a=-s*(W-.94),c=x-s*1.53,mid=(a+c)/2,r=Math.abs(a-c)/2
        const u=(7-slot)/8
        box(mid,.41,k*D,r*2+.14,2.53,.42,slate)
        const panel=(y,h,gap,sx,lo,hi)=>signs.quad(
          v(mid+k*r,y,gap),v(mid-k*r,y,gap),v(mid-k*r,y+h,gap),v(mid+k*r,y+h,gap),
          cream,.5-sx,u+lo/1536,.5+sx,u+hi/1536)
        panel(.51,1.73,.23,Math.min(.49,r/8.52),2,122)
        panel(2.32,r*.166,.31,.497,126,190)
        box(mid,.37,k*(D+.2),2*r+.23,.13,.48,stone)
        box(mid,2.24,k*(D+.38),2*r+.19,.09,.52,accent)
        if(!compact){
          const n=Math.max(2,Math.round(r*.84))
          for(let j=0;j<=n;j++)box(mid-r+2*r*j/n,.49,k*(D+.25),.076,1.77,.089,pale)
        }
      }
    }
    const stride=space.modelLite?3:high||type===housing&&id%3===0?2:1
    for(let j=1;j<levels;j+=stride){
      for(const k of [-1,1]){
        if(shop&&id%3===0&&j!==1)continue
        if(w>d)box(0,3.12*j-.2,k*D,w+.14,.22,shop?.56:1.13,pale)
        else box(k*W,3.12*j-.2,0,1.19,.22,d+.22,pale)
      }
    }
  }
  const face=-s*W
  if(details&&!shed&&d>=12)
    details.apartments(m,p,s,face,0,d,Math.round(d/3.28),0,3.12,levels,id)
  if(!shop){
    if(!short){
      box(face,0,0,.38,3,4.06,glass)
      box(face-s*1.24,2.89,0,2.75,.31,5.76,accent)
    }
    return
  }
  box(face,0,0,.48,3.09,d-.48,glass)
  const bay=Math.min(4.9,d*.39)
  details?.shop(m,p,s,face,0,bay*2,.32,.16,2.24,id)
  for(const k of [-1,1]){
    const z=k*(bay+D-.45)*.5,l=D-bay-.58
    box(face-s*.25,.04,k*bay,.3,3.16,.19,pale)
    box(face-s*.25,.04,k*(D-.39),.3,3.16,.24,stone)
    box(face-s*.24,.05,z,.12,2.95,l,slate)
    box(face-s*.32,2.56,z,.38,.42,l+.12,accent)
    if(!space.modelLite){
      // A shutter lies against the wall. Only its folded front and bottom
      // bar are visible. Use the saved faces for the exposed shop fittings.
      const tint=id%2?col(0x88918f):col(0x918d84)
      const shutter=(x,y)=>V(face-s*.332,y,z+x*(l-.08)*.5)
      for(let i=0;i<12;i++){
        const y=.24+i*.19
        b.fade(shutter(-1,y),shutter(1,y),shutter(1,y+.186),shutter(-1,y+.186),slate,tint)
      }
      box(face-s*.35,.18,z,.15,.084,l-.05,stone)
      box(face-s*.417,.28,z,.12,.09,.48,slate)
    }
  }
  box(face-s*.84,3.24,0,2.13,.32,d+.1,accent)
  const board=(k,y,u)=>V(face-s*u,y,-k*s*bay),v=(7-slot)/8
  const panel=(a,y,u,t,bottom)=>signs.quad(board(-1,a,u),board(1,a,u),board(1,y,u),board(-1,y,u),cream,0,v+bottom/1536+.001,1,v+t/1536-.001)
  panel(.13,2.28,.32,124,0)
  panel(2.38,3.12,.43,192,124)
  box(face-s*.92,2.27,0,1.44,.12,2*bay+.3,accent)
  const valance=(z,y)=>V(face-s*1.65,y,z*bay*.228)
  for(let i=-4;i<=4;i++){
    const h=2.115+(slot%3===1?0:.035*Math.abs(i%2))
    b.quad(valance(i-.5,h),valance(i+.5,h),valance(i+.5,2.38),valance(i-.5,2.38),i%2||slot%3===1?accent:pale)
  }
  if(!space.modelLite){
    for(const k of [-1,1]){
      box(face-s*.42,.14,k*bay*.165,.135,2.13,.082,slate)
      box(face-s*.5,.99,k*.16,.08,.46,.053,pale)
    }
    if(id%2){
      // A projecting blade sign reads in either driving direction.
      const z=-D+.77
      box(face-s*.85,3.64,z,1.73,.08,.15,slate)
      box(face-s*1.14,2.49,z,1.16,1.15,.18,accent)
      for(const sign of [-1,1]){
        const v=(a,y)=>V(face-s*a,y,z+sign*.101)
        b.quad(v(1.14,2.57),v(.66,3.06),v(1.14,3.55),v(1.62,3.06),cream)
        for(const t of [-1,1])box(face-s*(1.14+t*.13),2.94,z+sign*.114,.095,.27,.026,accent)
      }
    }
  }
  const porch=(z,drop)=>V(face+s*.18,.094-drop,z)
  const link=(z,drop)=>offset(at(m+z),s*(widthAt(m+z)+5.04),.15-drop)
  const floor=pavement()
  for(let i=0;i<8;i++){
    const a=i*d/8-D,c=a+d/8
    const tile=i%2?path:plaster[1]
    b.fade(link(a,0),link(c,0),porch(c,0),porch(a,0),tile,tile.clone().multiplyScalar(.45))
    floor.add(link(a,0),link(c,0),porch(c,0),porch(a,0))
  }
  for(const z of [-D,D])b.quad(link(z,0),porch(z,0),porch(z,4),link(z,4),stone)
  g.sites.push({p,w,d})
  const curb=offset(at(m),s*(widthAt(m)+2.81+cycleWidth(m,current.key)*.52),.15)
  const q={...p,x:curb[0],y:curb[1],z:curb[2]}
  if(m<195||s<0){
    cube(b,q,0,0,1.48,.39,3.91,stone)
    cube(b,q,0,.39,1.34,.37,3.73,season===3?snow:garden)
    space.canopy.push(vertex(q,0,.38,0))
  }
  const clear=!reserved(m,s)
  if(clear){
    const walk=D>8&&id%2
    resident(space,actor+1,walk?'walk':'person',p,face-s*(walk?2.42:1.37),walk?-D*.55:-3.2,
      floor.height,walk?0:s*1.36,walk?4.12:0)
    if(D>8)resident(space,actor+2,'cycleRack',p,face-s*1.14,-D+1.39,floor.height)
  }
  if(id%3===0&&clear){
    if(!space.activity)parked(b,p,face-s*1.79,.11,D-3.1,id%2*Math.PI,id,space.modelLite)
    else resident(space,actor,'car',p,face-s*1.98,D-3.22,floor.height,id%2*Math.PI)
  }
  else{
    box(face-s*1.18,.1,D-2,.97,.39,3,stone)
    box(face-s*1.18,.49,D-2,1,.67,2.87,season===3?snow:garden)
  }
}
