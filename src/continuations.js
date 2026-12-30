import dirtEnds from './data/dirtEnds.json'
import {unzlibSync} from 'three/examples/jsm/libs/fflate.module.js'
import archive from './data/continuations.bin'
import {Float32BufferAttribute} from 'three'
import {Batch,vc,col,cube} from './geometry.js'
import {embankment} from './embankments.js'
import {current,offset,clamp} from './track.js'
import {distanceFade} from './transition.js'

const links=JSON.parse(new TextDecoder().decode(unzlibSync(archive)))
const cell=(x,z)=>Math.floor(x/36)+Math.floor(z/36)*2048

// The original DEM follows the bank beside G312 and has a 16 m rise
// in the middle of the east merge. Retain the surveyed horizontal curve.
export function ringExit(p){
  const [,deltas]=links.ring[1],axis=[{...p}]
  let raw=p.y
  for(let i=0;i<deltas.length;i+=3){
    const a=axis.at(-1),d=(1+i/3)*4
    raw+=deltas[i+2]*.1
    const t=clamp(d/615,0,1),y=p.y+(-79.4-p.y)*t*t*(3-2*t)
    const f=clamp((d-555)/110,0,1)
    axis.push({x:a.x+deltas[i]*.1,z:a.z+deltas[i+1]*.1,y:y+(raw-y)*f*f*(3-2*f)})
  }
  // Quantised 4 m survey deltas turn the normals on the roadside ramps
  // into a sawtooth. Low-pass the measured corridor before fitting it.
  const rawAxis=axis.slice()
  for(let i=1;i<axis.length-1;i++){
    const n=Math.min(16,i,axis.length-i-1)
    let x=0,z=0,weight=0
    for(let j=-n;j<=n;j++){
      const a=rawAxis[i+j],f=1+Math.cos(Math.PI*j/(n+1))
      x+=a.x*f;z+=a.z*f;weight+=f
    }
    axis[i]={x:x/weight,z:z/weight,y:axis[i].y}
  }
  // Splice the straight bridge into the first steady bend in the survey.
  // A short cross-fade between two positions steers past the target then
  // steers back. A quintic matches position, tangent and curvature at
  // both ends. Only the un-timed section beyond the finish is replaced.
  const end=68,a=axis[end-1],b=axis[end],c=axis[end+1]
  const span=Math.hypot(b.x-p.x,b.z-p.z)
  function splice(k,slope,curvature){
    const v=slope*span,w=curvature*span*span
    const R=b[k]-p[k]-v-.5*w,Q=.5*end*(c[k]-a[k])-v-w,P=end*end*(a[k]+c[k]-2*b[k])-w
    const h=10*R-4*Q+.5*P,j=-15*R+7*Q-P,l=6*R-3*Q+.5*P
    for(let i=1;i<end;i++){
      const t=i/end
      axis[i][k]=p[k]+t*(v+t*(.5*w+t*(h+t*(j+t*l))))
    }
  }
  splice('x',p.s,p.bend*p.c)
  splice('z',-p.c,p.bend*p.s)
  return axis
}

// Split the approach from the timed road. Neither the physics search nor a
// player's old ghost can wander onto these scenery-only way continuations.
export function continuation(scene,space,dir,p,hw,driving){
  const data=(links[current.key]||dirtEnds[current.key])?.[dir>0?1:0]
  if(!data)return
  const [ways,deltas]=data,ring=current.key==='ring',village=current.key==='xiong'||current.loose
  const east=ring&&dir>0,axis=east?ringExit(p):[{...p}],lanes=ring?[0,-8.53*driving]:[0]
  if(!east)for(let j=0;j<deltas.length;j+=3){
    const a=axis[axis.length-1]
    axis.push({x:a.x+deltas[j]*.1,z:a.z+deltas[j+1]*.1,y:a.y+deltas[j+2]*.1})
  }
  const tex=new Batch(),apron=new Batch(),side=new Batch(),paint=new Batch()
  const stone=col(0x888279),zinc=col(0xafb7b8),white=col(0xf6f3df),amber=col(0xffb419)
  const sand=col(0x9b8669),asphalt=col(0xe5e7ee)
  const grid=space.linkGrid??=new Map(),banks=new Map()
  const mid=ring?-4.265*driving:0
  // Match both unequal bridge decks at the timing line. The far deck is
  // 8.30 m wide and the active one uses the course width. Bring paint,
  // shoulders and rails out to the paired 8.53 m section over 80 m.
  const transition=i=>{
    if(!east||i>=20)return 0
    const t=i/20
    return 1-t*t*(3-2*t)
  }
  // Continue the race texture's ten-metre repeat through the finish and
  // mirror its station direction on the approach to the start line.
  const phase=dir>0?current.length/10:0
  const center=col(0x656d72),screen=col(0x356345),concrete=col(0x949387)
  let previous=offset(p,mid)
  for(let j=1;j<axis.length;j++){
    const q=axis[j],last=axis[j-1],next=axis[j+1]||q,dx=next.x-last.x,dz=next.z-last.z
    const k=dir/Math.max(.05,Math.hypot(dx,dz))
    q.c=-dz*k;q.s=dx*k;q.bank=p.bank*Math.max(0,1-j/9)
    q.grade=(next.y-last.y)*k
    const half=ring?4.265:hw
    const [x,y,z]=offset(q,mid),r=ring?9:hw+.83
    if(j%2||j===axis.length-1)space.clear(q,mid,r*2+3,10)
    const [x0,y0,z0]=previous,dx0=x-x0,dz0=z-z0
    const seg={x:x0,y:y0,z:z0,dx:dx0,dy:y-y0,dz:dz0,r,inv:1/Math.max(.001,dx0*dx0+dz0*dz0),first:j===1}
    const id=cell(x,z)
    for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
      const key=id+a+b*2048
      if(!grid.has(key))grid.set(key,[])
      grid.get(key).push(seg)
    }
    previous=[x,y,z]
    const strip=(batch,l,r,h,t,c,shift=0)=>batch.quad(offset(last,l+shift,h),offset(last,r+shift,t),offset(q,r,t),offset(q,l,h),c,0,(j-1)*.4,1,j*.4)
    const prev=transition(j-1),nextWeight=transition(j)
    for(const u of lanes){
      const dw=(u?4.15:hw)-half
      const w=!east&&j===1&&ring?hw:half+dw*prev,endWidth=half+dw*nextWeight
      tex.quad(offset(last,u-w),offset(last,u+w),offset(q,u+endWidth),offset(q,u-endWidth),asphalt,0,phase+dir*(j-1)*.4,1,phase+dir*j*.4)
      if(!village&&j%3!==0)strip(paint,u-.069,u+.069,.019,.019,ring?white:amber)
      if(hw>5&&j%3!==0)for(const s of [-1,1])strip(paint,3.42*s,3.55*s,.018,.018,white)
      for(const s of [-1,1]){
        if(!village){
          const d=current.key==='xiane'?.3:.206
          const shift=u?3.30-(half-d):dw,base=half-d+shift*nextWeight
          strip(paint,u+s*base,u+s*(base+(current.key==='xiane'?.09:.132)),.014,.014,white,s*shift*(prev-nextWeight))
        }
        if(ring&&s*driving*(u? -1:1)<0)continue
        const edge=u+s*endWidth,railDelta=(u?4.02:hw+.49)-(half+.51)
        const rail=u+s*(half+.51+railDelta*nextWeight),railShift=s*railDelta*(prev-nextWeight)
        const lip=edge+.83*s,lipIn=east?u+s*(w+.83):lip
        if(east&&j===82){embankment(space,banks.get(s));banks.delete(s)}
        if(east&&j>81&&j<=108)continue
        if(village)strip(side,edge,lip,0,-.06,sand)
        else apron.quad(offset(last,u+s*w),offset(last,lipIn,-.06),offset(q,lip,-.06),offset(q,edge),col(0xffe4be),
          s>0?1:0,phase+dir*(j-1)*.4,s>0?.92:.08,phase+dir*j*.4)
        // The shoulder ends in the actual ground, including the outside
        // of a bend visible from the opposite side of a valley.
        const section=a=>{const x=a===last?lipIn:lip;return [offset(a,x,-.06),offset(a,x+s*3.2)]}
        if(!banks.has(s))banks.set(s,[section(last)])
        banks.get(s).push(section(q))
        if(east&&j>=81&&j<=108)continue
        // The opposite side of the bridge has a concrete parapet, not
        // a corrugated rail. Run it up to the merge opening.
        if(east&&u&&j<81){
          strip(side,rail,rail,-.2,1.07,zinc,railShift)
          strip(side,rail,rail+.20*s,1.07,1.07,white,railShift)
          continue
        }
        if(j<92&&!space.lite){
          strip(side,rail,rail-s*.06,.4,.49,zinc,railShift)
          strip(side,rail-s*.06,rail,.49,.57,center,railShift)
          strip(side,rail,rail-s*.06,.57,.66,zinc,railShift)
          strip(side,rail-s*.06,rail,.66,.73,stone,railShift)
        }else strip(side,rail,rail,.4,.73,zinc,railShift)
        strip(side,rail,rail+s*.13,.73,.74,white,railShift)
        if(j<92||!(j%2))cube(side,q,rail+s*.085,-.16,.12,.87,.12,center)
        if(j%4===1){
          cube(side,q,rail,.71,.105,.21,.12,white)
          cube(side,q,rail,.81,.11,.08,.128,amber)
        }
      }
    }
    if(east){
      if(prev)strip(side,mid-.63,mid+.63,-.025,-.025,center)
      // Match the solid central barrier and its crown at the last joint.
      const left=-4.13*driving,right=-4.43*driving
      strip(side,left,left,-.12,1.01,concrete)
      strip(side,right,right,-.12,1.01,concrete)
      strip(side,left,right,1.01,1.01,white)
      if(j<60){
        cube(side,last,-4.25*driving,1,.12,.63,.4,screen)
        if(j%5===0)cube(side,last,-4.095*driving,.75,.095,.18,.22,amber)
      }
    }else if(ring)strip(side,mid-.23,mid+.23,.01,.77,zinc)
  }
  for(const row of banks.values())embankment(space,row)
  const deck=vc(),marks=vc()
  marks.polygonOffset=true;marks.polygonOffsetFactor=-1;marks.polygonOffsetUnits=-1
  ;(space.linkDecks??=[]).push({deck,village})
  const pavement=tex.draw(scene,deck)
  pavement.userData.continuationDir=dir
  pavement.geometry.setAttribute('uv',new Float32BufferAttribute(tex.uv,2))
  const skirt=apron.draw(scene,deck)
  if(skirt)skirt.geometry.setAttribute('uv',new Float32BufferAttribute(apron.uv,2))
  const meshes=[pavement,skirt,side.draw(scene,vc()),paint.draw(scene,marks)].filter(Boolean)
  for(const m of meshes){
    m.name='road continuation';m.userData.ways=ways
    if(m!==skirt)distanceFade(m.material,520,708)
  }
}

// Terrain samples away from the timed road can be 70 m apart. Grade
// against the closest segment after refining just the crossing triangles.
// Split decisions depend on the edge alone so adjacent faces share every
// midpoint. Keep source triangle IDs for the field archive.
export function fitContinuations(land,space){
  const grid=space.linkGrid
  if(!grid&&!space.refineStreet)return land
  const {xyz,ids,uv,color}=land
  const step=7
  const n=xyz.length/3,extra=[],paint=[],texture=[],faces=[],splits=new Map()
  const coord=(i,k)=>i<n?xyz[3*i+k]:extra[3*(i-n)+k]
  const tint=(i,k)=>i<n?color[3*i+k]:paint[3*(i-n)+k]
  const nearest=(x,z)=>{
    const list=grid?.get(cell(x,z))
    if(!list)return
    let d2=Infinity,height,edge,behind
    for(const s of list){
      const u=x-s.x,v=z-s.z,f=(u*s.dx+v*s.dz)*s.inv
      const t=clamp(f,0,1),r=(u-t*s.dx)**2+(v-t*s.dz)**2
      if(r>=d2)continue
      d2=r;height=s.y+s.dy*t;edge=s.r
      behind=s.first&&f<0?-f/Math.sqrt(s.inv):0
    }
    return {gap:Math.sqrt(d2)-edge,height,behind}
  }
  function split(a,b){
    const x=coord(a,0),z=coord(a,2),u=coord(b,0)-x,v=coord(b,2)-z
    const l2=u*u+v*v
    if(l2<=9)return 0
    const mx=x+.5*u,mz=z+.5*v
    const street=space.refineStreet?.(mx,mz,l2)
    if(!street&&(l2<=step*step||!grid?.has(cell(mx,mz))))return 0
    const key=Math.min(a,b)*1048576+Math.max(a,b)
    if(splits.has(key))return splits.get(key)
    const q=!street&&nearest(mx,mz),l=Math.sqrt(l2)
    const distance=q?Math.max(q.gap,q.behind)-l*.5:0
    if(!street&&(distance>30||l<step+.68*Math.max(0,distance))){
      splits.set(key,0)
      return 0
    }
    const i=n+extra.length/3
    extra.push(mx,(coord(a,1)+coord(b,1))*.5,mz)
    texture.push(mx/26,mz/26)
    for(let k=0;k<3;k++)paint.push((tint(a,k)+tint(b,k))*.5)
    splits.set(key,i)
    return i
  }
  // Split all marked edges together to avoid creating elongated fans.
  const length2=(u,v)=>(coord(u,0)-coord(v,0))**2+(coord(u,2)-coord(v,2))**2
  function refine(a,b,c,ab,bc,ca){
    if(!ab&&!bc&&!ca){faces.push(a,b,c);return}
    if(!ab)return refine(b,c,a,bc,ca,ab)
    if(!bc&&ca)return refine(c,a,b,ca,ab,bc)
    if(!bc){
      // Both untouched sides already satisfy their local resolutions. At
      // a coarse/fine boundary a new median can be longer than the edge
      // being split. Keep it intact in that case to prevent endless fans.
      const mid=length2(ab,c)<length2(a,b)*.95?split(ab,c):0
      refine(a,ab,c,split(a,ab),mid,0)
      refine(ab,b,c,split(ab,b),0,mid)
      return
    }
    sub(ab,b,bc)
    if(!ca){
      // A sliver on the edge of a road cut can grow an endless sequence
      // of long internal edges. Bisect on the shorter diagonal, preserving
      // the shared boundary decisions (including the unsplit CA edge).
      const left=length2(a,bc),right=length2(ab,c),max=.95*Math.max(length2(a,b),length2(b,c))
      const inner=split(ab,bc)
      if(left<right){
        const mid=left<max?split(a,bc):0
        refine(a,ab,bc,split(a,ab),inner,mid)
        refine(a,bc,c,mid,split(bc,c),0)
      }else{
        const mid=right<max?split(ab,c):0
        refine(a,ab,c,split(a,ab),mid,0)
        refine(ab,bc,c,inner,split(bc,c),mid)
      }
      return
    }
    sub(a,ab,ca);sub(c,ca,bc);sub(ab,bc,ca)
  }
  function sub(a,b,c){refine(a,b,c,split(a,b),split(b,c),split(c,a))}
  const original=new Map()
  for(let j=0;j<ids.length;j+=3){
    const a=ids[j],b=ids[j+1],c=ids[j+2]
    if(a===b||b===c||c===a)continue
    const ab=split(a,b),bc=split(b,c),ca=split(c,a)
    if(!ab&&!bc&&!ca)continue
    original.set(j,[a,b,c])
    ids[j+1]=ids[j+2]=a
    refine(a,b,c,ab,bc,ca)
  }
  space.sourceFaces=original
  function join(a,b,Type=Float32Array){
    const out=new Type(a.length+b.length)
    out.set(a);out.set(b,a.length)
    return out
  }
  const pos=join(xyz,extra)
  for(let i=0;i<pos.length;i+=3){
    const x=pos[i],y=pos[i+1],z=pos[i+2],q=nearest(x,z)
    if(!q||q.gap>55||q.behind>9)continue
    const delta=Math.max(0,q.gap),top=q.height-.62+.65*Math.max(0,delta-step*.6)
    const bed=clamp(y,q.height-1.05-delta*.47,top)
    // Do not raise the live carriageway, water or tunnel portals behind the join.
    if(bed>y&&(q.behind||space.nearLane(x,null,z)))continue
    const t=clamp(Math.min((55-delta)/23,(9-q.behind)/5),0,1)
    pos[i+1]=y+(bed-y)*t*t*(3-2*t)
  }
  return {xyz:pos,color:join(color,paint),uv:join(uv,texture),
    ids:join(ids,faces,pos.length/3>=65536?Uint32Array:Uint16Array)}
}

// Triangulating the convex hull of a cropped survey makes long thin walls
// across valley mouths. Drop only slivers on the crop boundary. Leave
// triangle IDs in place for the field barycentrics, then add the DEM apron.
export function ridgelines(key,xyz,index,uv,color,grade,winter){
  const strips=links.hills[key]
  const n=xyz.length/3,extra=(strips?.length||0)*61*36
  const ids=new (n+extra>=65536?Uint32Array:Uint16Array)(index.length+(strips?.length||0)*60*35*6)
  ids.set(index)
  for(let i=0;i<index.length;i+=3){
    const a=ids[i]*3,b=ids[i+1]*3,c=ids[i+2]*3
    if(Math.max(Math.abs(xyz[a]),Math.abs(xyz[a+2]))<7600)continue
    const u=xyz[b]-xyz[a],v=xyz[b+2]-xyz[a+2],w=xyz[c]-xyz[a],t=xyz[c+2]-xyz[a+2]
    const d=Math.max(u*u+v*v,w*w+t*t,(u-w)**2+(v-t)**2)
    if(d>440**2||d>120**2&&Math.abs(u*t-v*w)<.08*d)ids[i+1]=ids[i+2]=ids[i]
  }
  if(!extra)return {xyz,ids,uv,color}
  const grow=(a,n)=>{const out=new Float32Array(a.length+n*extra);out.set(a);return out}
  xyz=grow(xyz,3);uv=grow(uv,2);color=grow(color,3)
  let i=n,k=index.length
  const base=col(winter?0xcbd6d2:0x546d53)
  for(const [axis,s,across,data] of strips){
    let y=0
    for(let j=0;j<data.length;j++,i++){
      const a=j%36,b=Math.floor(j/36),d=s*(7750+a*100),u=across-3300+b*110
      const x=axis?u:d,z=axis?d:u
      y+=4*data[j]
      const h=grade(x,z,y-Math.max(0,3-a)*18-6)
      xyz.set([x,h,z],i*3);uv.set([x/26,z/26],i*2)
      const f=.92+.16*Math.sin(x+z)
      color.set([base.r*f,base.g*f,base.b*f],i*3)
      if(a&&b){
        const A=i-37,B=i-36,C=i,D=i-1
        ids.set((axis?-s:s)>0?[A,B,C,A,C,D]:[A,D,C,A,C,B],k);k+=6
      }
    }
  }
  return {xyz,ids,uv,color}
}
