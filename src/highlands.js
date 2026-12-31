import * as T from 'three'
import {current,at,widthAt,offset} from './track.js'
import {Batch,col,vc,cube,vertex} from './geometry.js'
import {reservoirSurface,shoreline} from './reservoir.js'
import {River,bankMaterial,waterFrame} from './water.js'
import lake from './data/nan/lake.json'
import {basinTriangles} from './nanqin.js'
import {riverWidth} from './riverbank.js'
import {abutment,bridgePier} from './spans.js'
import {portalFace} from './tunnelTrim.js'

export const inBore=m=>current.tunnel?.some(([a,b])=>m>=a&&m<b)

export function lakeSurface(scene,g,season,attr){
  const surface=reservoirSurface(g,season,lake.level,waterFrame(scene),'nan')
  shoreline(scene,g,season,false,true)
  const structure=scene.getObjectByName('local scenery')
  if(structure)surface.include(structure.geometry)
  const hillside=scene.getObjectByName('tunnel hillside')
  if(hillside)surface.include(hillside.geometry)
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',attr(basinTriangles(lake.verts,lake.level),3))
  surface.register(geom)
  const basin=new T.Mesh(geom,surface.material)
  basin.name='Nanqin pool'
  scene.add(basin)
  return surface
}
const stoneBank=col(0x776e64)
// Stylised tied arches span the two gravel shelves. Orient the deck from
// the sampled river normal, keeping both abutments off the race road.
function danBridge(b,p,space,ground){
  const lite=space.mobile||space.modelLite
  const pier=col(0xb2a897),beam=col(0x777a71),red=col(0xaf4128),lane=col(0x585c58)
  const pt=(u,h,d)=>vertex(p,u,h,d)
  cube(b,p,0,-.76,5.8,.72,64,beam)
  cube(b,p,0,-.04,5.86,.04,64,lane)
  b.quad(pt(-2.9,-.76,-32),pt(2.9,-.76,-32),pt(2.9,-.76,32),pt(-2.9,-.76,32),stoneBank)
  for(const side of [-1,1]){
    const station=d=>({...p,x:p.x+p.s*d*side,z:p.z-p.c*d*side})
    bridgePier(b,station(24),0,3.3,-.76,ground,lite)
    abutment(b,station(31.2),2.92,-.76,side,9,lite)
    const apron=(u,t)=>{
      const d=(32+t*11)*side,v=pt(u*(1-.17*t),0,d)
      const end=pt(u*.83,0,43*side)
      v[1]+=(Math.min(2.4,(ground(end[0],end[2])??p.y)-p.y)-.1)*t*t*(3-2*t)
      return v
    }
    for(let i=0;i<6;i++){
      const a=i/6,c=(i+1)/6
      b.quad(apron(-2.93,a),apron(2.93,a),apron(2.93,c),apron(-2.93,c),lane)
      for(const k of [-1,1]){
        const toe=t=>{const v=apron(k*4.24,t);v[1]=(ground(v[0],v[2])??p.y-8)-.3;return v}
        b.fade(apron(k*2.93,a),apron(k*2.93,c),toe(c),toe(a),beam,stoneBank)
      }
    }
    const rail=side*2.62
    cube(b,p,rail,0,.38,.53,64,pier)
    cube(b,p,rail,.93,.106,.105,64,beam)
    for(let d=-32;d<=32;d+=2)cube(b,p,rail,.51,.11,.45,.115,pier,d)
    const arch=(d,h,w)=>vertex(p,rail+w,.49+h+11*(1-(d/24)**2),d)
    for(let d=-24;d<24;d+=2){
      for(const w of [-.26,.26])b.quad(arch(d,0,w),arch(d+2,0,w),arch(d+2,.74,w),arch(d,.74,w),red)
      for(const h of [0,.74])b.quad(arch(d,h,-.26),arch(d+2,h,-.26),arch(d+2,h,.26),arch(d,h,.26),red)
      if(d%4===0&&d!==-24)cube(b,p,rail,.5,.13,11*(1-(d/24)**2),.13,beam,d)
    }
  }
}
// The road DEM at the two G242 crossings contains a five-metre deep
// embankment through the channel. Match the bank toe and the water level
// on the actual river tangent, including the skew crossing at the bend.
function bridgeChannels(){
  const cuts=current.bridge.map(([a,b])=>{
    const center=at((a+b)/2),segments=[]
    for(const line of current.streams)for(let i=1;i<line.length;i++){
      const [x,z,y,u,v]=line[i-1]
      if((x-center.x)**2+(z-center.z)**2>66**2)continue
      const [X,Z,Y]=line[i],dx=X-x,dz=Z-z
      segments.push({x,z,y,dx,dz,dy:Y-y,r:Math.hypot(u,v)*riverWidth(current.key,line,i-1),
        inv:1/Math.max(.01,dx*dx+dz*dz)})
    }
    return {center,segments,half:(b-a)/2}
  })
  return (x,z,h)=>{
    for(const {center:p,half,segments} of cuts){
      const dx=x-p.x,dz=z-p.z
      if(Math.abs(dx)>59||Math.abs(dz)>59)continue
      const along=Math.abs(dx*p.s-dz*p.c),across=Math.abs(dx*p.c+dz*p.s)
      const blend=Math.min(1,(half+1-along+Math.max(0,across-7)*.7)/5,(43-across)/17)
      if(blend<=0)continue
      let target=h
      for(const q of segments){
        const a=x-q.x,b=z-q.z,t=Math.max(0,Math.min(1,(a*q.dx+b*q.dz)*q.inv))
        const d=Math.hypot(a-t*q.dx,b-t*q.dz)
        target=Math.min(target,q.y+q.dy*t-1.23+Math.max(0,d-1.18*q.r)*.94)
      }
      h+=(target-h)*blend*blend*(3-2*blend)
    }
    return h
  }
}

export function valleys(scene,season,space,lite){
  space.banks??=[]
  const b=new River(),beds=new Batch(),banks=[]
  const key=current.key
  if(key==='man')space.riverCut=bridgeChannels()
  const fast=['mu','luo','niu'].includes(key),wide=key==='man'||key==='dan'
  const water=col(wide?0x487461:key==='nan'?0x65977d:key==='tian'?0x447f65:fast?0x548d7c:0x4b826b)
  const gravel=col(season===3?0xd8dfda:fast?0x827b6b:0x907f66)
  const grass=col([0x637a40,0x465d30,0x756538,0xdbe2dd][season])
  const shallow=water.clone().lerp(col(0xadc59c),wide?.29:key==='nan'?.62:.48)
  const wet=gravel.clone().multiplyScalar(.59)
  for(const line of current.streams){
    if(key==='dan'&&line.length>1865){
      const frames=[798,1865].map(j=>{
        const [x,z,y,u,v]=line[j],r=Math.hypot(u,v)
        const p={x,y:y+6.23,z,bank:0,c:v/r,s:-u/r}
        space.clear(p,0,10,88)
        return p
      })
      space.riverCut=(x,z,y)=>{
        for(const p of frames){
          const a=Math.abs((x-p.x)*p.c+(z-p.z)*p.s)
          const d=Math.abs((x-p.x)*p.s-(z-p.z)*p.c)
          if(a<10&&d<43)y=Math.min(y,p.y-1.12+Math.max(0,a-4)*.78+Math.max(0,d-32)*.39)
        }
        return y
      }
      space.riverBridges=ground=>{
        const spans=new Batch()
        for(const p of frames)danBridge(spans,p,space,ground)
        spans.draw(scene,vc(),true).name='Danjiang arches'
      }
    }
    if(line.length<2)continue
    const direction=line[0][2]>=line.at(-1)[2]?1:-1
    let run=0,last
    for(let i=0;i<line.length-1;i++){
      const pos=(j,s,y=0)=>{
        const [x,z,h,u,v]=line[j]
        // Keep banks fixed in world space across adjacent strips.
        const flow=riverWidth(key,line,j)
        return [x+u*s*flow,h+y,z+v*s*flow]
      }
      const section=j=>{
        const w=(wide?.68:.47)+.105*Math.sin(j*.37)+.06*Math.cos(j*.13)
        return [-1,-w,w,1].map(f=>[...pos(j,f),f])
      }
      const next=run+direction*Math.hypot(line[i][0]-line[i+1][0],line[i][1]-line[i+1][1])
      const row=section(i+1)
      b.segment(last??section(i),row,water,shallow,run,next)
      run=next;last=row
      for(const side of [-1,1]){
        const A=j=>pos(j,.936*side,-.035)
        const B=j=>pos(j,side*(1.12+.065*Math.cos(j*.7)),.24+.08*Math.sin(j*.47))
        const D=j=>pos(j,side*(1.38+.16*Math.sin(j*.32+side)),.65+.13*Math.cos(j*.46))
        beds.fade(A(i),A(i+1),B(i+1),B(i),wet,gravel)
        beds.fade(B(i),B(i+1),D(i+1),D(i),gravel,grass)
        const toe=j=>{
          const [,,,u,v]=line[j],w=Math.hypot(u,v)
          // A narrow stream needs a few metres of actual slope, not a
          // vertical skirt whose length scales down with water width.
          return pos(j,side*(1.66+Math.min(1.92,4.4/Math.max(.5,w))),-2.3)
        }
        banks.push(beds.pos.length+6)
        beds.fade(D(i),D(i+1),toe(i+1),toe(i),grass,stoneBank)
        if(i%(lite?5:3)===0&&Math.sin(i*.35+side)>.04){
          const a=B(i),d=D(i),[x,y,z]=d.map((v,j)=>v*.72+a[j]*.28)
          if(!space.occupied(x,z))space.banks.push([x,y,z,i%4?3:4])
        }
        if(key==='dan'&&i%4===0&&Math.sin(i*.077+side)>.22){
          for(let k=0;k<(lite?2:4);k++){
            const [x,y,z]=pos(i,side*(1.22+k*.034),.12)
            const X=x+Math.cos(i+k)*1.8,Z=z+Math.sin(i+k)*1.8
            if(!space.occupied(X,Z))space.banks.push([X,y,Z,5,5.6+1.7*Math.sin(i*2+k)])
          }
        }
        // Partly embedded bars of angular scree follow the wet gravel shelf.
        const phase=Math.sin(i*.113+side*1.77)+.6*Math.cos(i*.049)
        if(phase>.38&&i%(lite?4:2)===0){
          const count=lite?3:7
          for(let k=0;k<count;k++){
            const t=(k+.5)/count,s=side*(.89+.26*(.5+.5*Math.cos(i*5+k*13.3)))
            const A=pos(i,s),B=pos(i+1,s)
            const x=A[0]+(B[0]-A[0])*t,z=A[2]+(B[2]-A[2])*t
            const h=A[1]+(B[1]-A[1])*t+Math.max(0,Math.abs(s)-.96)*1.7
            if(space.occupied(x,z))continue
            const size=(fast?.76:.57)*(.65+.36*Math.cos(k*15.7+i*3.14+k*.8))*(.72+.28*phase)
            const rock=(a,r,y)=>[x+size*Math.cos(a+i)*r,h+y*size,z+size*Math.sin(a+i)*r*.81]
            const shade=k%3===1?stoneBank:k%3===2?wet:gravel
            for(let j=0;j<4;j++){
              const a=j*1.5708,c=a+1.5708
              beds.quad(rock(a,1,-.49),rock(c,1,-.49),rock(c,.66,.3),rock(a,.66,.3),shade)
            }
            beds.quad(...[0,1,2,3].map(j=>rock(j*1.5708,.66,.3)),shade)
          }
        }
      }
    }
  }
  b.surface(scene,!wide)
  if(beds.pos.length)space.finishBanks=ground=>{
    const tint=new T.Color(),xyz=beds.pos
    for(const i of banks)for(const k of [i,i+3]){
      const y=ground(xyz[k],xyz[k+2],tint)
      if(y==null)continue
      xyz[k+1]=Math.min(y-.19,xyz[k+1]+2.76)
      tint.lerp(grass,.18).toArray(beds.color,k)
    }
    beds.draw(scene,bankMaterial(scene)).name='riverbank'
  }
}

// Granite jambs, a recessed lake-coloured frieze and tapered terraces
// follow the surveyed grade. No extra material is needed at the portal.
function reservoirPortal(b,p,d,w){
  const {point,box,beam,panel,arch,stack,marker}=portalFace(b,p,d,0,!b.skin)
  const cap=col(0xdedfd3),ash=col(0x969b95),ledge=col(0xaeb2a7)
  const base=col(0x707972),joint=col(0x465757),tile=col(0x356b6a)
  const edge=w+1.63
  arch(0,w,3.3,3.15,8,1.03,.582,7.22,edge,ash)
  beam(0,7.13,edge*2,.16,1.93,base,.1)
  box(0,7.29,edge*2,.64,1.74,ledge,0)
  box(0,7.288,2*edge-.7,.557,.18,tile,.85)
  beam(0,7.873,2*edge+.36,.169,2.24,joint,.112)
  beam(0,8.04,2*edge+.64,.177,2.49,cap,.115)
  for(const s of [-1,1]){
    // Inlaid ribbons of water cross the centre of the lintel.
    const band=(i,y)=>point(s*(edge-.55)*i/18,7.548+y+.09*Math.cos(i*Math.PI/4.5),.954)
    for(let i=0;i<18;i++){
      b.quad(band(i,0),band(i,.076),band(i+1,.076),band(i+1,0),cap)
      if(b.skin)b.quad(band(i,-.105),band(i,-.071),band(i+1,-.071),band(i+1,-.105),ledge)
    }
    // Build the panel itself from textured strips instead of adding decals.
    const slab=(x,y,width,h,a,t,depth)=>{
      const v=(off,height,z)=>point(s*(x+off),height,z)
      const A=v(0,y,a),B=v(0,y+h,a),C=v(width,y+h,a),D=v(width,y,a)
      const I=v(0,y,a-depth),J=v(0,y+h,a-depth),K=v(width,y+h,a-depth),L=v(width,y,a-depth)
      panel(A,B,C,D,t,width)
      panel(I,J,B,A,t,depth)
      panel(D,C,K,L,t,depth)
      b.quad(B,J,K,C,t)
      b.quad(I,J,K,L,t)
    }
    slab(w,-3,.582,6.3,1.03,cap,1.91)
    slab(w+.582,-3,1.05,10.24,.82,ash,1.87)
    box(s*(w+.33),3.2,.78,.18,2.08,cap,.16)
    box(s*(w+1.13),-2,1.11,2.96,2.27,base,.21)
    box(s*(w+1.13),.95,1.19,.15,2.39,ledge,.21)
    marker(s*(w+.287),.24,.49,-s,1.074)
    stack(s*(w+1.05),1.1,7.13,.814)
    for(let j=0;j<4;j++){
      const x=edge+j*.87,h=7.84-j*1.68,a=1.42+j*1.25
      slab(x,-3,.87,h+3,a,j%2?ash:ledge,1.48)
      beam(s*(x+.435),h,.97,.16,1.69,cap,a-.683)
      box(s*(x+.435),h-.115,.87,.113,.1,base,a+.041)
      if(b.skin){
        for(let y=.37;y<h-.62;y+=2.05){
          box(s*(x+.435),y,.2,.13,.11,base,a+.039)
          box(s*(x+.435),y+.03,.154,.072,.04,joint,a+.102)
        }
      }
    }
  }
}

// The single bore and portal ring use the same banked cross section.
export function gallery(b,p,q,m){
  const finish=col(0xadaea5),stripe=col(0xf0b833),w=widthAt(m)+.88
  const slice=(u,h,v,k,t)=>b.quad(offset(p,u,h),offset(q,u,h),offset(q,v,k),offset(p,v,k),t)
  const [start,end]=current.tunnel.find(([a,z])=>m>=a&&m<z)
  // The circuit has a surveyed headwall at each end (passSites).
  const portal=!current.circuit&&(m===start||m+2===end),face=m===start?p:q,dir=m===start?1:-1
  if(portal)reservoirPortal(b,face,dir,w)
  for(const s of [-1,1]){
    const x=s*w
    slice(x,-2,x,.72,col(0x696a65))
    slice(x,.72,x,.92,stripe)
    if(b.skin){
      b.skin(offset(p,x,.92),offset(p,x,3.3),offset(q,x,3.3),offset(q,x,.92),
        finish,320,496,m/8,(m+2)/8)
    }else slice(x,.92,x,3.3,finish)
    for(let i=0;i<8;i++){
      const a=i*Math.PI/16,c=a+Math.PI/16
      const arc=(t,r)=>[s*(w+r)*Math.cos(t),3.3+((current.circuit?4.15:3.15)+r)*Math.sin(t)]
      const A=arc(a,0),C=arc(c,0)
      const tone=col(portal?0xc6c1b2:i===0?0x869694:0x525757)
      if(b.skin&&!current.circuit){
        const u=320+i*22
        b.skin(offset(p,...A),offset(p,...C),offset(q,...C),offset(q,...A),tone,u,u+22,m/8,(m+2)/8)
      }else slice(...A,...C,tone)
    }
    if(m%8===0){
      const light=col(0xfff8d8).multiplyScalar(2.8)
      const lampX=current.circuit?3.22:2,lampY=current.circuit?6.81:5.68
      cube(b,p,s*lampX,lampY,.36,.095,1.9,light)
      const lamp=(u,d)=>vertex(p,s*lampX+u,lampY,d)
      b.quad(lamp(-.18,-.95),lamp(.18,-.95),lamp(.18,.95),lamp(-.18,.95),light)
      cube(b,p,s*(w-.06),1.1,.09,.22,.18,col(0xffde75))
    }
    if(!current.circuit){
      // A raised service kerb contains the drain. Stay entirely within
      // the 88 cm shoulder between the white line and the tunnel wall.
      const toe=x-s*.53,slab=col(m%6===0?0x989d98:0xa6a9a2)
      slice(toe,-.12,toe,.188,slab)
      slice(toe,.188,x,.188,slab)
      if(m%8===0){
        cube(b,p,x-s*.44,.184,.082,.079,.195,col(0xffeba7))
        if(b.skin){
          const slot=(u,z)=>{
            const A=offset(p,x-s*u,.2),C=offset(q,x-s*u,.2)
            return A.map((a,i)=>a+(C[i]-a)*z*.5)
          }
          for(let j=0;j<6;j++){
            const z=j*.155+.29
            b.quad(slot(.1,z),slot(.35,z),slot(.35,z+.072),slot(.1,z+.072),col(0x475154))
          }
        }
      }
    }
  }
}

export function destinationBoards(){
  const end=current.length
  const boards={
    jin:[[1080,1,'新开岭','连续回头弯'],[3700,1,'金丝峡','山路慢行'],[7340,-1,'下坡','连续弯道']],
    ji:[[4840,1,'鸡冠岭','连续弯道'],[8500,-1,'鸡冠岭','山口慢行'],[17900,1,'红岩寺','集镇方向']],
    mang:[[1900,1,'会峪河','沿河公路'],[12900,1,'庙湾','桥头慢行'],[18110,1,'北宽坪','前方村镇']],
    dan:[[2340,1,'丹江','沿江公路'],[14450,1,'金丝峡镇','前方村镇'],[3100,-1,'竹林关','丹凤方向']],
    niu:[[280,1,'牛背梁','林区慢行'],[8380,1,'黄花岭','连续弯道'],[8970,-1,'黄花岭','下坡减速'],[16970,1,'乾佑河','前方桥梁']],
    mu:[[3920,1,'木王山','前方溪桥'],[5440,1,'森林公园','入口慢行'],[6180,-1,'木王山','景区入口'],[8980,1,'连续弯道','注意减速']],
    man:[[2980,1,'金钱河','前方桥梁'],[14200,1,'漫川关','古镇慢行'],[1240,-1,'村庄','减速慢行']],
    tian:[[3870,1,'黄漫路','前方桥梁'],[10350,1,'沿河村庄','减速慢行'],[22140,1,'天竺山','景区方向'],[16620,-1,'连续弯道','减速慢行']],
    nan:[[2410,1,'南秦湖','前方隧道'],[2960,-1,'南秦湖','前方隧道'],[10540,1,'松树咀','减速慢行'],[16840,1,'殿岭','连续弯道'],[17650,-1,'殿岭','下坡慢行']],
    luo:[[870,1,'大敷峪','华金公路'],[7810,1,'罗敷河','临水慢行'],[16880,1,'文公岭','前方山路']],
    wen:[[4360,1,'村庄','减速慢行'],[12120,1,'文公岭','秦岭头'],[13080,-1,'文公岭','连续弯道'],[16840,1,'黄龙铺','矿区慢行']],
    xiong:[[540,1,'熊耳山','窄路慢行'],[2690,1,'山村','减速慢行'],[4250,1,'连续急弯','减速慢行'],[4880,-1,'陡坡','下山慢行']]
  }
  return [[48,1,current.name,current.ref],...boards[current.key],[end-66,-1,current.name,current.ref]]
}
