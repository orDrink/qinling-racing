import {turnout} from './turnouts.js'
import {parked,shelter,seating} from './parking.js'
import {terrace,embankment} from './embankments.js'
import {current,at,offset,widthAt,clamp} from './track.js'
import {Batch,col,vertex,cube,vc} from './geometry.js'

// WGS84 image windows, expressed as metres east and south of sampled road
// stations. Ellipses describe broad patches of visible land cover, not parcels.
const windows={
  luo:[4100,[[387,205,300,395],[-260,122,135,290],[-140,-440,180,270]]],
  wen:[17600,[[-583,395,530,344],[-246,614,453,264]]],
  xiong:[1800,[[-115,172,157,246],[95,34,106,154],[-303,-354,233,183]]],
  tian:[12250,[[-317,74,244,223],[150,-412,288,141],[-266,408,151,200]]],
  nan:[640,[[124,-552,674,340]]]
}
const profiles={
 jin:[.31,.84,0x86a782,0x857468],ji:[.27,1.08,0xc3b081,0x978577],
 mang:[.105,.93,0xb7c989,0x9e9683],dan:[.07,1.05,0x98c993,0xa49b87],
 // Evergreen fraction, canopy scale, tint, roadside stone.
 niu:[.37,1.17,0x95b5a2,0x807b69],mu:[.29,1.24,0xa0bd88,0x787263],
 man:[.055,.82,0xd8c986,0xb4a383],tian:[.135,.94,0xadce89,0xa6a28b],
 nan:[.17,1.01,0xb6b18a,0x9f9176],luo:[.19,.79,0x89a684,0xaaa39a],
 wen:[.215,.86,0xe1bc85,0xc3a579],xiong:[.09,.85,0xd2c284,0xa68766]
}
export function region(){
  const key=current.key,profile=profiles[key]
  if(!profile)return null
  const [pine,height,tint,rock]=profile,window=windows[key],center=window&&at(window[0])
  function patch(x,z){
    if(!center)return 0
    const dx=x-center.x,dz=z-center.z
    let f=0
    for(const [a,b,w,h] of window[1]){
      const i=(dx-a)/w,j=(dz-b)/h
      f=Math.max(f,1-i*i-j*j)
    }
    return f
  }
  const summit=key==='xiong'?at(current.length-24):null
  const scree=summit?(x,z)=>{
    const dx=x-summit.x,dz=z-summit.z
    const a=dx*summit.s-dz*summit.c,u=dx*summit.c+dz*summit.s
    const shoulder=clamp((Math.abs(u)-21)/21,0,1)*clamp((a+66)/34,0,1)
    return Math.max(shoulder,clamp((a-18)/27,0,1))*clamp((185-Math.abs(u+20*Math.sin(a*.03)))/115,0,1)
  }:null
  return {key,pine,height,patch,scree,tint:col(tint),rock:col(rock),fields:['xiong','nan','tian'].includes(key)}
}

// Change the continuous terrain before grading yards and computing normals.
// Leave the road corridor and the stream bed at their surveyed elevations.
export function relief(region){
  if(region?.key!=='wen')return null
  const ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v)
  return (x,z,y,d)=>{
    if(d<38)return y
    const f=region.patch(x,z)
    if(f<.08)return y
    const weight=ease((d-38)/90)*ease((f-.08)*2.2)
    // Benches cut into the hillside, with an inclined haul road.
    const level=12.5,step=y+z*.035
    const t=step/level-Math.floor(step/level)
    return y+weight*(level*(ease((t-.66)*3)-t)-6)
  }
}

export function lithology(ground,land,region,season,space){
  const slate=col(0x867f75)
  const key=current.key,rock=region?.rock??col(key==='qin'||key==='xiane'?0x887f71:0x928066)
  const {position:p,normal:n,color:colors}=ground.attributes
  const cliff=key==='luo',quarry=key==='wen',c=col(0),snow=col(0xd7d9d6)
  for(let i=0;i<p.count;i++){
    const d=i*4+3<land.length?land[i*4+3]*.1:850
    if(d<10)continue
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),slope=1-Math.abs(n.getY(i))
    if(!region&&slope<.095)continue
    const cover=region?region.patch(x,z):0,wobble=Math.sin(x*.067+z*.043)+Math.sin(y*.247+z*.004)
    const exposed=clamp((slope-.112)*2.4+.08*wobble+(region?.fields?0:cover),0,1)
    const intensity=quarry&&cover>.22?.83:cliff?.97:.58
    c.fromBufferAttribute(colors,i)
    c.lerp(rock,exposed*intensity).multiplyScalar(1+.084*wobble)
    if(quarry&&cover>.25)c.lerp(rock,.72).multiplyScalar(.85+.16*Math.sin(y*.46))
    if(region?.scree){
      const f=region.scree(x,z)
      c.lerp(slate,f*.88).multiplyScalar(1+f*.19*wobble)
      if(f>.25&&d<350&&!space.occupied(x,z)&&i%2===0){
        space.banks??=[]
        space.banks.push([x,y,z,4,2.5+f*(3.2+1.35*wobble)])
      }
    }
    if(season===3)c.lerp(snow,.52*(1-slope))
    colors.setXYZ(i,c.r,c.g,c.b)
  }
}

const stone=col(0x948c7b),plaster=col(0xf1e6d4),tile=col(0x353b3e),timber=col(0x753821),red=col(0xcc3823)
const dark=col(0x384952),steel=col(0x8e999b),white=col(0xe5ded0)
function foundation(b,space,p,w,d,cap=stone){
  b.sites??=[]
  b.sites.push({p,w,d})
  const margin=current.key==='mu'?40:current.key==='wen'?35:w>30?29:6
  space.block({...p,y:p.y-(current.key==='mu'?2.2:.48)},w+margin,d+margin)
  const key=current.key
  if(key==='niu')terrace(space,p,w,d,7.4,-1,12,1.03)
  if(key==='mu')terrace(space,p,w,d,6.4,-1,13.5,3)
  if(key==='man')terrace(space,p,w,d,3.3,1,0,5.6)
  if(key==='wen')terrace(space,p,w,d,7,-1,6)
  cube(b,p,0,-17,w,17,d,stone)
  cube(b,p,0,-.11,w+.12,.19,d+.1,cap)
}
function plot(m,u,y=0){
  const r=at(m),[x,,z]=offset(r,u)
  return {...r,x,y:r.y+y,z,bank:0}
}
function access(b,space,m,side,extent,target){
  const v=j=>offset(at(m+j),widthAt(m+j)*side,.017)
  for(let i=-extent;i<extent;i+=2){
    space.gates.add(m+i+(side>0))
    b.quad(v(i),v(i+2),target(i+2),target(i),stone)
  }
  for(const i of [-extent,extent]){
    const a=v(i),q=target(i)
    const p=at(m+i),dir=Math.sign(i),row=[]
    const n=Math.ceil(Math.hypot(q[0]-a[0],q[2]-a[2])/1.6)
    for(let j=0;j<=n;j++){
      const t=j/n,A=a.map((x,k)=>x+(q[k]-x)*t)
      const w=dir*Math.min(1,t*6)*(extent===6?4.6:1.3)
      row.push([A,[A[0]+w*p.s,A[1],A[2]-w*p.c]])
    }
    embankment(space,row)
    b.quad(a,q,[q[0],q[1]-5,q[2]],[a[0],a[1]-5,a[2]],stone)
  }
}
function parking(b,space){
  const m=5912,lot=turnout(m),p=plot(m,40,at(m).bank*widthAt(m)-.08)
  foundation(b,space,p,39,63,col(0x676b6b))
  for(const {u,d,angle,id} of lot.cars)parked(b,p,u+lot.centre-40,.104,d,angle,id,space.modelLite)
  for(const k of [-1,1]){
    cube(b,p,-19.37,.08,.26,.28,18,stone,k*22.5)
    cube(b,p,0,.08,39,.28,.3,stone,k*31.35)
  }
  cube(b,p,19.35,.08,.3,.28,63,stone)
  for(let i=-9;i<=9;i++)cube(b,p,i*1.92,.09,.97,.013,.126,white)
  // The central aisle is level with both rows of visitor parking.
  for(const end of [-1,1]){
    const z=end*12
    for(let i=0;i<12;i++){
      const u=-14+i*2.67
      cube(b,p,u,.101,.11,.023,5.45,white,z)
    }
    for(const u of [-12,13]){
      cube(b,p,u,.06,.16,5.9,.16,steel,22*end)
      cube(b,p,u,5.96,1.9,.08,.65,tile,22*end)
      cube(b,p,u,5.78,1,.16,.3,white,22*end)
    }
  }
  const awning={...p,c:p.s,s:-p.c}
  for(const z of [-12,12]){
    shelter(b,awning,Math.sign(z),z,8.63,8.08,space.modelLite)
    seating(b,p,1,17,z)
  }
  for(const z of [-23,23]){
    cube(b,p,0,.08,33,.46,1.22,stone,z)
    for(let i=-15;i<=15;i+=2)cube(b,p,i,.54,1.95,.62,1.02,col(0x405d39),z)
  }
}
function riverTown(b,space,season){
  // The settlement on the east bank faces back towards the G242.
  for(let j=0;j<13;j++){
    const m=15312+j*14,p=plot(m,-(j<6?83:86),-4.2+Math.sin(j*.73)*.7)
    const w=9+(j%4),l=11.8,h=5.4+([1,0,2,0,1,1,0,2,0,0,0,1,0][j])*2.4
    foundation(b,space,p,19,14.4)
    if(j===3||j===8||j===9){
      space.canopy??=[]
      for(const k of [-4,3])space.canopy.push(vertex(p,3,.08,k))
      for(let k=0;k<8;k++)cube(b,p,8+k*.54,-k*.28-.2,.6,.32,8,stone)
      continue
    }
    const flat=[2,5,10].includes(j),gabled=[0,6,11].includes(j)
    const wall=gabled?plaster:col([0xebdfc8,0xc6aa83,0xd1cebb,0xf1ebdd][j%4])
    cube(b,p,0,.075,w,h-.075,l,wall)
    cube(b,p,0,.08,w+.15,.57,l+.15,stone)
    // Return the stepped party walls down to the masonry plinth. The
    // timber bays carry the upper storey past a recessed central door.
    if(gabled){
      for(const sign of [-1,1]){
        cube(b,p,0,.08,w+.34,h-.08,.31,wall,sign*(l*.5+.14))
        cube(b,p,0,.08,w+.42,.53,.36,stone,sign*(l*.5+.14))
        cube(b,p,0,h-1.9,.75,.87,.08,dark,sign*(l*.5+.33))
      }
      for(let j=0;j<6;j++){
        const z=(j-2.5)*2.32
        cube(b,p,w*.5+.23,.37,.23,h-.39,.22,timber,z)
        cube(b,p,w*.5+.24,.08,.36,.43,.37,stone,z)
      }
      for(let y=2.85;y<h;y+=2.47)cube(b,p,w*.5+.27,y,.3,.22,l,timber)
      cube(b,p,w*.5+.14,h-.24,.57,.19,l+.14,tile)
    }
    cube(b,p,w*.5,.12,.32,2.52,1.92,timber)
    cube(b,p,w*.5+.18,.25,.06,2.24,1.52,dark)
    cube(b,p,w*.5+.22,.25,.06,2.24,.086,timber)
    cube(b,p,w*.5+.48,.09,.94,.16,2.3,stone)
    const roof=season===3?white:j===4?col(0x854c36):tile
    if(flat){
      cube(b,p,0,h,w+.65,.28,l+.58,white)
      cube(b,p,-1.5,h+.28,3,1.9,3.5,wall,2)
      cube(b,p,-1.5,h+2.18,3.3,.17,3.9,steel,2)
    }
    for(const s of [-1,1]){
      if(flat){
        cube(b,p,0,h+.28,w,.53,.19,stone,s*l*.5)
        cube(b,p,s*w*.5,h+.28,.19,.53,l,stone)
        continue
      }
      const V=(u,y,z)=>vertex(p,u,y,z)
      const end=gabled?l*.5:l*.5+.55
      b.quad(V(0,h+2,-end),V(0,h+2,end),V(s*(w/2+.44),h,end),V(s*(w/2+.44),h,-end),roof)
      if(!gabled){
        b.quad(V(-w*.5,h,s*l*.5),V(w*.5,h,s*l*.5),V(0,h+2,s*l*.5),V(0,h+2,s*l*.5),wall)
      }else for(let k=0;k<3;k++){
        const h0=k===0?h-.01:h+.88+(k-1)*.81
        cube(b,p,0,h0,w+.9-k*w*.32,k===0?.91:.83,.29,plaster,s*(l*.5+.14))
        cube(b,p,0,h+.89+k*.81,w+1.1-k*w*.32,.14,.47,roof,s*(l*.5+.14))
      }
    }
    for(let y=1;y<h-1;y+=2.47)for(let k=-2;k<=2;k++){
      if(y===1&&!k)continue
      cube(b,p,w*.5,y,.26,1.55,1.56,timber,k*2.35)
      if(gabled)for(const a of [-.3,.3])cube(b,p,w*.5+.2,y+.09,.05,1.32,.057,timber,k*2.35+a)
      cube(b,p,w*.5+.15,y+.13,.07,1.28,1.28,dark,k*2.35)
    }
    if(!gabled)cube(b,p,w*.5,2.98,1.7,.21,l,flat?white:tile)
    else{
      const V=(x,y,z)=>vertex(p,w*.5+x,y,z)
      b.quad(V(0,3.29,-5.9),V(0,3.29,5.9),V(1.45,2.88,5.9),V(1.45,2.88,-5.9),tile)
      cube(b,p,w*.5+1.38,2.71,.16,.19,l,timber)
      for(const z of [-5.7,5.7])cube(b,p,w*.5+1.27,.1,.2,2.76,.2,timber,z)
    }
    if(gabled)for(let k=-2;k<=2;k++)cube(b,p,w*.5+1,2.24,.43,.63,.43,red,k*2.39)
    cube(b,p,9,.11,.37,.49,14.4,stone)
    for(let n=-3;n<=3;n++)cube(b,p,9,.56,.39,.49,.36,plaster,n*2)
  }
}
function reservoirDam(b,space){
  // Crest follows the mapped northeast bank of OSM way 159520695.
  const a=[2059,-5594],v=[107,-63],len=Math.hypot(...v),w=len+58
  const p={x:a[0]+v[0]/2,z:a[1]+v[1]/2,y:-26,s:v[0]/len,c:-v[1]/len,bank:0}
  // Embed both abutments into the natural hills beyond the water polygon.
  const concrete=col(0xd1d4d3),coping=col(0xe8e9e4),joint=col(0x838e94)
  cube(b,p,0,-29,10,29,w,joint)
  cube(b,p,0,0,10,.09,w,concrete)
  space.dam=p
  space.clear(p,0,50,w+10)
  for(const side of [-1,1])for(let j=0;j<5;j++){
    cube(b,p,0,-22,16+j*3,22+j*.47,6.8,concrete,side*(len/2+3+j*6))
  }
  for(const s of [-1,1]){
    // Panel joints follow the inclined face down to the waterline.
    const A=(d,n)=>vertex(p,s*(5+n*1.15),-n,d)
    for(let j=0;j<6;j++)for(let i=-13;i<13;i++){
      const a=i*w/26,l=(i+1)*w/26,h=j*3
      const shade=concrete.clone().multiplyScalar((.96+.04*Math.sin(i*19+j*7))*(j===0?1.04:j===1?.83:.69))
      b.quad(A(a,h),A(l-.105,h),A(l-.105,h+2.91),A(a,h+2.91),shade)
      b.quad(A(l-.105,h),A(l,h),A(l,h+3),A(l-.105,h+3),joint)
      b.quad(A(a,h+2.91),A(l-.105,h+2.91),A(l-.105,h+3),A(a,h+3),joint)
    }
    cube(b,p,4.7*s,.09,.4,.76,w,concrete)
    cube(b,p,4.7*s,.85,.53,.12,w,coping)
    for(let i=-55;i<=55;i+=10)cube(b,p,4.7*s,.97,.36,.24,.36,concrete,i)
  }
  // Segmented revetment and a gated spillway at the intake tower.
  for(let j=-6;j<=6;j++){
    const d=j*9
    cube(b,p,0,.09,9.35,.016,.13,joint,d)
    for(const s of [-1,1]){
      cube(b,p,s*4.5,.9,.15,.27,.22,tile,d)
      cube(b,p,s*4.5,1.17,.11,.1,9.05,steel,d)
      cube(b,p,s*4.56,.92,.16,.1,9.05,white,d)
    }
  }
  for(const d of [-21,-13,-5]){
    cube(b,p,-9,-9,3.7,10.35,1.02,plaster,d)
    cube(b,p,-9,1.32,4.31,.28,1.3,stone,d)
    cube(b,p,-6.55,-.16,5.3,.32,1.2,steel,d)
  }
  for(const d of [-17,-9]){
    cube(b,p,-10.1,-6,.44,6.27,7.12,dark,d)
    for(let j=0;j<6;j++)cube(b,p,-10.36,-j*.73,.22,.14,7.12,steel,d)
  }
  cube(b,p,-7,-8,6,13,9,plaster,22)
  cube(b,p,-7,3.1,6.08,1.2,9.1,dark,22)
  cube(b,p,-7,5,7,.42,10,tile,22)
}
function workings(b,space){
  const m=17600,p=plot(m,83,5)
  foundation(b,space,p,47,75)
  for(const z of [-16,14]){
    cube(b,p,3,.08,27,8,27,col(0xb2b5ae),z)
    cube(b,p,3,5,27.1,1.75,27.2,dark,z)
    for(const sign of [-1,1]){
      const roof=(d,u)=>vertex(p,3+u,11-.21*Math.abs(u),z+d)
      b.quad(roof(-14,0),roof(14,0),roof(14,sign*14),roof(-14,sign*14),col(0x47738a))
    }
    for(let j=-2;j<=2;j++)cube(b,p,-10.6,.08,.38,8.1,.41,steel,z+5*j)
  }
  access(b,space,m,1,6,j=>vertex(p,-23.5,.09,j))
  for(let i=1;i<=4;i++){
    const q=plot(m,4+i*12,1.07*i)
    space.block({...q,y:q.y-.78},16,15)
    cube(b,q,0,-1,.35,9,.35,stone,-7.2)
    cube(b,q,0,7.6,.25,.29,3.6,steel,-7.2)
  }
}
export function localSites(scene,space,season){
  const key=current.key,b=new Batch()
  if(key==='nan')reservoirDam(b,space)
  if(key==='mu')parking(b,space)
  if(key==='man')riverTown(b,space,season)
  if(key==='wen')workings(b,space)
  if(key==='niu'){
    const m=8500,p=plot(m,10,at(m).bank*3.5)
    foundation(b,space,p,9,28)
    access(b,space,m,1,10,j=>vertex(p,-4.5,.094,j*1.2))
    for(const side of [-1,1]){
      cube(b,p,0,.08,8.8,.41,.91,stone,side*13.37)
      for(let k=-4;k<=4;k++)cube(b,p,k,.49,.97,.58,.81,col(k%2?0x405734:0x52602f),side*13.37)
    }
    for(let i=-6;i<=6;i++)cube(b,p,4,.06,.23,1.28,.24,timber,i*2)
    for(const h of [.52,1.19])cube(b,p,4,h,.17,.14,25,timber)
    for(const i of [-8,8]){
      cube(b,p,2,.14,1.1,.43,3.3,stone,i)
      cube(b,p,2,.57,1.21,.12,3.5,timber,i)
    }
  }
  if(b.pos.length){
    const mesh=b.draw(scene,vc(),true)
    mesh.name='local scenery'
    mesh.userData.sites=b.sites
  }
}
