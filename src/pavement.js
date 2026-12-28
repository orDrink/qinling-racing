// Subtract the occupied pavement in plan, preserving shared edge vertices,
// height and station UVs. This runs once when constructing a junction.
import {offset,at,widthAt,points,clamp,mix} from './track.js'
import {roadSteps} from './alignment.js'
const cell=(x,z)=>Math.floor(x/12)+Math.floor(z/12)*8192
const cross=(a,b,p)=>(b[0]-a[0])*(p[2]-a[2])-(b[2]-a[2])*(p[0]-a[0])
function difference(poly,face,out){
  // Convex clipping. Each rejected half plane owns its outside piece.
  const {nodes,side}=face
  for(let i=0;i<4;i++){
    const a=nodes[i],b=nodes[(i+1)%4]
    if(poly.every(p=>side*cross(a,b,p)<1e-7)){out.push(poly);return}
  }
  for(let i=0;i<4&&poly.length>=3;i++){
    const a=nodes[i],b=nodes[(i+1)%4],keep=[],cut=[]
    let p=poly.at(-1),u=side*cross(a,b,p)
    for(const q of poly){
      const v=side*cross(a,b,q)
      if((u<0)!==(v<0)){
        const t=u/(u-v),hit=p.map((x,j)=>mix(x,q[j],t))
        cut.push(hit);keep.push(hit)
      }
      ;(v<0?cut:keep).push(q)
      p=q;u=v
    }
    if(cut.length>2)out.push(cut)
    poly=keep
  }
}
export function surveyStrip(start,end){
  const row=[]
  for(let m=start;m<end;m+=2){
    const w=widthAt(m),n=roadSteps(points[m/2],points[m/2+1],w)
    for(let i=0;i<n;i++){
      const d=m+i*2/n
      row.push({...at(d),m:d,width:mix(w,widthAt(m+2),i/n)})
    }
  }
  row.push({...at(end),m:end,width:widthAt(end)})
  return row
}
// Distance to the white line, measured from the centre. Keep it at
// the lane boundary as the emergency shoulder widens.
function stripe(p,kind){
  if(kind==='shore')return p.width-.255
  return p.width>3.6&&kind!=='link'?3.46+(p.width-3.6)*.29/2.45:p.width-.14
}
export function pavementIndex(){
  const bins=new Map(),edges=[],strips=[]
  function add(row,order,kind){
    for(let i=1;i<row.length;i++){
      const a=row[i-1],b=row[i]
      const nodes=[offset(a,-a.width),offset(a,a.width),offset(b,b.width),offset(b,-b.width)]
      const u=stripe(a,kind),v=stripe(b,kind)
      const inner=[offset(a,-u),offset(a,u),offset(b,v),offset(b,-v)]
      const face={nodes,side:Math.sign(cross(...nodes)),order,a,b,inner,kind}
      strips.push(face)
      for(const j of [1,3])edges.push([nodes[j],nodes[(j+1)%4]])
      const k=cell(a.x,a.z)
      if(!bins.has(k))bins.set(k,[])
      bins.get(k).push(face)
    }
  }
  function nearby(x,z,order){
    const k=cell(x,z),faces=[]
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const list=bins.get(k+i+8192*j)
      if(list)for(const face of list)if(face.order<order)faces.push(face)
    }
    return faces
  }
  function profile(v,faces,except){
    let gap=10,y=v[1]
    for(const {a,b,order} of faces){
      if(order===except)continue
      const dx=b.x-a.x,dz=b.z-a.z,x=v[0]-a.x,z=v[2]-a.z
      const t=clamp((x*dx+z*dz)/(dx*dx+dz*dz||1),0,1)
      const r=Math.hypot(x-dx*t,z-dz*t)-mix(a.width,b.width,t)
      if(r>=gap)continue
      const side=(x-dx*t)*a.c+(z-dz*t)*a.s>0?1:-1
      gap=r;y=mix(a.y+side*a.width*a.bank,b.y+side*b.width*b.bank,t)
    }
    return {gap,y}
  }
  function fit(v,faces){
    const {gap,y}=profile(v,faces)
    // A normal projection onto the centreline is slightly wrong on
    // changing crossfall and tapers. Snap cuts to the actual edge.
    if(Math.abs(gap)<1.2)for(const {nodes} of faces)for(const j of [1,3]){
      const p=nodes[j],q=nodes[(j+1)%4]
      const dx=q[0]-p[0],dz=q[2]-p[2],x=v[0]-p[0],z=v[2]-p[2]
      if(Math.abs(x*dz-z*dx)>.00001)continue
      const k=(dx*x+dz*z)/(dx*dx+dz*dz||1)
      if(k>=-1e-6&&k<=1.000001){v[1]=mix(p[1],q[1],k);return v}
    }
    const t=clamp(1-gap/6,0,1)
    v[1]=mix(v[1],y,t*t*(3-2*t))
    return v
  }
  function pave(batch,poly,faces,color){
    let pieces=[poly]
    for(const f of faces){
      const out=[]
      for(const p of pieces)difference(p,f,out)
      pieces=out
      if(!pieces.length)return
    }
    for(const shape of pieces){
      // A cut vertex can belong to several pieces. Apply the height
      // blend just once to each copy, independent of clipping order.
      for(let i=0;i<shape.length;i++)shape[i]=fit(shape[i].slice(),faces)
      const emit=(a,b,c,d)=>{
        batch.quad(a,b,c,d,color)
        for(const p of [a,b,c,d])batch.uv.push(p[3],p[4])
      }
      if(shape.length===4)emit(...shape)
      else for(let i=2;i<shape.length;i++){
        if(Math.abs(cross(shape[0],shape[i-1],shape[i]))>1e-7)
          emit(shape[0],shape[i-1],shape[i],shape[i])
      }
    }
  }
  // Trace the actual hole left by the three intersecting strips. Both
  // the curb and the garden have the same changing grade as the edges.
  function island(x,z){
    const rim=[]
    const local=edges.filter(([a])=>Math.abs(a[0]-x)<72&&Math.abs(a[2]-z)<72)
    for(let i=0;i<144;i++){
      const a=i*Math.PI/72,u=Math.cos(a),v=Math.sin(a)
      let r=70,h
      for(const [p,q] of local){
        const dx=q[0]-p[0],dz=q[2]-p[2],det=u*dz-v*dx
        if(Math.abs(det)<1e-8)continue
        const t=((p[0]-x)*v-(p[2]-z)*u)/det
        if(t<0||t>1)continue
        const d=((p[0]-x)*dz-(p[2]-z)*dx)/det
        if(d>0&&d<r){r=d;h=mix(p[1],q[1],t)}
      }
      if(h==null||r<1.1)return
      rim.push({u,v,r,h})
    }
    return rim
  }
  // Clip both centre lines of the paint against the SAME inset polygons.
  // The retained runs meet at exact line intersections even on skew forks.
  function margins(batch,paint,gates){
    for(const {a,b,inner,kind,order} of strips){
      const near=nearby(a.x,a.z,Infinity).filter(r=>r.order!==order)
      const prior=near.filter(r=>r.order<order)
      for(const k of [-1,1]){
        if(!order&&!gates?.has(2*Math.floor(a.m/2)+(k>0)))continue
        const p=inner[k>0?1:0],q=inner[k>0?2:3]
        let runs=[[0,1]]
        for(const {inner:poly,side,order:other} of near){
          let l=0,h=1
          for(let i=0;i<4;i++){
            const A=poly[i],B=poly[(i+1)%4]
            const x=side*cross(A,B,p),y=side*cross(A,B,q)
            if(x<0&&y<0||other>order&&Math.max(Math.abs(x),Math.abs(y))<1e-8){l=1;break}
            if(x<0)l=Math.max(l,x/(x-y))
            else if(y<0)h=Math.min(h,x/(x-y))
          }
          if(h<=l)continue
          const left=[]
          for(const [s,e] of runs){
            if(s<l)left.push([s,Math.min(e,l)])
            if(e>h)left.push([Math.max(s,h),e])
          }
          runs=left
          if(!runs.length)break
        }
        const point=(t,d)=>{
          const v=[0,1,2].map(i=>mix(p[i],q[i],t))
          v[0]+=mix(a.c,b.c,t)*d;v[2]+=mix(a.s,b.s,t)*d
          v[1]+=mix(a.bank,b.bank,t)*d
          if(prior.length)fit(v,prior)
          v[1]+=.022
          return v
        }
        const w=kind==='shore'?.05:.069
        for(const [l,h] of runs)if(h-l>1e-6){
          batch.quad(point(l,-w),point(l,w),point(h,w),point(h,-w),paint)
        }
      }
    }
  }
  return {add,nearby,profile,fit,pave,island,margins}
}
