import {embankment} from './embankments.js'
import * as T from 'three'
import {canvasMap} from './car.js'
import {Batch,col,cube,vc} from './geometry.js'
import {current,climbing,huangsha,fork,at,widthAt,offset,onHuangsha} from './track.js'

// The timed centreline always follows the selected branch. The unused arm
// follows the other stage's actual samples away from the shared turning apron.
export function junction(scene,space){
  if(!onHuangsha())return
  const uphill=current===climbing,other=uphill?huangsha:climbing
  const side=uphill?1:-1,start=fork+(uphill?0:2),end=fork+(uphill?20:18),join=fork+(uphill?24:20)
  const b=new Batch(),rail=new Batch(),paving=new Batch()
  const concrete=col(0xa5a39c),dark=col(0x565657),edge=col(0x8f8876)
  const paint=col(0xfaf5df),zinc=col(0xaaaeb0),yellow=col(0xffb419)
  const face=uphill?dark:concrete,w=other.halfWidth
  const arm=m=>other.points[m/2]
  const apron=m=>offset(at(m),side*(widthAt(m)+.83),-.06)
  const cross=m=>offset(arm(join),side*(w+.83)*(1-2*(m-start)/(end-start)))
  const skirt=(a,d,h=8)=>b.quad(a,d,[d[0],d[1]-h,d[2]],[a[0],a[1]-h,a[2]],edge)
  // Blend the two converging edge tangents across the apron. The curved
  // returns carry the roadside gravel right up to the concrete lane.
  function fan(m,t){
    const A=apron(m),D=cross(m),p=at(m),q=arm(join)
    const h=Math.hypot(A[0]-D[0],A[2]-D[2])
    const v=(1-2*(m-start)/(end-start)),r=1-t
    const reach=Math.min(h*.39,5)
    return A.map((a,i)=>{
      const f=[p.s,p.grade,-p.c][i],g=[q.s,q.grade,-q.c][i]
      return a*r*r*r+3*r*r*t*(a+reach*f*v)+3*r*t*t*(D[i]-reach*g)+D[i]*t*t*t
    })
  }
  const lips=[[],[]]
  for(let m=start;m<end;m+=2){
    space.gates.add(m+(side>0))
    for(let j=0;j<12;j++){
      const a=fan(m,j/12),u=fan(m,(j+1)/12),d=fan(m+2,j/12),v=fan(m+2,(j+1)/12)
      paving.quad(a,u,v,d,col(0xe5e7ee),j/12,m/10,(j+1)/12,(m+2)/10)
      if(m!==start&&m+2!==end)continue
      const outer=(A,B)=>{
        const dx=B[0]-A[0],dz=B[2]-A[2],f=.57/Math.max(.1,Math.hypot(dx,dz))
        return [A[0]-dx*f,A[1]-.07,A[2]-dz*f]
      }
      const [P,Q,X,Y]=m===start?[a,u,d,v]:[d,v,a,u]
      const U=outer(P,X),V=outer(Q,Y)
      b.fade(P,Q,V,U,edge,col(0x857157));skirt(U,V)
      const lip=lips[+(m!==start)]
      const section=(p,q)=>[q,[q[0]+(q[0]-p[0])*3.6,q[1],q[2]+(q[2]-p[2])*3.6]]
      if(!j)lip.push(section(P,U))
      lip.push(section(Q,V))
      // Carry the outside barrier around the uninterrupted mountain road.
      if(uphill&&m===start){
        const r=(t,h)=>{
          const v=fan(start,t),p=at(start),q=arm(join)
          const c=p.c*(1-t)+q.c*t,s=p.s*(1-t)+q.s*t
          return [v[0]-.335*c,v[1]+h+.06*(1-t),v[2]-.335*s]
        }
        for(const h of [.43,.58]){
          const a=j/12,c=(j+1)/12
          rail.quad(r(a,h),r(c,h),r(c,h+.15),r(a,h+.15),h===.43?edge:zinc)
        }
        if(j%2===0){
          const [x,y,z]=r(j/12,-.19)
          cube(rail,{x,y,z,c:1,s:0,bank:0},0,0,.14,.94,.14,zinc)
        }
      }
    }
  }
  for(const row of lips)embankment(space,row)
  // The open corner on the active side also borders the lowered terrain.
  for(const s of [-1,1]){
    let row=[]
    for(let m=fork-44;m<=fork+68;m+=2){
      if(s===side&&m>start&&m<end){
        if(row.length>1)embankment(space,row)
        row=[]
        continue
      }
      const p=at(m),w=widthAt(m)
      row.push([offset(p,s*(w+.83),-.06),offset(p,s*(w+3.6+.46*Math.cos(m*.41)))])
    }
    if(row.length>1)embankment(space,row)
  }
  const junctionMid=arm(fork+14)
  space.block({...junctionMid,y:junctionMid.y-1},34,35)
  // Continue around the next bend and return the surface to the terrain.
  const reach=uphill?268:232
  for(const s of [-1,1]){
    const row=[]
    for(let m=join;m<=fork+reach;m+=2){
      const p=arm(m),v=3.5+.6*Math.sin(m*.34)
      row.push([offset(p,s*(w+.83),m===join?0:-.06),offset(p,s*(w+v),0)])
    }
    embankment(space,row)
  }
  for(let m=join;m<fork+reach;m+=2){
    const p=arm(m),q=arm(m+2)
    if((m-join)%8===0)space.block({...p,y:p.y-.65},2*w+5,12)
    const ribbon=(a,c,y,h,tint)=>b.quad(offset(p,a,y),offset(q,a,y),offset(q,c,h),offset(p,c,h),tint)
    if(uphill)paving.quad(offset(p,-w),offset(p,w),offset(q,w),offset(q,-w),col(0xe5e7ee),0,m/10,1,(m+2)/10)
    else ribbon(-w,w,0,0,face)
    if(uphill&&(m%12<6||Math.abs(p.bend)>.012))ribbon(-.072,.072,.013,.013,yellow)
    if(!uphill&&m%6===0)cube(b,p,0,.012,w*2,.006,.024,edge)
    for(const s of [-1,1]){
      if(uphill)ribbon(s*(w-.3),s*(w-.168),.014,.014,paint)
      const x=s*(w+.83),u=s*(w+.5)
      const A=offset(p,x,m===join?0:-.06),B=offset(q,x,-.06)
      b.fade(offset(p,s*w),offset(q,s*w),B,A,edge,col(0x796449))
      skirt(A,B,18)
      if(m%4===0)cube(rail,p,u,-.16,.14,.91,.14,zinc)
      ribbon(u,u,.43,.72,zinc)
    }
  }
  for(let j=-2;j<=2;j++){
    const p=arm(join+12),x=j*w*.4
    cube(rail,p,x,.01,.52,.08,.52,col(0x333332))
    for(let k=0;k<4;k++)cube(rail,p,x,.09+k*.165,.39-.074*k,.17,.39-.074*k,k===2?paint:col(0xff5417))
  }
  // Reflective end caps and short bollards mark the lips without obstructing the turn.
  for(const m of [start-2,end+2]){
    const p=at(m),x=side*(widthAt(m)+.53)
    cube(rail,p,x,-.27,.19,1.31,.19,paint)
    cube(rail,p,x,.71,.195,.23,.195,col(0x292f36))
    cube(rail,p,x,.75,.20,.108,.20,col(0xffb920))
  }
  for(const s of [-1,1]){
    const p=arm(join+2)
    cube(rail,p,s*(w+.5),-.23,.2,1.15,.2,zinc)
    cube(rail,p,s*(w+.5),.65,.23,.2,.25,yellow)
  }
  // The blue destination boards stand on the island, outside both carriageways.
  const [x,y,z]=offset(huangsha.points[fork/2+10],-7.1)
  const pole={...at(fork-14),x,y,z,bank:0}
  cube(rail,pole,0,-6,.16,8.85,.16,zinc,.19)
  const map=canvasMap(768,384,(c,w,h)=>{
    c.fillStyle='#12508a';c.fillRect(0,0,w,h)
    c.strokeStyle='#fff';c.lineWidth=8;c.strokeRect(10,10,w-20,h-20)
    c.fillStyle='#fff';c.fillRect(20,190,w-40,5)
    c.textAlign='center';c.font='700 102px Microsoft YaHei'
    c.fillText('戴云山',425,139)
    c.fillText('二龙山水库',333,326)
    c.lineCap='round';c.lineJoin='round';c.lineWidth=20
    for(const pts of [[[187,136],[106,55],[106,128],[106,55],[179,55]],
                       [[613,333],[694,252],[694,325],[694,252],[621,252]]]){
      c.beginPath();for(const p of pts)c.lineTo(...p);c.stroke()
    }
  })
  const board=new T.Mesh(new T.PlaneGeometry(3.72,1.86),new T.MeshBasicMaterial({map}))
  board.position.set(...offset(pole,0,2.63));board.rotation.y=-pole.yaw
  cube(rail,pole,0,1.67,3.82,1.92,.12,edge,.082)
  scene.add(board)
  b.draw(scene,vc()).name='fork road'
  rail.draw(scene,vc(),true)
  space.apron=paving
}

// Use the same main-road coordinates for the paint on both timed routes.
// The climbing mesh banks in the other direction, so sample the actual deck
// and apron once at load time to keep the stripes flush across the seam.
export function mainRoadPaint(road,apron,marks,white,yellow){
  const faces=[]
  for(const batch of [road,apron]){
    const a=batch.pos
    // Keep the asphalt grain and tyre wear following Huangshaling as well.
    // Project the apron and both shoulders into the through road's UVs.
    for(let i=0;i<a.length;i+=3){
      const ref=huangsha.points[fork/2]
      if(Math.hypot(a[i]-ref.x,a[i+2]-ref.z)>28)continue
      let best=Infinity,station,u
      for(let j=fork/2-12;j<=fork/2+14;j++){
        const p=huangsha.points[j],x=a[i]-p.x,z=a[i+2]-p.z,d=x*x+z*z
        if(d<best){
          best=d;u=p.c*x+p.s*z;station=j*2+x*p.s-z*p.c
        }
      }
      if(station<fork-8||station>fork+24||u>9.5||u< -22)continue
      // Gravel and pale cement dust soften the transition on the approach.
      // Keep the full width of the blacktop clear, including the paint.
      if(u< -4.2){
        const f=Math.min(1,(-u-4.2)/4.8)
        batch.color[i]*=1+1.62*f
        batch.color[i+1]*=1+1.47*f
        batch.color[i+2]*=1+1.12*f
      }
      // Do not repeat the main road's four tyre grooves across the turn.
      batch.uv[i/3*2]=.5+Math.max(-3.75,u)/7.2+Math.min(0,u+3.75)*.006
      batch.uv[i/3*2+1]=station/10
    }
    for(let i=0;i<a.length;i+=12){
      const o=huangsha.points[fork/2]
      if(Math.hypot(a[i]-o.x,a[i+2]-o.z)>42)continue
      for(const [j,k] of [[i+3,i+6],[i+6,i+9]]){
        const x=a[i],z=a[i+2],u=a[j]-x,v=a[j+2]-z,r=a[k]-x,s=a[k+2]-z
        const det=u*s-v*r
        if(Math.abs(det)<1e-8)continue
        faces.push({x,z,u,v,r,s,det,h:a[i+1],dh:a[j+1]-a[i+1],eh:a[k+1]-a[i+1]})
      }
    }
  }
  const edge=(m,u)=>{
    const i=Math.floor(m/2),f=m/2-i
    const a=offset(huangsha.points[i],u),b=offset(huangsha.points[i+1],u)
    const [x,y,z]=a.map((v,j)=>v+(b[j]-v)*f)
    for(const q of faces){
      const l=((x-q.x)*q.s-(z-q.z)*q.r)/q.det,r=((z-q.z)*q.u-(x-q.x)*q.v)/q.det
      if(l>=-1e-5&&r>=-1e-5&&l+r<=1.00001)return [x,q.h+l*q.dh+r*q.eh+.019,z]
    }
    return [x,y+.019,z]
  }
  for(let m=fork-8;m<fork+24;m+=.25){
    const stripe=(a,b,c)=>marks.quad(edge(m,a),edge(m,b),edge(m+.25,b),edge(m+.25,a),c)
    const j=Math.floor(m/2)
    if(j%6<3||Math.abs(huangsha.points[j].bend)>.012)stripe(-.072,.072,yellow)
    stripe(3.3,3.432,white)
    if(m<fork+4||m>=fork+16||(m-fork)%3<1.5)stripe(-3.432,-3.3,white)
  }
}
