import * as T from 'three'
import {current,loop,huangsha,courses,points,at,offset,locate,widthAt} from './track.js'
import {confluence,registration} from './passLoop.js'
import {southJunction,northJunction} from './passLinks.js'
import {Batch,vc,vertex,cube,col} from './geometry.js'
import {distanceFade} from './transition.js'
import {canvasMap} from './car.js'
import {flyoverPier} from './spans.js'
import {pavementIndex,surveyStrip} from './pavement.js'
import {masonry} from './masonry.js'

const stone=col(0x9c9b94),rim=col(0xd0cec7),road=col(0x404448),line=col(0xf4f1dd),steel=col(0x456d55)
const cell=(x,z)=>Math.floor(x/16)+Math.floor(z/16)*2048
// A shallow pull-off beyond the unbroken S307 edge line. The reverse grid
// also needs room for 8.66 m of articulated trailer behind its start line.
function landingWidth(m){
  const t=Math.min(1,(12-Math.abs(m))/8)
  return 3.6+5.9*t*t*(3-2*t)
}

// In the lake maps the original DEM covers the bore. Only cut and
// reconstruct its mouths. This preserves the upper road across the tunnel.
export function passSurvey(scene,space){
  const shore=current.key==='xiane',race=current.circuit,pass=current.key==='lake'
  if(!shore&&!race&&!pass&&current.key!=='song')return
  const [north,south]=loop.tunnel[0]
  const [dx,dz]=registration,roads=[],plots=new Set(),cuts=[]
  const shift=(p,s=0)=>({...p,x:p.x+dx*s,z:p.z+dz*s})
  const mark=(m,side,w)=>{
    const gates=space.junctions??=new Set(),passGates=space.passGates??=new Set()
    for(let i=m-w;i<m+w;i+=2){
      const key=i+(side>0)
      gates.add(key);passGates.add(key);space.gates.add(key)
    }
  }
  function roadbed(p,w,deck=false){
    const k=cell(p.x,p.z)
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)plots.add(k+i+j*2048)
    space.clear(p,0,w*2+3,7)
    cuts.push({p,w,deck})
  }
  function branch(src,lo,hi,s,w,bridge,style){
    const row=[]
    for(let m=lo;m<=hi;m+=2){
      const p={...src.points[m/2]}
      p.deck=bridge&&m>=bridge[0]&&m<=bridge[1]
      p.m=m;p.width=src===loop?widthAt(m,src):w
      if(style==='shore'){
        const d=Math.abs(m-(src.length-24))
        p.width+=3.45*Math.max(0,1-Math.max(0,d-3)/10)**2
      }
      row.push(p)
    }
    if(style==='north')northJunction(row,loop,huangsha)
    if(style==='south'){
      const turn=southJunction(row,loop,huangsha,false)
      roads.push({row:turn,w:3.06,style:'upper',connector:true})
      for(const p of turn)roadbed(p,p.width)
    }
    for(const [i,p] of row.entries()){
      p.x+=dx*s;p.z+=dz*s
      if(i%2===0)roadbed(p,p.width,p.deck)
    }
    if(style==='pass'||style==='town'){
      // Keep the same frontage visible from the lakeside and loop maps.
      const lots=style==='town'?[[1882,-15],[1936,15]]:[[10472,15],[10494,16]]
      const focus=style==='town'?loop.southTurn:shore?7340:loop.northTurn
      for(const [m,u] of lots){
        const p=row[(m-lo)/2]
        ;(space.passHomes??=[]).push({p,u,focus})
      }
    }
    roads.push({row,w,style})
  }
  if(race){
    for(let m=loop.northTurn-50;m<=loop.southTurn+86;m+=4){
      if(m>north+112&&m<south-112)continue
      const p=at(m)
      if(m>north+46&&m<south-46){plots.add(cell(p.x,p.z));continue}
      roadbed(p,widthAt(m)+.68,m>=loop.bridge[1][0]&&m<=loop.bridge[1][1])
    }
  }
  if(pass||race||shore){
    const bank=courses[3]
    for(let m=-12;m<=12;m+=2){
      const p=shift(huangsha.points[(confluence+m)/2],shore?1:0)
      const w=landingWidth(m)-3.6
      const [x,y,z]=offset(p,3.6+w/2)
      roadbed({...p,x,y,z},w/2+.52)
    }
    branch(bank,shore?7344:6740,bank.length-24,shore?0:-1,2.25,[7168,7196],'shore')
    if(!pass)branch(huangsha,shore?9670:10292,huangsha.length,shore?1:0,3.6,[9778,9824],'pass')
    if(pass){mark(confluence,1,12);mark(10408,-1,50)}
    if(shore)for(const side of [-1,1])mark(bank.length-24,side,12)
    if(!race)branch(loop,loop.northTurn-32,north,shore?1:0,3.6,loop.bridge[1],'north')
    else mark(loop.northTurn,1,54)
  }
  if(!shore){
    if(!race){
      branch(loop,south,loop.southTurn+34,0,3.6,null,'south')
      mark(1870,1,56)
    }else{
      branch(huangsha,1220,1944,0,3.6,null,'town')
      mark(loop.southTurn,-1,66)
    }
  }
  if(race){
    // Complete the through movements outside the two timed hairpins.
    // Both use the same image-derived highway edges as the open stages.
    const northRow=northJunction(null,loop,huangsha)
    const southRow=southJunction(null,loop,huangsha,true)
    roads.push({row:northRow,w:4.2,style:'lower',connector:true})
    roads.push({row:southRow,w:4.2,style:'upper',connector:true})
    for(const row of [northRow,southRow])for(const p of row)roadbed(p,p.width,p.deck)
  }
  const refine=space.refineStreet,grade=space.gradeRoads
  space.refineStreet=(x,z,l)=>plots.has(cell(x,z))||!!refine?.(x,z,l)
  space.gradeRoads=(ground,cut,xyz)=>{
    grade?.(ground,cut,xyz)
    if(pass||race||shore)xiawanBench(xyz,shore?dx:0,shore?dz:0)
    if(race){
      space.passProfiles={}
      for(const [m,dir] of [[north,1],[south,-1]]){
        const rows=[]
        for(let j=0;j<=12;j++){
          const p=at(m+j*10*dir)
          rows.push(Array.from({length:7},(_,k)=>{
            const [x,,z]=offset(p,(k-3)*30)
            return ((ground(x,z)??p.y+12)+800)*2
          }))
        }
        space.passProfiles[dir>0?m:m-120]=dir>0?rows:rows.reverse()
      }
    }
    for(const {p,w,deck} of cuts){
      cut(p,w+2.2,3.3,p.y-.56-Math.abs(p.bank)*w,deck?5:22,deck?Infinity:1.05,.64)
    }
    if(pass||race||shore){
      // A broad earth shoulder supports the concrete landings, including
      // both sides of the S307 flare and the downstream hamlet driveway.
      for(const r of roads)if(r.style==='shore')for(const a of r.row){
        if(a.m>7200)cut(a,a.width+1.15,2.7,a.y-.44,12,.24)
      }
    }
    // The two grading envelopes overlap near every gore. A final cut
    // prevents fill from either side covering the other carriageway.
    for(const {p,w,deck} of cuts)if(!deck)cut(p,w+1.52,3.1,p.y-.66-Math.abs(p.bank)*w,3,Infinity)
    // Do not allow an embankment fill to bury an adjoining race lane.
    for(let m=0;m<current.length;m+=4){
      const p=points[m/2]
      if(!plots.has(cell(p.x,p.z))||race&&m>north+46&&m<south-46)continue
      cut(p,widthAt(m)+2.1,3,p.y-.52-widthAt(m)*Math.abs(p.bank),3,Infinity)
    }
  }
  space.passRoads=ground=>{
    const pavement=pavementIndex()
    const host=(a,b)=>pavement.add(surveyStrip(a,b),0)
    if(race){host(7760,8030);host(12010,12328)}
    else if(!shore){host(1710,1980);if(pass)host(10200,10540)}
    // Give the continuous asphalt carriageway precedence at the concrete
    // crossing in every map, including the reverse lakeside stage.
    roads.sort((a,b)=>(a.connector?2:a.style==='shore'?1:0)-(b.connector?2:b.style==='shore'?1:0))
    for(const [i,r] of roads.entries()){
      r.order=i+1
      for(const p of r.row){
        const faces=pavement.nearby(p.x,p.z,r.order)
        if(faces.length)p.y=pavement.fit([p.x,p.y,p.z],faces)[1]
      }
      pavement.add(r.row,r.order,r.connector?'link':r.style)
    }
    const deck=new Batch(),cement=new Batch()
    const boundaries=new Batch()
    pavement.margins(boundaries,col(0xfaf5df),space.passGates)
    const edgePaint=vc()
    edgePaint.userData.outdoor=true
    edgePaint.polygonOffset=true;edgePaint.polygonOffsetFactor=-1;edgePaint.polygonOffsetUnits=-1
    const ink=boundaries.draw(scene,distanceFade(edgePaint,space.mobile?280:470,space.mobile?394:650))
    ink.name='Pass edge lines'
    for(const r of roads)drawBranch(scene,r,ground,space,pavement,r.style==='shore'?cement:deck)
    if(pass||shore||race){
      crossing(scene,shift(huangsha.points[confluence/2],shore?1:0),roads.find(r=>r.style==='shore').row,
        roads.find(r=>r.style==='north'||r.style==='lower').row,space,cement)
    }
    for(const layer of [deck,cement]){
      const material=vc(),village=layer===cement
      const mesh=layer.draw(scene,material)
      if(!mesh)continue
      mesh.geometry.setAttribute('uv',new T.Float32BufferAttribute(layer.uv,2))
      material.userData.outdoor=true
      distanceFade(material,space.mobile?280:470,space.mobile?394:650)
      ;(space.linkDecks??=[]).push({deck:material,village,paved:true})
      mesh.name='Pass junction pavement'
      mesh.userData.junctionDeck=true
    }
    // The loop cuts across the southeast corner of the old island.
    // Centre its board and both feet in the remaining planted triangle.
    if(!shore)splitter(scene,pavement,race?-842:-840,race?2091.5:2089,space,'草庙沟')
    if(race)splitter(scene,pavement,568,-1759,space,'下湾村')
    else if(pass||shore)bridgeNose(scene,space,roads.find(r=>r.style==='north').row,shore?dx:0,shore?dz:0)
    if(pass||shore||race){
      bankScrub(space,ground,shore?dx:0,shore?dz:0)
    }
    if(!shore)portal(scene,shift(loop.points[south/2]),-1,race,space)
    if(pass||shore||race)portal(scene,shift(loop.points[north/2],shore?1:0),1,race,space)
  }
}

// The road to the reservoir crosses the creek southwest of the junction.
// Keep the bridge opening and lake level; build up just the low terrace
// between the crossing and the foot of the hill in both route frames.
function xiawanBench(xyz,dx,dz){
  for(let i=0;i<xyz.length;i+=3){
    const x=xyz[i]-dx,z=xyz[i+2]-dz
    if(x<355||x>615||z< -1975||z> -1565)continue
    const shelf=Math.hypot((x-480)/122,(z+1824)/149)
    const foot=Math.hypot((x-528)/83,(z+1710)/141)
    const t=Math.max(0,Math.min(1,(1-Math.min(foot,shelf))*3.7))
    const rise=.67*Math.sin(.083*x+.04*z)+.44*Math.sin(.074*z)
    const bed=-37.36+rise+Math.max(0,1-shelf)*6.55
    xyz[i+1]+=Math.max(0,bed-xyz[i+1])*t*t*(3-2*t)
  }
}

function bankScrub(space,ground,dx,dz){
  const compact=space.mobile||space.lite
  for(let i=0;i<(compact?55:105);i++){
    const a=i*2.39996,r=Math.sqrt((i*.61803)%1)
    const x=dx+448+61*r*Math.cos(a),z=dz-1825+85*r*Math.sin(a)
    if(space.occupied(x,z)||space.nearLane(x,null,z))continue
    const y=ground(x,z)
    if(y==null||y< -40.28||y> -27.5)continue
    if(i%4===1&&x<dx+466)(space.canopy??=[]).push([x,y,z])
    else (space.banks??=[]).push([x,y,z,3,1.35+.64*Math.cos(a*6)])
  }
}

// At the ends of each cut, the original ground rises through the lining.
// Clip only those faces behind the portal, under the fitted roof. Keep
// the indices of all other triangles stable for parcel barycentrics.
export function openVault(geometry){
  if(!current.circuit)return
  const [a,b]=current.tunnel[0],pos=geometry.attributes.position.array,ids=geometry.index.array
  for(const m of [a+56,b-56]){
    const p=at(m)
    for(let j=0;j<ids.length;j+=3){
      const i=ids[j]*3
      if(Math.abs(pos[i]-p.x)>25||Math.abs(pos[i+2]-p.z)>25)continue
      for(let k=j;k<j+3;k++){
        const t=ids[k]*3,x=pos[t]-p.x,z=pos[t+2]-p.z
        if(Math.abs(x*p.c+z*p.s)<8.65&&Math.abs(x*p.s-z*p.c)<13){
          ids[j+1]=ids[j+2]=ids[j];break
        }
      }
    }
  }
}

function drawBranch(scene,{row,w,style,connector,order},ground,space,net,deck){
  const b=new Batch(),village=style==='shore'
  const paint=col(village?0xe4e3dd:0xe5e7ee)
  let distance=0
  for(let i=1;i<row.length;i++){
    const p=row[i-1],q=row[i],prior=net.nearby(p.x,p.z,order),all=net.nearby(p.x,p.z,Infinity)
    const step=Math.hypot(p.x-q.x,p.z-q.z)
    const V=(r,u,h=0)=>{
      const v=net.fit(offset(r,u*r.width/w),prior)
      v[1]+=h
      return v
    }
    const strip=(a,c,y,Y,t)=>b.quad(V(p,a,y),V(q,a,y),V(q,c,Y),V(p,c,Y),t)
    const gap=(r,k=0)=>net.profile(offset(r,k*r.width),all,order).gap
    const near=prior.length>0,slices=near?3:1
    const P=(r,u)=>[...offset(r,u*r.width),.5+.5*u,connector?(distance+(r===p?0:step))/10:r.m/10]
    for(let j=0;j<slices;j++){
      const a=2*j/slices-1,c=2*(j+1)/slices-1
      net.pave(deck,[P(p,a),P(p,c),P(q,c),P(q,a)],prior,paint)
    }
    distance+=step
    const joint=(style==='pass'&&Math.abs(p.m-confluence)<10)||Math.min(gap(p),gap(q))<2.8
    if(!joint&&w>3&&!(style==='upper'&&row.at(-1).m<58)){
      if(p.width>5.7){
        for(const k of [-1,1])strip(.056*k,.17*k,.019,.019,col(0xe8b434))
      }else if(i%6<3)strip(-.065,.065,.019,.019,col(0xe8b434))
    }
    if(village&&Math.abs(p.m-7364)===10){
      const h=p.m<7364?1:-1
      const bar=(u,d)=>vertex(p,u,.035,h*d)
      b.quad(bar(-2,0),bar(2,0),bar(2,.32),bar(-2,.32),line)
    }
    for(const k of [-1,1]){
      const u=k*w,join=Math.min(gap(p,k),gap(q,k))
      if(join<.08)continue
      if(p.width>5.7&&!joint)strip(k*(w-.14),k*(w-.06),.02,.02,rim)
      if(p.deck){
        // The final narrowing triangle lies inside the driving deck's
        // shoulder. Do not run the bridge parapet across the merge.
        if(style!=='lower'||!joint&&join>1.1){
          strip(u,u,.7,-1.48,stone);strip(u,u-k*.31,.7,.7,rim)
        }else strip(u,u,-.05,-1.48,stone)
        strip(0,u,-1.48,-1.48,stone)
        continue
      }
      const plaza=village&&p.m>=7344&&Math.abs(p.m-7364)>6&&Math.abs(q.m-7364)>6
      if(plaza){
        const curb=(r,y,d)=>offset(r,k*(r.width+d),y)
        const top=r=>Math.min(.14,Math.max(0,Math.abs(r.m-7364)-8)*.041,(r.m-7344)*.04)
        const strip=(a,d,h,H,t)=>{
          const F=(r,u,y)=>curb(r,top(r)+y,u)
          b.quad(F(p,a,h),F(q,a,h),F(q,d,H),F(p,d,H),t)
        }
        strip(0,0,-.36,0,stone);strip(0,.19,0,0,rim)
        strip(.19,1.56,0,-.018,i%2?col(0xb3afa8):col(0xbeb8ac))
        strip(1.56,1.56,-.018,-1.84,stone)
        strip(.47,.66,.011,.011,col(0xd3ad66))
        continue
      }
      const foot=a=>{
        const [x,,z]=offset(a,k*(a.width+Math.max(.01,Math.min(1.35,gap(a,k)*.48))))
        return [x,Math.min(a.y-.25,(ground(x,z)??a.y)-.25),z]
      }
      b.fade(V(p,u),V(q,u),foot(q),foot(p),col(0x6e705f),col(0x5a623e))
    }
    if(p.deck&&i%13===3){
      const y=(ground(p.x,p.z)??p.y)-p.y
      if(y< -3.2)flyoverPier(b,p,y-1,-1.48,2*p.width,1.65,1.45)
    }
  }
  const mat=vc()
  mat.userData.outdoor=true
  distanceFade(mat,space.mobile?280:470,space.mobile?394:650)
  const mesh=b.draw(scene,mat,true)
  if(mesh){mesh.name='Side junction';mesh.userData.passBranch=style}
}

function splitter(scene,net,x,z,space,name){
  const rim=net.island(x,z)
  if(!rim)return
  const b=new Batch(),n=rim.length,H=rim.reduce((s,p)=>s+p.h,0)/n
  const green=col(0x587439),kerb=col(0xbbb9ad),base=col(0x484a48)
  const V=(i,f,h)=>{
    const p=rim[i%n]
    return [x+p.r*p.u*f,H+(p.h-H)*f+h,z+p.r*p.v*f]
  }
  for(let i=0;i<n;i++){
    const band=(a,c,y,Y,t)=>b.quad(V(i,a,y),V(i+1,a,y),V(i+1,c,Y),V(i,c,Y),t)
    // Tuck a skirt under the road at acute tips between sampled rays.
    band(1.008,1,-.065,-.004,base)
    band(1,.84,-.004,.02,base)
    band(.84,.84,.02,.2,i%4?kerb:stone)
    band(.84,.808,.2,.2,kerb)
    band(.808,.69,.2,.19,i%5?stone:kerb)
    band(.69,.66,.19,.28,rim[i].r>5?kerb:stone)
    band(.66,0,.28,.42,green)
    if(i%(space.mobile?5:3)===0){
      const [X,y,Z]=V(i,.54,.32)
      ;(space.banks??=[]).push([X,y,Z,3,.57+.23*Math.sin(i*6.6)])
    }
  }
  const p={x,y:H,z,c:name==='下湾村'?.56:.95,s:name==='下湾村'?-.83:.312,bank:0}
  for(const k of [-1,1])cube(b,p,k*.91,.15,.095,2.62,.095,stone)
  cube(b,p,0,2.16,3.66,1.16,.115,kerb)
  const map=canvasMap(640,200,(ctx,w,h)=>{
    ctx.fillStyle='#145891';ctx.fillRect(0,0,w,h)
    ctx.lineWidth=6;ctx.strokeStyle='#f4f5f2';ctx.strokeRect(9,9,w-18,h-18)
    ctx.fillStyle='#fff';ctx.textAlign='center'
    ctx.font='bold 74px Microsoft YaHei, sans-serif';ctx.fillText(name,w/2,93)
    ctx.font='52px Microsoft YaHei, sans-serif'
    ctx.fillText(name==='下湾村'?'仙娥湖  ·  黄沙岭隧道':'商州  ·  黄沙岭旧路',w/2,166)
  })
  const board=new T.Mesh(new T.PlaneGeometry(3.6,1.11),new T.MeshLambertMaterial({map}))
  for(const k of [-1,1]){
    const side=k===1?board:board.clone()
    side.position.set(...vertex(p,0,2.74,-k*.067))
    side.rotation.y=Math.atan2(-p.s,p.c)+(k>0?0:Math.PI)
    scene.add(side)
  }
  const mesh=b.draw(scene,vc(),true)
  mesh.material.userData.outdoor=true;mesh.name='Splitter island '+name
}

// The bridge approach widens away from the diagonal old road. The point
// between them is open to the village at the far end, not an enclosed
// roundabout. Contour the bank between the roads below the rail viaduct.
function bridgeNose(scene,space,bridge,dx,dz){
  const b=new Batch(),green=col(0x586a37),pale=col(0xb9b6a6)
  const old=huangsha.points.slice(5170,5226).reverse().map(p=>{
    const [x,y,z]=offset(p,-3.6)
    return [x+dx,y,z+dz]
  })
  // Intersect both sampled kerbs with the same eastings. Following the
  // actual deck edges avoids a floating point at the widening gore.
  const branch=bridge.map(p=>offset(p,-p.width))
  const hit=(list,x)=>{
    const i=list.findIndex(p=>p[0]>=x),a=list[i-1],c=list[i]
    const t=(x-a[0])/(c[0]-a[0])
    return a.map((v,k)=>v+(c[k]-v)*t)
  }
  const rows=[]
  for(let x=519;x<=546;x++){
    const a=hit(branch,x+dx),c=hit(old,x+dx)
    if(a[2]-c[2]>.38)rows.push([a,c])
  }
  const v=([a,c],t,h)=>[a[0],a[1]+(c[1]-a[1])*t+h,a[2]+(c[2]-a[2])*t]
  for(let i=1;i<rows.length;i++){

    const a=rows[i-1],c=rows[i]
    const strip=(s,t,h,H,ink)=>b.quad(v(a,s,h),v(c,s,h),v(c,t,H),v(a,t,H),ink)
    for(const k of [0,1]){
      const n=1-2*k
      strip(k,k,-.45,.14,stone)
      strip(k,k+n*.046,.14,.14,pale)
      strip(k+n*.046,k+n*.5,.14,.31,green)
    }
    if(i>3&&i%3===1){
      const [x,y,z]=v(c,.53,.23)
      ;(space.banks??=[]).push([x,y,z,3,.39+i*.032])
    }
  }
  for(const row of [rows[0],rows.at(-1)])b.quad(v(row,0,-2),v(row,1,-2),v(row,1,.14),v(row,0,.14),stone)
  const mesh=b.draw(scene,vc(),true)
  mesh.name='Splitter island 下湾村';mesh.material.userData.outdoor=true
}

// Directional fingerboards and stop bars identify the same three arms
// in both map frames. The fourth arm goes to the tunnel bridge.
function crossing(scene,p,approach,bridge,space,cement){
  const b=new Batch()
  // Follow the four actual kerb returns instead of terminating the
  // sidewalk at the last full-width concrete slab. The final two
  // sections follow the outer edge of the curved S307 carriageway.
  const main=m=>{
    const a=huangsha.points[(confluence+m)/2],c=huangsha.points[confluence/2]
    return {...a,x:a.x+p.x-c.x,z:a.z+p.z-c.z}
  }
  for(const h of [-1])for(const k of [-1,1]){
    const a=approach.find(r=>r.m===7364+h*8)
    const ontoBridge=k===1&&bridge
    const stations=ontoBridge?bridge.slice(16,20):[6,8,10,12].map(m=>main(-k*m))
    const edge=(r,u,H=0)=>offset(r,ontoBridge?r.width+u:h*(3.6+u),H)
    const corner=(j,u,H)=>{
      const A=offset(a,k*(a.width+u)),B=edge(stations[0],u)
      const C=ontoBridge?vertex(a,k*(a.width+u),0,4.6-u):vertex(p,h*(3.95+u),0,-k*(4.9+u))
      if(j>=6){
        const r=stations[j-6]
        return edge(r,u,H)
      }
      const t=j/6,r=1-t
      return [0,1,2].map(i=>A[i]*r*r+2*C[i]*r*t+B[i]*t*t+(i===1?H:0))
    }
    for(let j=0;j<9;j++){
      const band=(u,v,y,Y,t)=>{
        const V=(i,a,H)=>corner(i,a,H+(i===0||i===6||i===9?0:i===5?.035:.129))
        b.quad(V(j,u,y),V(j+1,u,y),V(j+1,v,Y),V(j,v,Y),t)
      }
      band(0,0,-.66,0,stone)
      band(0,.19,0,0,rim)
      band(.19,1.56,0,-.018,j%2?col(0xb3afa8):col(0xbeb8ac))
      band(.47,.66,.01,.01,col(0xd3ad66))
      band(1.56,1.56,-.018,-2,stone)
      if(j>1&&j<6){
        const [x,y,z]=corner(j,2.24,0)
        ;(space.banks??=[]).push([x,y-.27,z,3,.85])
      }
    }
  }
  // The lakeside road terminates here. Continue the opposite S307 edge.
  const zinc=col(0xb0b8b8),shadow=col(0x697779),reflector=col(0xf4b939)
  for(let m=-12;m<12;m+=2){
    const a=main(m),q=main(m+2),u=landingWidth(m),v=landingWidth(m+2)
    b.quad(offset(a,3.36,.019),offset(q,3.36,.019),offset(q,3.49,.019),offset(a,3.49,.019),line)
    // The shoulder uses the same weather-aware concrete batch as the
    // lakeside approach. The tapered ends keep their texture scale.
    cement.quad(offset(a,3.6),offset(a,u),offset(q,v),offset(q,3.6),col(0xcfcac2))
    cement.uv.push(0,m/10,(u-3.6)/4.5,m/10,(v-3.6)/4.5,(m+2)/10,0,(m+2)/10)
    for(const [x,y,h,H,t] of [[0,.58,0,-.04,stone],[.58,.58,-.04,-14,stone],
      [.35,.28,.45,.52,shadow],[.28,.35,.52,.59,zinc],[.35,.28,.59,.66,shadow],
      [.28,.35,.66,.73,zinc],[.35,.41,.73,.73,rim],[.41,.41,.73,.45,shadow]]){
      b.quad(offset(a,u+x,h),offset(q,v+x,h),offset(q,v+y,H),offset(a,u+y,H),t)
    }
    if(m%4===0){
      cube(b,a,u+.44,-.18,.12,1.01,.14,shadow)
      cube(b,a,u+.44,.71,.105,.1,.105,reflector)
    }
    if(m===10)cube(b,q,v+.44,-.18,.12,1.01,.14,shadow)
  }
  const box=(x,h,z,w,H,d,t)=>cube(b,p,x,h,w,H,d,t,z)
  for(const x of [-6.1,6.1])box(x,-2,9,.15,6.9,.15,stone)
  box(0,4.75,9,12.38,.18,.18,stone)
  for(const x of [-2.4,2.4]){
    box(x,4.45,9,1.48,.53,.43,col(0x20282b))
    for(const i of [-1,0,1])box(x+.42*i,4.54,8.77,.29,.29,.06,col(i===1?0x52df93:0x495250))
  }
  for(let i=0;i<8;i++){
    const u=-2.94+i*.84
    for(const d of [4,6]){
      const a=main(d),q=main(d+2)
      const V=(x,t)=>offset(a,x,.026).map((v,j)=>v*(1-t)+offset(q,x,.026)[j]*t)
      const t=d===4?.34:0,f=d===4?1:.66
      b.quad(V(u-.21,t),V(u+.21,t),V(u+.21,f),V(u-.21,f),line)
    }
  }
  const s=b.draw(scene,vc(),true)
  s.name='Lower pass signals';s.material.userData.outdoor=true
}

export function portal(scene,p,dir,race,space){
  const b=new Batch(),lamps=new Batch(),w=widthAt(loop.tunnel[0][0],loop)+.88
  const box=(x,h,z,W,H,D,c)=>cube(b,p,x,h,W,H,D,c,dir*z)
  const grey=col(0x858789),charcoal=col(0x33373a),yellow=col(0xffbc32)
  const V=(a,h,d)=>vertex(p,a,h,d*dir)
  const v=(a,r,d)=>V((w+r)*Math.cos(a),3.3+(4.15+r)*Math.sin(a),d)
  for(let i=0;i<32;i++){
    const a=i*Math.PI/32,c=(i+1)*Math.PI/32
    b.quad(v(a,0,-1.38),v(c,0,-1.38),v(c,.49,-1.38),v(a,.49,-1.38),rim)
    b.quad(v(a,.49,-1.26),v(c,.49,-1.26),V((w+.49)*Math.cos(c),11,-1.26),V((w+.49)*Math.cos(a),11,-1.26),grey)
    b.quad(v(a,0,-1.38),v(c,0,-1.38),v(c,0,.66),v(a,0,.66),charcoal)
  }
  for(const s of [-1,1]){
    box(s*(w+.24),-1,-.48,.48,4.31,1.81,rim)
    box(s*(w+4.52),-4,.15,8.08,15,2.82,grey)
    box(s*(w+4.52),11,.1,8.2,.26,3.2,rim)
    for(let i=-1;i<8;i++){
      const y=i*.39
      b.quad(V(s*w,y+.36,-1.45),V(s*(w+.53),y,-1.45),
        V(s*(w+.53),y+.39,-1.45),V(s*w,y+.75,-1.45),i%2?charcoal:yellow)
    }
    if(!space.mobile){
      const grout=col(0x707476)
      for(let i=0;i<=15;i++){
        const y=.69*i,x=y<3.3?w+.5:y<7.94?(w+.5)*Math.sqrt(1-((y-3.3)/4.64)**2):0
        const tile=(a,c,h,t)=>b.quad(V(s*a,h,-1.29),V(s*c,h,-1.29),V(s*c,t,-1.29),V(s*a,t,-1.29),grout)
        tile(x,w+8.49,y,y+.026)
        for(let j=x+.6*(i%2);j<w+8.48;j+=1.19)tile(j,j+.024,y,y+.69)
      }
    }
    for(let j=0;j<3;j++)box((w-.43)*s,.25+j*.27,-5,.22,.19,7.8,steel)
    for(let j=0;j<4;j++)box((w-.43)*s,-.42,-2-2*j,.13,1.31,.13,steel)
    box((w-.43)*s,0,-9,.49,.92,.78,yellow)
    for(let j=0;j<3;j++)box((w-.43)*s,.04+j*.29,-9.4,.5,.11,.04,charcoal)
    box(s*2.03,4.48,1.85,1.06,.96,.23,charcoal)
    for(const k of [-1,1]){
      const h=s*dir<0
      const glyph=h?col(0xff6046):col(0x57ff90)
      const x=s*2.03
      const g=(a,y)=>V(x+a,y,1.71)
      if(h)lamps.quad(g(-.32*k,4.69),g(.26*k,5.29),g(.34*k,5.23),g(-.24*k,4.63),glyph)
      else{
        lamps.quad(g(0,4.65),g(.33*k,4.97),g(.27*k,5.06),g(0,4.8),glyph)
        cube(lamps,p,x,4.74,.09,.56,.09,glyph,dir*1.7)
      }
    }
  }
  box(0,11,0,2*w+1,.26,3.2,rim)
  if(!race){
    box(0,-1,3,2*w+.24,8.72,.15,col(0x0d1216))
    box(0,0,1,2*w-.35,.03,6,road)
  }
  // A weathered block headwall and recessed red-letter nameplate.
  const map=canvasMap(1024,256,(c,W,H)=>{
    c.fillStyle='#3a393d';c.fillRect(0,0,W,H)
    c.fillStyle='#d77265';c.font='bold 155px Microsoft YaHei,sans-serif'
    c.textAlign='center';c.textBaseline='middle';c.fillText('黄 沙 岭 隧 道',512,132,937)
  })
  const text=new T.Mesh(new T.PlaneGeometry(6.7,1.4),new T.MeshBasicMaterial({map}))
  text.position.set(...V(0,9.14,-1.46));text.rotation.y=-p.yaw+(dir<0?Math.PI:0)
  scene.add(text)
  const wall=masonry(scene,b.draw(scene,vc(),true),space,p)
  wall.material.userData.outdoor=true
  wall.name='Huangshaling portal'
  lamps.draw(scene,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
}
