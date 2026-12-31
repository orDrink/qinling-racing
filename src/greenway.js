import {Batch,vc,col,cube,vertex} from './geometry.js'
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

function footbridge(b,a,e,compact){
  const len=Math.hypot(e.x-a.x,e.z-a.z),landing=Math.min(1.87,len*.18)
  const fraction=landing/len,sag=Math.min(1.12,(len-2*landing)*.035)
  const sill=col(0x9b998f),iron=col(0x323f42),sand=col(0xe1ad5a),cap=col(0x833124)
  const oak=[0xaf8457,0xb5895b,0xa87c51,0xbd9569,0xba8f5d].map(col)
  const point=t=>{
    const u=fraction+(1-2*fraction)*t,y=a.y+(e.y-a.y)*t+.043
    return axis(a.x+(e.x-a.x)*u,a.z+(e.z-a.z)*u,y-sag*4*t*(1-t),e.x-a.x,e.z-a.z)
  }
  // Keep the path openings clear. Short backstays land on the outside
  // cheeks of each pier, beyond the usable boardwalk width.
  for(const t of [0,1]){
    const p=point(t),sgn=t?1:-1
    const approach=t?e:a,outer=Math.sign((p.c*approach.s-p.s*approach.c)*sgn)
    for(const u of [-1.44,1.44]){
      const sign=Math.sign(u),out=u+sign*.27
      cube(b,p,u,-7,.88,7.87,1.08,sill)
      cube(b,p,u,.86,.93,.15,1.18,iron)
      cube(b,p,u,1.01,.69,.24,.81,cap)
      cube(b,p,u,1.25,.44,5.65,.51,red)
      for(const h of [1.25,5.66,6.47])cube(b,p,u,h,.55,.128,.62,cap)
      cube(b,p,u,6.86,.55,.15,.65,sand)
      cube(b,p,u,7.01,.68,.124,.77,iron)
      cube(b,p,u,7.134,.45,.09,.55,steel)
      // There is a turn onto the crossing at each end. Keep the
      // approach side free and anchor the outer post into the abutment.
      if(sign!==outer){
        cube(b,p,out,-2.92,.64,3.62,.68,sill,sgn*2.96)
        cube(b,p,out,.7,.57,.21,.49,iron,sgn*2.96)
        const tie=(v,d,h)=>vertex(p,out+v,h,d*sgn)
        for(const edge of [-.055,.055]){
          b.quad(tie(edge,0,6.8),tie(edge,.125,6.8),tie(edge,3.02,.81),tie(edge,2.89,.81),steel)
        }
        b.quad(tie(-.055,0,6.8),tie(.055,0,6.8),tie(.055,2.89,.81),tie(-.055,2.89,.81),iron)
        for(const h of [.5,1.19])cube(b,p,u,h,.12,.1,3.24,red,sgn*1.62)
      }
      if(!compact){
        for(const d of [-.22,.22]){
          cube(b,p,out,1.3,.055,5.55,.066,cap,d)
          cube(b,p,u+sign*.238,6.59,.16,.22,.22,steel,d)
        }
        for(const h of [1.49,1.79,5.32,6.29])cube(b,p,u,h,.468,.045,.55,sand)
      }
    }
    cube(b,p,0,5.81,3.34,.44,.41,red)
    cube(b,p,0,6.25,3.47,.12,.58,cap)
    cube(b,p,0,5.73,2.52,.1,.5,sand)
    const depth=landing+1.58
    cube(b,p,0,-.32,4.15,.32,depth,timber,sgn*depth*.5)
    cube(b,p,0,.004,4.15,.032,.16,iron)
    // Planks continue around the bend. A return rail protects the
    // back of the landing without crossing the red approach path.
    const back=sgn*(depth-.146)
    for(const d of [-1.75,0,1.75])cube(b,p,d,0,.112,1.33,.11,steel,back)
    for(const h of [.53,1.19])cube(b,p,0,h,3.62,.115,.127,red,back)
    if(!compact)for(let j=0;j<14;j++){
      const z=(j+.5)*depth/14*sgn
      const top=(u,d)=>vertex(p,u,.011,z+d*sgn)
      b.quad(top(-2.066,-.113),top(2.066,-.113),top(2.066,.113),top(-2.066,.113),oak[j*3%oak.length])
    }
    for(const end of [-1,1]){
      const h=(u,y)=>vertex(p,u*end,y,.21*end)
      b.quad(h(.44,5.82),h(1.29,5.82),h(1.29,4.94),h(1.11,5.19),cap)
    }
  }
  // Bake grain, joint shadow and hardware directly into the span batch.
  // The crown follows the cable sag, including across individual boards.
  const count=compact?32:48
  for(let i=0;i<count;i++){
    const t=i/count,v=(i+1)/count,p=point(t),q=point(v)
    const cable=u=>6.66-4.47*4*u*(1-u)
    const strip=(u,h,w,H,c)=>b.quad(offset(p,u,h),offset(p,w,H),offset(q,w,H),offset(q,u,h),c)
    const board=oak[(i*7+Math.floor(i/6))%oak.length],lip=point(v-.062/count)
    b.fade(offset(p,-1.34),offset(p,1.34),offset(lip,1.34),offset(lip,-1.34),board,board.clone().multiplyScalar(.86))
    b.quad(offset(lip,-1.34),offset(lip,1.34),offset(q,1.34),offset(q,-1.34),iron)
    if(!compact){
      const tone=board.clone().multiplyScalar(.72)
      for(let j=0;j<3;j++){
        const r=point(t+(.18+j*.26)/count),u=.52*Math.sin(i*4.94+j)
        b.quad(offset(r,u-.73,.005),vertex(r,u-.16,.005,.009),vertex(r,u+.66,.005,.017),vertex(r,u+.28,.005,.003),tone)
      }
    }
    for(const s of [-1,1]){
      const u=s*1.31
      strip(u,-.26,u,.03,steel);strip(u,1.24,u,1.36,red)
      strip(u,1.36,s*1.23,1.36,cap)
      strip(s*1.2,0,s*1.2,.13,cap)
      strip(s*1.2,.13,u,.13,timber)
      strip(u,.53,u,.58,pale)
      if(i%(count/16)===0&&i){
        cube(b,p,u,0,.065,cable(t),.065,steel)
        cube(b,p,u,cable(t)-.038,.144,.236,.17,iron)
        cube(b,p,u,1.176,.152,.11,.139,sand)
        if(!compact)cube(b,p,u,-.276,.14,.54,.16,iron)
      }
      b.quad(offset(p,u,cable(t)),offset(q,u,cable(v)),offset(q,u,cable(v)+.134),offset(p,u,cable(t)+.134),red)
      b.quad(offset(p,u,cable(t)+.134),offset(q,u,cable(v)+.134),offset(q,u+s*.081,cable(v)+.134),offset(p,u+s*.081,cable(t)+.134),cap)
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
        const end=ends[ends.length-1]
        // Stop the riverside railing at the landing, not across the turn.
        const d0=(p.x-end.x)**2+(p.z-end.z)**2,d1=(q.x-end.x)**2+(q.z-end.z)**2
        if(Math.min(d0,d1)>4){
          strip(u,u,1.03,1.15,rail)
          if(!lite)strip(u,u,.45,.53,timber)
        }else if(Math.max(d0,d1)>4){
          // Stations here may be several metres apart. Trim the last
          // span to the landing instead of discarding the whole rail.
          const t=(2-Math.sqrt(d0))/(Math.sqrt(d1)-Math.sqrt(d0))
          const lerp=k=>p[k]+(q[k]-p[k])*t
          const edge={x:lerp('x'),z:lerp('z'),y:lerp('y'),c:lerp('c'),s:lerp('s'),bank:0}
          const far=d0>d1?p:q
          const link=(h,H,c)=>b.quad(offset(far,u,h),offset(far,u,H),offset(edge,u,H),offset(edge,u,h),c)
          link(1.03,1.15,rail)
          if(!lite)link(.45,.53,timber)
          cube(b,edge,u,0,.108,1.21,.11,steel)
        }
        if(!Number.isInteger(p.station))continue
        if(d0>4)cube(b,p,u,0,.087,1.2,.089,steel)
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
  footbridge(b,...ends,lite||space.mobile||space.modelLite)
  const bridge=b.draw(scene,distanceFade(vc(),435,560),true)
  bridge.name='Beikuanping footbridge'
  bridge.userData.anchors=ends
}
