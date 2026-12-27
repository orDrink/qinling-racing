import * as T from 'three'
import {Batch,vc,vertex,col,cube} from './geometry.js'
import {at,offset,locate,widthAt,current,points,clamp,mix,fork} from './track.js'
import {closure} from './markers.js'
import {reserved} from './streets.js'
import {distanceFade} from './transition.js'
import {walkwayAnchors} from './accessPaths.js'
import {alignDecks,gradeDecks} from './viaductProfile.js'
import data from './data/crossings.json'

const asphalt=col(0x45484b),paint=col(0xf3eee1),ochre=col(0xeab456),stone=col(0xbfc2bd)
const shadow=col(0x868d91),iron=col(0x637480),soil=col(0x93836c),grass=col(0x637448)
const ease=t=>t*t*(3-2*t),limit=x=>clamp(x,0,1)
const cell=(x,z)=>Math.floor(x/24)+Math.floor(z/24)*4096
const dir=(x,z,y=0)=>new T.Vector3(x,y,z)
function sample(vertices,step){
  const curve=new T.CatmullRomCurve3(vertices)
  const length=curve.getLength(),n=Math.ceil(length/step),rows=[]
  for(let i=0;i<=n;i++){
    const {x,z}=curve.getPointAt(i/n),t=curve.getTangentAt(i/n)
    rows.push({x,z,s:t.x,c:-t.z,y:0,bank:0,d:i*length/n})
  }
  return rows
}
function approach(m,s,controls,driving,ring){
  const p=at(m),edge=ring?(s===driving?widthAt(m):12.68):widthAt(m)
  const place=(u,l)=>dir(p.x+s*u*p.c+l*p.s,p.z+s*u*p.s-l*p.c)
  // Retain the measured skew at the mouth. An acute fork needs a
  // longer opening along the main road than a square cross street.
  const ray=controls.find(([u])=>u>=edge+3)??controls[0]
  const skew=clamp(ray[1]/Math.max(1,ray[0]),-1.75,1.75)
  const run=5/Math.hypot(1,skew)
  const vertices=[place(edge,0),place(edge+run,run*skew)]
  for(const [u,l] of controls){
    if(u<edge+8||u<14)continue
    const q=place(u,mix((u-edge)*skew,l,ease(limit((u-edge)/24))))
    if(q.distanceTo(vertices.at(-1))>4)vertices.push(q)
  }
  // Very short mapped driveways continue around a bend behind vegetation.
  if(vertices.length<4){
    const [u,l]=controls.at(-1),grade=clamp(l/u,-.9,.9)
    const a=Math.max(u,edge+10)
    vertices.push(place(a+16,l+grade*16),place(a+33,l+grade*30+12),place(a+48,l+grade*48+42))
  }
  const line=sample(vertices,3)
  const scale=Math.hypot(1,skew)
  line[0].s=(s*p.c+skew*p.s)/scale;line[0].c=(-s*p.s+skew*p.c)/scale
  return line
}
function roadIndex(){
  const bins=new Map()
  for(let i=0;i<points.length;i+=2){
    const p=points[i],k=cell(p.x,p.z)
    let list=bins.get(k)
    if(!list)bins.set(k,list=[])
    list.push(p)
  }
  return p=>{
    const k=cell(p.x,p.z)
    let min=1e6,y=-Infinity
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const near=bins.get(k+i+j*4096)
      if(near)for(const q of near){
        const d=(q.x-p.x)**2+(q.z-p.z)**2
        if(d<min){min=d;y=q.y}
      }
    }
    p.clearance=Math.sqrt(min);p.roadY=y
  }
}

// The route remains a closed race course. The wider swept gate is for
// turn-in geometry, fencing, vegetation and approach markings only.
export function surveyCrossings(space,driving){
  const {key}=current,ring=key==='ring',source=data[key==='song'?'lake':key]
  if(!source)return
  const roads=[],near=roadIndex(),gates=space.junctions=new Set()
  for(const [id,signed,w,controls] of source.arms){
    const m=Math.abs(signed),s=Math.sign(signed)
    if(key==='song'&&m>fork-70||reserved(m,s))continue
    const line=approach(m,s,controls,driving,ring)
    for(let i=0;i<line.length;i++){
      const p=line[i]
      near(p)
      if(p.d>23&&p.clearance<(ring?21:12)){line.length=i;break}
    }
    if(line.length<8)continue
    const a=at(m),mouth=w/Math.max(.48,Math.abs(line[0].s*a.c-line[0].c*a.s))+2.8
    for(let i=Math.floor((m-mouth)/2);i<Math.ceil((m+mouth)/2);i++){
      const gate=i*2+(s>0)
      gates.add(gate);space.gates.add(gate)
    }
    roads.push({id,line,w,m,s,mouth,ring,driving})
  }
  const decks=[]
  for(const [id,w,coords] of source.decks){
    if(id===463855379){
      // Wenwei Road's western link goes under the bridge, curves around
      // the embankment, then comes back up to the eastbound shoulder.
      const m=2486,s=1,r=at(m)
      const local=coords.slice().reverse().map(([x,z])=>[(x-r.x)*r.c+(z-r.z)*r.s,(x-r.x)*r.s-(z-r.z)*r.c])
      const line=approach(m,s,local.slice(0,7),driving,true)
      const tail=sample(coords.slice(0,-6).reverse().map(([x,z])=>dir(x,z)),4)
      const start=line.at(-1).d
      for(const p of tail.slice(1)){p.d+=start;line.push(p)}
      line.forEach(near)
      for(let i=1240;i<1247;i++){gates.add(i*2+1);space.gates.add(i*2+1)}
      roads.push({id,w,line,m,s,under:true,ring,driving})
      continue
    }
    const line=sample(coords.map(([x,z])=>dir(x,z)),ring?4:10)
    const road={id,line,w,under:ring,over:!ring}
    if(ring)line.forEach(near)
    else decks.push(road)
    roads.push(road)
  }
  for(let i=0;i<decks.length;i+=2){
    alignDecks(decks[i],decks[i+1])
    decks[i].line.forEach(near);decks[i+1].line.forEach(near)
  }
  const index=new Map(),refine=new Set()
  for(const road of roads){
    const {line,w,over}=road
    for(const p of line){
      if(!over)space.clear(p,0,w*2+3,5)
      const k=cell(p.x,p.z)
      if(!over)for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)refine.add(k+i+j*4096)
      let list=index.get(k)
      if(!list)index.set(k,list=[])
      list.push([p,w,road])
    }
  }
  // Reuse the conforming edge splitter used for the road continuations.
  // Its field triangle mapping remains valid after each local refinement.
  space.refineStreet=(x,z,l2)=>{
    const k=cell(x,z)
    if(!refine.has(k))return false
    if(l2>256)return true
    const reach=10+Math.sqrt(l2)/2
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const list=index.get(k+i+j*4096)
      if(list)for(const [p,,road] of list)
        if(!road.over&&(p.x-x)**2+(p.z-z)**2<reach*reach)return true
    }
    return false
  }
  space.roadConflict=(p,w,d,underOnly=false)=>{
    const reach=Math.ceil((Math.hypot(w,d)/2+10)/24),k=cell(p.x,p.z)
    for(let i=-reach;i<=reach;i++)for(let j=-reach;j<=reach;j++){
      const list=index.get(k+i+j*4096)
      if(list)for(const [q,r,road] of list){
        if(underOnly&&!road.under)continue
        const dx=q.x-p.x,dz=q.z-p.z
        if(Math.abs(dx*p.c+dz*p.s)<r+w/2+2&&Math.abs(dx*p.s-dz*p.c)<r+d/2+2)return true
      }
    }
    return false
  }
  space.gradeRoads=(ground,cut)=>{
    for(let i=0;i<decks.length;i+=2)gradeDecks(decks[i],decks[i+1],ground)
    for(const road of roads){
      const {line,w,over,under,m,s}=road
      if(over){
        for(const p of line)if(p.y>(ground(p.x,p.z)??0)-11)space.clear(p,0,w*2+8,21)
        continue
      }
      const link=m?at(m):null
      // Low-pass the longitudinal profile, respecting underpass headroom.
      // One flat cross section replaces the old four independent DEM heights.
      let profile=line.map(p=>ground(p.x,p.z)??0)
      for(let k=0;k<12;k++)profile=profile.map((h,i)=>((profile[i-1]??h)+2*h+(profile[i+1]??h))*.25)
      for(const [i,p] of line.entries()){
        p.y=profile[i]+.19
        if(under&&(!m||p.d>85)&&p.clearance<22)p.y=Math.min(p.y,p.roadY-9.3)
      }
      if(link){
        const edge=ring&&s!==driving?12.68:widthAt(m)
        line[0].y=link.y+link.bank*s*edge
      }
      const relax=(a,b,h)=>{a.y=clamp(a.y,b.y-h,b.y+h)}
      if(under)for(let i=line.length-2;i>=0;i--){
        const a=line[i],b=line[i+1]
        a.y=Math.min(a.y,b.y+.078*(b.d-a.d))
      }
      for(let i=1;i<line.length;i++){
        const a=line[i],b=line[i-1],h=(a.d-b.d)*(ring?.078:.096)
        if(under&&!link)a.y=Math.min(a.y,b.y+h)
        else relax(a,b,h*limit(a.d/11))
      }
      for(let k=0;k<5;k++){
        const heights=line.map(p=>p.y)
        for(let i=1;i<line.length-1;i++)line[i].y=(heights[i-1]+2*heights[i]+heights[i+1])*.25
      }
      if(road.id===756753535){
        // Close the east roundabout with a continuous profile.
        const level=(line[0].y+line.at(-1).y)/2
        for(const p of line)p.y=mix(level,p.y,ease(limit(Math.min(p.d,line.at(-1).d-p.d)/42)))
      }
      // A link can join sections with unequal sample spacing. Anchor the
      // mouth and apply the grade limit to the final profile in metres.
      if(ring){
        const loop=road.id===756753535
        for(let i=1;i<line.length;i++){
          const a=line[i],b=line[i-1],h=.078*(a.d-b.d)
          relax(a,b,h)
          if(loop)relax(a,line[0],.078*(line.at(-1).d-a.d))
        }
      }
      for(const p of line)if(!m||p.d>4){
        const fill=p.clearance>33&&!space.nearRiver(p,w+6,7)&&(!ring||Math.abs(p.x+2256+(p.z+1659)*.36)>64)
        cut(p,w+2.9,4,p.y-.84,fill?13:5,fill?.52:Infinity)
      }
    }
    // Where curved approaches overlap, a later fill must never lift the
    // inner verge through the other lane.
    for(const {line,w,m,over} of roads)if(!over)for(const p of line)
      if(!m||p.d>4)cut(p,w+3,4,p.y-.53,3,Infinity)
    for(const {line,w,under} of roads)if(under)walkwayAnchors(space,line,w+.49,.12)
  }
  space.buildRoads=(scene,ground)=>{
    const mats=[distanceFade(vc(),space.lite?105:155,space.lite?160:225),distanceFade(vc(),space.lite?260:450,space.lite?390:630)]
    for(const road of roads){
      const {line,over}=road
      if(!over&&ring){
        space.canopy??=[]
        for(let i=6;i<line.length-2;i+=5){
          const p=line[i]
          for(const k of [-1,1]){
            const [x,,z]=offset(p,k*(road.w+3.5)),y=ground(x,z)
            if(y!=null&&!space.occupied(x,z)&&p.clearance>22)space.canopy.push([x,y,z])
          }
        }
      }
      if(!over)draw(scene,ground,road,mats[0],space.lite)
      else{
        // Locate portals along the whole alignment before splitting it.
        for(const p of line){
          p.tint=grass.clone()
          p.drop=p.y-(ground(p.x,p.z,p.tint)??p.y)
          p.covered=p.clearance>19&&p.drop<-.2
        }
        for(let i=1;i<line.length-1;i++){
          if(line[i].clearance>19&&line[i-1].covered&&line[i+1].covered)line[i].covered=true
        }
        for(let i=0;i<line.length-1;i+=46){
          draw(scene,ground,{...road,line:line.slice(i,i+47)},mats[1],space.lite)
        }
      }
    }
  }
}

function draw(scene,ground,road,mat,lite){
  const {line,w,over,under,m,s,ring,driving}=road
  const b=new Batch(),main=m?at(m):null,edge=!m?0:ring&&s!==driving?12.68:widthAt(m)
  const length=line.at(-1).d
  let post=-1,pier=line[0].d+13
  for(const p of line){
    const tip=Math.min(p.d,length-p.d)
    const flare=!m?0:((road.mouth??w+2.8)-w)*(1-limit(p.d/9))**2
    p.width=w+flare
    p.ends=over||road.id===756753535?0:ease(limit(1-(!m?tip:length-p.d)/25))
    const pavement=p.width+2.55
    if(over)continue
    p.drop=p.y-(ground(p.x,p.z)??p.y)
    p.verge=[-1,1].map(k=>{
      const [x,,z]=offset(p,k*pavement)
      return (ground(x,z)??p.y)-.1
    })
  }
  for(let i=1;i<line.length;i++){
    const p=line[i-1],q=line[i]
    const V=(r,u,y=0)=>{
      if(m&&r.d<6){
        const t=1-ease(r.d/6)
        const across=s*(r.s*main.c-r.c*main.s)
        const d=m-u*s+r.d*(r.s*main.s+r.c*main.c)
        const a=at(d),e=ring&&s!==driving?edge:widthAt(d)
        const [x,h,z]=offset(a,s*(e-.03),.011)
        const v=offset(r,u,y)
        return [mix(v[0],x+s*r.d*across*a.c,t),mix(v[1],h+y,t),mix(v[2],z+s*r.d*across*a.s,t)]
      }
      return offset(r,u,y)
    }
    const ribbon=(u,v,h,H,c)=>b.quad(V(p,u,h),V(q,u,h),V(q,v,H),V(p,v,H),c)
    const A=p.width,B=q.width
    const a=asphalt.clone().lerp(soil,p.ends),c=asphalt.clone().lerp(soil,q.ends)
    const slices=m&&p.d<6?10:1
    for(let j=0;j<slices;j++){
      const u=2*j/slices-1,v=2*(j+1)/slices-1
      b.fade(V(p,u*A),V(p,v*A),V(q,v*B),V(q,u*B),a,c)
    }
    const paintLine=p.ends<.04&&(under||over||p.d>8)
    if(paintLine&&w>3&&i%2)ribbon(-.064,.064,.026,.026,over?paint:ochre)
    for(const k of [-1,1]){
      const u=k*w
      if(paintLine)ribbon(u-k*.39,u-k*.28,.022,.022,paint)
      if(over){
        ribbon(u,u,.85,-.42,stone)
        ribbon(u,u-k*1.1,-.42,-1.54,shadow)
        ribbon(u-k*1.1,u-k*1.1,-1.54,-1.93,stone)
        ribbon(u,u-k*.34,.85,.85,paint)
        ribbon(u,u,1,1.13,iron)
      }else{
        const h=k>0?1:0
        const foot=r=>{
          const v=V(r,k*(r.width+2.55),r.verge[h]-r.y)
          // On a skew junction the high-side embankment can project
          // onto the uphill lane. Trim the fill to the actual banked
          // edge instead of draping it across the travelling surface.
          if(m&&r.d<14){
            const local=locate(v[0],v[2],m)
            const w=ring&&s!==driving?edge:widthAt(local.m)
            if(s*local.offset<w+.45){
              return offset(local,s*(w+.04),-.12)
            }
          }
          return v
        }
        if(Math.max(p.drop,q.drop)>3.9){
          ribbon(u,u,.42,-.62,shadow)
          ribbon(u,u-k*.22,.42,.42,stone)
        }else b.fade(V(p,k*A),V(q,k*B),foot(q),foot(p),grass,soil)
        if(under&&paintLine){
          ribbon(u,u+k*.84,.12,.12,stone)
          ribbon(u,u,.12,-.13,shadow)
          ribbon(u+k*.84,u+k*.84,.12,-.36,shadow)
        }
      }
    }
    if(over){
      if(p.covered||q.covered)gallery(b,p,q,w,lite,ground)
      ribbon(1.1-w,w-1.1,-1.93,-1.93,shadow)
      if(p.d>pier&&p.clearance>19){
        const h=p.y-(ground(p.x,p.z)??p.y)
        if(h>2.5){
          cube(b,p,0,-h-2,2.35,h-.15,2.38,stone)
          cube(b,p,0,-3.1,2*w-2.3,1.22,2.9,shadow)
        }
        pier=p.d+34
      }
    }else if(Math.max(p.drop,q.drop)>3.9){
      ribbon(-w,w,-.62,-.62,shadow)
      if(p.d>pier&&p.clearance>16){
        cube(b,p,0,-p.drop-1,1.1,p.drop+.43,1.3,stone)
        pier=p.d+14
      }
    }else if(!lite&&p.d>post&&paintLine&&w>3){
      cube(b,p,w+.33,-.68,.12,6.5,.12,iron)
      cube(b,p,w-.42,5.76,1.62,.1,.12,iron)
      cube(b,p,w-1,5.63,.68,.13,.32,paint)
      post=p.d+32
    }
  }
  if(m){
    const r=line[2]
    // A stop bar and striped temporary markers close the race to cross traffic.
    b.quad(vertex(r,-w+.25,.05),vertex(r,w-.25,.05),vertex(r,w-.25,.05,.3),vertex(r,-w+.25,.05,.3),paint)
    closure(b,r,w,lite)
  }
  const mesh=b.draw(scene,mat,true)
  mesh.name=over?'Motorway crossing':under?'Street below ring':'Side junction'
  mesh.userData.crossing=road
}

// Carry the lining over shallow saddles too. A single continuous canopy
// follows the deck between the two openings, even across render cells.
function gallery(b,p,q,w,lite,ground){
  if(p.drop< -16&&q.drop< -16)return
  const outside=w+.46,inside=w-.25,n=lite?8:14
  const end=p.covered===q.covered?null:p.covered?q:p
  const direction=end===p?1:-1
  const arch=(a,i,r,d=0)=>vertex(a,Math.cos(i*Math.PI/n)*r,2.6+Math.sin(i*Math.PI/n)*r*.79,d)
  const shade=col(0x393d3d),black=col(0x171d22),cladding=col(0x878984)
  const A=(k,r,z=0)=>arch(end,k,r,z*direction)
  const V=(x,y,z=0)=>vertex(end,x,y,z*direction)
  // Backfill the exposed crown. Taper the fill down each side into the
  // sampled hillside and leave a short concrete collar at each opening.
  function shoulder(a,s){
    const j=a===end?direction:0
    const bulge=.65*Math.sin(a.x*.113+a.z*.072)
    const toe=vertex(a,s*(outside+7.8+bulge),0,2*j)
    toe[1]=(ground(toe[0],toe[2])??a.y)-3
    return [vertex(a,0,9.65+bulge,4.2*j),
      vertex(a,s*4.3,8.2+bulge,3.4*j),
      vertex(a,s*(outside+1.1),4.35,2.6*j),toe]
  }
  for(const s of [-1,1]){
    const x=shoulder(p,s),y=shoulder(q,s)
    const crest=a=>a.tint.clone().multiplyScalar(1.1+.19*Math.cos(a.z*.137))
    const cp=crest(p),cq=crest(q)
    b.fade(x[0],x[1],y[1],y[0],cp,cq,p.tint,q.tint)
    b.fade(x[1],x[2],y[2],y[1],p.tint,q.tint)
    b.fade(x[2],x[3],y[3],y[2],p.tint,q.tint,cp,cq)
    if(end){
      const edge=end===p?x:y,k=s>0?0:n
      const mid=Math.round(k*.5+n*.25)
      b.fade(edge[0],edge[1],A(mid,outside-.1,1.1),A(n/2,outside-.1,1.1),end.tint,cladding)
      b.fade(edge[1],edge[2],A(k,outside-.1,.85),A(mid,outside-.1,1.1),end.tint,cladding)
      b.fade(edge[2],edge[3],V(s*outside,-1,.85),A(k,outside-.1,.85),end.tint,shadow)
    }
  }
  for(let i=0;i<n;i++){
    const roof=i>n*.18&&i<n*.82?cladding:shadow
    b.quad(arch(p,i,outside),arch(q,i,outside),arch(q,i+1,outside),arch(p,i+1,outside),roof)
    if(!end)continue
    b.quad(A(i,outside),A(i+1,outside),A(i+1,inside),A(i,inside),stone)
    b.quad(A(i,inside),A(i+1,inside),A(i+1,inside,2),A(i,inside,2),shade)
    b.quad(A(i,inside,2),A(i+1,inside,2),V(0,0,2),V(0,0,2),black)
  }
  for(const s of [-1,1]){
    const u=s*outside,r=s*inside
    b.quad(vertex(p,u,-1),vertex(p,u,2.6),vertex(q,u,2.6),vertex(q,u,-1),shadow)
    if(!end)continue
    b.quad(V(u,-1),V(u,2.6),V(r,2.6),V(r,-1),stone)
    b.quad(V(r,-1),V(r,2.6),V(r,2.6,2),V(r,-1,2),shade)
    b.quad(V(0,0,2),V(r,0,2),V(r,2.6,2),V(0,0,2),black)
  }
}
