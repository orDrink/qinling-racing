import {at,offset,widthAt,mix,clamp} from './track.js'

function smooth(x){
  const f=clamp(x,0,1)
  return f*f*(3-2*f)
}

// G312 west-facing ramps separate before the flyover. The two profiles
// start on the exact deck edges and then fall to the surveyed valley road.
// The active carriageway is exchanged in the reverse stage.
export function westApproach(id,driving,gates,space){
  const side=id===756753541?-1:1,rows=[]
  const start=at(6516).y
  for(let d=0;d<=156;d+=2){
    const m=6490+d,p=at(m),edge=side===driving?widthAt(m):12.68
    const taper=3.4*smooth(d/56),opening=side<0?29:16.15
    const gap=(opening-edge-3.4)*smooth((d-26)/159)
    const [x,,z]=offset(p,side*(edge+taper+gap))
    const y0=offset(p,side*edge)[1],y=d<=26?y0:mix(start,-67.7,(d-26)/130)
    const q={x,y,z,s:p.s,c:p.c,d,bank:p.bank,taper,gap}
    if(d<=76)q.lip=offset(p,side*edge)
    if(d<76){
      const i=m+(side>0)
      gates.add(i);space.gates.add(i)
    }
    rows.push(q)
  }
  return {rows,side}
}

// After the finish the surveyed centreline is sampled every four metres.
// Share its vertices up to the gore tip, without crossing onto the deck.
export function eastMerge(side,axis,driving){
  const rows=[]
  for(let j=4;j<=108;j++){
    const a=axis[j-1],b=axis[j+1],q=axis[j],dx=b.x-a.x,dz=b.z-a.z
    const r=Math.hypot(dx,dz),p={...q,s:dx/r,c:-dz/r,bank:0}
    // The southbound city arm runs further out than the return slip.
    // Leave space for the full-width fill below the bridge abutment.
    const gap=(10.02+(side>0?10:4)*(1-smooth((j-16)/56)))*(1-smooth((j-58)/32))
    const taper=3.45*(1-smooth((j-87)/21))
    const edge=8.53*side-4.265*driving
    const [x,,z]=offset(p,edge+side*(gap+taper))
    const y=mix(-77,q.y,smooth((j-30)/51))
    const row={...p,x,y,z,taper,gap}
    if(j>=81)row.lip=offset(p,edge)
    rows.push(row)
  }
  // A diverging verge has a different tangent from the bridge centreline.
  // Rotate the slip cross-sections into the curve and back into the exact
  // shared deck frame before the striped merge begins.
  for(let i=1;i<rows.length-1;i++){
    const p=rows[i],a=rows[i-1],b=rows[i+1]
    if(p.lip)break
    const dx=b.x-a.x,dz=b.z-a.z,r=Math.hypot(dx,dz),f=smooth((77-i)/19)
    p.c=mix(p.c,-dz/r,f);p.s=mix(p.s,dx/r,f)
    const n=Math.hypot(p.c,p.s)
    p.c/=n;p.s/=n
  }
  return rows
}

export function measure(line){
  let d=0
  for(let i=0;i<line.length;i++){
    const a=line[i-1],p=line[i]
    if(a)d+=Math.hypot(a.x-p.x,a.z-p.z)
    p.d=d
  }
  return line
}

// Fair the measured and station-derived halves together in metres.
// Recompute normals as well: simply interpolating centre positions
// leaves a sharp crease in each outer edge where the tangent changes.
export function fairSlip(line){
  const rows=line.map(q=>({...q}))
  const end=line.at(-1).d
  for(let i=1;i<line.length-1;i++){
    const p=line[i]
    if(p.d<=76||p.d>=end-62)continue
    let x=0,z=0,y=0,n=0
    for(let j=Math.max(i-24,0);j<=Math.min(i+24,rows.length-1);j++){
      const q=rows[j],w=Math.exp(-((q.d-p.d)**2)/700)
      n+=w;x+=w*q.x;z+=w*q.z;y+=w*q.y
    }
    const v=smooth((p.d-76)/54)*smooth((end-62-p.d)/44)
    p.x=mix(p.x,x/n,v);p.z=mix(p.z,z/n,v);p.y=mix(p.y,y/n,v)
  }
  for(let i=1;i<line.length-1;i++){
    const p=line[i],a=line[i-1],b=line[i+1]
    const dx=b.x-a.x,dz=b.z-a.z,k=Math.hypot(dx,dz)
    const t=smooth((p.d-74)/38)
    p.c=mix(p.c,-dz/k,t);p.s=mix(p.s,dx/k,t)
  }
  return measure(line)
}

// East interchange, in the G312 local frame. The roundabout centre
// corresponds to (773,349) in the 1477 px reference at 1.89 px/metre.
// Fit the measured loop once. Two-metre rows give each approach a
// continuous kerb, without increasing tessellation along the whole ramp.
const segments=240
function roundMouth(circle,arm,start,deg,half,reach){
  const sign=start?1:-1,line=arm.line,at=i=>line[start?i:line.length-1-i]
  const index=Math.round(-deg/360*segments)
  const arc=circle.line.slice(index-half,index+half+1)
  for(const p of arc.slice(1))p.openBefore=1
  if(start)arc.reverse()
  const edge=arc.map(p=>offset(p,circle.w)),[x,y,z]=edge[half]
  let n=1
  while(n<line.length-1&&Math.abs(at(n).d-at(0).d)<reach)n++
  const end=at(n),span=Math.hypot(end.x-x,end.z-z)
  // Curve the two edges separately. Both start tangent to the kerb and
  // leave the fillet tangent to the measured approach. The cross-sections
  // are reconstructed between them, including the true arc at the lip.
  const sides=[-1,1].map(k=>{
    const a=arc[k>0?arc.length-1:0],A=offset(a,circle.w)
    const turn=sign*k*(Math.hypot(A[0]-x,A[2]-z)-arm.w)*1.05
    const B=[A[0]+a.s*turn,A[2]-a.c*turn]
    const D=offset(end,k*arm.w)
    const C=[D[0]-sign*end.s*span*.53,D[2]+sign*end.c*span*.53]
    return t=>{
      const u=1-t
      const value=(a,b,c,d)=>a*u*u*u+3*t*u*u*b+3*t*t*u*c+t*t*t*d
      const slope=(a,b,c,d)=>u*u*(b-a)+2*t*u*(c-b)+t*t*(d-c)
      const args=[[A[0],B[0],C[0],D[0]],[A[2],B[1],C[1],D[2]]]
      const [dx,dz]=args.map(a=>slope(...a)),h=k*sign/Math.hypot(dx,dz)
      return {x:value(...args[0]),z:value(...args[1]),nx:-dz*h,nz:dx*h}
    }
  })
  const count=Math.ceil(span/2.6)+6,rows=[]
  const bowX=x-.5*(edge[0][0]+edge.at(-1)[0]),bowZ=z-.5*(edge[0][2]+edge.at(-1)[2])
  for(let i=0;i<count;i++){
    const t=i/count,curb=sides.map(f=>f(t)),[l,r]=curb
    const dx=r.x-l.x,dz=r.z-l.z,length=Math.hypot(dx,dz)
    // The arc lies outside its chord. Carry its sagitta through the first
    // rows as well, otherwise the deck doubles back for the first metre.
    const fall=(1-t)**3
    const q={x:(l.x+r.x)*.5+fall*bowX,z:(l.z+r.z)*.5+fall*bowZ,y,
      c:dx/length,s:dz/length,bank:0,flare:Math.max(arm.w,length*.5),curb,
      bowX:bowX*fall,bowZ:bowZ*fall,kerb:smooth((1-t)*4)}
    if(i===0)q.join=edge
    rows.push(q)
  }
  if(start)line.splice(0,n,...rows)
  else line.splice(line.length-n,n,...rows.reverse())
  arm.rotary=true
  measure(line)
  const d=at(0).d,next=at(count+1)
  const rise=(next.y-end.y)*(end.d-d)/(next.d-end.d)
  for(const q of rows){
    const t=(q.d-d)/(end.d-d)
    q.y=mix(y,end.y,smooth(t))+rise*t*t*(t-1)
  }
}

export function joinRoundabout(roads){
  const get=id=>roads.find(r=>r.id===id)
  // Resample the free middle of each hook *after* its two taper ends
  // have been fitted. Keep every surveyed contact with its parent deck.
  for(const id of [357430957,357430958]){
    const line=get(id).line,copy=line.map(p=>({...p}))
    let last=line.length-1
    while(line[last].lip)last--
    const lo=line.find(p=>!p.lip).d,hi=line[last].d
    for(let i=1;i<line.length-1;i++){
      const p=line[i],f=smooth(Math.min(p.d-lo,hi-p.d)/36)
      if(!f)continue
      let x=0,z=0,w=0
      for(let j=Math.max(0,i-7);j<=Math.min(line.length-1,i+7);j++){
        const q=copy[j],t=Math.exp(-((p.d-q.d)**2)/270)
        x+=q.x*t;z+=q.z*t;w+=t
      }
      p.x=mix(p.x,x/w,f);p.z=mix(p.z,z/w,f)
    }
    for(let i=1;i<line.length-1;i++){
      const p=line[i],a=line[i-1],b=line[i+1]
      if(p.lip)continue
      const dx=b.x-a.x,dz=b.z-a.z,t=smooth(Math.min(p.d-lo,hi-p.d)/22)
      const r=Math.hypot(dx,dz)
      p.c=mix(p.c,-dz/r,t);p.s=mix(p.s,dx/r,t)
    }
    measure(line)
  }
  const circle=get(756753535)
  circle.round=true
  circle.fixed=true
  circle.w=6.15
  circle.line=measure(Array.from({length:segments+1},(_,i)=>{
    const a=-2*Math.PI*(i%segments)/segments,c=Math.cos(a),s=Math.sin(a)
    return {x:2927+63*c,z:1387+63*s,y:-77,c,s,bank:0}
  }))
  for(const [id,start,deg,half,reach] of [
    [756753541,false,-121.5,6,66],[756753545,false,-169,6,69],
    [756753546,true,-342,6,148],[756753547,true,-289,6,145],
    [357430945,true,-247,8,69],['luhe-local',false,-103.5,4,67],
    [357430946,false,-85.5,5,72],[357430947,true,-69,5,69]]){
    const arm=get(id)
    arm.oneWay=id!==357430945
    arm.divided=id===357430945
    arm.flow=id===756753541||id===756753546?-1:1
    arm.under=true
    roundMouth(circle,arm,start,deg,half,reach)
  }
  // The north arm is connected to G242 by northFork in yangtai.js.
  const through=roads.find(r=>r.id===1093721179&&r.fixed)
  const south=get(1093721179).line[0],north=through.line[0]
  south.c=-north.c;south.s=-north.s
  north.connected=south.connected=true
}

// Grounded vegetation on dry, unoccupied ground. The first bridge is
// deliberately omitted by the normal roadside seeder. Use pockets of trees
// behind the abutment and along both sides of the isolated workshops.
export function bankPlanting(space,ground,exitAxis){
  const canopy=space.canopy??=[],low=space.banks??=[]
  const plant=(x,z,shrub)=>{
    const q={x,z,c:1,s:0}
    if(space.occupied(x,z)||space.nearRiver(q,9,9)||space.nearLane(x,null,z)||
       space.roadConflict(q,5,5)||space.cultivated(x,z))return
    const y=ground(x,z)
    if(!Number.isFinite(y))return
    if(shrub)low.push([x,y,z,3,1.6+.63*Math.cos(x+z)])
    else canopy.push([x,y,z])
  }
  const pitch=space.mobile?10:7
  // Mixed scrub in the wedges behind the west slip, around the village
  // and on the low side of the old national road at Yangtai.
  for(const [x,z,w,d] of [[2834,1485,46,67],[3006,1333,35,52],[-988,-1010,41,95],[-965,-870,30,26]]){
    for(let i=0;i<(space.mobile?23:46);i++){
      const a=i*2.4,r=Math.sqrt((i*.618+.14)%1)
      plant(x+w*r*Math.sin(a),z+d*r*Math.cos(a),i%3===0)
    }
  }
  for(const [from,to,lo,hi] of [[773,1065,22,127],[244,456,25,81],[2082,2370,22,119],[6520,6860,20,76]]){
    for(let m=from;m<=to;m+=pitch)for(let u=lo;u<=hi;u+=pitch){
      const t=u*17.31+m*7.55
      if(Math.cos(.052*m+.042*u)+Math.sin(.087*u-.032*m)+Math.cos(t)<-.95)continue
      const [x,,z]=offset(at(m+Math.sin(t)*pitch*.39),u+Math.cos(t*1.3)*pitch*.43)
      plant(x,z,Math.cos(t+.3)>.68)
    }
  }
  // Continue beyond the finish. Place shrubs on the sloping centre
  // fill only until the two slips close in; use taller trees outside.
  for(let i=3;i<=91;i+=space.mobile?3:2){
    const p=exitAxis[i],a=exitAxis[i-1],b=exitAxis[i+1],dx=b.x-a.x,dz=b.z-a.z
    for(const k of [-1,1])for(const u of [14,36,48,61,76]){
      const phase=Math.sin(i*12.8+k*u)
      if(u===14&&i>59||u>14&&phase<-.58)continue
      const r=(k*(u+(u===14?.63:4)*phase)-4.265*space.orientation)/Math.hypot(dx,dz)
      plant(p.x-r*dz,p.z+r*dx,u===14||phase>.81)
    }
  }
  // A windbreak immediately below the pads hides the bare uphill
  // retaining edge. Leave the entrances and the downhill valley open.
  for(let i=0;i<(space.mobile?14:25);i++){
    const p=at(979+Math.sin(i*2.41)*4.6)
    const [x,,z]=offset(p,36+i*(space.mobile?3.55:2.08))
    const y=ground(x,z)
    if(Number.isFinite(y)&&!space.occupied(x,z)&&!space.cultivated(x,z))
      canopy.push([x,y,z,'street'])
  }
  for(let i=0;i<(space.mobile?46:78);i++){
    const angle=i*2.4,r=17+34*Math.abs(Math.cos(i*.39))
    plant(2927+r*Math.sin(angle),1387+r*Math.cos(angle),i%3===0)
  }
}
