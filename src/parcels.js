import * as T from 'three'
import {Batch,col,vc,cube} from './geometry.js'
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
const colors=[[0x9ab84d,0xb3b857,0x8fa83e],[0x619031,0x9aac40,0x487532],
  [0xcb9437,0xb4a545,0x987341],[0xe8ece8,0xcad7db,0xd8dad3]]
// Clip a field on the original terrain triangle. Contours are in world
// heights, so independent triangles meet at exactly the same riser.
function clip(poly,h,side){
  const out=[]
  for(let j=0;j<poly.length;j++){
    const a=poly[j],b=poly[(j+1)%poly.length]
    if((a[1]-h)*side>=0)out.push(a)
    if((a[1]-h)*(b[1]-h)<0){
      const t=(h-a[1])/(b[1]-a[1])
      out.push([a[0]+(b[0]-a[0])*t,h,a[2]+(b[2]-a[2])*t])
    }
  }
  return out
}
export function parcelsAlongRoad(scene,space,season,ground,lite){
  const bytes=current.fields??buffers[current.key],a=new Uint16Array(bytes.buffer,bytes.byteOffset,bytes.length/2)
  const idx=ground.index.array,pos=ground.attributes.position.array
  // Reuse the graded terrain triangles. A separate elevation lookup here
  // would let fields poke through cut slopes or hover above leveled yards.
  function point(i,k){
    const j=i*8,t=(a[j]+65536*a[j+1])*3
    const u=a[j+2*k+2]/32767,v=a[j+2*k+3]/32767
    const A=idx[t]*3,B=idx[t+1]*3,C=idx[t+2]*3
    return [0,1,2].map(h=>pos[A+h]*(1-u-v)+pos[B+h]*u+pos[C+h]*v)
  }
  const mask=new Set(),cell=(x,z)=>Math.floor(x/4)+8192*Math.floor(z/4)
  function clear(pts){
    const x=pts.map(p=>p[0]),z=pts.map(p=>p[2])
    for(let i=Math.min(...x)-1;i<=Math.max(...x)+3;i+=4)
      for(let j=Math.min(...z)-1;j<=Math.max(...z)+3;j+=4)mask.add(cell(i,j))
  }
  const panels=new Batch(),posts=new Batch(),metal=col(0xa5a9a5)
  const positions=[],tints=[],uv=[]
  const palette=colors[season].map(col)
  const risers=new Batch(),soil=col(season===3?0xada593:0x987449)
  const trim=col(season===3?0xd4dbdb:season===2?0x95804d:0x67823d)
  const step=lite?1.68:1.24
  for(const [id,kind,start,end] of parcels[current.key]){
    const solar=kind==='solar'
    const angle=current.key==='tian'?.72:current.key==='xiong'?.41:(id%23)*.12,c=Math.cos(angle),s=Math.sin(angle)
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
      if(norm<.015||Math.hypot(ab[1]*ac[2]-ac[1]*ab[2],ab[0]*ac[1]-ac[0]*ab[1])>norm*.87)continue
      clear(v)
      const color=kind==='farmyard'?col(0xab936c):season===3?palette[id%3]:
        current.key==='tian'?col([0x7eae4c,0x457d36,0xacbc5a][id%3]):
        current.key==='wen'?col([0xc89951,0x968049,0xbf983c][id%3]):
        current.key==='nan'?col([0x94aa50,0xcb9c50,0x89703c][id%3]):palette[id%3]
      const scale=current.key==='tian'?.64:current.key==='wen'?1.6:1
      const emit=([x,y,z],tint)=>{
        positions.push(x,y+.018,z);tints.push(tint.r,tint.g,tint.b)
        uv.push((x*c-z*s)/(56*scale),(x*s+z*c)/(74*scale))
      }
      const slope=Math.hypot(ab[1]*ac[2]-ac[1]*ab[2],ab[0]*ac[1]-ac[0]*ab[1])/norm
      const low=Math.min(A[1],B[1],C[1]),high=Math.max(A[1],B[1],C[1])
      if(kind==='farmyard'||slope<.095||slope>.59||high-low>12||space.occupied((A[0]+B[0]+C[0])/3,(A[2]+B[2]+C[2])/3)){
        for(const p of v)emit(p,color)
        continue
      }
      for(let k=Math.floor(low/step);k*step<high;k++){
        const h=k*step,top=h+step
        const poly=clip(clip(v,h,1),top,-1)
        if(poly.length<3)continue
        const tint=color.clone().multiplyScalar(1+.086*Math.sin(k*2.14))
        const bench=poly.map(([x,y,z])=>[x,top-(top-y)*.09,z])
        for(let j=2;j<bench.length;j++){
          emit(bench[0],tint);emit(bench[j-1],tint);emit(bench[j],tint)
        }
        // Close the exposed downhill edge and plot ends back to the ground.
        for(let j=0;j<poly.length;j++){
          const n=(j+1)%poly.length
          if(poly[j][1]===top&&poly[n][1]===top)continue
          risers.fade(poly[j],poly[n],bench[n],bench[j],soil,trim)
        }
      }
    }
  }
  if(risers.pos.length)risers.draw(scene,vc()).name='terrace walls'
  space.cultivated=(x,z)=>mask.has(cell(x,z))
  if(positions.length){
    const g=new T.BufferGeometry()
    for(const [name,data,n] of [['position',positions,3],['color',tints,3],['uv',uv,2]])
      g.setAttribute(name,new T.Float32BufferAttribute(data,n))
    g.computeVertexNormals()
    const material=vc()
    material.map=canvasMap(1024,1024,(c,w,h)=>{
      const edges=[0,237,420,684,816,w]
      const tint=['#fbfbd4','#daeba9','#ddd9ac','#f9eddc','#c3d1be','#f5dfa7']
      for(let k=0;k<5;k++){
        const x=edges[k],width=edges[k+1]-x,split=260+k*119
        for(const [y,d] of [[0,split],[split,h-split]]){
          c.fillStyle=tint[(k+(y?3:0))%6];c.fillRect(x,y,width,d)
          for(let j=4;j<width-3;j+=10+k){
            c.fillStyle='#3c2d1561';c.fillRect(x+j,y,3,d)
            c.fillStyle='#77672e35';c.fillRect(x+j+4,y,2,d)
          }
          if(current.key==='luo'){
            for(let u=x+18;u<x+width-7;u+=48)for(let v=y+20;v<y+d-10;v+=52){
              c.fillStyle='#33471de6';c.beginPath();c.arc(u,v,16,0,Math.PI*2);c.fill()
              c.fillStyle='#709447';c.beginPath();c.arc(u-4,v-4,13,0,Math.PI*2);c.fill()
            }
          }
          c.fillStyle='#6b5838ab';c.fillRect(x,y,6,d);c.fillRect(x,y,width,5)
          c.fillStyle='#fff1d46b';c.fillRect(x+6,y,2,d);c.fillRect(x,y+5,width,2)
        }
      }
    })
    material.map.wrapS=material.map.wrapT=T.RepeatWrapping
    material.polygonOffset=true;material.polygonOffsetFactor=-1;material.polygonOffsetUnits=-1
    const m=new T.Mesh(g,material);m.name='fields';m.receiveShadow=true;scene.add(m)
  }
  if(!panels.pos.length)return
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
  return cam=>rack.visible=bounds.distanceToPoint(cam.position)<(lite?330:560)
}
