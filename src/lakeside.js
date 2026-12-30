import {Float32BufferAttribute} from 'three'
import {at,offset,widthAt} from './track.js'
import {roadSteps} from './alignment.js'
import {Batch,cube,vc,col,vertex} from './geometry.js'
import {canvasMap} from './car.js'
import {distanceFade} from './transition.js'
import {masonry} from './masonry.js'
import {apronFoot} from './embankments.js'

// Interlock mixed woodland and low scrub on the broad banks upstream.
// Keep the low points open for sight lines to the water. Reuse the existing
// streamed forest rather than allocating a separate mesh for each grove.
export function lakeFringe(space,lite){
  const trees=space.canopy??=[],low=space.banks??=[]
  const compact=lite||space.mobile
  for(const [lo,hi] of [[1560,3690],[4120,5300]])for(let m=lo;m<hi;m+=compact?16:9){
    const p=at(m),seed=m*3.71
    const gap=Math.sin(m*.042)+.61*Math.cos(m*.076)
    if(gap< -1.24)continue
    for(let k=0;k<(compact?4:7);k++){
      const q=seed+k*11.21
      const u=-(k<2?13.4+3.7*Math.sin(q):15+6.7*Math.cos(3*q))
      const [x,,z]=vertex(p,u,0,5.7*Math.cos(q*3.48))
      const y=space.groundAt(x,z)
      if(y==null||y<p.y-1.5||y>p.y+12||space.nearLane(x,null,z)||space.occupied(x,z)||
         space.cultivated(x,z)||space.roadConflict?.({...p,x,y,z},5,5,true))continue
      if(k===0||k===1&&!compact&&gap>.18)trees.push([x,y,z])
      else if(k===3&&Math.sin(q)<-.34)low.push([x,y,z,4,1.15+.82*Math.abs(Math.cos(q))])
      else low.push([x,y,z,3,1.9+.97*Math.cos(q*1.34)])
    }
  }
}

// The service deck meets the outside of a banked curve, a metre below
// the crest. Fan the last twelve metres into the actual shoulder stations.
export function crestAccess(space,origin,b){
  const stone=col(0xb0ab9f),paving=col(0xc6c0b1),cap=col(0xe1ddcf)
  const point=(i,t)=>{
    const m=710+i*2,f=i/7
    const a=vertex(origin,64,0,-7+7*f)
    const q=offset(at(m),-widthAt(m)-.83,-.06)
    const along=(q[0]-a[0])*origin.c+(q[2]-a[2])*origin.s
    const turn=((q[0]-a[0])*origin.s-(q[2]-a[2])*origin.c)*t*t
    return vertex(origin,64+along*t,(q[1]-a[1])*t,-7+7*f+turn)
  }
  const shift=(v,h,s=0)=>[v[0]+origin.s*s,v[1]+h,v[2]-origin.c*s]
  const edge=[0]
  for(let i=0;i<7;i++){
    const m=710+i*2
    space.closedEntry(m)
    const steps=roadSteps(at(m),at(m+2),widthAt(m))
    for(let k=1;k<=steps;k++)edge.push(i+k/steps)
  }
  for(let j=0;j<5;j++){
    const t=j*.2,u=(j+1)*.2
    for(let i=1;i<edge.length;i++)
      b.quad(point(edge[i-1],t),point(edge[i],t),point(edge[i],u),point(edge[i-1],u),j%2?stone:paving)
    for(const i of [0,7]){
      const a=point(i,t),c=point(i,u),s=i?1:-1
      b.quad(a,c,shift(c,-17),shift(a,-17),stone)
      for(const [lo,hi] of [[.18,.01],[.49,.41],[1,.79]]){
        for(const sign of [-1,1]){
          const k=.1*sign
          b.quad(shift(a,lo,k),shift(c,lo,k),shift(c,hi,k),shift(a,hi,k),cap)
        }
        b.quad(shift(a,lo,-.1),shift(c,lo,-.1),shift(c,lo,.1),shift(a,lo,.1),cap)
      }
      const [x,y,z]=shift(c,0,.04*s)
      cube(b,{...origin,x,y,z},0,-.08,.21,1.09,.26,cap)
    }
  }
  // Retain the service-only restriction without a guardrail across the junction.
  const red=col(0xb23c26)
  for(const side of [-1,1])cube(b,origin,64.12,0,.38,1.17,.38,red,-3.5+side*2.89)
  for(let i=0;i<12;i++)cube(b,origin,64.12,.81,.12,.14,.48,i%2?red:cap,-.86-i*.48)
}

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
  const sides=[]
  const entry=(m,s,p,u,w)=>{
    // Start at the actual outer edge of the paved shoulder. On the downhill
    // side a ramp starting at the lane line would cut through the shoulder.
    const curb=k=>offset(at(m+k),s*(widthAt(m+k)+.83),-.06)
    const step=k=>vertex(p,u,.13,k*.83)
    // Round the crest and toe of the longer descent to the turbine hall.
    const rows=Math.abs(step(0)[1]-curb(0)[1])>1?5:1
    const ramp=(j,t)=>{
      const a=curb(j),b=step(j),h=t+.65*t*(1-t)*(2*t-1)
      return [a[0]+t*(b[0]-a[0]),a[1]+h*(b[1]-a[1]),a[2]+t*(b[2]-a[2])]
    }
    for(let j=-w;j<w;j+=2){
      const n=roadSteps(at(m+j),at(m+j+2),widthAt(m+j))
      for(let i=0;i<n;i++){
        const a=j+2*i/n,c=j+2*(i+1)/n
        for(let k=0;k<rows;k++){
          const t=k/rows,v=(k+1)/rows
          b.quad(ramp(a,t),ramp(c,t),ramp(c,v),ramp(a,v),stone)
        }
        sides.push([curb(a),curb(c)])
      }
      space.gates.add(m+j+(s>0))
    }
    for(const j of [-w,w])for(let k=0;k<rows;k++)sides.push([ramp(j,k/rows),ramp(j,(k+1)/rows)])
  }
  for(const [i,m] of [20,42,66,88].entries()){
    const p=lot(m,14,13,17,.32),eave=i%3===1?9.7:6.7
    const box=(x,y,z,w,h,l,c)=>cube(b,p,x,y,w,h,l,c,z)
    box(1.4,.13,0,8.4,eave,13,[wall,trim,col(0xd4b28b),wall][i])
    box(1.4,.16,0,8.52,.63,13.14,stone)
    entry(m,1,p,-6.5,4)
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
    if(m===10||m===50)entry(m,-1,p,4.5,2)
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
  entry(86,-1,hall,9.5,4)
  for(let j=0;j<3;j++){
    plant(-11,-6,j*5-5,9,6,4.4,stone)
    plant(-11,-.04,j*5-5,9,.21,4.6,metal)
    plant(-15.45,-5,j*5-5,.26,4.69,3.72,tile)
  }
  // Delay this batch until the terrain cuts for the buildings are complete.
  const finish=space.finishBanks
  space.finishBanks=ground=>{
    finish?.(ground)
    for(const [a,c] of sides)b.fade(a,c,...apronFoot(ground,a,c),stone,wood)
    const group=masonry(scene,b.draw(scene,distanceFade(vc(),compact?172:262,compact?244:356),true),space,hall,false,true)
    group.name='Xiane tailrace park'
  }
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
