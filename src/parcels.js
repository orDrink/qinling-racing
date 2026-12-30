import * as T from 'three'
import {crops} from './cultivation.js'
import {cropDetails} from './cropDetails.js'
import {Batch,col,vc,cube} from './geometry.js'
import {contours} from './contours.js'
import {visibleRelief} from './mobile.js'
import {distanceFade} from './transition.js'
import {current,points} from './track.js'
import {canvasMap} from './car.js'
import parcels from './data/parcels.json'
import song from './data/song/fields.bin'
import ma from './data/ma/fields.bin'
import arrow from './data/arrow/fields.bin'
import lake from './data/lake/fields.bin'
import xiane from './data/xiane/fields.bin'
import qin from './data/qin/fields.bin'
import ring from './data/ring/fields.bin'

const buffers={song,ma,arrow,lake,xiane,qin,ring}

// Sweep a low earth bank around the exterior, never along the internal
// triangulation. Shared tangent bisectors close each corner. The feet
// sink into the graded terrain so a sloping verge cannot float.
function fieldBanks(edges,space,winter,lite,buffers){
  const {positions,tints,uv,cultivation,indices,margins,near}=buffers
  const compact=lite||space.mobile,ends=new Map()
  const profile=compact?[[-1,-.16],[-.22,.93],[.22,.93],[1,-.16]]:
    [[-1,-.13],[-.63,.31],[-.32,.88],[0,1],[.33,.91],[.68,.33],[1,-.13]]
  function join(a,nx,nz){
    const id=Math.round(a[0]*100)+Math.round(a[2]*100)*1e7
    const v=ends.get(id)??{x:0,z:0}
    if(v.x*nx+v.z*nz<0){nx=-nx;nz=-nz}
    v.x+=nx;v.z+=nz;ends.set(id,v)
    return v
  }
  const spans=[]
  for(const [a,b] of edges.values()){
    const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz)
    if(len<.08||Math.abs(a[1]-b[1])>len*.65)continue
    const nx=-dz/len,nz=dx/len
    spans.push({a,b,nx,nz,len,A:join(a,nx,nz),B:join(b,nx,nz)})
  }
  const soil=col(winter?0x96a8ad:0x79603a),grass=col(winter?0xe7edf0:0x687637),color=new T.Color()
  const N=profile.length
  for(const {a,b,nx,nz,len,A,B} of spans){
    const steps=Math.ceil(len/(compact?6.4:2.7))
    let last=-1
    for(let j=0;j<=steps;j++){
      const t=j/steps,x=a[0]+(b[0]-a[0])*t,z=a[2]+(b[2]-a[2])*t,h=a[1]+(b[1]-a[1])*t
      if(!near.has(fieldCell(x,z))){last=-1;continue}
      const v=j===0?A:j===steps?B:null
      const f=v?Math.sign(v.x*nx+v.z*nz)/Math.max(.01,Math.hypot(v.x,v.z)):0
      const dx=v?v.x*f:nx,dz=v?v.z*f:nz
      if(space.occupied(x,z)||space.nearLane(x,null,z)||space.nearLane(x+dx*1.15,null,z)||space.nearLane(x-dx*1.15,null,z)){
        last=-1;continue
      }
      const k=positions.length/3,shape=Math.sin(x*.37+z*.24)*.09+.052*Math.cos(z*.62-x*.31)
      const height=.33+shape,w=.84+shape+.15*Math.sin(x*.62+z*.47)
      const sway=.27*Math.sin(.43*x+.17*z)*Math.sin(t*Math.PI)
      // A few clumps along the crest, batched with the existing scrub.
      if(j>0&&Math.sin(7.92*x+4.73*z)>(compact?.86:.36)){
        space.banks??=[]
        space.banks.push([x+dx*sway,h+height-.085,z+dz*sway,3,.57+shape*1.8])
      }
      const low=space.groundAt(x-dx*w,z-dz*w)??h,high=space.groundAt(x+dx*w,z+dz*w)??h
      for(const [u,y] of profile){
        const edge=u<0?low:high,base=h+Math.max(-.82,Math.min(.82,edge-h))*Math.abs(u)
        const X=x+dx*(u*w+sway),Z=z+dz*(u*w+sway)
        positions.push(X,y<0?Math.min(edge,base)-.12:base+y*height,Z)
        color.copy(soil).lerp(grass,Math.max(0,y*.87+shape)).multiplyScalar(.58+.37*y+shape)
        tints.push(color.r,color.g,color.b)
        // Use the textured grass sill on raised geometry; the flat
        // parcel fringe underneath still fades into the native slope.
        uv.push(X,Z);cultivation.push(0,58,0);margins.push(255)
      }
      if(last>=0)for(let i=1;i<N;i++)indices.push(last+i-1,k+i-1,k+i,last+i-1,k+i,last+i)
      last=k
    }
  }
}

// Find the actual outline before contour subdivision. A tread/riser seam
// is not an edge of the field. Cache only nearby segments, not a mask map.
function fieldMargin(edges){
  const bins=new Map()
  for(const [a,b] of edges.values()){
    const dx=b[0]-a[0],dz=b[2]-a[2],d=dx*dx+dz*dz
    if(d<.001)continue
    const segment={a,dx,dz,inv:1/d}
    for(let i=Math.floor((Math.min(a[0],b[0])-6)/8);i<=Math.floor((Math.max(a[0],b[0])+6)/8);i++)
      for(let j=Math.floor((Math.min(a[2],b[2])-6)/8);j<=Math.floor((Math.max(a[2],b[2])+6)/8);j++){
        const k=i+j*8192
        if(!bins.has(k))bins.set(k,[])
        bins.get(k).push(segment)
      }
  }
  return (x,z)=>{
    const list=bins.get(Math.floor(x/8)+Math.floor(z/8)*8192)
    if(!list)return 1
    let best=36
    for(const {a,dx,dz,inv} of list){
      const u=x-a[0],v=z-a[2],t=Math.max(0,Math.min(1,(dx*u+dz*v)*inv))
      best=Math.min(best,(u-dx*t)**2+(v-dz*t)**2)
    }
    return Math.min(1,Math.sqrt(best)/(3.92+.8*Math.sin(x*.35+z*.17)+.51*Math.cos(z*.64)))
  }
}
const colors=[[0x8ea359,0xa6ab67,0x87a25b],[0x729248,0x919f4e,0x52783b],
  [0xc89a49,0xb7a253,0x9e7d4a],[0xe8ece8,0xcad7db,0xd8dad3]]
const regionalColors={tian:[0x7eae4c,0x457d36,0xacbc5a],wen:[0xc89951,0x968049,0xbf983c],nan:[0x94aa50,0xcb9c50,0x89703c]}
const fieldCell=(x,z)=>Math.floor(x/56)+4096*Math.floor(z/56)
export function* parcelsAlongRoad(scene,space,season,ground,lite){
  const key=current.mapKey??current.key
  const bytes=current.fields??buffers[key],a=new Uint16Array(bytes.buffer,bytes.byteOffset,bytes.length/2)
  const idx=ground.index.array,pos=ground.attributes.position.array
  // Reuse the graded terrain triangles. A separate elevation lookup here
  // would let fields poke through cut slopes or hover above leveled yards.
  function point(i,k){
    const j=i*8,t=(a[j]+65536*a[j+1])*3
    const u=a[j+2*k+2]/32767,v=a[j+2*k+3]/32767
    const face=space.sourceFaces?.get(t)
    const A=(face?face[0]:idx[t])*3,B=(face?face[1]:idx[t+1])*3,C=(face?face[2]:idx[t+2])*3
    const point=[0,1,2].map(h=>pos[A+h]*(1-u-v)+pos[B+h]*u+pos[C+h]*v)
    if(face)point[1]=space.groundAt(point[0],point[2])??point[1]
    return point
  }
  const mask=new Set(),cell=(x,z)=>Math.floor(x/4)+8192*Math.floor(z/4)
  function clear(pts){
    const x=pts.map(p=>p[0]),z=pts.map(p=>p[2])
    for(let i=Math.min(...x)-1;i<=Math.max(...x)+3;i+=4)
      for(let j=Math.min(...z)-1;j<=Math.max(...z)+3;j+=4)mask.add(cell(i,j))
  }
  const panels=new Batch(),posts=new Batch(),metal=col(0xa5a9a5)
  const positions=[],tints=[],uv=[],cultivation=[],indices=[]
  const margins=[],near=new Set(),banks={positions,tints,uv,cultivation,indices,margins,near}
  const reach=space.mobile||lite?1:2
  for(let i=0;i<points.length;i+=10){
    const k=fieldCell(points[i].x,points[i].z)
    for(let x=-reach;x<=reach;x++)for(let z=-reach;z<=reach;z++)near.add(k+x+4096*z)
  }
  const palette=colors[season].map(col)
  const local=regionalColors[current.key]
  if(local&&season!==3)palette.forEach((c,i)=>c.lerp(col(local[i]),season===1?.65:.25))
  const soil=col(season===3?0xbab4a6:0xaf895b)
  const trim=col([0x72853d,0x526931,0x66703a,0xd4dbdb][season])
  // One crop choice per shelf. Autumn includes stubble, late grain and
  // green winter starts. Adjacent orchards retain their own planting.
  const terraces=[
    [0x879947,0x657e32,0x9ba947,0xccba39,0xc7b135,0x7a883d],
    [0x6f8537,0x526e2e,0x88974d,0x688240,0x9caa50,0x617434],
    [0xab814f,0xceaa51,0x78843d,0x9b7449,0xb9955c,0xd6b74f],
    [0xdfebed,0xcfdadd,0xc9d7de,0xd6dfe1,0xe4eaec,0xc8d4d7]
  ][season].map(col)
  for(const [id,kind,start,end] of parcels[key]||[]){
    yield 47+Math.floor(14*start*8/a.length)
    const solar=kind==='solar',faces=[]
    const edges=new Map(),ids=new Map(),first=positions.length/3
    const node=p=>{
      const key=Math.round(p[0]*100)+Math.round(p[2]*100)*1e7
      if(!ids.has(key))ids.set(key,ids.size)
      return ids.get(key)
    }
    const angle=current.key==='tian'?.72:current.key==='xiong'?.41:(id%23)*.12,c=Math.cos(angle),s=Math.sin(angle)
    const type=kind==='farmyard'?4:kind==='orchard'?3:kind==='farmland'?1:2
    const color=type===4?col(0xab936c):palette[id%3]
    const scale=kind==='plant_nursery'?.55:type===2?.72:current.key==='wen'?1.35:1
    const tint=new T.Color()
    // Keep a crisp break between the planted tread and its earthen riser.
    // The two surfaces share positions but have separate shading and UVs.
    const shared=[new Map(),new Map(),new Map()]
    function emit([x,y,z,phase,gain],lift,grass,k,riser=false){
      const cache=shared[k===null?0:riser?2:1]
      const key=Math.round(x*1000)+Math.round(z*1000)*1e8
      const existing=cache.get(key)
      if(existing!==undefined){indices.push(existing);return}
      cache.set(key,positions.length/3)
      indices.push(positions.length/3)
      positions.push(x,y+.018+lift,z)
      tint.copy(color)
      if(k!==null&&type<3){
        const patch=((id%47)*13+Math.floor(k*.77)*7+Math.floor(k*.19)*3)%6
        tint.lerp(terraces[(patch+6)%6],.93*gain)
      }
      if(riser){
        const cover=.55+.22*Math.sin(x*.32+z*.21)+.15*Math.sin(z*.58-x*.11)
        tint.lerp(trim,gain).lerp(soil,gain*grass*(1-cover))
        tint.multiplyScalar(1-(season===3?.18:.48)*gain*grass)
      }
      tint.multiplyScalar(1+.1*gain*Math.sin(k*2.14)+.06*Math.sin(x*.23+z*.12))
      tints.push(tint.r,tint.g,tint.b)
      // Keep the surveyed orientation and metre scale on flat ground.
      // The separate contour phase makes rows follow the stepped bed.
      uv.push((x*c-z*s)/scale,(x*s+z*c)/scale)
      cultivation.push(riser?0:type,Math.round((k===null?0:phase-k)*255),Math.round(255*gain))
    }
    for(let i=start;i<end;i+=solar?4:1){
      const v=solar?[0,1,2,3].map(k=>point(i+k,0)):[0,1,2].map(k=>point(i,k))
      if(v.some(([x,y,z])=>space.occupied(x,z)||current.key==='xiane'&&y< -40.4))continue
      if(solar){
        clear(v)
        const [A,B,C,D]=v
        const l=Math.max(A[1],D[1]+1.05),r=Math.max(B[1],C[1]+1.05)
        if(Math.abs(l-r)>3.5||l-A[1]>4||r-B[1]>4)continue
        const tops=[l+.89,r+.89,r-.16,l-.16]
        const glass=col(season===3?0x9cabb5:[0x244568,0x2a5075,0x213957][i%3])
        panels.quad(...v.map(([x,,z],j)=>[x,tops[j],z]),glass)
        for(const j of (lite?[0,2]:[0,1,2,3])){
          const [x,y,z]=v[j]
          cube(posts,{x,y,z,c:1,s:0,bank:0},0,-.32,.1,tops[j]-y+.32,.1,metal)
        }
        continue
      }
      const [A,B,C]=v,ab=B.map((x,k)=>x-A[k]),ac=C.map((x,k)=>x-A[k])
      const norm=Math.abs(ab[0]*ac[2]-ac[0]*ab[2])
      if(norm<.015)continue
      const slope=Math.hypot(ab[1]*ac[2]-ac[1]*ab[2],ab[0]*ac[1]-ac[0]*ab[1])/norm
      if(slope>.87)continue
      const x=(A[0]+B[0]+C[0])/3,z=(A[2]+B[2]+C[2])/3
      // The strip between the Luhedong ramps and the houses is a planted
      // verge. Clipping the old field to the new ramps left an isolated
      // triangular crop row in the middle of this bank.
      if(current.key==='ring'&&x>2780&&x<2910&&z>1440&&z<1560)continue
      if(space.occupied(x,z)||space.nearRiver({x,z,c:1,s:0},1,1))continue
      for(let j=0;j<3;j++){
        const a=v[j],b=v[(j+1)%3],u=node(a),w=node(b)
        const key=Math.min(u,w)*1e6+Math.max(u,w)
        if(!edges.delete(key))edges.set(key,[a,b])
      }
      clear(v)
      if(kind==='farmyard'||slope<=.055||slope>=.66){
        for(const p of v)emit([...p,0,0],0,0,null)
      }else faces.push({v,slope})
    }
    if(faces.length)contours(faces,id,lite||space.mobile,emit)
    const margin=fieldMargin(edges),base=new T.Color()
    for(let i=first;i<positions.length/3;i++){
      const k=i*3,x=positions[k],z=positions[k+2],f=margin(x,z)
      margins.push(Math.round(255*f))
      if(space.groundAt(x,z,base)==null)continue
      // Match exposure in linear light, retaining the hue of each crop.
      const luma=c=>.213*c.r+.715*c.g+.072*c.b
      const crop=tint.fromArray(tints,k)
      const factor=Math.sqrt((.009+luma(base)) / (.009+luma(crop)))
      crop.multiplyScalar(Math.max(.54,Math.min(1.21,factor))*(season===3?1:.95)).toArray(tints,k)
      if(f===1)continue
      const meadow=tint.copy(trim).lerp(soil,.26+.18*Math.sin(x*.8+z*.34))
      base.lerp(meadow,.45*Math.sin(f*Math.PI)).lerp(tint.fromArray(tints,k),.1+.9*f*f*(3-2*f))
      base.toArray(tints,k)
    }
    if(!solar&&type!==4)fieldBanks(edges,space,season===3,lite,banks)
  }
  space.cultivated=(x,z)=>mask.has(cell(x,z))
  let cull
  if(positions.length){
    const g=new T.BufferGeometry()
    for(const [name,data,n] of [['position',positions,3],['color',tints,3],['uv',uv,2]])
      g.setAttribute(name,new T.Float32BufferAttribute(data,n))
    g.setIndex(indices)
    g.computeVertexNormals()
    // A winding valley can put several kilometres of terraces inside
    // one frustum. Fade the overlay into its underlying surveyed slope
    // before dropping the cell. Mirrors retain their own index range.
    const reach=space.mobile&&indices.length>9000?[1050,1420,1840,2150][space.tier]:Infinity
    const beds=indices.length>9000?visibleRelief(g,64,reach,scene.fog):null
    const plants=cropDetails(scene,space,season,positions,uv,cultivation,indices,tints,margins)
    cull=plants?(cam,rear)=>{beds?.(cam,rear);plants(cam,rear)}:beds
    const material=vc()
    g.setAttribute('cultivation',new T.BufferAttribute(new Uint8Array(cultivation),3))
    g.setAttribute('fieldMargin',new T.BufferAttribute(new Uint8Array(margins),1,true))
    crops(material,season,!space.mobile&&space.tier>=2)
    if(Number.isFinite(reach))distanceFade(material,Math.round(reach*.64),reach)
    // At grazing angles a slope-scaled bias can pull a distant contour
    // through the one in front of it. Only separate depth quantisation ties.
    material.polygonOffset=true;material.polygonOffsetFactor=0;material.polygonOffsetUnits=-2
    const m=new T.Mesh(g,material);m.name='fields';m.receiveShadow=true;scene.add(m)
  }
  if(!panels.pos.length)return cull
  const material=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:26,specular:0x394b58})
  material.map=canvasMap(512,256,(c,w,h)=>{
    c.fillStyle='#fff';c.fillRect(0,0,w,h)
    for(let i=0;i<32;i++){c.fillStyle='#19264444';c.fillRect(i*16,0,1,h);c.fillRect(0,i*16,w,1)}
    for(let i=0;i<=4;i++){c.fillStyle='#101b36';c.fillRect(i*128-3,0,6,h);c.fillRect(0,i*128-3,w,6)}
  })
  const rack=new T.Group();scene.add(rack)
  panels.draw(rack,material,true).name='solar'
  posts.draw(rack,vc())
  const bounds=new T.Box3().setFromObject(rack)
  return (cam,rear)=>{
    cull?.(cam,rear)
    rack.visible=bounds.distanceToPoint(cam.position)<(lite?330:560)
  }
}
