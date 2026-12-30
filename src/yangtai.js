import {Vector3} from 'three'
import {at,courses,current,mix,offset,widthAt} from './track.js'
import {measure} from './ringJunctions.js'

// Yangtai sits in two route frames. Fit the centre of the loop and the
// through road to their OSM traces. The two overlapping aerial views
// supply the other arm, the narrow divider, and the skew of the Y.
// Image 1 -> ring frame approximately (-1205 + .413u, -1097 + .413v).
const width=3.9
const fork={x:-917.2,z:-1022,c:.9912279,s:-.1321637,y:-39.85,bank:0}
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
const route=(path,sample)=>measure(sample(path.map(([x,z,y])=>new Vector3(x,y,z)),1.84))
const smoother=t=>t*t*t*(10+t*(6*t-15))

// Fit the last section in station / lateral coordinates of the common
// throat. At the nose both branches are tangent with zero curvature.
// At the far end match the existing position, slope and second
// derivative so straightening the fork cannot introduce a second kink.
function easeSplit(line,side){
  const station=p=>(p.z-fork.z)*fork.c-(p.x-fork.x)*fork.s
  const lateral=p=>(p.x-fork.x)*fork.c+(p.z-fork.z)*fork.s
  let j=line.length-1
  while(station(line[j])<143)j--
  const a=line[j+1],b=line[j],c=line[j-1],length=station(b)
  function fit(start,value){
    const y=value(b),lo=length-station(a),hi=station(c)-length
    const m=(y-value(a))/lo,n=(value(c)-y)/hi
    const h=y-start,v=length*(m*hi+n*lo)/(lo+hi),acc=length*length*2*(n-m)/(lo+hi)
    const A=10*h-4*v+.5*acc,B=-15*h+7*v-acc,C=6*h-3*v+.5*acc
    return t=>[start+t*t*t*(A+t*(B+t*C)),t*t*(3*A+t*(4*B+t*5*C))/length]
  }
  const lane=fit(-side*width,lateral),height=fit(fork.y,p=>p.y)
  // Both branches use identical stations near their common edge. Gradually
  // return to the survey spacing beyond the shared shoulder.
  line.length=j+1
  const n=Math.round((length-90)/1.8)
  for(let i=50+n-1;i>=0;i--){
    const t=(i<=50?i*1.8:90+(length-90)*(i-50)/n)/length
    const [u,slope]=lane(t),d=t*length,k=1/Math.hypot(1,slope)
    line.push({x:fork.x+fork.c*u-fork.s*d,z:fork.z+fork.s*u+fork.c*d,y:height(t)[0],
      s:(fork.s-fork.c*slope)*k,c:(fork.c+fork.s*slope)*k,bank:0})
  }
  measure(line)
}

// Clip the two 2.55 m earth shoulders to a single seam at the nose.
// The inner toes open only once there is enough room for both shoulders.
function splitShoulders(roads){
  const west=roads.find(r=>r.yangtai&&r.side===1).line
  const east=roads.find(r=>r.yangtai&&r.side===-1).line
  for(let i=1;i<=51;i++){
    const a=west.at(-i),b=east.at(-i),l=offset(a,width),r=offset(b,-width)
    const gap=Math.hypot(l[0]-r[0],l[2]-r[2])
    if(gap>=10.2)break
    const blend=smoother(Math.max(0,gap/5.1-1))
    const toe=(p,side,f)=>{
      const [x,,z]=offset(p,side*(width+2.55))
      const X=mix(mix(l[0],r[0],f),x,blend),Z=mix(mix(l[2],r[2],f),z,blend)
      const lip=Math.min(a.y,b.y)-Math.min(gap*.12,.58)
      p.innerToe=ground=>[X,mix(lip,(ground(X,Z)??lip)-.1,smooth(gap/5.1)),Z]
    }
    const f=gap<=5.1?.5:2.55/gap
    toe(a,1,f);toe(b,-1,1-f)
  }
}

function clearEdge(space,station,side,r){
  for(let d=-r;d<r;d+=2){
    const k=station+d+(side>0)
    space.junctions.add(k)
    space.gates.add(k)
    ;(space.sideMouths??=new Set()).add(k)
    ;(space.yangtaiMouths??=new Set()).add(k)
  }
}

// The transverse axis follows the actual hosts at a skew junction.
// Ease it back to the normal over the flare. A perpendicular end row
// would either cross into the other lane or leave a triangle of soil.
function join(line,start,lip,w,reach){
  const anchor=start?line[0]:line.at(-1)
  const first=lip[0],last=lip.at(-1)
  let c=last[0]-first[0],s=last[2]-first[2]
  const n=Math.hypot(c,s)
  if(c*anchor.c+s*anchor.s<0){lip.reverse();c=-c;s=-s}
  anchor.join=lip
  for(const p of line){
    const d=Math.abs(p.d-anchor.d)
    if(d>reach)continue
    const t=d/reach,k=smooth(t)
    p.c=mix(c/n,p.c,k)
    p.s=mix(s/n,p.s,k)
    const len=Math.hypot(p.c,p.s)
    p.c/=len;p.s/=len
    p.flare=w+(n*.5-w)*(1-Math.sqrt(1-(1-t)**2))
  }
}

// Two distinct entries on G312: the east arm goes straight uphill;
// the west arm turns through 180 degrees and passes under the bridge.
export function yangtai(side,driving,project,space,sample,loop){
  const course=project?courses.find(r=>r.key==='ring'):current
  const station=side>0?2488:2406,radius=10
  if(!project)clearEdge(space,station,side,radius)
  const atEdge=m=>offset(course.points[m/2],side*(side===driving?course.halfWidth:12.68))
  const [x,y,z]=atEdge(station),end=offset(fork,-side*width)
  const start=[x,z,y]
  const nodes=side>0?
    [start,[x-10,z+7.85,y],...loop.slice(5,-4).reverse().map(([u,v])=>[u,v,y]),
      [-914.6,-990,y],[-918.8,-1007,y]]:
    [start,[x+3.8,z-10.4,y-.19],[x+5.2,z-24,y-.6],
      [-874.8,-863,-33.55],[-881.1,-904.5,-35.31],
      [-889.6,-948.5,-37.03],[-901.2,-994.6,-38.78],[-910.2,-1010,-39.43]]
  nodes.push([end[0],end[2],side>0?y:end[1]])
  const line=route(nodes,sample)
  easeSplit(line,side)
  const len=line.at(-1).d
  for(const p of line){
    if(side>0){
      // Smooth descent to a low point under the bridge, then climb
      // gently towards the northern split.
      const bottom=len*.592
      const t=p.d<bottom?smooth(p.d/bottom):smooth((len-p.d)/(len-bottom))
      p.y=mix(p.d<bottom?y:fork.y,-43.28,t)
    }
  }
  join(line,true,Array.from({length:radius+1},(_,i)=>atEdge(station-radius+i*2)),width,19)
  const ends=[station+side*radius,station-side*radius]
  line[0].paintCorners=ends.map(m=>{
    const p=course.points[m/2],far=side!==driving
    const stripe=far?11.895:course.halfWidth-.14
    return [stripe+.066,stripe-.066].map(u=>offset(p,side*u,.02))
  })
  line.at(-1).join=side>0?[offset(fork,-2*width),offset(fork,0)]:[offset(fork,0),offset(fork,2*width)]
  return {id:side>0?463855379:1093721176,line,w:width,ring:true,fixed:true,
    twoWay:true,under:true,station,side,radius,yangtai:true}
}

// A common throat for both connections north of the flyover. G242
// stays independent all the way from the filling station to this Y.
export function northFork(roads,project,near,space,sample){
  splitShoulders(roads)
  const through=roads.find(r=>r.id===1093721179&&r.fixed)
  let lip
  if(project){
    clearEdge(space,1380,1,10)
    lip=Array.from({length:11},(_,i)=>{
      const m=1370+2*i,[x,y,z]=offset(at(m),widthAt(m))
      return [x+185,y,z-3771]
    })
  }else{
    const line=through.line
    let index=0,best=Infinity
    for(let j=0;j<line.length;j++){
      const dist=Math.hypot(line[j].x+968.5,line[j].z+1311)
      if(dist<best){best=dist;index=j}
    }
    const h=space.mobile?2:3,path=line.slice(index-h,index+h+1)
    for(const p of path.slice(1))p.openBefore=1
    lip=path.map(p=>offset(p,through.w))
  }
  const [x,y,z]=lip[lip.length>>1],w=4.15
  const line=route([[fork.x,fork.z,fork.y],[-922.7,-1063,-40.3],
    [-929.4,-1112,-41.1],[-940.5,-1177,-42],[-950.2,-1231.5,-43.15],
    [-956.2,-1273,-44.8],[x+6,z+16,y-.43],[x,z,y]],sample)
  line[0].join=[offset(fork,-2*width),offset(fork,0),offset(fork,2*width)]
  for(const p of line){
    p.y=mix(fork.y,y,smooth(p.d/line.at(-1).d))
    if(p.d<118)p.flare=mix(2*width,w,smoother(p.d/118))
  }
  join(line,false,lip,w,26)
  line.at(-1).paintCorners=[lip[0],lip.at(-1)].map(([x,y,z])=>[.07,.21].map(d=>{
    const end=line.at(-1)
    return [x+end.s*d,y+.024,z-end.c*d]
  }))
  if(project)for(const p of line){
    if(p.join)for(const v of p.join){v[0]-=185;v[2]+=3771}
    if(p.paintCorners)for(const v of p.paintCorners.flat()){v[0]-=185;v[2]+=3771}
    project(p)
  }
  line.forEach(near)
  roads.push({id:1093721175,w,line,fixed:true,through:true,under:true,yangtai:true})
}

// Low planting in the raised teardrop island and in the strip
// separating the two arms. Sample after grading, including on G242.
export function plantYangtai(space,ground,ring){
  const low=space.banks??=[],trees=space.canopy??=[]
  const step=space.mobile||space.lite?8.4:5.83
  for(const [cx,cz,rx,rz] of [[-887,-752,36,43],[-895,-884,16,88]]){
    for(let i=-rx;i<rx;i+=step)for(let j=-rz;j<rz;j+=step){
      const a=Math.sin(i*41+j*11),b=Math.cos(i*13+j*27)
      if((i/rx)**2+(j/rz)**2>1.08||b<-.87)continue
      const x=cx+i+a*1.7+(ring?0:-185),z=cz+j+b*1.9+(ring?0:3771)
      if(space.roadConflict({x,z,c:1,s:0},6,6)||space.nearLane(x,null,z))continue
      const h=ground(x,z)
      if(!Number.isFinite(h))continue
      if(a>.24)trees.push([x,h,z])
      else low.push([x,h,z,3,2.32+.7*b])
    }
  }
}
