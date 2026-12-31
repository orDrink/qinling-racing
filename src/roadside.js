import {cycleWidth} from './cycleways.js'
import {abutment,bridgePier} from './spans.js'
import * as T from 'three'
import {current,widthAt,onHuangsha,fork,points,n,at} from './track.js'
import {Batch,col,vc,vertex,cube} from './geometry.js'
import {canvasMap} from './car.js'

const steel=col(0x727979),black=col(0x292f34),white=col(0xf7f7ef),amber=col(0xffb219)
const cream=col(0xdcd7c9)
// Shared cross sections bend with the surveyed width. The weathered face
// rises out of the cut and its last ledge dies into the actual graded mesh.
export function outcrop(b,i,side,winter,groundAt){
  if(Math.max(points[i].side*side,points[i+1].side*side)<=.32)return
  const slate=['luo','qin','jin','xiane','niu','dan'].includes(current.key)
  // Four consecutive samples suffice for the central differences at
  // both ends of a two-metre stretch. Include the neighbouring tile's
  // sample so lighting stays continuous as the road streams in.
  const rows=b.cutRows??=new Map()
  const section=j=>{
    j=Math.max(0,Math.min(n-1,j))
    const key=side*(j+1)
    if(rows.has(key))return rows.get(key)
    const p=points[j],w=widthAt(j*2)
    const V=(u,h)=>vertex(p,side*(w+u),h)
    const reach=6.2+.57*Math.sin(j*.091)+.33*Math.cos(j*.32)
    const turf=col(0x6c7841)
    const tip=V(reach,0),grade=groundAt(tip[0],tip[2],turf)??tip[1]
    const rise=grade-tip[1]
    const t=Math.min(1,Math.max(0,(side*p.side-.32)*4.6)),exposure=t*t*(3-2*t)
    const seam=Math.sin(j*.11+side)*.5+Math.sin(j*.46)*.25+Math.sin(j*1.71)*.11
    const band=.79+.22*Math.sin(j*.135)+.28*Math.cos(j*.053)
    const h=exposure*Math.max(0,band)*Math.max(1.55,Math.min(7.2,rise+.85+(slate?1.6:1.1)+seam))
    const fracture=.5+.3*Math.sin(j*.32)+.2*Math.sin(j*.83+side)
    // Shelves taper into the cut and reappear at a different height.
    // Keep the same section at both ends of each streamed road tile.
    const pocket=.5+.5*Math.sin(j*.45+side*2.1)
    const lip=1.67+.17*seam,face=2.35+.28*seam+.12*Math.sin(j*.81)
    const shelf=h*(.41+.15*fracture+.053*Math.sin(j*.92+side))
    tip[1]=grade-.23
    const row=[V(1.19,-.31),V(lip,.27*h-.25),V(face,shelf-.24),
      V(face+.14+.24*pocket,shelf+h*(.137-.088*pocket)-.19),
      V(face+.63+.12*Math.sin(j*.68),.81*h-.16),
      V(3.76+.26*seam,h-.21),V(4.57+.29*seam,.64*h+.36*rise-.18),tip]
    row.turf=turf
    rows.set(key,row)
    return row
  }
  const a=section(i),q=section(i+1)
  const normals=(row,j)=>{
    if(row.normals)return row.normals
    const prev=section(j-1),next=section(j+1)
    const vector=(p,q)=>new T.Vector3(p[0]-q[0],p[1]-q[1],p[2]-q[2]).normalize()
    return row.normals=row.map((v,k)=>{
      const slope=vector(v,row[k-1]??v).add(vector(row[k+1]??v,v))
      return vector(next[k],prev[k]).cross(slope).normalize()
    })
  }
  const A=normals(a,i),B=normals(q,i+1)
  const smooth=b.cutNormals??=[]
  const colors=slate?[0x716e67,0x938d83,0x7e776e,0x9a958c,0x959084,0x817a68,0x676849]:
    [0x786954,0x9d886d,0x877059,0xa18d74,0x988268,0x938665,0x72743e]
  // Share colour and station across every strip, including tile ends.
  // The stone shader projects the other coordinate from world elevation.
  const plant=col(0x63703b)
  const cover=j=>Math.min(1,Math.max(0,.34+.53*Math.cos(j*.18+side)+.24*Math.sin(j*.72)))
  const tone=(j,moss)=>{
    const shade=.97+Math.sin(j*.27)*.055+.048*Math.cos(j*2.63)
    return a.map((_,k)=>{
      const c=col(winter&&k>3?0xd4e0e6:colors[Math.min(6,k)])
      if(k>2&&!winter)c.lerp(plant,moss*(k-2)*.19)
      c.multiplyScalar(shade+.08*Math.sin(j*.64+k))
      if(k>=4)c.lerp(section(j).turf,[.11,.34,.76,1][k-4])
      return c
    })
  }
  const moss=cover(i),left=tone(i,moss),right=tone(i+1,cover(i+1))
  for(let k=0;k<colors.length;k++){
    smooth.push(b.pos.length,A[k],B[k],B[k+1],A[k+1])
    b.fade(a[k],q[k],q[k+1],a[k+1],left[k],right[k+1],right[k],left[k+1])
    b.uv.push(i*2,-1-k,2*i+2,-1-k,2*i+2,-2-k,i*2,-2-k)
    if(k===4&&moss>.53&&!winter){
      const [x,y,z]=a[k+1],p=points[i]
      const tuft=(along,h,u)=>[x+along*p.s+p.c*u*side,y+h,z-along*p.c+p.s*u*side]
      for(let t=0;t<3;t++){
        const j=t*.44,h=.27+.19*Math.sin(7*i+t*4)
        b.fade(tuft(j,-.26,.1),tuft(j+.33,-.26,.1),tuft(j+.2,h,-.18),tuft(j+.065,h*.55,-.22),col(0x4c542e),col(0x91a34d))
        b.uv.push(i*2+j,-2,2*i+j+.36,-2,2*i+j+.38,-1,2*i+j-.11,-1)
      }
    }
  }
}

// The masonry, grass tufts and the rock share a draw. Replace only the
// normals of the exposed rock, leaving the wall's sharp edges intact.
export function finishCuts(b,mesh){
  if(!b.cutNormals)return
  const dst=mesh.geometry.attributes.normal.array,data=b.cutNormals
  for(let i=0;i<data.length;i+=5){
    const index=data[i]
    for(let k=0;k<4;k++)data[i+k+1].toArray(dst,index+3*k)
  }
}

// A low skirt connects a fill to the terrain on the downhill side. Clusters
// sit on the actual bank surface and share vertices with the road tile.
export function vergeFill(b,i,side,A,B,season,groundAt,space,edgeTint,trail){
  const sample=edgeTint?col(0):null
  const foot=j=>{
    const p=points[j],t=3.54+.43*Math.sin(j*.28+side)+.35*Math.sin(j*.045)
    const C=vertex(p,(widthAt(j*2)+t)*side,-1.12)
    C[1]=(groundAt(C[0],C[2],sample)??C[1])-(trail?.056:.16)
    return C
  }
  const C=foot(i+1),farTint=trail?sample.clone():null,D=foot(i)
  const grass=col([0x73823d,0x485930,0x78633d,0xdbe3e8][season])
  if(current.loose&&season!==3)grass.multiplyScalar(.77+.11*Math.sin(i*.226+side)+.08*Math.sin(i*1.52))
  const depth=(A[1]+B[1]-C[1]-D[1])*.5
  const factor=Math.min(1,Math.max(0,(depth-.36)*.53))
  const bank=grass.clone().lerp(col(season===3?0xb1afa4:0x74604d),factor)
  if(trail){
    trail.bank(i,side,D,C,bank.clone().lerp(sample,.96),bank.lerp(farTint,.96))
  }else if(edgeTint&&season!==3){
    const blend=.75+.19*Math.cos(i*.089+side)
    b.fade(A,B,C,D,edgeTint,bank.lerp(sample,blend))
  }else b.fade(A,B,C,D,grass,bank)
  const wave=trail?Math.sin(i*.18+side*2.6)+Math.sin(i*.87+side)+.47*Math.sin(i*1.73+side*4):
    Math.sin(i*.083+side)+Math.sin(i*.347)+Math.sin(i*2.31)
  if(season===3||depth>2.8||depth<-.72||wave<.36||space.occupied(A[0],A[2])||space.cultivated?.(A[0],A[2]))return
  const tint=col([0xb5c76d,0x92aa52,0xd2ad5f][season]).multiplyScalar(.86+.09*wave)
  const dark=col([0x536930,0x394f27,0x765731][season])
  // Each root interpolates on the A-B-C triangle, independent of the DEM.
  const clumps=trail?(wave>1.5&&!space.mobile?2:1):3
  for(let k=0;k<clumps;k++){
    const v=trail?.28+.23*Math.sin(i*2.15+side*3.7+1.9*k):.04+.08*(1+Math.sin(k*24+i))
    const u=trail?(.49+.4*Math.sin(i*4.71+side*1.2+3*k))*(1-v):.12+.24*k+.074*Math.sin(i*22+k)
    const h=(.32+.108*Math.sin(i*4.2+k)+.075*wave)*(trail?.82+.29*Math.cos(i*1.61+side+k):1)
    const x=A[0]+u*(B[0]-A[0])+v*(C[0]-A[0]),z=A[2]+u*(B[2]-A[2])+v*(C[2]-A[2])
    const bankY=A[1]+u*(B[1]-A[1])+v*(C[1]-A[1])
    if(trail){
      // Six tapered leaves share one buried root and the old six-quad
      // budget. Turning each blade keeps the tufts visible from above.
      const root=Math.max(bankY,groundAt(x,z)??bankY)-.079
      for(let leaf=0;leaf<6;leaf++){
        const a=leaf*2.39+i*1.87,dx=Math.sin(a),dz=Math.cos(a)
        const width=.018+.011*Math.sin(leaf*1.17+i),reach=.052+.024*leaf
        const lift=h*(1.05-.081*leaf+.12*Math.cos(i+leaf))
        const blade=(t,d)=>[x+reach*t*dx-dz*d,root+lift*t,z+reach*t*dz+dx*d]
        b.fade(blade(.04,-width),blade(.04,width),blade(.87,width*.39),blade(1.03,-.002),dark,tint)
      }
      continue
    }
    const y=bankY-.08
    const p=points[i],width=.046+.013*Math.cos(i*3.7+k),dx=p.s*width,dz=-p.c*width
    for(const sign of [-1,1]){
      const lift=h*(1+.21*Math.sin(i*2.24+sign+k)),lean=lift*(.27+.11*wave)
      const a=x+sign*p.c*lean,c=z+sign*p.s*lean
      const sweep=2.8*Math.cos(k*5.4+sign+i*.32)
      b.fade([x-dx,y,z-dz],[x+dx,y,z+dz],[a+dx*(sweep+.26),y+lift*.84,c+dz*(sweep+.26)],
        [a+dx*sweep,y+lift,c+dz*sweep],dark,tint)
    }
  }
}

// Stations projected from OSM stream crossings tagged tunnel=culvert.
const drains=[11066,11432,14212,14526,17276]
export const isCulvert=m=>current.key==='qin'&&drains.some(d=>m>=d-4&&m<d+4)
export function headwall(b,ribbon,p,m,hw){
  for(const s of [-1,1]){
    const edge=(hw+.52)*s
    ribbon(b,edge,edge,-1.72,.58,cream)
    ribbon(b,edge-s*.17,edge+s*.28,.58,.58,white)
    ribbon(b,edge+s*.28,edge+s*.28,.58,-1.65,steel)
    cube(b,p,edge,.58,.19,.29,.2,cream)
    cube(b,p,edge-s*.103,.65,.02,.13,.15,amber)
    if(!drains.includes(m))continue
    // Dark opening, lintel and splayed concrete wing walls.
    const x=edge+s*.32
    cube(b,p,x,-1.58,.065,1.24,2.13,black)
    cube(b,p,x,-.34,.46,.25,2.52,cream)
    for(const sign of [-1,1]){
      const V=(r,y)=>vertex(p,x+s*r,y,sign*(1.08+.42*r))
      b.quad(V(0,-1.88),V(2.5,-1.88),V(2.5,-.69),V(0,-.1),cream)
    }
  }
}
export function parapet(ribbon,b,p,hw,i,ornamental,ground,lite,[start,end]){
  const m=2*i
  const short=current.key==='arrow'||end-start<=20
  const bottom=short?-.78:-1.52,half=hw+.56
  const spans=Math.ceil((end-start)/27)
  if(m===start||m===end-2){
    const dir=m===start?-1:1
    const station=dir<0?start+1.35:end-1.35
    const ab=at(station)
    const depth=ab.y-(ground(ab.x,ab.z)??ab.y-6)+2.4
    abutment(b,ab,half,bottom,dir,depth,lite)
  }
  for(let k=1;k<spans;k++){
    const station=start+(end-start)*k/spans
    if(station>=m&&station<m+2)bridgePier(b,at(station),0,half,bottom,ground,lite)
  }
  for(const side of [-1,1]){
    const x=side*(hw+.56)
    ribbon(b,x,x,-.32,.45,cream,160,248,8)
    ribbon(b,x+side*.08,x+side*.08,-.39,-.29,white)
    ribbon(b,x+side*.08,x-side*.31,-.39,-.53,steel)
    ribbon(b,x-side*.31,x-side*.31,-.53,bottom,col(0x979689),160,248,8)
    ribbon(b,x,x+side*.08,-.29,-.29,cream)
    if(!short){
      // Recessed longitudinal girders and a lower bearing ledge.
      const inside=side*(hw*.49)
      ribbon(b,inside,inside,bottom,bottom+.34,col(0x797b78))
      ribbon(b,x-side*.28,x-side*.56,bottom+.024,bottom+.024,steel)
      if(!lite&&i%3===0)cube(b,p,x+side*.099,-.36,.06,.49,.087,steel)
    }
    if(!lite)ribbon(b,x-side*.294,x-side*.294,bottom+.036,bottom+.129,col(0x737468))
    ribbon(b,x-side*.16,x+side*.15,.45,.45,white)
    ribbon(b,x,x,.88,1.05,ornamental?cream:steel)
    ribbon(b,x-side*.1,x+side*.11,1.05,1.05,white)
    if(i%2===0){
      cube(b,p,x,-.05,.32,1.18,.33,cream)
      cube(b,p,x,1.13,.4,.1,.41,white)
      cube(b,p,x,1.23,.26,.12,.27,cream)
      if(ornamental)cube(b,p,x-side*.165,.55,.025,.35,.16,col(0x98674a))
    }
    for(let k=0;k<3;k++)cube(b,p,x,.41,.096,.48,.097,ornamental?cream:steel,.34+.65*k)
  }
  ribbon(b,-hw-.25,hw+.25,bottom,bottom,col(0x747772))
}
export function joint(b,p,half){
  for(const [a,width,color] of [[0,.094,black],[-.073,.042,steel],[.073,.042,steel]])
    cube(b,p,0,.017,half*2,.005,width,color,a)
}
export function drain(b,p,hw,side,wall=true){
  const x=(hw+.26)*side
  // Recesses and sloped grate built into the shoulder.
  const V=(u,y,a)=>vertex(p,x+u*side,y,a)
  const slat=(a,d,y,c)=>b.quad(V(-.182,y,a),V(.182,y-.019,a),V(.182,y-.019,d),V(-.182,y,d),c)
  slat(-.42,.42,.003,black)
  for(let j=-.39;j<.42;j+=.115)slat(j,j+.052,.012,steel)
  if(!wall)return
  const hole=(dx,h,w,c)=>{
    const point=(a,y)=>V(.22+dx+y*.29,y,a)
    b.quad(point(-w,h),point(w,h),point(w,h+w*1.7),point(-w,h+w*1.7),c)
  }
  hole(.028,.59,.115,steel);hole(.017,.62,.083,black)
}

// All warning faces share one atlas. Back plates are opaque so a returning
// driver sees the unprinted metal back, never a reversed speed or curve.
function symbols(){
  const map=canvasMap(1024,512,c=>{
    const line=(pts,width,ink)=>{
      c.beginPath();for(const [x,y] of pts)c.lineTo(x,y)
      c.lineWidth=width;c.strokeStyle=ink;c.stroke()
    }
    const path=(pts,ink)=>{
      c.beginPath();for(const [x,y] of pts)c.lineTo(x,y)
      c.closePath();c.fillStyle=ink;c.fill()
    }
    const disk=(r,color)=>{c.fillStyle=color;c.beginPath();c.arc(128,128,r,0,Math.PI*2);c.fill()}
    for(let i=0;i<8;i++){
      c.save();c.translate(i%4*256,Math.floor(i/4)*256)
      if(i<4||i===6){
        const edge=[[128,19],[241,222],[15,222],[128,19]]
        c.lineJoin='round'
        path(edge,i===6?'#9cacae':'#ffcb17');line(edge,17,i===6?'#7a868a':'#171a1b')
        if(i<2){
          if(!i){c.translate(256,0);c.scale(-1,1)}
          line([[99,193],[99,144],[123,119],[147,119]],18,'#151617')
          path([[139,93],[174,118],[139,145]],'#151617')
        }
        if(i===2){
          path([[129,74],[114,121],[126,146],[83,201],[56,201]],'#171816')
          for(const [x,y,r] of [[131,107,7],[144,125,6],[154,151,10],[146,176,8],[174,192,12]])
            path([[x-r,y-3],[x,y-r],[x+r,y-3],[x+r*.7,y+r],[x-r,y+r*.3]],'#171816')
        }
        if(i===3){
          line([[81,175],[102,175],[122,130],[134,130],[154,175],[175,175]],17,'#141617')
        }
      }else{
        disk(119,i===7?'#75828a':'#c62818');disk(97,i===7?'#9cacae':'#fff')
        if(i!==7){
          c.fillStyle='#15181c';c.font='bold 126px Arial';c.textAlign='center'
          c.fillText(i===4?'40':'70',128,173)
        }
      }
      c.restore()
    }
  })
  return new T.MeshBasicMaterial({map,alphaTest:.48})
}

export function warnings(scene,dir,ground){
  const b=new Batch(),boards=new Batch(),hw=current.halfWidth,ring=current.key==='ring'
  const sign=(m,d,id)=>{
    if(current.circuit&&current.tunnel.some(([a,b])=>m>a-12&&m<b+12))return
    if(onHuangsha()&&Math.abs(m-fork)<36)return
    let p,u
    const size=ring?1.34:1.11
    for(const back of [0,4,8,12]){
      const t=m-d*back
      if(t<2||t>=current.length-2||points[Math.round(t/2)].side*d>.28)continue
      const q=at(t),edge=(widthAt(t)+cycleWidth(t,current.key)+.92)*d
      if([-.5,0,.5].some(k=>{
        const [x,y,z]=vertex(q,edge+k*size,0,-d*.1)
        return (ground?.(x,z)??y)>y+1.88
      }))continue
      p=q;u=edge;break
    }
    if(!p)return
    cube(b,p,u,-.62,.108,3.42,.108,steel)
    for(const s of [1,-1]){
      const k=s===1?id:id<4?6:7
      const x=k%4*.25,y=k<4?.5:0
      const V=(a,h)=>vertex(p,u+a*size*d*s,2.68+h*size,-d*(s===1?.105:.085))
      boards.quad(V(-.5,-.5),V(.5,-.5),V(.5,.5),V(-.5,.5),white,x,y,x+.25,y+.5)
    }
  }
  if(ring){
    for(const m of dir===1?[210,1180,4410,5160]:[5185,4370,1160,248])
      sign(m,dir,(m===210||m===4410||m===5185||m===1160)?4:5)
  }else{
    let prev=-200
    const limit=current.key==='xiane'?.036:.027
    for(let i=40;i<n-40;i++){
      const p=points[i],c=Math.abs(p.bend)
      if(i-prev<85||c<limit||Math.abs(points[i-1].bend)>c||Math.abs(points[i+1].bend)>c)continue
      for(const d of [1,-1]){
        const m=i*2-d*(current.key==='xiane'?34:48)
        if(Math.abs(at(m).bend)<.02)sign(m,d,+(p.bend*d>0))
      }
      prev=i
    }
    const rock=current.key==='xiane'?[1300,3850,5680,6290]:current.key==='song'?[2940,4870]:current.key==='lake'?[2940,4870,6610,8050]:[7660,11010,14150,16200]
    for(const m of rock)if(m<current.length-55)sign(m,1,2)
    // Textured bands warn of the narrow crossing and the village approaches.
    for(const m of current.title?({niu:[17110],mu:[5390,6120],man:[14120],nan:[3840,10290],tian:[3960,10470],luo:[740],wen:[4510,16800],xiong:[],jin:[3960],ji:[18260],mang:[13650,18850],dan:[795,14450]})[current.key]:current.key==='lake'?[987,1815,9720]:current.key==='xiane'?[1700,7030]:current.key==='ma'?[245,6240]:current.key==='arrow'?[480,3600,5070]:current.key==='song'?[987,1815]:[1030,3020]){
      sign(m-33,1,3)
      for(const t of [0,1.25,2.5,5,6.25,7.5]){
        const p=at(m+t)
        cube(b,p,0,.018,(widthAt(m)-.4)*2,.004,.21,cream)
      }
    }
  }
  b.draw(scene,vc(),true)
  boards.draw(scene,symbols())
}
