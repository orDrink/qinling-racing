import * as T from 'three'
import {Batch,vc,vertex,col,cube} from './geometry.js'
import {at,offset,locate,widthAt,current,points,courses,clamp,mix,fork} from './track.js'
import {closure} from './markers.js'
import {cycleWidth} from './cycleways.js'
import {reserved} from './streets.js'
import {distanceFade} from './transition.js'
import {walkwayAnchors} from './accessPaths.js'
import {alignDecks,gradeDecks} from './viaductProfile.js'
import {flyoverPier} from './spans.js'
import data from './data/crossings.json'
import {westApproach,eastMerge,measure,joinRoundabout,bankPlanting,fairSlip} from './ringJunctions.js'
import {yangtai,northFork,plantYangtai} from './yangtai.js'
import {ringLinks} from './ringLinks.js'
import {ringExit} from './continuations.js'
import {masonry} from './masonry.js'
import {surveyStrip} from './pavement.js'

const asphalt=col(0x45484b),paint=col(0xf3eee1),ochre=col(0xeab456),stone=col(0xbfc2bd)
const shadow=col(0x868d91),iron=col(0x637480),soil=col(0x93836c),grass=col(0x637448)
const ease=t=>t*t*(3-2*t),limit=x=>clamp(x,0,1)
const cell=(x,z)=>Math.floor(x/24)+Math.floor(z/24)*4096
const dir=(x,z,y=0)=>new T.Vector3(x,y,z)
function sample(vertices,step){
  const curve=new T.CatmullRomCurve3(vertices)
  const length=curve.getLength(),n=Math.ceil(length/step),rows=[]
  for(let i=0;i<=n;i++){
    const {x,y,z}=curve.getPointAt(i/n),t=curve.getTangentAt(i/n),r=Math.hypot(t.x,t.z)
    rows.push({x,z,s:t.x/r,c:-t.z/r,y,bank:0,d:i*length/n})
  }
  return rows
}

// G242 is also the drivable Huangsha road. Use its 2 m stations on both
// sides of the scenery seam instead of joining independent sparse splines.
// The cosine window spreads the steering change over the approach, while
// the Y mouth still sits on the same cross-section at station 1380.
function yangtaiHighway(roads,near,id,w,mobile){
  const {points:road}=courses.find(c=>c.key==='lake')
  const step=mobile?6:4,seam=1224
  function position(m){
    const p=road[m/2]
    const blend=ease(limit(Math.min(m-1100,1380-m)/76))
    let x=p.x,z=p.z
    if(blend>0){
      for(let j=1;j<16;j++){
        const a=road[m/2-2*j],b=road[m/2+2*j]
        const weight=blend*(1+Math.cos(Math.PI*j/16))/32
        x+=weight*(a.x+b.x-2*p.x)
        z+=weight*(a.z+b.z-2*p.z)
      }
    }
    // The ground-fitted southern approach levels out at -49 m. Resume
    // the surveyed grade once it reaches that level, with a flat tangent.
    const y=mix(-49,p.y,ease(limit((m-seam-24)/68)))
    return {x:x+185,z:z-3771,y,bank:0}
  }
  for(const sign of [-1,1]){
    const line=[]
    for(let m=seam;m>=360&&m<=1820;m+=step*sign){
      const p=position(m),a=position(m-2),b=position(m+2)
      const n=sign*Math.hypot(b.x-a.x,b.z-a.z)
      p.c=(a.z-b.z)/n;p.s=(b.x-a.x)/n
      near(p)
      line.push(p)
    }
    roads.push({id,line:measure(line),w,under:true,ring:true,fixed:sign>0})
  }
}
// A ramp tapers into the outer edge of one deck or a toll approach.
// Match the interpolated level even on handhelds with coarser sampling.
function joinDecks(roads){
  for(const [id,k,start,link] of [
    [357430946,-1,true],[357430947,1,false],[357430957,-1,false],[357430958,1,true],
    [357430957,1,true,357430947],[357430958,-1,false,357430946],
    ['luhe-local',1,true,357430946]
  ]){
    const ramp=roads.find(r=>r.id===id),{line,w}=ramp
    ramp.toll=true
    const deck=roads.find(r=>r.id===(link??'288642968:'+(k>0?'east':'west')))
    const path=deck.line
    for(const p of line){
      const d=start?p.d:line.at(-1).d-p.d
      if(d>(link?124:168))continue
      let dist=Infinity,j,t
      for(let i=1;i<path.length;i++){
        const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z
        const f=limit(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz))
        const ds=(p.x-a.x-f*dx)**2+(p.z-a.z-f*dz)**2
        if(ds<dist){j=i;t=f;dist=ds}
      }
      const a=path[j-1],b=path[j],f=ease(limit(link?(d-23)/101:(d-38)/130))
      // Work in the deck frame. A direct interpolation to the measured
      // centreline can curl back through a lane on the outside of a bend.
      const x=mix(a.x,b.x,t),z=mix(a.z,b.z,t),y=mix(a.y,b.y,t)
      const c=mix(a.c,b.c,t),s=mix(a.s,b.s,t)
      const taper=w*ease(limit(d/(link?47:62)))
      const raw=k*((p.x-x)*c+(p.z-z)*s)-deck.w-taper
      const gap=(raw+Math.sqrt(raw*raw+3.4))*.5*f
      const sign=c*p.c+s*p.s<0?-1:1
      p.c=mix(sign*c,p.c,f);p.s=mix(sign*s,p.s,f)
      const n=Math.hypot(p.c,p.s)
      p.c/=n;p.s/=n
      p.x=x+k*(deck.w+gap)*c+k*sign*taper*p.c
      p.z=z+k*(deck.w+gap)*s+k*sign*taper*p.s
      p.y=mix(y,p.y,ease(limit((d-22)/(link?97:121))))
      p.taper=taper
      if(d<(link?67:92)){
        a.gate=b.gate=k
        p.lip=[x+k*deck.w*c,y,z+k*deck.w*s]
        p.gap=gap;p.inset=-k*sign
      }
    }
  }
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
  // Ease the first metres towards normal incidence, then recover the
  // surveyed skew. This keeps signs on the verge even at acute entries.
  for(let i=0;i<line.length-1&&line[i].d<21;i++){
    const r=line[i],t=ease(limit((r.d-3)/18))
    const a=place(edge+r.d*.89,r.d*skew*.085)
    r.x=mix(a.x,r.x,t);r.z=mix(a.z,r.z,t)
  }
  for(let i=0;i<line.length-1&&line[i].d<21;i++){
    const a=line[Math.max(0,i-1)],b=line[i+1],len=Math.hypot(b.x-a.x,b.z-a.z)
    line[i].c=(a.z-b.z)/len;line[i].s=(b.x-a.x)/len
  }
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
    if(id===1093721175)continue // Built from both aerial alignments below.
    if(id===1093721177||id===159520498)continue // Full surveyed connections in passSites.
    const m=Math.abs(signed),s=Math.sign(signed)
    if(key==='song'&&m>fork-70||reserved(m,s))continue
    const line=approach(m,s,controls,driving,ring)
    for(let i=0;i<line.length;i++){
      const p=line[i]
      near(p)
      if(p.d>23&&p.clearance<(ring?21:12)){line.length=i;break}
    }
    if(line.length<8)continue
    const a=at(m),reach=w/Math.max(.48,Math.abs(line[0].s*a.c-line[0].c*a.s))+2.3
    const mouth=2*Math.ceil((m+reach)/2)-m
    for(let i=Math.floor((m-mouth)/2);i<Math.ceil((m+mouth)/2);i++){
      const gate=i*2+(s>0)
      gates.add(gate);space.gates.add(gate)
      if(!ring||s===driving)(space.sideMouths??=new Set()).add(gate)
    }
    roads.push({id,line,w,m,s,mouth,ring,driving})
  }
  const decks=[]
  for(const [id,w,coords] of source.decks){
    if(id===463855379){
      for(const side of [-1,1]){
        const road=yangtai(side,driving,false,space,sample,coords)
        road.line.forEach(near)
        roads.push(road)
      }
      continue
    }
    if(id===1093721179){
      yangtaiHighway(roads,near,id,w,space.mobile)
      continue
    }
    const controls=coords.map(([x,z])=>dir(x,z))
    const line=sample(controls,ring?4:10)
    const road={id,line,w,under:ring,over:!ring}
    if(ring)line.forEach(near)
    else decks.push(road)
    roads.push(road)
  }
  let exitAxis
  if(ring){
    // Ground-level slips flank the flyover until the mainline descends.
    // Follow the active carriageway even when racing in reverse.
    const axis=exitAxis=ringExit(points.at(-1))
    for(const side of [-1,1]){
      const guide=side<0?[dir(2986,1410,-77),dir(2998,1429,-77)]:[dir(2940,1449,-77),dir(2957,1458,-77)]
      const rows=eastMerge(side,axis,driving)
      const line=measure([...sample([...guide,dir(rows[0].x,rows[0].z,rows[0].y)],4).slice(0,-1),...rows])
      roads.push({id:side<0?756753546:756753547,line,w:3.45,ring,fixed:true,merge:true,side:-side})
    }
  }
  if(ring)for(const [id,w,coords,over=false] of ringLinks){
    if(id===756753541||id===756753545){
      const {rows,side}=westApproach(id,driving,gates,space)
      const a=rows.at(-1),tail=coords.map(([x,z,y])=>dir(x,z,y))
      if(side<0)tail.reverse()
      const line=fairSlip(measure([...rows,...sample([dir(a.x,a.z,a.y),...tail],3).slice(1)]))
      roads.push({id,line,w,ring,fixed:true,merge:true,side:-side})
      continue
    }
    const line=sample(coords.map(([x,z,y])=>dir(x,z,y)),space.mobile?6:4)
    if(over){
      // Separate the two G40 decks with a median. Use the same vertical
      // curve for both sides, including the ramps into the valley.
      for(let j=0;j<12;j++){
        const old=line.map(p=>p.y)
        for(let i=1;i<line.length-1;i++)line[i].y=(old[i-1]+2*old[i]+old[i+1])*.25
      }
      for(const side of [-1,1]){
        const deck=line.map(p=>{
          const [x,y,z]=offset(p,side*(w+.64)/2)
          return {...p,x,y,z}
        })
        deck.forEach(near)
        roads.push({id:id+(side>0?':east':':west'),line:deck,w:(w-.64)/2,ring,fixed:true,over})
      }
      continue
    }
    line.forEach(near)
    roads.push({id,line,w,ring,fixed:true,over})
  }
  // The same G312 centreline and two ramps, viewed from below on
  // Huangsha. Translate between the route origins without changing
  // the active track, physics or timing stations.
  if(key==='lake'||key==='song'){
    const route=courses.find(c=>c.key==='ring')
    function project(p){p.x-=185;p.z+=3771;near(p);return p}
    for(const side of [-1,1]){
      const ramp=yangtai(side,1,true,space,sample,data.ring.decks.find(([id])=>id===463855379)[2])
      for(const p of ramp.line){
        if(p.join)for(const v of p.join){v[0]-=185;v[2]+=3771}
        if(p.paintCorners)for(const v of p.paintCorners.flat()){v[0]-=185;v[2]+=3771}
        project(p)
      }
      ramp.under=true
      roads.push(ramp)
      const line=[],u=side>0?0:-8.75,w=side>0?route.halfWidth:3.93
      for(let m=1580;m<=3030;m+=Math.abs(m-2500)>135?(space.mobile?6:4):2){
        const p=route.points[m/2],[x,y,z]=offset(p,u)
        const q=project({x,y,z,s:p.s,c:p.c,bank:p.bank})
        if(Math.abs(m-ramp.station)<ramp.radius)q.gate=side
        line.push(q)
      }
      measure(line)
      // Ease the outer spans into the other survey's terrain. Keep
      // the ramp mouths fixed, including their surveyed deck levels.
      for(const k of [-1,1]){
        let middle=k<0?0:line.length-1
        while(!line[middle].gate)middle-=k
        const r=line[middle],t=line[middle-k]
        let grade=(r.y-t.y)/Math.abs(r.d-t.d)
        for(let i=middle+k;line[i];i+=k){
          const p=line[i],a=line[i-k],d=Math.abs(a.d-p.d)
          const target=clamp((p.y-a.y)/d,-.037,.037)
          grade=clamp(target,grade-.0036,grade+.0036)
          p.y=a.y+grade*d
        }
      }
      roads.push({id:'G312:'+side,line,w,over:true,fixed:true,projected:true})
    }
    northFork(roads,project,near,space,sample)
  }
  if(ring){
    northFork(roads,null,near,space,sample)
    joinDecks(roads)
    joinRoundabout(roads)
    for(const r of roads)if(r.fixed)r.line.forEach(near)
  }
  for(let i=0;i<decks.length;i+=2){
    alignDecks(decks[i],decks[i+1])
    decks[i].line.forEach(near);decks[i+1].line.forEach(near)
  }
  const index=new Map(),refine=new Set()
  for(const road of roads){
    const {line,w,over}=road
    for(const p of line){
      // The mature conifers on the loop slopes can overhang both lanes.
      // Leave room for the crown and cover gaps between 6 m mobile samples.
      if(!over){
        if(road.fixed)space.clear(p,0,w*2+(road.toll||road.twoWay?24:14),9)
        else space.clear(p,0,w*2+3,5)
      }
      const k=cell(p.x,p.z)
      if(!over||road.fixed)for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)refine.add(k+i+j*4096)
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
        if((!road.over||road.fixed)&&(p.x-x)**2+(p.z-z)**2<reach*reach)return true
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
  // Footpaths can terminate on the near kerb, but must not take a
  // shortcut to a closer anchor across the fork or an adjacent slip.
  space.onSideLane=({x,z})=>{
    const k=cell(x,z)
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const rows=index.get(k+i+j*4096)
      if(rows)for(const [q,w,road] of rows){
        if(road.over)continue
        const dx=x-q.x,dz=z-q.z
        if(Math.abs(dx*q.s-dz*q.c)<3.2&&Math.abs(dx*q.c+dz*q.s)<(q.flare??q.taper??w)+.08)return true
      }
    }
    return false
  }
  space.gradeRoads=(ground,cut)=>{
    for(let i=0;i<decks.length;i+=2)gradeDecks(decks[i],decks[i+1],ground)
    if(ring){
      // Keep the low roundabout entirely below the bridge. A single
      // terrace here avoids a bowl cut into the middle of the island.
      cut({x:2927,z:1387,c:1,s:0},44,44,-77.58,10,.4,.35)
    }
    // Blend the upper slope once, before the narrow individual benches.
    // Filling each arm out to its full influence radius made a hard wall
    // against the lower loop and a mound inside the upper fork.
    for(const road of roads)if(road.twoWay||road.through||road.merge||road.toll){
      const stride=road.toll?5:4
      for(let i=0;i<road.line.length;i+=stride){
        const p=road.line[i],east=road.merge||road.toll
        cut(p,road.w+2.2,9,p.y-.59,east?74:83,Infinity,east?.31:.32)
      }
    }
    for(const road of roads){
      const {line,w,over,under,m,s}=road
      if(over){
        for(const p of line){
          const end=Math.min(p.d,line.at(-1).d-p.d)
          if(road.projected&&end<2)cut(p,w+1,4,p.y+.44,11,0)
          if(road.fixed&&end>83)cut(p,w+2,5,p.y-3.1,25,Infinity,.59)
          if(p.y>(ground(p.x,p.z)??0)-11)space.clear(p,0,w*2+8,21)
        }
        continue
      }
      const link=m?at(m):null
      if(road.fixed){
        for(const p of line){
          if(p.clearance>18||road.round||road.twoWay||road.through){
            cut(p,w+2.4,4,p.y-.64,p.x>2900?43:16,Infinity,.5)
            // Limit fill to the paved bench. Broad flat fills create a
            // wall where the elevated motorway crosses the ramp below.
            if(!road.twoWay||p.clearance>16)cut(p,w+2,4,p.y-.64,10,road.round?.46:1.3)
          }
          else cut(p,w+2,4,p.y-.57,3,Infinity)
        }
        continue
      }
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
      if(road.id===1093721179){
        for(const p of line){
          p.y=mix(-49,p.y,ease(limit(p.d/130)))
          p.y=mix(-72.6,p.y,ease(limit((line.at(-1).d-p.d)/98)))
        }
        line.at(-1).connected=true
      }
      // A link can join sections with unequal sample spacing. Anchor the
      // mouth and apply the grade limit to the final profile in metres.
      if(ring){
        for(let i=1;i<line.length;i++){
          const a=line[i],b=line[i-1],h=.078*(a.d-b.d)
          relax(a,b,h)
        }
      }
      for(const p of line)if(!m||p.d>4){
        const fill=p.clearance>33&&!space.nearRiver(p,w+6,7)&&(!ring||Math.abs(p.x+2256+(p.z+1659)*.36)>64)
        cut(p,w+2.9,4,p.y-.84,fill?13:5,fill?.52:Infinity)
      }
    }
    // Backfill the centre embankment after cutting the two slips. Keep
    // the fill inside their diverging shoulders.
    if(exitAxis)for(let i=0;i<=61;i++){
      const p=exitAxis[i],a=exitAxis[i-1]??p,b=exitAxis[i+1]
      const dx=b.x-a.x,dz=b.z-a.z,n=Math.hypot(dx,dz),r=4.265*driving/n
      cut({...p,x:p.x+dz*r,z:p.z-dx*r,c:-dz/n,s:dx/n},10.1,i?4:7,p.y-.72,5.5,.74)
    }
    // Where curved approaches overlap, a later fill must never lift the
    // inner verge through the other lane.
    for(const {line,w,m,over} of roads)if(!over)for(const p of line)
      if(!m||p.d>4)cut(p,(p.flare??w)+3,4,p.y-.53,3,Infinity)
    for(const {line,w,under,id} of roads)if((under||id===1093721179)&&line[0].taper==null)
      walkwayAnchors(space,line.filter(p=>!p.openBefore&&p.flare==null),w+.49,.12)
  }
  space.buildRoads=(scene,ground)=>{
    if(ring||key==='lake'||key==='song')plantYangtai(space,ground,ring)
    const pavements=[new Batch(),new Batch(),new Batch()]
    const mats=[distanceFade(vc(),space.lite?105:155,space.lite?160:225),distanceFade(vc(),space.lite?260:ring?665:450,space.lite?390:ring?835:630)]
    if(ring){
      space.bankPlanting=()=>{bankPlanting(space,ground,exitAxis);space.bankPlanting=null}
      tollPlaza(scene,roads,space)
    }
    for(const road of roads){
      const {line,over}=road
      if(!over&&ring&&!road.twoWay&&!road.toll){
        space.canopy??=[]
        for(let i=6;i<line.length-2;i+=5){
          const p=line[i]
          for(const k of [-1,1]){
            const [x,,z]=offset(p,k*(road.w+(road.fixed?8.5:3.5))),y=ground(x,z)
            if(y!=null&&!space.occupied(x,z)&&p.clearance>22)space.canopy.push([x,y,z])
          }
        }
      }
      if(!over){
        const j=road.fixed||ring&&road.under?1:0
        const mesh=draw(scene,ground,road,mats[j],space.lite,!space.mobile&&space.models>=1,pavements[j])
        masonry(scene,mesh,space,null,false,true)
      }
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
        // Schedule piers before splitting the deck into visibility cells.
        // Test the shaft, not a 38 m-wide exclusion centred on the highway.
        let station=line[0].d+12
        for(const p of line){
          if(p.d<station||p.drop<=2.5||p.covered||p.clearance<(ring?16:8.5))continue
          if(ring&&road.fixed&&spaceOnRamp(p))continue
          if(space.roadConflict(p,3.4,3.4,true))continue
          p.support=true;station=p.d+26
        }
        // The two adjacent Yangtai decks share an approach. Group
        // those short samples into larger cells to cap draw calls.
        const span=road.projected?158:46
        for(let i=0;i<line.length-1;i+=span){
          const segment={...road,line:line.slice(i,i+span+1)}
          const shell=draw(scene,ground,segment,mats[1],space.lite,!space.mobile&&space.models>=1,pavements[2])
          masonry(scene,shell,space,null,false,true)
        }
      }
    }
    for(const [i,b] of pavements.entries()){
      if(!b.pos.length)continue
      const deck=i?distanceFade(vc(),space.lite?260:ring?665:450,space.lite?390:ring?835:630):
        distanceFade(vc(),space.lite?105:155,space.lite?160:225)
      deck.userData.outdoor=true
      const mesh=b.draw(scene,deck)
      mesh.geometry.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2))
      mesh.name='Branch pavement'
      ;(space.linkDecks??=[]).push({deck,paved:true,village:i!==2&&key==='xiane'})
    }
  }
}

// A single canopy bridges the paired approaches and two toll islands.
function tollPlaza(scene,roads,space){
  const b=new Batch(),teal=col(0x246058),glass=col(0x314752)
  const plaza=[357430947,357430946].map(id=>{
    const a=roads.find(r=>r.id===id).line,i=a.findIndex((q,j)=>j&&q.x>3400&&(q.z-1220)*(a[j-1].z-1220)<=0)
    return mix(a[i-1].x,a[i].x,(1220-a[i-1].z)/(a[i].z-a[i-1].z))
  })
  const p={x:(plaza[0]+plaza[1])/2,y:-69,z:1220,c:.99123,s:-.13216,bank:0}
  const box=(u,h,w,H,d,color,l=0)=>cube(b,p,u,h,w,H,d,color,l)
  box(0,6.01,28.45,.84,11.45,teal)
  box(0,6.12,28.55,.15,11.55,paint)
  box(0,6.86,27.4,.21,10.6,iron)
  box(0,-1.6,1.35,7.67,1.35,stone)
  box(0,.24,1.55,.52,1.55,iron)
  box(0,5.46,2.42,.55,1.92,stone)
  box(0,6.68,28.68,.16,11.78,paint)
  for(const k of [-1,1]){
    box(0,5.91,28.54,.11,.22,iron,k*5.69)
    for(let j=-3;j<=3;j++)box(j*4,5.73,.27,.29,5.4,stone,k*2.75)
  }
  if(!space.mobile)for(let j=-22;j<=22;j++)box(j*.59,7.07,.061,.062,10.55,stone)
  for(const x of plaza){
    const u=(x-p.x)*p.c
    box(u,-.34,1.22,.57,18,stone)
    for(const k of [-1,1]){
      box(u,.25,.86,.49,1.25,ochre,k*8.1)
      box(u,.37,.9,.13,1.28,iron,k*8.1)
      for(const side of [-1,1]){
        box(u+side*.78,.13,.36,1.03,.41,teal,k*5.75)
        box(u+side*.77,1.13,.13,2.41,.13,paint,k*5.75)
        for(let j=0;j<3;j++)box(u+side*.77,1.27+j*.7,.15,.34,.15,col(0xce4637),k*5.75)
      }
    }
    box(u,.23,.99,1.04,2.95,teal)
    box(u,1.27,.96,1.38,2.92,glass)
    box(u,2.65,1.26,.18,3.23,paint)
    box(u,1.15,1.15,.12,3.05,paint)
    for(const z of [-1.42,0,1.42])box(u,1.27,1.03,1.38,.065,stone,z)
    for(const k of [-1,1]){
      box(u,.23,.48,5.82,.5,stone,k*3.4)
      for(let j=0;j<4;j++)box(u,.23+.34*j,.64,.34,.6,j%2?ochre:iron,k*3.4)
      for(const dir of [-1,1]){
        box(u+k*2.5,5.46,1.6,.58,.36,glass,dir*5.6)
        box(u+k*2.5,5.63,.51,.25,.46,col(0x78e991),dir*5.6)
      }
    }
  }
  const mat=distanceFade(vc(),space.lite?260:520,space.lite?390:680)
  masonry(scene,b.draw(scene,mat,true),space,p).name='Shangluo east toll plaza'
}

// A flared side road uses the lane edge as its first cross-section.
// The crossing lies before the barrier, with a pair of dropped kerbs.
function sideWalk(b,road,lite,V,line,nSeg){
  const {w}=road,r=line[3*nSeg],first=line[nSeg],wide=w>=2.6
  const blue=col(0x17588d),black=col(0x283026),slab=col(0xb8b4a7)
  const n=Math.max(3,Math.floor((2*w-.3)/.84))
  if(wide)for(let j=0;j<n;j++){
    const x=(j-(n-1)*.5)*.84
    for(let i=-1;i<1;i++){
      const v=(a,d)=>V(line[nSeg+d],x+a,.032)
      b.quad(v(-.205,i),v(.205,i),v(.205,i+1),v(-.205,i+1),paint)
    }
  }
  for(const k of [-1,1]){
    for(let i=1;i<=Math.min(line.length-1,(lite?3:5)*nSeg);i++){
      const a=line[i-1],q=line[i]
      const P=(p,u,h)=>V(p,k*(p.width+u),h)
      const ramp=p=>.021+.113*ease(limit((Math.abs(p.d-first.d)-1)/1.8))
      const span=(u,v,h,H,t)=>{
        const point=(p,d,y)=>P(p,d,ramp(p)+y)
        b.quad(point(a,u,h),point(q,u,h),point(q,v,H),point(a,v,H),t)
      }
      const end=wide?1.58:.77
      span(0,0,-.24,0,shadow);span(0,.17,0,0,stone)
      span(.17,end,-.008,-.008,i%2?slab:stone)
      span(end,end,0,-1.2,shadow)
      if(wide&&!lite)span(.46,.68,.004,.004,ochre)
    }
  }
  // Place the sign towards vehicles facing out of the bend.
  const u=-(r.width+.49)
  cube(b,r,u,-.38,.078,3.14,.078,iron)
  cube(b,r,u,2.05,.92,.92,.08,paint)
  for(const k of [-1,1]){
    cube(b,r,u,2.09,.84,.84,.035,wide?blue:black,k*.05)
    const v=(x,h)=>vertex(r,u+x,2.18+h,k*.075)
    if(wide){
      b.quad(v(-.36,0),v(.36,0),v(0,.66),v(0,.66),paint)
      for(let i=-1;i<=1;i++)cube(b,r,u+.184*i,2.135,.124,.033,.025,paint,k*.084)
      cube(b,r,u,2.35,.07,.21,.022,black,k*.086)
      cube(b,r,u,2.58,.087,.089,.022,black,k*.086)
    }else{
      cube(b,r,u,2.22,.09,.51,.031,paint,k*.084)
      cube(b,r,u,2.68,.59,.1,.031,paint,k*.084)
    }
  }
}

function draw(scene,ground,road,mat,lite,fitted=false,deck=null){
  const {w,over,under,m,s,ring,driving}=road
  const nSeg=lite?2:3,line=m?[]:road.line
  // The swept fillets and the crosswalk share these intermediate rows.
  if(m)for(let i=0;i<road.line.length;i++){
    const a=road.line[i],q=road.line[i+1]
    line.push(a)
    if(i>=5||!q)continue
    for(let j=1;j<nSeg;j++){
      const r={...a}
      for(const k of ['x','z','y','s','c','d'])r[k]=mix(a[k],q[k],j/nSeg)
      const f=Math.hypot(r.c,r.s);r.c/=f;r.s/=f
      line.push(r)
    }
  }
  const b=new Batch(),main=m?at(m):null,edge=!m?0:ring&&s!==driving?12.68:widthAt(m)
  const length=line.at(-1).d
  const far=ring&&s!==driving
  const lip=m?surveyStrip(m-road.mouth,m+road.mouth):null
  const crossing=m?cycleWidth(m,current.key):0
  const V=(r,u,y=0)=>{
    if(r.join){
      const j=clamp((u/r.width+1)*(r.join.length-1)/2,0,r.join.length-1)
      const i=Math.min(r.join.length-2,Math.floor(j))
      return r.join[i].map((a,k)=>mix(a,r.join[i+1][k],j-i)+(k===1?y:0))
    }
    if(r.curb){
      const a=offset(r,u,y),f=(u/r.width)**2
      a[0]-=f*r.bowX;a[2]-=f*r.bowZ
      return a
    }
    if(m&&r.d<8){
      const t=1-ease(r.d/8)
      const across=s*(r.s*main.c-r.c*main.s)
      const d=m-u*s+r.d*(r.s*main.s+r.c*main.c)
      const a=at(d),e=ring&&s!==driving?edge:widthAt(d)
      if(!r.d&&Math.abs(u)<=road.mouth+.0001){
        // Interpolate *the tessellated deck edge*, including bank. A
        // fresh spline sample here can leave daylight on tight bends.
        let i=1
        while(i<lip.length-1&&lip[i].m<d)i++
        const A=lip[i-1],B=lip[i],t=(d-A.m)/(B.m-A.m)
        const end=v=>offset(v,s*((far?edge:v.width)+crossing),y)
        const b=end(B)
        return end(A).map((x,j)=>mix(x,b[j],t))
      }
      const [x,h,z]=offset(a,s*(e+crossing))
      const v=offset(r,u,y)
      return [mix(v[0],x+s*r.d*across*a.c,t),mix(v[1],h+y,t),mix(v[2],z+s*r.d*across*a.s,t)]
    }
    return offset(r,u,y)
  }
  let post=-1,pier=line[0].d+13
  for(const p of line){
    const tip=Math.min(p.d,length-p.d)
    const flare=!m?0:((road.mouth??w+2.8)-w)*(1-Math.sqrt(Math.max(0,1-(1-limit(p.d/8))**2)))
    p.width=p.flare??p.taper??(w+flare)
    p.ends=over||road.fixed||road.id===1093721179?0:ease(limit(1-(!m&&road.id!==1093721179?tip:length-p.d)/25))
    const pavement=p.width+2.55
    if(over)continue
    p.drop=p.y-(ground(p.x,p.z)??p.y)
    if(road.round||road.rotary)p.outer=[]
    p.verge=[-1,1].map(k=>{
      if(p.outer){
        const edge=p.curb?.[k===1?1:0]
        const [x,,z]=edge?[edge.x+edge.nx*2.55,0,edge.z+edge.nz*2.55]:offset(p,k*pavement)
        const tint=grass.clone(),h=(ground(x,z,tint)??p.y)-.1
        p.outer.push({point:[x,h,z],tint})
        return h
      }
      const [x,,z]=offset(p,k*pavement)
      return (ground(x,z)??p.y)-.1
    })
  }
  for(let i=1;i<line.length;i++){
    const p=line[i-1],q=line[i]
    const R=(r,x,y)=>V(r,r.taper==null&&r.flare==null?x:x*r.width/w,y)
    const ribbon=(u,v,h,H,c)=>b.quad(R(p,u,h),R(q,u,h),R(q,v,H),R(p,v,H),c)
    const A=p.width,B=q.width
    const a=deck?col(0xe5e7ee):asphalt.clone().lerp(soil,p.ends)
    const c=deck?col(0xe5e7ee):asphalt.clone().lerp(soil,q.ends)
    if(deck){a.lerp(col(0xf0d4a4),p.ends);c.lerp(col(0xf0d4a4),q.ends)}
    // The first row contains every bend subdivision of the main road.
    const join=p.join||q.join
    const stations=join?join.map((_,i)=>2*i/(join.length-1)-1):p.curb&&q.curb?[-1,-.5,0,.5,1]:m&&p.d<8?lip.map(r=>s*(m-r.m)/road.mouth):[-1,1]
    if(stations[0]>0)stations.reverse()
    const slices=stations.length-1
    for(let j=0;j<slices;j++){
      const u=stations[j],v=stations[j+1]
      ;(deck||b).fade(V(p,u*A),V(p,v*A),V(q,v*B),V(q,u*B),a,c)
      if(deck)deck.uv.push(.5+.5*u,p.d/10,.5+.5*v,p.d/10,.5+.5*v,q.d/10,.5+.5*u,q.d/10)
    }
    if(road.yangtai){
      const low=road.twoWay?8:42,high=road.twoWay?12:10
      if(p.d>low&&q.d<length-high&&i%3!==0)ribbon(-.058,.058,.026,.026,ochre)
      if(!road.twoWay&&q.d<42){
        const t=r=>Math.max(0,1-r.d/41)
        const pt=(r,k,d)=>V(r,k*(.84*t(r)+d),.032)
        for(const k of [-1,1]){
          b.quad(pt(p,k,.01),pt(q,k,.01),pt(q,k,.14),pt(p,k,.14),ochre)
          if(i%2===0&&p.d<27){
            const stripe=(u,v)=>{
              const a=v?V(p,0,.032):pt(p,k,0),c=v?V(q,0,.032):pt(q,k,0)
              return a.map((x,j)=>mix(x,c[j],u))
            }
            b.quad(stripe(.1,0),stripe(.47,1),stripe(.63,1),stripe(.26,0),paint)
          }
        }
      }
      // Continue the flyover parapet around each bell mouth. The wing
      // wall narrows down into a low kerb where the hillside takes over.
      if(road.twoWay&&p.d<19)for(const k of [-1,1]){
        const wall=(r,u,h)=>{
          const lift=1-ease(limit((r.d-8)/11))
          const v=V(r,k*r.width,lift*h)
          return [v[0]+k*u*r.c,v[1],v[2]+k*u*r.s]
        }
        const band=(a,x,c,y,color)=>b.quad(wall(p,a,x),wall(q,a,x),wall(q,c,y),wall(p,c,y),color)
        band(0,-.14,0,.69,stone)
        band(.29,.69,.29,-2.65,shadow)
        band(0,.69,.29,.69,paint)
        band(0,.69,0,.93,iron)
        band(0,.93,.07,.93,stone)
        if(i%3===0)b.quad(wall(p,0,.69),wall(p,.26,.69),wall(p,.26,.93),wall(p,0,.93),iron)
      }
    }
    const paintLine=A>w*.87&&p.ends<.04&&(under||over||p.d>9)&&(!road.fixed||over||q.d<length-8)
    if(road.toll&&p.x>3390&&Math.abs(p.z-1220)<74){
      // Four toll lanes, striped island noses and short stop bars. Paint
      // runs on the actual curved deck rather than a second flat overlay.
      const dist=r=>Math.abs(r.z-1220),nose=r=>.82*limit((37-dist(r))/27)
      for(const k of [-1,1]){
        const stripe=(r,d)=>V(r,k*(nose(r)+d),.044)
        b.quad(stripe(p,0),stripe(q,0),stripe(q,.14),stripe(p,.14),paint)
        if(dist(p)<34&&dist(p)>10&&i%2)
          b.quad(stripe(p,0),V(p,0,.047),V(q,0,.047),stripe(q,0),ochre)
        if(dist(p)>44&&dist(q)<=44){
          const v=(x,z)=>vertex(p,k*2.54+x,.053,z)
          b.quad(v(-.16,-3.2),v(.16,-3.2),v(.16,.68),v(-.16,.68),paint)
          b.quad(v(-.74,.55),v(.74,.55),v(0,3.14),v(0,3.14),paint)
        }
        if(dist(p)>10&&dist(q)<=10){
          const v=(x,z)=>vertex(p,k*2.7+x,.055,z)
          b.quad(v(-1.48,-.18),v(1.48,-.18),v(1.48,.18),v(-1.48,.18),paint)
        }
      }
    }
    if(road.oneWay){
      const start=!!line[0].join
      const near=start?p.d:length-q.d,far=start?q.d:length-p.d
      const arrow=26,flow=road.flow
      if(near<arrow&&far>=arrow){
        // Curbed cross-sections fan across the turn. Base the arrow on
        // the path tangent instead of the skewed section normal.
        const a=start?q:p,dx=q.x-p.x,dz=q.z-p.z,n=Math.hypot(dx,dz)
        const r={...a,c:-dz/n,s:dx/n},v=(x,z)=>vertex(r,x,.038,z*flow)
        b.quad(v(-.19,-3.7),v(.19,-3.7),v(.19,1.1),v(-.19,1.1),paint)
        b.quad(v(-.91,.45),v(.91,.45),v(0,3.65),v(0,3.65),paint)
      }
      if(start===(flow<0)&&near<6&&far>=6){
        const r=start?q:p
        for(let j=-3;j<=3;j++){
          const v=(x,z)=>vertex(r,j*.82+x,.038,z*flow)
          b.quad(v(-.28,0),v(.28,0),v(0,-.86),v(0,-.86),paint)
        }
      }
    }
    if(road.divided){
      // Planted central reservation along the two-lane urban feeder.
      // Round off the nose before the circulating carriageway.
      if(p.d>4){
        const width=r=>.17+.95*ease(limit((r.d-3)/10))
        const band=(k,d,h,D,H,c)=>{
          const at=(r,u,t)=>V(r,k*(width(r)+u),t)
          b.quad(at(p,d,h),at(q,d,h),at(q,D,H),at(p,D,H),c)
        }
        for(const k of [-1,1]){
          band(k,.23,.03,.38,.03,ochre)
          band(k,0,.02,0,.18,shadow)
          band(k,0,.18,-.15,.18,stone)
          if(i%2)ribbon(k*4.71,k*4.85,.027,.027,paint)
        }
        b.quad(V(p,-width(p)+.15,.177),V(p,width(p)-.15,.177),V(q,width(q)-.15,.177),V(q,-width(q)+.15,.177),grass)
      }
    }else if(paintLine&&!road.yangtai&&!road.oneWay&&(!road.toll||w>4)&&w>3&&i%2)ribbon(-.064,.064,.026,.026,over||road.round||road.toll?paint:ochre)
    for(const k of [-1,1]){
      const u=k*w
      const open=p.gate===k||q.gate===k||q.openBefore===k
      if(p.lip&&q.lip&&k===(p.inset??road.side)){
        // The widening nose is part of the road mesh, not a dirt strip.
        const wedge=(r,t,h)=>{
          const edge=V(r,k*r.width)
          return edge.map((v,j)=>mix(r.lip[j],v,t)+(j===1?h:0))
        }
        if(q.gap>0){
          const band=(a,c,d,e,h,t)=>b.quad(wedge(p,a,h),wedge(q,c,h),wedge(q,d,h),wedge(p,e,h),t)
          if(deck){
            deck.quad(wedge(p,0,0),wedge(q,0,0),wedge(q,1,0),wedge(p,1,0),col(0xe5e7ee))
            deck.uv.push(0,p.d/10,0,q.d/10,q.gap/7,q.d/10,p.gap/7,p.d/10)
          }else band(0,0,1,1,0,asphalt)
          if(q.gap>.14){
            // The inner line follows the ramp at constant paint width,
            // even where the striped gore opens out to eight metres.
            const edge=(r,d)=>V(r,k*(r.width-d),.02)
            b.quad(edge(p,.07),edge(q,.07),edge(q,.21),edge(p,.21),paint)
            if(p.gap>(road.toll?.22:.54))band(.02,.78,.98,.22,.027,paint)
          }
        }
        continue
      }
      if(m&&!open&&p.ends<.04){
        // Turn the edge stripe round the bell mouth, meeting the last
        // white ribbon on the race road without a bar across the lane.
        const point=(r,side)=>{
          const inset=current.key==='xiane'?.255:.14
          const d=inset+side*.066
          if(crossing||r.d||far)return V(r,k*(r.width-d),.018)
          const t=m-s*k*r.width
          return offset(at(t),s*(widthAt(t)-d),.018)
        }
        b.quad(point(p,-1),point(q,-1),point(q,1),point(p,1),paint)
      }else if((road.rotary||road.round)&&!open&& (p.curb||q.curb||road.round)){
        // Surface normals at a concave kerb differ from the road frame.
        // Offset the line and kerb along the actual curve normal so they
        // meet the circular carriageway without a gap or abrupt cut.
        const edge=(r,d,h)=>{
          const c=r.curb?.[k>0?1:0]
          if(!c)return V(r,k*(r.width+d),h)
          const s=d<0?1:r.kerb
          return [c.x+d*s*c.nx,r.y+h*s,c.z+d*s*c.nz]
        }
        const band=(d,h,D,H,color)=>b.quad(edge(p,d,h),edge(q,d,h),edge(q,D,H),edge(p,D,H),color)
        band(-.07,.024,-.21,.024,paint)
        band(0,.125,0,-.29,shadow)
        const nose=k===-1&&(road.id===357430946?length-p.d<16:road.id===357430947&&p.d<16)
        band(0,.125,.56,.125,nose?(i%2?ochre:iron):stone)
        band(.56,.125,.56,-.43,shadow)
      }else if((road.rotary||road.twoWay||road.through||road.merge||road.toll||road.id===1093721179)&&!open){
        const point=(r,d)=>r.paintCorners?.[k===1?1:0][d<.14?0:1]??V(r,k*(r.width-Math.min(r.width,d)),.024)
        b.quad(point(p,.07),point(q,.07),point(q,.21),point(p,.21),paint)
      }else if(paintLine&&!open)ribbon(u-k*.39,u-k*.28,.022,.022,paint)
      if(!over&&open)continue
      if(over){
        ribbon(u,u,open?0:.85,-.42,stone)
        ribbon(u+k*.03,u+k*.03,-.16,-.32,paint)
        ribbon(u-k*.58,u-k*.67,-1.01,-1.12,iron)
        if(!open&&i%2===1)cube(b,p,u-k*.07,.83,.13,.31,.14,iron)
        ribbon(u,u-k*1.1,-.42,-1.54,shadow)
        ribbon(u-k*1.1,u-k*1.1,-1.54,-1.93,stone)
        if(open)continue
        ribbon(u,u-k*.34,.85,.85,paint)
        ribbon(u,u,1,1.13,iron)
      }else{
        const h=k>0?1:0
        const foot=r=>{
          if(r.innerToe&&k===road.side)return r.innerToe(ground)
          if(r.outer)return r.outer[h].point
          if(road.yangtai&&r.join&&(road.twoWay?r.d>0&&k===-road.side:r.d===0))
            return offset(r,k*(r.width+2.55),r.verge[h]-r.y)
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
          if(p.taper!=null||p.flare!=null){ribbon(u,u,0,-.62,shadow);continue}
          ribbon(u,u,.42,-.62,shadow)
          ribbon(u,u-k*.22,.42,.42,stone)
        }else if(!m||i>(lite?3:5)*nSeg){
          const a=V(p,k*A),c=V(q,k*B),d=foot(q),e=foot(p)
          if(crossing){
            // Close the exposed toe at the end of a raised footpath.
            // Match the colour of the ground instead of a solid wedge.
            const soilP=soil.clone(),soilQ=soil.clone()
            ground(e[0],e[2],soilP);ground(d[0],d[2],soilQ)
            const mid=(p,q)=>[mix(p[0],q[0],.43),mix(p[1],q[1],.29),mix(p[2],q[2],.43)]
            const l=mid(a,e),r=mid(c,d)
            b.fade(a,c,r,l,soil,grass)
            b.fade(l,r,d,e,grass,soilQ,grass,soilP)
            if(i===(lite?3:5)*nSeg+1){
              const out=V(p,k*(A+(w>=2.6?1.58:.77)),.128)
              const down=[out[0],Math.min(e[1]-.2,out[1]-1.28),out[2]]
              b.fade(a,out,down,e,stone,shadow)
              b.quad(a,e,l,l,grass)
            }
          }else if(p.outer)b.fade(a,c,d,e,grass,q.outer[h].tint,grass,p.outer[h].tint)
          else b.fade(a,c,d,e,grass,soil)
        }
        if(under&&!road.fixed&&paintLine){
          ribbon(u,u+k*.84,.12,.12,stone)
          ribbon(u,u,.12,-.13,shadow)
          ribbon(u+k*.84,u+k*.84,.12,-.36,shadow)
        }
      }
    }
    if(over){
      if(p.covered||q.covered)gallery(b,p,q,w,lite,ground)
      ribbon(1.1-w,w-1.1,-1.93,-1.93,shadow)
      if(p.support){
        const h=p.y-(ground(p.x,p.z)??p.y)
        if(h>2.5&&fitted)flyoverPier(b,p,-h-2,-1.93,2*w-2.3,2.35,2.38)
        else if(h>2.5){
          cube(b,p,0,-h-2,2.35,h-.15,2.38,stone)
          cube(b,p,0,-3.1,2*w-2.3,1.22,2.9,shadow)
        }
        cube(b,p,0,-1.967,2*w-.64,.13,.31,shadow)
      }
    }else if(Math.max(p.drop,q.drop)>3.9){
      ribbon(-w,w,-.62,-.62,shadow)
      if(A>1&&p.d>pier&&p.drop>1.7&&p.clearance>(ring?16:current.halfWidth+3)){
        if(fitted&&p.drop>3.6)flyoverPier(b,p,-p.drop-1,-.62,A*1.72,1.15,1.29)
        else cube(b,p,0,-p.drop-1,1.1,p.drop+.43,1.3,stone)
        cube(b,p,0,-.96,A*1.69,.35,1.45,stone)
        pier=p.d+14
      }
    }else if(!lite&&!road.twoWay&&!p.gate&&!q.openBefore&&p.flare==null&&p.taper==null&&p.d>post&&paintLine&&w>3&&(!road.fixed||p.clearance>26&&(!road.merge||q.d<length-140))){
      cube(b,p,w+.33,-.68,.12,6.5,.12,iron)
      cube(b,p,w-.42,5.76,1.62,.1,.12,iron)
      cube(b,p,w-1,5.63,.68,.13,.32,paint)
      post=p.d+32
    }
  }
  // End a raised spur on a solid abutment. The foot follows the local
  // terrain, including the cross slope at the two corners.
  if(!over&&road.id!==756753535){
    for(const end of m?[line.at(-1)]:[line[0],line.at(-1)]){
      if(end.taper===0||end.join||end.connected)continue
      const k=end===line[0]?-1:1
      const a=offset(end,-w),c=offset(end,w)
      const foot=u=>{
        const [x,,z]=vertex(end,u,-.04,k*.26)
        return [x,Math.min(end.y-.22,(ground(x,z)??end.y-3)-.48),z]
      }
      b.quad(a,c,foot(w),foot(-w),stone)
    }
  }
  if(m){
    sideWalk(b,road,lite,V,line,nSeg)
    const r=line[nSeg*3]
    // A stop bar and striped temporary markers close the race to cross traffic.
    b.quad(vertex(r,-w+.25,.05),vertex(r,w-.25,.05),vertex(r,w-.25,.05,.3),vertex(r,-w+.25,.05,.3),paint)
    closure(b,r,w,lite)
  }
  const mesh=b.draw(scene,mat,true)
  mesh.name=over?'Motorway crossing':under?'Street below ring':'Side junction'
  mesh.userData.crossing=road
  return mesh
}

function spaceOnRamp(p){
  for(const [,,path,over] of ringLinks)if(!over)for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],a=path[i][0]-x,b=path[i][1]-z
    const f=limit(((p.x-x)*a+(p.z-z)*b)/(a*a+b*b))
    if((p.x-x-a*f)**2+(p.z-z-b*f)**2<81)return true
  }
  return false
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
