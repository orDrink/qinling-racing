import * as T from 'three'
import {crops} from './cultivation.js'
import {cropDetails} from './cropDetails.js'
import {Batch,col,vc,cube} from './geometry.js'
import {contours} from './contours.js'
import {visibleRelief} from './mobile.js'
import {current} from './track.js'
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
const colors=[[0x8ea359,0xa6ab67,0x87a25b],[0x729248,0x919f4e,0x52783b],
  [0xc89a49,0xb7a253,0x9e7d4a],[0xe8ece8,0xcad7db,0xd8dad3]]
const regionalColors={tian:[0x7eae4c,0x457d36,0xacbc5a],wen:[0xc89951,0x968049,0xbf983c],nan:[0x94aa50,0xcb9c50,0x89703c]}
export function* parcelsAlongRoad(scene,space,season,ground,lite){
  const bytes=current.fields??buffers[current.key],a=new Uint16Array(bytes.buffer,bytes.byteOffset,bytes.length/2)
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
  const palette=colors[season].map(col)
  const local=regionalColors[current.key]
  if(local&&season!==3)palette.forEach((c,i)=>c.lerp(col(local[i]),season===1?.65:.25))
  const soil=col(season===3?0xbab4a6:0xaf895b)
  const trim=col([0x98b552,0x80a342,0xb29654,0xd4dbdb][season])
  for(const [id,kind,start,end] of parcels[current.key]||[]){
    yield 47+Math.floor(14*start*8/a.length)
    const solar=kind==='solar',faces=[]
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
      if(riser){
        const cover=.48+.17*Math.sin(x*.32+z*.21)+.13*Math.sin(z*.58-x*.11)
        tint.lerp(trim,gain).lerp(soil,gain*grass*(1-cover))
        tint.multiplyScalar(1-.2*gain*grass)
      }
      tint.multiplyScalar(1+.067*gain*Math.sin(k*2.14))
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
      if(space.occupied(x,z)||space.nearRiver({x,z,c:1,s:0},1,1))continue
      clear(v)
      if(kind==='farmyard'||slope<=.055||slope>=.66){
        for(const p of v)emit([...p,0,0],0,0,null)
      }else faces.push({v,slope})
    }
    if(faces.length)contours(faces,id,lite,emit)
  }
  space.cultivated=(x,z)=>mask.has(cell(x,z))
  let cull
  if(positions.length){
    const g=new T.BufferGeometry()
    for(const [name,data,n] of [['position',positions,3],['color',tints,3],['uv',uv,2]])
      g.setAttribute(name,new T.Float32BufferAttribute(data,n))
    g.setIndex(indices)
    g.computeVertexNormals()
    const beds=indices.length>9000?visibleRelief(g,64,Infinity,scene.fog):null
    const plants=cropDetails(scene,space,season,positions,uv,cultivation,indices)
    cull=plants?(cam,rear)=>{beds?.(cam,rear);plants(cam,rear)}:beds
    const material=vc()
    g.setAttribute('cultivation',new T.BufferAttribute(new Uint8Array(cultivation),3))
    crops(material,season,!space.mobile&&space.tier>=2)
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
