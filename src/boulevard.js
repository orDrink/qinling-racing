import * as T from 'three'
import {current,at,offset,points} from './track.js'
import {Batch,cube,vertex,vc,col} from './geometry.js'
import {approachAt} from './interchange.js'
import {intersections} from './avenue.js'
import {canvasMap} from './car.js'
import {distanceFade} from './transition.js'
import {junctions as nodes,signalAt,stopLine,kerb,mouth,walkLine,bikeLine} from './signals.js'

const white=col(0xf5f4eb),gold=col(0xd6ac4a),stone=col(0xb5b2a9),dark=col(0x26313b),silver=col(0x9da6aa)
const grass=[0x738849,0x51743a,0x827448,0xc3c9b9].map(col)
const curbed=(b,ribbon,x,w,h,c)=>{
  ribbon(b,x,x,-.04,h,stone)
  ribbon(b,x,x+w,h,h,c)
  ribbon(b,x+w,x+w,h,-.04,stone)
}
function arrow(b,p,x,s,turn){
  const v=(u,d)=>vertex(p,x+s*u,.021+p.grade*d*s,d*s)
  b.quad(v(-.12,-2.1),v(.12,-2.1),v(.12,1),v(-.12,1),white)
  const tip=v(0,2.25)
  b.quad(v(-.52,.66),v(.52,.66),tip,tip,white)
  if(turn){
    b.quad(v(0,-.73),v(.81*turn,-.73),v(.81*turn,-.48),v(0,-.48),white)
    const t=v(1.24*turn,-.6)
    b.quad(v(.67*turn,-1.02),v(.67*turn,-.18),t,t,white)
  }
}
function crossing(b,p,side){
  // Broken white bars span only the carriageway. The separate cycle
  // crossing continues between the central refuge and the curb ramps.
  const v=(x,z)=>vertex(p,x,.022+z*p.grade,z)
  for(let j=0;j<14;j++){
    const x=(side===1?-5.12:-19.12)+j*.748
    b.quad(v(x,-1.8),v(x+.39,-1.8),v(x+.39,1.8),v(x,1.8),white)
  }
  const base=side===1?5.98:-22.59
  for(let i=0;i<4;i++){
    const x=base+i*.68
    b.quad(v(x,-1.8),v(x+.35,-1.8),v(x+.35,1.8),v(x,1.8),white)
  }
}
// Finish the planted divider before the crosswalk with a rounded kerb
// and a yellow border. Its base shares the sampled road's crossfall.
function medianEnd(b,p,dir,lite){
  const count=lite?6:10
  const v=(j,r,h)=>{
    const a=j*Math.PI/count,d=dir*r*Math.sin(a)
    return vertex(p,-7+r*Math.cos(a),h+p.grade*d,d)
  }
  const center=offset(p,-7,.21)
  for(let i=0;i<count;i++){
    b.quad(v(i,1.75,0),v(i+1,1.75,0),v(i+1,1.75,.21),v(i,1.75,.21),stone)
    b.quad(v(i,1.75,.21),v(i+1,1.75,.21),center,center,stone)
    b.quad(v(i,1.81,.019),v(i+1,1.81,.019),v(i+1,1.92,.019),v(i,1.92,.019),gold)
  }
}
// These two small batches are independent of the streamed road sections.
// Only the lamp colours change, once at each phase transition.
function controlledLights(scene,space){
  const frames=new Batch(),lamps=new Batch(),heads=[]
  const colors=[0xff2920,0xffba13,0x13f383].map(col),inactive=col(0x34383c)
  const grid=canvasMap(128,128,c=>{
    c.clearRect(0,0,128,128)
    c.fillStyle='#d9d9d9'
    c.beginPath();c.arc(64,64,60,0,Math.PI*2);c.fill()
    c.fillStyle='#fff'
    for(let x=-54;x<=54;x+=9)for(let y=-54;y<=54;y+=9)
      if(x*x+y*y<3025)c.fillRect(61+x,61+y,6,6)
  })
  for(const n of nodes)for(const s of [1,-1]){
    const dir=s*(space.orientation||1),p=at(n.m+dir*(n.half+3))
    // A signal arm next to an auxiliary lane cantilevers across the
    // taper. The signal itself stays over its original through lane.
    const extra=approachAt(n.m+dir*(n.half+3),s,2)?5.4:0
    const post=kerb(s)+(.32+extra)*s,x=kerb(s)-7.89*s
    cube(frames,p,post,extra?-2:0,.19,extra?8.52:6.52,.19,silver)
    cube(frames,p,post,.08,.32,1.21,.32,dark)
    cube(frames,p,post,1.25,.36,.12,.36,gold)
    cube(frames,p,post-(4.14+extra*.5)*s,6.04,8.5+extra,.145,.18,silver)
    cube(frames,p,x,5.48,2.41,.96,.34,silver)
    cube(frames,p,x,5.52,2.34,.88,.41,dark)
    cube(frames,p,x,6.4,2.47,.06,.71,dark)
    const index=lamps.color.length/3
    for(let i=0;i<3;i++){
      const u=x+(i-1)*.74*dir
      cube(frames,p,u,6.26,.68,.055,.37,dark,-dir*.31)
      const v=(k,y)=>vertex(p,u+k*dir*.319,5.924+y*.319,-dir*.221)
      lamps.quad(v(-1,-1),v(1,-1),v(1,1),v(-1,1),inactive)
    }
    heads.push({index,n,last:-1})
    const road=intersections.find(r=>!r.ramp&&r.m===n.m&&r.side===s)
    if(!road)continue
    const half=mouth(road)
    const patch=(a,b,x,w,h,c)=>{
      const point=(d,u)=>offset(at(n.m+d),kerb(s)+u*s,h)
      frames.quad(point(a,x),point(b,x),point(b,x+w),point(a,x+w),c)
    }
    for(let j=-half;j<half;j++){
      patch(j+.24,j+.76,walkLine-1.19,2.38,.035,white)
      if((j+half)%2===0)for(const x of [-1.21,1.09])patch(j,j+1.18,x-bikeLine,.11,.023,white)
    }
  }
  frames.draw(scene,distanceFade(vc(),260,375),true).name='Traffic signal posts'
  const lit=lamps.draw(scene,distanceFade(new T.MeshBasicMaterial({
    side:T.DoubleSide,vertexColors:true,map:grid,alphaTest:.31,toneMapped:false
  }),250,360))
  lit.name='Traffic signals'
  const colorsAt=lit.geometry.attributes.color
  colorsAt.setUsage(T.DynamicDrawUsage)
  let live,lastTick
  space.signals=(t,enabled)=>{
    // All phase transitions are on whole race seconds. Mirrors, split
    // views and frames within that second can reuse the same buffer.
    const tick=enabled?Math.floor(t):0
    if(live===enabled&&tick===lastTick)return
    lastTick=tick
    live=enabled
    if(space.closures)space.closures.visible=!enabled
    let changed=false
    for(const head of heads){
      const phase=enabled?signalAt(head.n,t):2
      if(phase===head.last)continue
      head.last=phase
      for(let i=0;i<3;i++){
        const c=i===phase?colors[i]:inactive
        for(let k=0;k<4;k++)colorsAt.setXYZ(head.index+4*i+k,c.r,c.g,c.b)
      }
      changed=true
    }
    if(changed)colorsAt.needsUpdate=true
  }
  space.signals(0,false)
}
// Neighbours sample the same profile at every road station, including
// streamed tile boundaries. Only the ends beside crossings need caps.
const foliage=[0x628443,0x496936,0x736435,0x45593f].map(col)
const blooms=[[0xdb8791,0xffd6cc],[0xb84348,0xe77f66],[0xc78932,0xf3c168]].map(row=>row.map(col))
const wave=m=>Math.sin(m*41.273+Math.sin(m*9.627)*2)
function hedge(b,p,q,i,season,lite){
  const mid=i*2+1,snow=season===3
  function row(r,m,end){
    const w=(end?.76:1.12)+.065*wave(m+6),h=(end?.41:.65)+.081*wave(m)
    const shade=foliage[season],top=snow?col(0xd6dce0):shade
    const points=[],tints=[]
    const add=(x,y,light,c=shade)=>{
      points.push(offset(r,x*w-7,.21+y*h))
      tints.push(c.clone().multiplyScalar(light*(.98+.18*wave(m+12*x))))
    }
    add(-.86,-.02,.32);add(-1,.53,.78)
    if(!lite)add(-.68,.91,1.09,top)
    add(0,1.07,1.23,top)
    if(!lite)add(.68,.91,1.09,top)
    add(1,.53,.78);add(.86,-.02,.32)
    if(end)for(let j=0,k=points.length-1;j<k;j++,k--)
      b.fade(points[j],points[k],points[k-1],points[j+1],tints[j],tints[k-1],tints[k],tints[j+1])
    return {points,tints}
  }
  const start=row(p,mid-1,!!strips[i-1]?.clear),end=row(q,mid+1,!!strips[i+1]?.clear)
  const join=(a,c)=>{
    const v=a.points,u=c.points
    for(let j=1;j<v.length;j++)
      b.fade(v[j-1],v[j],u[j],u[j-1],a.tints[j-1],c.tints[j],a.tints[j],c.tints[j-1])
  }
  if(lite){join(start,end);return}
  const center=row(at(mid),mid,false)
  join(start,center);join(center,end)
  // Small angled leaf sprays pick up light along the silhouette. Scatter
  // flattened flower heads in patches, with a shaded underside below each.
  const flowers=!snow&&Math.sin(mid*.36)+.41*wave(mid)>-.2
  for(let j=0;j<4;j++){
    const seed=mid*11+j,d=(j+.5+.32*wave(seed))*.5
    const a=d<1?start:center,c=d<1?center:end,t=d%1
    const k=wave(seed+4)>0?3:2,f=.5+.46*wave(seed+1)
    const anchor=a.points[k].map((x,l)=>{
      const y=c.points[k][l]
      return (x+(a.points[k+1][l]-x)*f)*(1-t)+(y+(c.points[k+1][l]-y)*f)*t
    })
    const point=(x,y,z)=>[anchor[0]+p.c*x+p.s*z,anchor[1]+y,anchor[2]+p.s*x-p.c*z]
    const r=.12+.04*wave(seed+2),lean=wave(seed+3)*.095
    const leaf=foliage[season],tip=snow?col(0xf3f7fb):leaf.clone().multiplyScalar(1.57)
    b.fade(point(-r,-.06,0),point(.05,-.06,r),point(lean+r,.12,.07),point(lean-r,.08,-r),leaf,tip)
    b.fade(point(-.04,-.04,r),point(.05,-.03,-r),point(-lean+.06,r,-r),point(-lean-.12,.09,r),leaf,tip)
    if(flowers){
      const c=blooms[season][seed%3?0:1],lit=c.clone().multiplyScalar(1.3)
      b.fade(point(-r*.7,.096,0),point(0,.092,-r*.7),point(r*.65,.14,0),point(.02,.15,r*.71),c,lit)
    }
  }
}
function lamp(b,p,s){
  const x=s>0?8.49:-22.49
  cube(b,p,x,0,.15,9.06,.15,silver)
  cube(b,p,x,-.06,.29,1.3,.29,dark)
  cube(b,p,x,1.14,.31,.087,.31,gold)
  const pt=(u,h)=>offset(p,x-s*u,h)
  b.quad(pt(0,7.8),pt(3.5,9.08),pt(3.5,9.19),pt(0,8.11),silver)
  cube(b,p,x-s*1.96,9,4.18,.11,.14,silver)
  cube(b,p,x-s*4.15,8.92,1.49,.18,.49,dark)
  cube(b,p,x-s*4.15,8.87,1.38,.066,.45,white.clone().multiplyScalar(1.85))
}
// Index the 2 m road strips once. Rebuilding streamed tiles should not
// search every light, ramp and entrance for each lane on every strip.
const strips=[]
for(const n of nodes){
  for(let i=Math.floor(n.m/2)-24;i<=Math.ceil(n.m/2)+24;i++){
    const strip=strips[i]??={nodes:[],edge:0}
    strip.nodes.push(n)
    const d=Math.abs(i*2+1-n.m)
    if(d<n.half+1)strip.cross=true
    else if(d<n.half+3)strip.tip=n.m>i*2+1?1:-1
    if(d<n.half+5)strip.clear=true
    if(d<n.half+29)strip.solid=true
  }
}
for(const r of intersections){
  if(r.ramp)continue
  for(let i=Math.floor((r.m-16)/2);i<=(r.m+16)/2;i++)
    if(Math.abs(i*2+1-r.m)<r.width/2+4)strips[i].edge|=r.side>0?1:2
}
const none={nodes:[],edge:0},neutral=col(0xe1e3e6),cycle=col(0x657d75)
export function urbanSection(i,p,q,ribbon,road,marks,rail,space,season,stencil){
  const m=i*2+1,strip=strips[i]??none,junction=strip.cross
  ribbon(road,-19.25,-8.75,0,0,neutral)
  if(junction||strip.tip){
    ribbon(road,-8.75,-5.25,0,0,neutral)
    if(strip.tip)medianEnd(rail,strip.tip>0?p:q,strip.tip,space.lite)
  }
  else{
    curbed(rail,ribbon,-8.75,3.5,.21,stone)
    ribbon(marks,-8.52,-5.48,.22,.22,grass[season])
    if(!strip.clear)hedge(rail,p,q,i,season,space.lite||space.mobile)
    for(const x of [-8.96,-5.13])ribbon(marks,x,x+.105,.019,.019,gold)
  }
  for(const s of [1,-1]){
    const center=s===1?0:-14,edge=center+5.25*s,outer=center+8.7*s
    const dir=s*(space.orientation||1)
    const ramp=approachAt(m,s)
    const close=strip.edge&(s>0?1:2)
    if(ramp||close) {
      ribbon(road,edge,outer,0,0,neutral)
      const d=ramp?(ramp.m-m)*ramp.dir:0
      // Cycle priority continues across flush driveways and ramps.
      const weave=!ramp||d>8&&d<46
      ribbon(marks,edge+.64*s,outer,.012,.012,ramp?cycle:col(0x667672))
      if(d===27)stencil(marks,p,s,Math.abs(edge+1.92*s),white)
      if(!weave||i%2){
        const inner=ramp?-.23:.84
        ribbon(marks,edge+inner*s,edge+(inner+.12)*s,.023,.023,white)
        ribbon(marks,outer-.45*s,outer-.34*s,.018,.018,white)
      }
    }else{
      curbed(rail,ribbon,edge+.32*s,.32*s,.134,stone)
      ribbon(marks,edge,edge+.32*s,0,0,col(0x62666a))
      ribbon(marks,edge+.64*s,outer,0,0,cycle)
      ribbon(marks,edge+.84*s,edge+.95*s,.018,.018,white)
      ribbon(marks,outer-.45*s,outer-.34*s,.018,.018,white)
      if(i%24===4)stencil(marks,p,s,Math.abs(edge+1.92*s),white)
      if(i%7===0&&!space.lite)for(let j=0;j<8;j++)cube(marks,p,edge+.16*s,.01,.224,.014,.04,dark,j*.093)
    }
    if(!junction){
      if(i%5<2||strip.solid)
        for(const x of [-1.75,1.75])ribbon(marks,center+x-.072,center+x+.072,.018,.018,white)
      if(!close&&!ramp)ribbon(marks,edge-.21*s,edge-.073*s,.019,.019,white)
    }
    if(i%16===0&&space.lampAt.has(i*2))lamp(rail,p,s)
    for(const n of strip.nodes){
      const paint=(station)=>i===Math.round(station/2)
      if(paint(n.m-dir*(n.half-1)))crossing(marks,p,s)
      if(i*2===stopLine(n,dir))cube(marks,p,center,.022,10.25,.009,.36,white)
      if(paint(n.m-dir*(n.half+14)))for(const k of [-1,0,1])
        arrow(marks,p,center+3.5*k*dir,dir,n.sides.includes(k*dir)?k:0)
    }
  }
}
function extend(scene,space,dir){
  const p=points[dir===1?points.length-1:0],b=new Batch(),road=col(0x56585d)
  const sample=d=>{
    const a=dir*d,yaw=p.yaw+dir*.0017*d
    const [x,y,z]=vertex(p,.00085*d*d,a*p.grade,a)
    return {...p,x,y,z,c:Math.cos(yaw),s:Math.sin(yaw)}
  }
  let prev=p
  for(let d=6;d<=498;d+=6){
    const q=sample(d)
    const strip=(u,v,h,k,c)=>b.quad(offset(prev,u,h),offset(prev,v,k),offset(q,v,k),offset(q,u,h),c)
    strip(-22.7,8.7,0,0,road)
    strip(-8.75,-5.25,.28,.28,grass[1])
    for(const side of [-1,1]){
      const x=side>0?8.7:-22.7
      strip(x,x,-6,.17,stone);strip(x,x+4*side,.17,.17,stone)
      strip(x+4*side,x+4*side,.17,-14,dark)
      if(d%12)for(const k of [-1.75,1.75]){
        const u=(side>0?0:-14)+k
        strip(u,u+.14,.026,.026,white)
      }
      if(d%36===0)lamp(b,q,side)
    }
    space.block({...q,x:q.x-7*q.c,z:q.z-7*q.s,y:q.y-1,city:true},40,9)
    prev=q
  }
  b.draw(scene,distanceFade(vc(),315,472)).name='Avenue continuation'
}
export function avenueEnds(scene,space){
  extend(scene,space,-1);extend(scene,space,1)
}
export function boulevard(scene,space,season,lamps){
  controlledLights(scene,space)
  space.lampAt=new Set()
  for(let m=0;m<current.length;m+=32){
    if(Math.abs(m-3737)<22||approachAt(m,1,2)||approachAt(m,-1,2)||intersections.some(a=>Math.abs(m-a.m)<a.width/2+5))continue
    space.lampAt.add(m)
    for(const side of [1,-1])lamps.push(new T.Vector3(...offset(at(m),side>0?4.34:-18.34,8.83)))
  }
  // G312 follows Shangyang Avenue. Use the physical approach of each
  // G242 ramp and the actual travel orientation to pick the turn arrow.
  const orientation=space.orientation||1,boards=[]
  for(const road of intersections){
    if(!road.name)continue
    const {side,m}=road
    if(road.ramp&&road.exit!==(orientation===1))continue
    const dir=side*orientation
    const title=road.ramp?((3737-m)*orientation>0?'南秦路':'工农路'):road.name
    const note=road.ramp?'G242':title==='民主路'&&side<0?'江滨路':'前方路口'
    let advance=road.ramp?94:m===5490&&dir<0?42:78
    while(advance<170&&approachAt(m-dir*advance,side,6))advance+=8
    boards.push([m-dir*advance,dir,side,title,note])
    if(m===5490)boards.push([m+dir*(dir>0?42:78),-dir,-side,title,'前方路口'])
  }
  const map=canvasMap(1024,boards.length*168,c=>{
    boards.forEach(([m,dir,side,title,note],i)=>{
      const y=i*168
      c.fillStyle='#f3f7ef';c.fillRect(0,y,1024,168)
      c.fillStyle='#124993';c.fillRect(6,y+6,1012,156)
      c.fillStyle='#f2f5f8';c.fillRect(502,y+19,3,130)
      c.textAlign='center'
      const panel=(x,label,cap,turn)=>{
        c.fillStyle='#fff'
        c.font='bold 71px Microsoft YaHei, sans-serif'
        c.fillText(label,x+42,y+88,337)
        c.font='bold 41px Microsoft YaHei, sans-serif'
        if(cap.startsWith('G')){
          c.fillRect(x-45,y+100,174,49)
          c.fillStyle='#af2736';c.fillRect(x-41,y+104,166,41)
          c.fillStyle='#fff'
        }
        c.fillText(cap,x+42,y+140,238)
        // Draw the arrow manually. WebView fallback fonts often omit ↰.
        const stem=x-177
        c.strokeStyle='#fff';c.lineWidth=12
        c.beginPath();c.moveTo(stem,y+137);c.lineTo(stem,y+(turn?94:42))
        if(turn&&cap==='G242')c.lineTo(stem+turn*42,y+48)
        else if(turn)c.quadraticCurveTo(stem,y+56,stem+turn*44,y+56)
        c.stroke()
        c.beginPath()
        if(turn&&cap==='G242'){
          c.moveTo(stem+turn*61,y+29);c.lineTo(stem+turn*15,y+38);c.lineTo(stem+turn*51,y+72)
        }else if(turn){
          c.moveTo(stem+turn*66,y+56);c.lineTo(stem+turn*29,y+31);c.lineTo(stem+turn*29,y+81)
        }else{
          c.moveTo(stem,y+27);c.lineTo(stem-24,y+64);c.lineTo(stem+24,y+64)
        }
        c.closePath();c.fill()
      }
      const right=dir===side
      panel(right?250:766,'商鞅大道','G312',0)
      panel(right?766:250,title,note,right?1:-1)
    })
  })
  const frames=new Batch(),signs=new Batch()
  for(const [i,[m,dir,side]] of boards.entries()){
    const p=at(m),x=kerb(side)+side*.31,u=x-side*5
    cube(frames,p,x,0,.23,7.45,.23,silver)
    cube(frames,p,u,7.23,10.2,.17,.17,silver)
    cube(frames,p,u,5.67,9.14,1.54,.16,dark)
    const v=(a,h)=>vertex(p,u+dir*a,h,-dir*.1)
    signs.quad(v(-4.55,5.68),v(4.55,5.68),v(4.55,7.18),v(-4.55,7.18),white,0,1-(i+1)/boards.length,1,1-i/boards.length)
  }
  frames.draw(scene,distanceFade(vc(),245,340),true)
  signs.draw(scene,distanceFade(new T.MeshBasicMaterial({map,side:T.DoubleSide}),235,324))
}
