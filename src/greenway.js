import {Batch,vc,col,cube} from './geometry.js'
import {offset,points,widthAt} from './track.js'
import {riverWidth} from './riverbank.js'
import {distanceFade} from './transition.js'

// The surveyed feature is the Huiyu River. Its banks constrain the ride,
// but neither a surveyed cycle GPX nor an exact footbridge fix is available.
const crossing=160
const timber=col(0xa27b48),red=col(0xb33b26),steel=col(0x485655),pale=col(0xf0ede1)
function axis(x,z,y,dx,dz){
  const d=Math.hypot(dx,dz)||1
  return {x,z,y,bank:0,c:-dz/d,s:dx/d}
}

function footbridge(b,a,e){
  const len=Math.hypot(e.x-a.x,e.z-a.z),sag=Math.min(1.12,len*.035)
  const point=t=>{
    const y=a.y+(e.y-a.y)*t
    return axis(a.x+(e.x-a.x)*t,a.z+(e.z-a.z)*t,y-sag*4*t*(1-t),e.x-a.x,e.z-a.z)
  }
  for(const t of [0,1]){
    const p=point(t)
    for(const u of [-1.44,1.44]){
      cube(b,p,u,-7,.86,8.19,1.08,steel)
      cube(b,p,u,1.15,.39,5.76,.49,red)
      cube(b,p,u,6.9,.55,.23,.64,pale)
    }
    cube(b,p,0,5.81,3.34,.44,.41,red)
    cube(b,p,0,5.76,2.52,.09,.45,timber)
    cube(b,p,0,-.28,4.15,.28,3.46,timber)
  }
  for(let i=0;i<32;i++){
    const t=i/32,v=(i+1)/32,p=point(t),q=point(v)
    const cable=u=>6.66-4.47*4*u*(1-u)
    const strip=(u,h,w,H,c)=>b.quad(offset(p,u,h),offset(p,w,H),offset(q,w,H),offset(q,u,h),c)
    strip(-1.34,0,1.34,0,i%2?timber:col(0xae8a58))
    for(const s of [-1,1]){
      const u=s*1.31
      strip(u,-.26,u,.03,steel);strip(u,1.24,u,1.36,red)
      strip(u,.53,u,.58,pale)
      if(i%2===0)cube(b,p,u,0,.065,cable(t),.065,steel)
      b.quad(offset(p,u,cable(t)),offset(q,u,cable(v)),offset(q,u,cable(v)+.134),offset(p,u,cable(t)+.134),red)
    }
  }
}

// Fair the offset (not the stream itself), then follow a uniform cubic
// B-spline. Subdivide bends by chord error. Piers keep the survey spacing.
function fairBank(knots){
  for(let iteration=0;iteration<4;iteration++){
    knots=knots.map((p,i)=>{
      const a=knots[i-1],b=knots[i+1]
      if(!a||!b)return p
      return {x:(a.x+p.x*2+b.x)*.25,z:(a.z+p.z*2+b.z)*.25,water:p.water}
    })
  }
  const curve=[]
  for(let i=0;i<knots.length-1;i++){
    const b=knots[i],c=knots[i+1],a=knots[i-1]||b,d=knots[i+2]||c
    const bend=Math.max(Math.hypot(a.x+c.x-2*b.x,a.z+c.z-2*b.z),Math.hypot(b.x+d.x-2*c.x,b.z+d.z-2*c.z))
    const count=Math.min(8,Math.max(1,Math.ceil(Math.sqrt(bend/.22))))
    for(let j=0;j<count+(i===knots.length-2);j++){
      const t=j/count,k=1-t
      const value=f=>(k**3*a[f]+(4-6*t*t+3*t**3)*b[f]+(4-6*k*k+3*k**3)*c[f]+t**3*d[f])/6
      const slope=f=>(k*k*(b[f]-a[f])+(1+2*t*k)*(c[f]-b[f])+t*t*(d[f]-c[f]))*.5
      const p=axis(value('x'),value('z'),0,slope('x'),slope('z'))
      p.water=value('water');p.station=i+t
      curve.push(p)
    }
  }
  return curve
}

// The stream is sampled independently of the road. Keep the whole riding
// surface clear of traffic and reserve space before houses and trees are placed.
export function surveyGreenway(space,line){
  const bins=new Map(),cell=(x,z)=>Math.floor(x/24)+2048*Math.floor(z/24)
  for(let i=0;i<points.length;i+=2){
    const p=points[i],key=cell(p.x,p.z)
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
      const k=key+a+2048*b
      if(!bins.has(k))bins.set(k,[])
      bins.get(k).push(i)
    }
  }
  const closest=(x,z)=>{
    let d=40**2,m
    for(const i of bins.get(cell(x,z))||[]){
      const q=points[i],l=(q.x-x)**2+(q.z-z)**2
      if(l<d){d=l;m=i*2}
    }
    return {d:Math.sqrt(d),m}
  }
  const cuts=new Map()
  space.riverCut=(x,z,y)=>{
    for(const p of cuts.get(cell(x,z))||[]){
      const d=Math.hypot(p.x-x,p.z-z)
      y=Math.min(y,p.water-.5+Math.max(0,d-5)*1.24)
    }
    return y
  }
  space.riverPath=[]
  for(const [lo,hi,s] of [[34,crossing,-1],[crossing,line.length-25,1]]){
    const knots=[]
    for(let j=lo;j<=hi;j++){
      const [x,z,y,u,v]=line[j],r=Math.max(.1,Math.hypot(u,v))
      const {d}=closest(x,z)
      const preferred=r*riverWidth('mang',line,j)+1.32+.81*Math.sin(j*.075)+.46*Math.cos(j*.034)
      // Tuck the boardwalk towards the water where the valley narrows.
      const reach=Math.min(preferred,Math.max(1.4,d-9.7))
      const X=x+u*s*reach/r,Z=z+v*s*reach/r
      knots.push({x:X,z:Z,water:y})
    }
    const path=fairBank(knots).map(p=>{
      const {m,d}=closest(p.x,p.z)
      if(d<widthAt(m??0)+4){
        p.ceiling=points[m/2].y-4.7
        p.under=true
        const key=cell(p.x,p.z)
        for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
          const k=key+a+b*2048
          if(!cuts.has(k))cuts.set(k,[])
          cuts.get(k).push(p)
        }
      }
      if(Number.isInteger(p.station))space.clear(p,0,7.4,12)
      return p
    })
    space.riverPath.push({path,s})
  }
}

// A centre sample misses the uphill edge, and the chord between two dry
// points can still go through a ridge. Bound the full width of each chord,
// then propagate uphill both ways so the grade cannot jump at a pier.
function fitDeck(path,groundAt){
  for(const p of path)p.y=p.water+1.86
  for(let i=1;i<path.length;i++){
    const p=path[i-1],q=path[i]
    for(const u of [-1.43,-.72,0,.72,1.43]){
      const a=offset(p,u),b=offset(q,u)
      const steps=Math.max(2,Math.ceil((q.station-p.station)*8))
      for(let k=0;k<=steps;k++){
        const t=k/steps,y=groundAt(a[0]+(b[0]-a[0])*t,a[2]+(b[2]-a[2])*t)
        if(y==null)continue
        p.y=Math.max(p.y,y+.32);q.y=Math.max(q.y,y+.32)
      }
    }
  }
  const sweep=(a,b,dir,fn)=>{
    for(let i=a;i!==b;i+=dir){
      const p=path[i],q=path[i-dir]
      fn(p,q,.105*Math.hypot(p.x-q.x,p.z-q.z))
    }
  }
  for(const relax of [(p,q,h)=>p.y=Math.max(p.y,q.y-h),
    (p,q,h)=>p.ceiling=Math.min(p.ceiling??Infinity,(q.ceiling??Infinity)+h)]){
    sweep(1,path.length,1,relax);sweep(path.length-2,-1,-1,relax)
  }
  // Subdivision creates uneven sample spacing. Smooth in metres, then
  // re-apply the grade envelope to both edges of each transition.
  const h=path.map(p=>p.y)
  for(let i=1;i<path.length-1;i++){
    const p=path[i],a=path[i-1],b=path[i+1]
    const u=Math.hypot(p.x-a.x,p.z-a.z),v=Math.hypot(b.x-p.x,b.z-p.z)
    p.y=Math.max(p.y,(p.y+(h[i-1]*v+h[i+1]*u)/(u+v))*.5)
  }
  const raise=(p,q,h)=>{p.y=Math.max(p.y,q.y-h)}
  sweep(1,path.length,1,raise);sweep(path.length-2,-1,-1,raise)
  for(const p of path)p.y=Math.min(p.y,p.ceiling)
}

export function greenway(scene,space,groundAt,lite){
  const redway=col(0xc14d38),linePaint=col(0xffdf9d),rail=col(0xa8784b)
  const ends=[]
  for(const {path,s} of space.riverPath){
    fitDeck(path,groundAt)
    ends.push(s<0?path[path.length-1]:path[0])
    const mat=distanceFade(vc(),lite?184:340,lite?265:450)
    for(let base=0;base<path.length-1;base+=104){
      const b=new Batch()
      for(let i=base;i<Math.min(path.length-1,base+104);i++){
        const p=path[i],q=path[i+1]
        const strip=(l,r,a,h,c)=>b.quad(offset(p,l,a),offset(p,r,h),offset(q,r,h),offset(q,l,a),c)
        strip(-1.36,1.36,0,0,redway)
        for(const d of [-1,1]){
          strip(d*1.35,d*1.35,0,-.46,steel)
          strip(d*1.18,d*1.27,.012,.012,linePaint)
        }
        if(!lite&&Math.floor(p.station)%2===0)strip(-.045,.045,.014,.014,pale)
        const u=-s*1.31
        strip(u,u,1.03,1.15,rail)
        if(!lite)strip(u,u,.45,.53,timber)
        if(!Number.isInteger(p.station))continue
        cube(b,p,u,0,.087,1.2,.089,steel)
        const foot=Math.min(p.water-.78,groundAt(p.x,p.z)??p.water)-p.y
        cube(b,p,0,foot,.48,-foot-.12,.51,steel)
        cube(b,p,0,-.49,2.78,.22,.37,timber)
        if(p.station%35===7&&!p.under){
          cube(b,p,-u,0,.12,2.4,.12,steel)
          cube(b,p,-u,2.35,.53,.13,.54,pale)
        }
      }
      const mesh=b.draw(scene,mat)
      mesh.name='Huiyu greenway'
      mesh.userData.deck=path.slice(base,base+105)
    }
  }
  const b=new Batch()
  footbridge(b,...ends)
  const bridge=b.draw(scene,distanceFade(vc(),435,560),true)
  bridge.name='Beikuanping footbridge'
  bridge.userData.anchors=ends
}
