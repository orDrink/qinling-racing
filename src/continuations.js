import {unzlibSync} from 'three/examples/jsm/libs/fflate.module.js'
import archive from './data/continuations.bin'
import {Batch,vc,col,cube} from './geometry.js'
import {current,offset} from './track.js'
import {distanceFade} from './transition.js'

const links=JSON.parse(new TextDecoder().decode(unzlibSync(archive)))
const cell=(x,z)=>Math.floor(x/36)+Math.floor(z/36)*2048

// Split the approach from the timed road. Neither the physics search nor a
// player's old ghost can wander onto these scenery-only way continuations.
export function continuation(scene,space,dir,p,hw,driving){
  const data=links[current.key][dir>0?1:0]
  if(!data)return
  const [ways,deltas]=data,ring=current.key==='ring',village=current.key==='xiong'
  const axis=[{...p}],lanes=ring?[0,-8.53*driving]:[0]
  for(let j=0;j<deltas.length;j+=3){
    const a=axis[axis.length-1]
    axis.push({x:a.x+deltas[j]*.1,z:a.z+deltas[j+1]*.1,y:a.y+deltas[j+2]*.1})
  }
  const tex=new Batch(),side=new Batch(),paint=new Batch()
  const stone=col(0x888279),zinc=col(0xafb7b8),white=col(0xf6f3df),amber=col(0xffb419)
  const verge=col(0x7e8050),sand=col(0x9b8669),asphalt=col(0xe5e7ee)
  const grid=space.linkGrid??=new Map()
  for(let j=1;j<axis.length;j++){
    const q=axis[j],last=axis[j-1],next=axis[j+1]||q,dx=next.x-last.x,dz=next.z-last.z
    const k=dir/Math.max(.05,Math.hypot(dx,dz))
    q.c=-dz*k;q.s=dx*k;q.bank=p.bank*Math.max(0,1-j/9)
    q.grade=(next.y-last.y)*k
    const half=ring?4.265:hw
    const mid=ring?-4.265*driving:0
    const [x,,z]=offset(q,mid),r=ring?9:hw+.83
    if(j%2||j===axis.length-1){
      space.clear(q,mid,r*2+3,10)
      const id=cell(x,z),reach=Math.min(45,10+j*.7)
      for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
        const key=id+a+b*2048
        if(!grid.has(key))grid.set(key,[])
        grid.get(key).push({x,z,q,r,reach})
      }
    }
    const strip=(batch,l,r,h,t,c)=>batch.quad(offset(last,l,h),offset(last,r,t),offset(q,r,t),offset(q,l,h),c,0,(j-1)*.4,1,j*.4)
    for(const u of lanes){
      const w=j===1&&ring?hw:half
      tex.quad(offset(last,u-w),offset(last,u+w),offset(q,u+half),offset(q,u-half),asphalt,0,(j-1)*.4,1,j*.4)
      if(!village&&j%3!==0)strip(paint,u-.069,u+.069,.019,.019,ring?white:amber)
      if(hw>5&&j%3!==0)for(const s of [-1,1])strip(paint,3.42*s,3.55*s,.018,.018,white)
      for(const s of [-1,1]){
        if(!village)strip(paint,u+s*(half-.3),u+s*(half-.17),.019,.019,white)
        if(ring&&s*driving*(u? -1:1)<0)continue
        const edge=u+s*half,rail=edge+.51*s,lip=edge+.83*s
        strip(side,edge,lip,0,-.06,sand)
        strip(side,lip,lip+s*2,-.06,-1.12,verge)
        strip(side,lip+s*2,lip+s*2,-1.12,-38,stone)
        strip(side,rail,rail,.43,.73,zinc)
        strip(side,rail,rail+s*.13,.73,.74,white)
        if(j<58||!(j%2))cube(side,q,rail,-.13,.12,.82,.12,stone)
        if(j%4===1)cube(side,q,rail,.71,.105,.21,.12,white)
      }
    }
    if(ring)strip(side,mid-.23,mid+.23,.01,.77,zinc)
  }
  const deck=vc(),marks=vc()
  marks.polygonOffset=true;marks.polygonOffsetFactor=-1;marks.polygonOffsetUnits=-1
  ;(space.linkDecks??=[]).push({deck,village})
  const meshes=[tex.draw(scene,deck),side.draw(scene,vc()),paint.draw(scene,marks)].filter(Boolean)
  for(const m of meshes){
    m.name='road continuation';m.userData.ways=ways
    distanceFade(m.material,520,708)
  }
}

// Cut the uphill side of the extension along the new curve. The nearest
// sample search is local even on a switchback or beside the previous leg.
export function gradeLinks(grid,x,z,h){
  const list=grid?.get(cell(x,z))
  if(!list)return h
  let best=Infinity,cut=h
  for(const {x:a,z:b,q,r,reach} of list){
    const dx=x-a,dz=z-b,d=dx*dx+dz*dz
    if(d>=best||d>(r+reach+14)**2)continue
    const along=q.s*dx-q.c*dz,lateral=q.c*dx+q.s*dz
    if(Math.abs(along)>12)continue
    best=d
    const road=q.y+q.grade*along+q.bank*lateral
    cut=Math.min(h,road-.9-Math.min(3,d*.007)+Math.max(0,Math.abs(lateral)-r-reach)*.83)
  }
  return cut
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
