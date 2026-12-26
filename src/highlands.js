import * as T from 'three'
import {current,at,widthAt,offset} from './track.js'
import {Batch,col,vc,cube,vertex} from './geometry.js'
import {reservoirSurface,shoreline} from './reservoir.js'
import {riverMaterial,waterFrame} from './water.js'
import lake from './data/nan/lake.json'
import {riverWidth} from './riverbank.js'

export const inBore=m=>current.tunnel?.some(([a,b])=>m>=a&&m<b)
export const onSpan=m=>current.bridge?.some(([a,b])=>m>=a&&m<b)

export function lakeSurface(scene,g,season,attr){
  const surface=reservoirSurface(g,season,lake.level,waterFrame(scene),'nan')
  shoreline(scene,g,season,false,true)
  const structure=scene.getObjectByName('local scenery')
  if(structure)surface.include(structure.geometry)
  const hillside=scene.getObjectByName('tunnel hillside')
  if(hillside)surface.include(hillside.geometry)
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',attr(lake.verts.flatMap(([x,z])=>[x,lake.level,z]),3))
  scene.add(new T.Mesh(geom,surface.material))
  return surface
}
const stoneBank=col(0x776e64),foam=col(0xa5c5b6)
// Stylised tied arches span the two gravel shelves. Orient the deck from
// the sampled river normal, keeping both abutments off the race road.
function danBridge(b,line,j,space){
  const [x,z,y,u,v]=line[j],r=Math.hypot(u,v)
  const p={x,y,z,bank:0,c:v/r,s:-u/r}
  const pier=col(0xb2a897),beam=col(0x777a71),red=col(0xaf4128)
  space.clear(p,0,9,80)
  cube(b,p,0,5.6,5.8,.63,76,beam)
  for(const side of [-1,1]){
    cube(b,p,0,-5,6.4,10.61,6,pier,35*side)
    cube(b,p,0,-4,5.3,9.62,1.85,pier,23*side)
    const rail=side*2.62
    cube(b,p,rail,6.21,.32,.8,76,pier)
    const arch=(d,h,w)=>vertex(p,rail+w,6.75+h+11*(1-(d/24)**2),d)
    for(let d=-24;d<24;d+=2){
      for(const w of [-.26,.26])b.quad(arch(d,0,w),arch(d+2,0,w),arch(d+2,.74,w),arch(d,.74,w),red)
      for(const h of [0,.74])b.quad(arch(d,h,-.26),arch(d+2,h,-.26),arch(d+2,h,.26),arch(d,h,.26),red)
      if(d%4===0&&d!==-24)cube(b,p,rail,6.92,.13,11*(1-(d/24)**2),.13,beam,d)
    }
  }
}
export function valleys(scene,season,space,lite){
  space.banks??=[]
  const b=new Batch(),beds=new Batch()
  const key=current.key
  const fast=['mu','luo','niu'].includes(key),wide=key==='man'||key==='dan'
  const water=col(wide?0x396955:key==='tian'?0x34745b:fast?0x458275:0x356f60)
  const gravel=col(season===3?0xd8dfda:fast?0x928677:0xb09b7a)
  const grass=col([0x819648,0x637d3e,0x9c8044,0xdbe2dd][season])
  const shallow=water.clone().lerp(gravel,wide?.28:.51)
  const wet=gravel.clone().multiplyScalar(.59)
  for(const line of current.streams){
    if(key==='dan'&&line.length>1865)for(const j of [798,1865])danBridge(beds,line,j,space)
    for(let i=0;i<line.length-1;i++){
      const pos=(j,s,y=0)=>{
        const [x,z,h,u,v]=line[j]
        // Keep banks fixed in world space across adjacent strips.
        const flow=riverWidth(key,line,j)
        return [x+u*s*flow,h+y,z+v*s*flow]
      }
      const strip=(a,c,tint,h=0)=>b.quad(pos(i,a,h),pos(i,c,h),pos(i+1,c,h),pos(i+1,a,h),tint)
      const center=j=>.17*Math.sin(j*.19)
      const shore=j=>(wide?.68:.47)+.105*Math.sin(j*.37)+.06*Math.cos(j*.13)
      b.quad(pos(i,-shore(i)),pos(i,shore(i)),pos(i+1,shore(i+1)),pos(i+1,-shore(i+1)),water)
      for(const side of [-1,1]){
        const A=j=>pos(j,.96*side,.015)
        const B=j=>pos(j,side*(1.12+.065*Math.cos(j*.7)),.24+.08*Math.sin(j*.47))
        const D=j=>pos(j,side*(1.38+.16*Math.sin(j*.32+side)),.65+.13*Math.cos(j*.46))
        b.fade(pos(i,side*shore(i)),pos(i+1,side*shore(i+1)),pos(i+1,side),pos(i,side),water,shallow)
        beds.fade(A(i),A(i+1),B(i+1),B(i),wet,gravel)
        beds.fade(B(i),B(i+1),D(i+1),D(i),gravel,grass)
        beds.fade(D(i),D(i+1),pos(i+1,side*1.9,-2.3),pos(i,side*1.9,-2.3),grass,stoneBank)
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
      for(const side of [-1,1]){
        if(fast&&i%4===0)strip(side*.86,side*.88,foam,.023)
      }
      if(i%7<2)strip(center(i),center(i)+.012,col(0x759f92),.024)
    }
  }
  const surface=b.draw(scene,riverMaterial(scene,!wide))
  if(surface)surface.name='mapped river'
  if(beds.pos.length)beds.draw(scene,vc()).name='riverbank'
}

// The single bore and portal ring use the same banked cross section.
export function gallery(b,p,q,m){
  const finish=col(0xadaea5),stripe=col(0xf0b833),w=widthAt(m)+.88
  const slice=(u,h,v,k,t)=>b.quad(offset(p,u,h),offset(q,u,h),offset(q,v,k),offset(p,v,k),t)
  const [start,end]=current.tunnel.find(([a,z])=>m>=a&&m<z)
  const portal=m===start||m+2===end,face=m===start?p:q,dir=m===start?1:-1
  for(const s of [-1,1]){
    const x=s*w
    slice(x,-2,x,.72,col(0x696a65))
    slice(x,.72,x,.92,stripe)
    slice(x,.92,x,3.3,finish)
    for(let i=0;i<8;i++){
      const a=i*Math.PI/16,c=a+Math.PI/16
      const arc=(t,r)=>[s*(w+r)*Math.cos(t),3.3+(3.15+r)*Math.sin(t)]
      const A=arc(a,0),C=arc(c,0)
      slice(...A,...C,col(portal?0xc6c1b2:i===0?0x869694:0x525757))
      if(portal){
        const v=(pair,d)=>vertex(face,...pair,dir*d)
        const O=arc(a,.67),P=arc(c,.67)
        b.quad(v(A,-.78),v(C,-.78),v(C,.22),v(A,.22),finish)
        b.quad(v(A,-.78),v(C,-.78),v(P,-.78),v(O,-.78),col(i%2?0xc0bdaf:0xded8c6))
        b.quad(v(O,-.78),v(P,-.78),v(P,-.62),v(O,-.62),finish)
        b.quad(v(O,-.62),v(P,-.62),v([P[0],7.46],-.62),v([O[0],7.46],-.62),col(0x958f82))
      }
    }
    if(m%8===0){
      const light=col(0xfff8d8).multiplyScalar(2.8)
      cube(b,p,s*2,5.68,.36,.095,1.9,light)
      const lamp=(u,d)=>vertex(p,s*2+u,5.68,d)
      b.quad(lamp(-.18,-.95),lamp(.18,-.95),lamp(.18,.95),lamp(-.18,.95),light)
      cube(b,p,s*(w-.06),1.1,.09,.22,.18,col(0xffde75))
    }
    if(portal){
      const box=(u,y,a,h,d,t)=>cube(b,face,s*u,y,a,h,d,t)
      box(w+.4,-3,.82,6.32,1.72,finish)
      box(w+1.16,-3,1.06,10.5,1.58,col(0x958f82))
      box(w+1.16,-1,1.46,2.1,2.5,finish)
      for(let j=0;j<4;j++){
        const h=7.93-j*1.69,back=-dir*(.8+1.25*j),u=s*(6.37+j*.81)
        cube(b,face,u,-3,.86,h+3,1.48,col(j%2?0xa5a195:0xb4ae9e),back)
        cube(b,face,u,h,.98,.18,1.58,finish,back)
      }
      for(let i=0;i<6;i++)box(w+.32,.12+i*.31,.63,.31,1.91,col(i%2?0x303237:0xffc01b))
      if(s===1){
        box(0,7.22,12.2,.69,1.7,finish)
        box(0,7.86,12.7,.28,2.05,col(0xe2ddcc))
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
