import {Float32BufferAttribute} from 'three'
import {at,offset,widthAt} from './track.js'
import {Batch,cube,vc,col,vertex} from './geometry.js'
import {canvasMap} from './car.js'
import {distanceFade} from './transition.js'
import {masonry} from './masonry.js'

// Tailrace district. Stations are measured from the reservoir end in both
// directions. Grade the lots before scattering the trees and buildings.
export function lakeside(scene,space,season){
  const b=new Batch(),signs=new Batch(),compact=space.mobile||space.modelLite
  const wall=col(0xd8d1bc),trim=col(0xeee9db),wood=col(0x624a39),tile=col(0x45494a)
  const glass=col(0x355361),stone=col(0x89867a),metal=col(0x66777a),red=col(0xa83924)
  const trees=space.canopy??=[],shrubs=space.banks??=[]
  const lot=(m,u,w,d,h)=>{
    const r=at(m),[x,y,z]=offset(r,u)
    const p={...r,x,y:y+h,z,bank:0}
    space.block({...p,y:p.y-.32},w,d)
    cube(b,p,0,-7,w,7,d,stone)
    cube(b,p,0,0,w,.13,d,wall)
    return p
  }
  const entry=(m,s,p,u,w)=>{
    for(let j=-w;j<w;j+=2){
      const curb=k=>offset(at(m+k),s*(widthAt(m+k)+.08),.012)
      const step=k=>vertex(p,u,.14,k*.83)
      b.quad(curb(j),curb(j+2),step(j+2),step(j),stone)
      space.gates.add(m+j+(s>0))
    }
  }
  for(const [i,m] of [20,42,66,88].entries()){
    const p=lot(m,14,13,17,.32),eave=i%3===1?9.7:6.7
    const box=(x,y,z,w,h,l,c)=>cube(b,p,x,y,w,h,l,c,z)
    box(1.4,.13,0,8.4,eave,13,[wall,trim,col(0xd4b28b),wall][i])
    box(1.4,.16,0,8.52,.63,13.14,stone)
    entry(m,1,p,-6.46,4)
    for(let y=.85;y<eave;y+=3){
      box(-2.89,y+1.89,0,.45,.15,13.3,trim)
      for(let j=-2;j<=2;j++){
        box(-2.85,y,j*2.49,.15,1.65,1.77,wood)
        box(-2.94,y+.11,j*2.49,.082,1.44,1.58,glass)
        if(!compact)box(-2.99,y+.1,j*2.49,.048,1.49,.068,trim)
      }
      for(const s of [-1,1])for(const x of [0,3.3]){
        box(x,y,s*6.51,1.85,1.64,.095,glass)
        box(x,y-.072,s*6.59,2.1,.12,.21,trim)
        if(!compact)box(x,y,s*6.565,.06,1.65,.06,trim)
      }
    }
    for(const s of [-1,1]){
      const e=s*6.94
      const r=(x,y,z)=>vertex(p,x,y,z)
      b.quad(r(1.4,eave+1.84,e),r(1.4,eave+1.84,-e),r(1.4+s*4.94,eave+.11,-e),r(1.4+s*4.94,eave+.11,e),season===3?trim:tile)
      b.quad(r(-2.8,eave,s*6.5),r(5.6,eave,s*6.5),r(1.4,eave+1.84,s*6.5),r(1.4,eave+1.84,s*6.5),wall)
      box(-4.53,.1,s*5.44,.15,3.05,.15,wood)
      box(-4.52,2.34,s*4.94,.49,.61,.49,red)
      const [x,y,z]=vertex(p,-4.6,.13,s*7.6)
      shrubs.push([x,y,z,3,1.46])
    }
    if(i===1||i===3){
      box(-3.4,3.29,0,1.37,.14,11.76,trim)
      box(-4,4.19,0,.11,.12,11.72,wood)
      for(let j=-6;j<=6;j++)box(-4,3.4,j*.96,.084,.82,.088,wood)
    }
    box(-3.74,3.05,0,2.23,.18,12.14,i%2?tile:red)
    box(-2.98,.13,0,.13,2.4,1.87,wood)
    box(-3.08,.18,0,.12,2.22,1.61,glass)
    box(i%2?-4.05:-3.1,3.31,0,.55,1.08,6.6,wood)
    const label=(z,h)=>vertex(p,i%2?-4.34:-3.39,h,z)
    signs.quad(label(3.18,3.38),label(-3.18,3.38),label(-3.18,4.3),label(3.18,4.3),col(0xffffff),0,.75-i*.25,1,1-i*.25)
  }
  // Terraced footpath with gaps between the trees for views of the water.
  for(let m=10;m<61;m+=10){
    const p=lot(m,-11,9,10.03,-.5)
    if(m===10||m===50)entry(m,-1,p,4.48,2)
    cube(b,p,-4.26,.13,.36,.41,10.02,stone)
    cube(b,p,-4.26,.54,.41,.1,10.03,trim)
    cube(b,p,-1.76,.13,2.12,.26,2.12,stone,2.5)
    trees.push([...vertex(p,-1.76,.35,2.5),'street'])
    cube(b,p,-1,.52,.68,.12,2.73,wood,-2)
    cube(b,p,-.69,.59,.095,.49,2.73,wood,-2)
    for(const z of [-3,-1])cube(b,p,-1,.13,.51,.39,.21,tile,z)
    cube(b,p,-3.9,.12,.102,3.44,.102,tile)
    cube(b,p,-3.9,3.56,.43,.48,.43,trim)
    cube(b,p,-3.9,4.04,.56,.08,.56,tile)
  }
  // Powerhouse, glazed turbine hall, tailrace aprons and service bridge.
  const hall=lot(86,-24,19,31,-2.31)
  const plant=(x,y,z,w,h,l,c)=>cube(b,hall,x,y,w,h,l,c,z)
  plant(-1,.13,0,12,8.56,24,wall)
  plant(-1,8.62,0,12.78,.43,24.81,metal)
  plant(-1,9.05,0,3,.52,20,tile)
  for(let i=-10;i<=10;i+=4){
    plant(5.03,2.81,i,.23,4.73,3.55,glass)
    plant(5.17,2.81,i,.08,4.73,.11,trim)
    plant(5.13,.13,i+1.94,.39,8.48,.32,trim)
  }
  for(const s of [-1,1]){
    plant(-1,1.21,s*12.05,9.8,5.71,.17,glass)
    for(let j=0;j<4;j++)plant(-4+2*j,1.21,s*12.18,.19,5.76,.19,trim)
  }
  entry(86,-1,hall,9.46,4)
  for(let j=0;j<3;j++){
    plant(-11,-6,j*5-5,9,6,4.4,stone)
    plant(-11,-.04,j*5-5,9,.21,4.6,metal)
    plant(-15.45,-5,j*5-5,.26,4.69,3.72,tile)
  }
  const group=masonry(scene,b.draw(scene,distanceFade(vc(),compact?172:262,compact?244:356),true),space,hall,false,true)
  group.name='Xiane tailrace park'
  const mat=distanceFade(vc(),105,173)
  mat.map=canvasMap(512,320,(c,w,h)=>{
    c.fillStyle='#532c21';c.fillRect(0,0,w,h)
    c.textAlign='center';c.textBaseline='middle';c.fillStyle='#efd7a1';c.font='bold 52px KaiTi,serif'
    ;['湖畔农家菜','仙娥客栈','山里人家','鱼庄'].forEach((t,i)=>c.fillText(t,w*.5,80*i+40))
  })
  const mesh=signs.draw(scene,mat)
  mesh.geometry.setAttribute('uv',new Float32BufferAttribute(signs.uv,2))
  mesh.name='Xiane shopfronts'
}
