import * as T from 'three'
import {current,at,widthAt,offset} from './track.js'
import {Batch,col,vc,cube,vertex} from './geometry.js'
import {reservoirSurface,shoreline} from './reservoir.js'
import lake from './data/nan/lake.json'

export const inBore=m=>current.tunnel?.some(([a,b])=>m>=a&&m<b)
export const onSpan=m=>current.bridge?.some(([a,b])=>m>=a&&m<b)

export function lakeSurface(scene,g,season,attr){
  const surface=reservoirSurface(g,season,lake.level)
  shoreline(scene,g,season,false,true)
  const structure=scene.getObjectByName('local scenery')
  if(structure)surface.include(structure.geometry)
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',attr(lake.verts.flatMap(([x,z])=>[x,lake.level,z]),3))
  scene.add(new T.Mesh(geom,surface.material))
  return surface
}
const stoneBank=col(0x776e64),foam=col(0xa5c5b6)
export function valleys(scene,season,space,lite){
  space.banks??=[]
  const b=new Batch(),beds=new Batch()
  const key=current.key
  const fast=['mu','luo','niu'].includes(key),wide=key==='man'
  const water=col(wide?0x527e72:key==='tian'?0x307765:fast?0x3b8588:0x397773)
  const gravel=col(season===3?0xd8dfda:fast?0x928677:0xb09b7a)
  const grass=col([0x819648,0x637d3e,0x9c8044,0xdbe2dd][season])
  const shallow=water.clone().lerp(gravel,.24)
  const wet=gravel.clone().multiplyScalar(.59)
  for(const line of current.streams){
    for(let i=0;i<line.length-1;i++){
      const pos=(j,s,y=0)=>{
        const [x,z,h,u,v]=line[j]
        // Keep banks fixed in world space across adjacent strips.
        const gorge=current.key==='luo'||current.key==='wen'
        const flow=gorge?1+.036*Math.sin(j*.24)+.02*Math.sin(j*.48):
          1+.083*Math.sin(j*.39+x*.016)+.063*Math.sin(j*.81+z*.07)
        return [x+u*s*flow,h+y,z+v*s*flow]
      }
      const strip=(a,c,tint,h=0)=>b.quad(pos(i,a,h),pos(i,c,h),pos(i+1,c,h),pos(i+1,a,h),tint)
      const center=j=>.17*Math.sin(j*.19)
      const shore=j=>.76+.07*Math.sin(j*.37)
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
  const surface=b.draw(scene,new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:41,specular:0x406066}))
  if(surface)surface.name='mapped river'
  if(beds.pos.length)beds.draw(scene,vc()).name='riverbank'
}

// Swept single-bore vaults on the two short lake spurs. The concrete shell
// and rocky mantle share the bank and tangent of each road cross section.
export function gallery(b,p,q,m,season){
  const finish=col(0xadaea5),stripe=col(0xf0b833),w=widthAt(m)+.88
  const slice=(u,h,v,k,t)=>b.quad(offset(p,u,h),offset(q,u,h),offset(q,v,k),offset(p,v,k),t)
  const portal=current.tunnel.some(([a,z])=>m===a||m+2===z)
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
      if(portal)for(const r of [p,q]){
        const v=pair=>offset(r,...pair)
        b.quad(v(A),v(C),v(arc(c,1.15)),v(arc(a,1.15)),finish)
      }
    }
    if(m%8===0){
      cube(b,p,s*2,5.68,.36,.095,1.9,col(0xfff8d8).multiplyScalar(2.8))
      cube(b,p,s*(w-.06),1.1,.09,.22,.18,col(0xffde75))
    }
    if(portal){
      cube(b,p,x+s*.62,-5,1.28,8.31,2.04,finish,1)
      for(let i=0;i<6;i++)cube(b,p,x+s*.34,.12+i*.31,.63,.31,2.12,col(i%2?0x303237:0xffc01b),1)
    }
    const [a,z]=current.tunnel.find(([a,z])=>m>=a&&m<z)
    const profile=j=>{
      const f=Math.max(0,Math.min(j-a,z-j)/((z-a)/2))
      const h=7.65+f*14+.36*Math.sin(j*.83)*f
      const r=j===m?p:q
      return [[0,h],[s*3.4,h-1.15],[s*6.1,h-4.35],[s*(10+13*f),-7],[s*29,-14]].map(([u,y])=>offset(r,u,y))
    }
    const left=profile(m),right=profile(m+2)
    for(let k=0;k<4;k++){
      b.quad(left[k],right[k],right[k+1],left[k+1],col(k<2?(season===3?0xe1e2df:season===2?0x918046:0x596840):0x796f60))
    }
  }
}

export function destinationBoards(){
  const end=current.length
  const boards={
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
