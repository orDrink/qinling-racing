import {at,offset,widthAt,clamp,mix} from './track.js'
import {vertex,col,cube,roundedBlock} from './geometry.js'
import {closure} from './markers.js'

// The G242 alignment leaving Beixin Street is OSM way 1093721179.
// Keep the two short, estimated accesses in the shop frontage. No other
// vehicle road follows this part of the alignment at a fixed offset.
const cross=207,walk=4.18,kerb=3.1
export const townAsphalt=col(0x62635f)
const paint=col(0xede7d6),edge=col(0xbeb9ad),stone=col(0x868077)
const key=(x,z)=>Math.floor(x/16)+4096*Math.floor(z/16)

export function townStreets(space){
  const p=at(cross),lanes=[],bins=new Map(),verges=[]
  function index(r){
    const k=key(r.x,r.z)
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const cell=k+i+j*4096
      if(!bins.has(cell))bins.set(cell,[])
      bins.get(cell).push(r)
    }
  }
  for(const side of [-1,1]){
    const line=[]
    for(let u=12;u<=(side<0?39:45);u+=3){
      const [x,,z]=offset(p,side*u)
      const r={x,z,c:p.s,s:-p.c,bank:0,y:p.y+side*p.bank*widthAt(cross),side}
      line.push(r);index(r);space.clear(r,0,12,5)
    }
    lanes.push([cross,line])
    for(let j=202;j<212;j+=2){
      const gate=j+(side>0)
      space.gates.add(gate)
      space.junctions?.add(gate)
    }
    // The main footway ends where the road narrows. Only cut soil that
    // would poke through it. Retain the uphill slope behind each entrance.
    for(let m=284;m<=450;m+=4){
      const r=at(m),u=side*(widthAt(m)+4.8)
      const [x,y,z]=offset(r,u)
      const v={...r,x,y,z}
      index(v);verges.push(v)
      space.clear(v,-side*1.2,4.2,5)
    }
  }
  const refine=space.refineStreet,grade=space.gradeRoads
  space.refineStreet=(x,z,l2)=>{
    if(refine?.(x,z,l2))return true
    if(l2<=25)return false
    const list=bins.get(key(x,z))
    return !!list&&(l2>196||list.some(p=>(x-p.x)**2+(z-p.z)**2<(6+.5*Math.sqrt(l2))**2))
  }
  space.gradeRoads=(ground,cut,positions)=>{
    grade?.(ground,cut,positions)
    for(const v of verges)cut(v,2.7,3.5,v.y-.26,5,Infinity,.27)
    for(const [,line] of lanes){
      const a=line[0],b=line.at(-1)
      const rise=clamp((ground(b.x,b.z)??a.y)+.22-a.y,-1.1,1.1)
      for(const [i,r] of line.entries()){
        const t=i/(line.length-1)
        r.y=a.y+rise*t*t*(3-2*t)
        cut(r,5.35,3.4,r.y-.29,3.1,i<3?Infinity:.13)
      }
    }
  }
  return lanes
}

// A low, stepped planter to close each private courtyard. The entrance
// lanes have no centre or edge stripes implying a second public road.
export function courtyard(b,p,season,lite){
  const s=p.side
  cube(b,p,0,-1.1,walk*2,1.23,.47,stone,-s*.1)
  for(const k of [-1,1]){
    cube(b,p,k*2.84,-.95,2.62,1.52,1.26,edge,-s*.51)
    roundedBlock(b,p,k*2.84,.55,-s*.51,2.53,.59,1.11,
      col(season===3?0xdce3e6:0x537140),.21,lite)
    cube(b,p,k*1.05,-.06,.14,.87,.14,stone,-s*.06)
    cube(b,p,k*1.05,.68,.147,.061,.147,paint,-s*.06)
  }
  // Close the exposed end of the raised pavement down to the foundation.
  for(const k of [-1,1])b.quad(vertex(p,k*kerb,.1),vertex(p,k*walk,.1),
    vertex(p,k*walk,-1.1),vertex(p,k*kerb,-1.1),stone)
}

export function townMouth(b,q,lite){
  const s=q.side
  // Snap every inner vertex to the actual banked road edge. The outer
  // section agrees with the flat side-street pavement and its raised kerbs.
  const inside=d=>offset(at(cross+d),s*(widthAt(cross+d)+2.35))
  const outside=(d,h=0)=>offset(q,d,h)
  const split=[-walk,-kerb,-1,1,kerb,walk]
  for(let i=0;i<5;i++){
    const a=2*i-5,c=a+2,x=split[i],z=split[i+1]
    b.quad(inside(a),inside(c),outside(z),outside(x),townAsphalt)
    if(i===0||i===4){
      const k=i===0?-1:1
      b.quad(inside(a),inside(c),outside(z,.1),outside(x,.1),edge)
      b.quad(inside(3*k),outside(kerb*k),outside(kerb*k,.1),outside(kerb*k,.1),stone)
    }
  }
  const v=(u,d)=>vertex(q,u,.026,s*d)
  b.quad(v(-2.95,.74),v(2.95,.74),v(2.95,.98),v(-2.95,.98),paint)
  closure(b,q,kerb,lite)
}

// Keep house paths on the unobstructed part of the existing sidewalk.
// Behind the shops and beyond the guardrail, short walks connect groups
// of doors. Control points follow the buildings rather than the highway.
export function townWalks(space,group,ground,lanes){
  const sites=space.walkwayAnchors??=[]
  for(let m=72;m<=448;m+=4)if(Math.abs(m-cross)>6)for(const s of [-1,1]){
    const [x,y,z]=offset(at(m),s*(widthAt(m)+4.92),.15)
    sites.push({x,y,z})
  }
  const tile=col(0xbab29d),brick=col(0x9c8b76)
  for(const nodes of [
    [[82,-36],[134,-39],[177,-37],[203,-35]],
    [[76,42],[123,39],[179,43],[203,41]],
    [[211,41],[255,38],[287,42]],
    [[442,9],[460,13],[494,16],[537,12],[575,19],[627,21],[670,15],[710,12],
      [754,11],[795,23],[833,24],[870,18],[901,21]]
  ]){
    let previous
    for(let j=1;j<nodes.length;j++){
      const [a,u]=nodes[j-1],[b,v]=nodes[j],count=Math.ceil((b-a)/2.2)
      for(let k=j===1?0:1;k<=count;k++){
        const t=k/count,m=mix(a,b,t),p=at(m),side=mix(u,v,t*t*(3-2*t))
        const [x,y,z]=offset(p,side)
        const r={x,y,z,s:p.s,c:p.c,bank:0}
        let top=-Infinity
        for(const k of [-.89,0,.89]){
          const [X,,Z]=offset(r,k)
          top=Math.max(top,ground(X,Z)??y)
        }
        r.y=top+.136
        if(m===442)r.y=y+.158
        if(Math.abs(m-cross)===4){
          // Terminate on the actual slabs, including the grade of the arm.
          const rows=lanes[side<0?0:1][1],f=(Math.abs(side)-12)/3
          const i=Math.floor(f),a=rows[i],b=rows[i+1]
          r.x=mix(a.x,b.x,f-i)+(m-cross)*a.c
          r.z=mix(a.z,b.z,f-i)+(m-cross)*a.s
          r.y=mix(a.y,b.y,f-i)+.112
        }
        if(previous){
          const b=group(m).base,v=(p,s,h=0)=>offset(p,s*.87,h)
          b.quad(v(previous,-1),v(previous,1),v(r,1),v(r,-1),k%4?tile:brick)
          for(const s of [-1,1])b.quad(v(previous,s),v(r,s),v(r,s,-1.2),v(previous,s,-1.2),stone)
        }
        sites.push(r);space.clear(r,0,2.4,3.3)
        previous=r
      }
    }
  }
}

// Low hedges frame the uphill housing entrances. Further out the street
// planting breaks up into tree groups where the mapped woodland closes in.
export function plantedFronts(space,group,ground,lots,season){
  const lite=space.modelLite||space.mobile
  const foliage=[0x749543,0x42673a,0x89793b,0xe0e4e3].map(col)[season]
  // The two signs distinguish the two sides of the street. Place beds
  // between individual front doors, leaving room for the footpaths.
  const plants=[315,338,361,386,411,436,-317,-361,-381,-423]
  const shrubs=[0x5a8042,0x475f37,0x757433,0xcedcdd].map(col)[season]
  for(let m=457;m<923;m+=7)plants.push(m)
  for(const station of plants){
    const m=Math.abs(station),r=at(m),city=m<450
    const u=city?Math.sign(station)*(widthAt(m)+7.49+Math.sin(m)*.68):
      7.8+4.63*(1+Math.sin(.19*m))
    const [x,,z]=offset(r,u),y=ground(x,z)
    if(y==null||!city&&space.occupied(x,z))continue
    if(lots.some(({p,w,d})=>Math.abs((x-p.x)*p.c+(z-p.z)*p.s)<w*.5+2.4&&
       Math.abs((x-p.x)*p.s-(z-p.z)*p.c)<d*.5+2.7))continue
    const p={...r,x,y,z,bank:0},b=group(m).base
    if(city){
      const top=clamp(y-r.y,.14,.89)+r.y-y,L=3.35+.44*(m%5)
      cube(b,p,0,top-1.4,1.54,1.72,L,stone)
      cube(b,p,0,top+.32,1.59,.09,L+.05,edge)
      roundedBlock(b,p,0,top+.41,0,1.41,.61,L-.21,foliage,.24,lite)
      if(m%3)space.canopy.push([x,y+top+.4,z,'street'])
      // Looser clusters behind the beds break up the lawn without filling
      // the narrow strip between the doorsteps and the street pavement.
      if(station>0){
        for(let i=0;i<(lite?2:4);i++){
          const z=-3.75+i*(lite?5.1:2.45),u=2.89+.78*Math.sin(m+i)
          const [a,,c]=vertex(p,u,0,z),h=ground(a,c)
          if(h==null)continue
          const w=1.36+.47*Math.cos(m+i),l=1.46+.58*Math.sin(z)
          roundedBlock(b,p,u,h-y-.37,z,w,.93+.25*Math.sin(i*23+m),l,i%2?foliage:shrubs,.46,true)
          if(i===0&&m%2===1)space.canopy.push([a,h,c])
        }
      }
    }else if(m%4!==1)space.canopy.push([x,y,z])
    space.clear(p,0,3.1,4.5)
  }
}
