import {turnout} from './turnouts.js'
import {damAxis} from './nanqin.js'
import {masonry} from './masonry.js'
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
    // Two craggy spurs with vegetated gullies. Leave trees on the lower
    // shoulders, with a smaller fan of talus at the foot of each cliff.
    if(a< -38||a>275||Math.abs(u)>128)return 0
    const scrub=.237+.071*Math.sin(a*.072+u*.025)+.052*Math.cos(.057*u-.015*a)
    const w=u+5*Math.sin(a*.12)+4*Math.sin(u*.23+a*.13)
    const rock=Math.max(1-Math.abs(w+16)/28,1-Math.abs(w-14)/17,
      .72-Math.abs(w+52)/20)
    return Math.max(scrub,clamp(rock*1.41,0,1)*clamp((a-21)/15,0,1)*clamp((248-a)/88,0,1))
  }:null
  return {key,pine,height,patch,scree,tint:col(tint),rock:col(rock),fields:['xiong','nan','tian'].includes(key)}
}

// Change the continuous terrain before grading yards and computing normals.
// Leave the road corridor and the stream bed at their surveyed elevations.
export function relief(region){
  if(region?.key==='xiong'){
    const p=at(current.length-24)
    return (x,z,y)=>{
      const dx=x-p.x,dz=z-p.z,u=dx*p.c+dz*p.s,a=dx*p.s-dz*p.c
      if(a<29||a>242||Math.abs(u)>100)return y
      const strength=clamp(Math.min(a-29,242-a,100-Math.abs(u))/23,0,1)
      const rib=Math.sin(.121*u+.044*a)+.58*Math.sin(.232*u-.105*a)+.28*Math.cos(.19*a-.137*u)
      return y+strength*(2.26*region.scree(x,z)*rib+Math.sin(.031*a+.051*u))
    }
  }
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
    // Broad ribs and damp gullies remain visible after the fine stone
    // texture has mip-filtered away. Bake into the existing vertex tint.
    if(exposed>.12&&d>24){
      const ridge=Math.sin(.042*x-.027*z+.014*y+.54*wobble)
      const fold=.57*ridge+.43*Math.sin(.061*z+.031*x-.022*y-.74*ridge)
      const weight=exposed*clamp((d-24)/48,0,1)
      const hollow=weight*clamp((-.08-fold)*1.43,0,1)
      c.lerp(slate,.34*hollow)
      c.multiplyScalar(1+.14*weight*fold-.23*hollow)
      // On the broad Luofu wall, preserve scattered vegetated shelves
      // between the bare spurs rather than a single uniformly grey slab.
      if(cliff&&slope<.49&&season!==3){
        const ledge=clamp((.49-slope)*3,0,1)*clamp((.12-fold)*1.9,0,1)
        c.r*=1-.49*ledge;c.g*=1-.18*ledge;c.b*=1-.38*ledge
      }
    }
    if(quarry&&cover>.25)c.lerp(rock,.72).multiplyScalar(.85+.16*Math.sin(y*.46))
    if(region?.scree){
      const f=region.scree(x,z)
      c.lerp(slate,f*.88).multiplyScalar(1+f*.19*wobble)
      if(f>.35&&d<240&&!space.occupied(x,z)&&i%(space.mobile||space.modelLite?5:3)===0){
        space.banks??=[]
        const jitter=Math.sin(37.69*x+12.49*z)
        if(jitter>.55&&f<.78)space.banks.push([x,y,z,3,.84+jitter])
        else space.banks.push([x,y,z,4,.72+f*(1.24+.57*wobble)+.41*jitter])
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
    space.closedEntry(m+i+(side>0))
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
function reservoirDam(b,space,scene){
  // Crest follows the mapped northeast bank of OSM way 159520695.
  const p=damAxis,len=p.length,w=len+58
  // Embed both abutments into the natural hills beyond the water polygon.
  const concrete=col(0xd1d4d3),coping=col(0xe8e9e4),joint=col(0x838e94)
  cube(b,p,0,-29,10,29,w,joint)
  cube(b,p,0,0,10,.09,w,concrete)
  space.dam=p
  space.damValley=(scene,ground)=>damFoot(scene,space,p,ground)
  space.clear(p,0,50,w+10)
  // Refine the discontinuity at the crest, rather than drawing a
  // cantilevered apron over the coarse valley DEM.
  const refine=space.refineStreet,grade=space.gradeRoads
  space.refineStreet=(x,z,l)=>Math.abs(x-p.x)<139&&Math.abs(z-p.z)<132&&
    Math.abs((x-p.x)*p.c+(z-p.z)*p.s-45)<63||!!refine?.(x,z,l)
  space.gradeRoads=(ground,cut,xyz)=>{
    grade?.(ground,cut,xyz)
    for(let i=0;i<xyz.length;i+=3){
      const x=xyz[i]-p.x,z=xyz[i+2]-p.z,u=x*p.c+z*p.s,d=Math.abs(x*p.s-z*p.c)
      if(u< -36||u>103||d>119)continue
      const t=Math.max(0,Math.min(1,u/7,(103-u)/39,(108-d)/24))
      const toe=Math.max(0,u-26)
      const bumps=(Math.sin(x*.23)*1.27+Math.sin(z*.37+x*.12)*.76)*Math.min(1,toe/20)
      const flank=Math.max(0,d-54+2*Math.sin(u*.32))
      const bed=p.y-1.24-Math.min(16.63,Math.max(0,u-4)/1.15)-.155*toe+
        Math.min(17,flank*.61)*Math.min(1,u/23)+bumps
      xyz[i+1]+=(bed-xyz[i+1])*t*t*(3-2*t)
      // Buttress the parapet beyond the mapped wetted crest, on both
      // faces. Keep the operator's platform exposed inside the wing.
      const end=clamp((d-62)/21,0,1)*clamp((119-d)/21,0,1)*clamp((36-Math.abs(u))/22,0,1)
      const top=p.y+2.69+.64*Math.sin(u*.43+d*.15)
      xyz[i+1]+=Math.max(0,top-xyz[i+1])*end*end*(3-2*end)
      // Back the sloping wing with earth below the panel, reserving
      // the outer ends for the natural abutments.
      if(u>4&&u<29&&d<85){
        const f=clamp((85-d)/8,0,1)*clamp((29-u)/3,0,1)
        xyz[i+1]-=Math.max(0,xyz[i+1]-(p.y-1.56-(u-4)/1.15))*f
      }
    }
  }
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
  // Dry downstream riprap in three benches. The water face stays
  // concrete. Keep the two access stairs clear of the drainage ribs.
  const stoneBed=(d,n,lift=0)=>vertex(p,5.16+n*1.15+lift,-n,d)
  const riprap=new Batch(),rows=space.mobile?8:16,cols=space.mobile?30:56
  const face=(i,j)=>stoneBed((i/cols-.5)*109,18*j/rows,.12+.043*Math.sin(7*i+4*j))
  const patina=(i,j)=>{
    const edge=.5+.35*Math.sin(i*.51+j*.7)+.19*Math.cos(i*.81-j*.33)
    const stain=clamp((j/rows-.59)*1.93+.41*edge,0,1)
    return col(0xc4b7a8).lerp(col(0x838266),stain*.75).multiplyScalar(.92+.14*edge)
  }
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    riprap.fade(face(i,j),face(i+1,j),face(i+1,j+1),face(i,j+1),
      patina(i,j),patina(i+1,j+1),patina(i+1,j),patina(i,j+1))
  }
  const slope=masonry(scene,riprap.draw(scene,vc(),true),space,p,true)
  slope.name='Nanqin revetment'
  slope.material.userData.outdoor=true
  for(const k of [-54,-17,19,54]){
    b.quad(stoneBed(k,0,.42),stoneBed(k+.54,0,.42),stoneBed(k+.54,18,.42),stoneBed(k,18,.42),coping)
  }
  for(const h of [5.9,12.24])cube(b,p,5.6+h*1.15,-h-.19,1.41,.28,110,stone)
  for(let i=0;i<60;i++)cube(b,p,5.67+i*.345,-i*.3-.29,.47,.31,1.67,coping,37)
  // Drainage channel and the bank-side operator's house.
  cube(b,p,26,-24,3.5,6.4,115,stone)
  for(const x of [24.5,27.5])cube(b,p,x,-18.2,.35,.88,115,concrete)
  cube(b,p,2,-1,8.2,6.1,10.6,col(0xdab681),71)
  cube(b,p,2,5.1,9.4,.41,11.6,col(0x924839),71)
  for(const z of [68,71,74])for(const y of [1.24,3.6])cube(b,p,6.16,y,.17,1.12,1.41,dark,z)
  // Parapet caps, recessed jambs, sill bands and rain leaders.
  cube(b,p,2,4.92,9.2,.16,11.46,concrete,71)
  cube(b,p,6.19,2.91,.32,.13,10.77,coping,71)
  cube(b,p,6.22,.11,.24,.49,10.7,joint,71)
  for(const z of [66.1,75.9])cube(b,p,6.24,.15,.14,4.84,.14,steel,z)
  for(const z of [68,71,74])for(const y of [1.24,3.6]){
    cube(b,p,6.24,y-.1,.39,.11,1.77,coping,z)
    cube(b,p,6.28,y+1.12,.29,.11,1.78,concrete,z)
    for(const k of [-.72,0,.72])cube(b,p,6.27,y,.12,1.14,.069,coping,z+k)
    cube(b,p,6.28,y+.77,.085,.068,1.43,coping,z)
  }
  for(const k of [-1,1]){
    for(let i=0;i<5;i++){
      const z=k*(57+i*5.8)
      cube(b,p,4.8,.95,.19,.81,.21,joint,z)
      cube(b,p,4.8,1.7,.13,.13,5.91,steel,z+2.9*k)
    }
  }
  for(const s of [-1,1]){
    cube(b,p,1.6,-1.4,7,1.57,28,concrete,s*67)
    cube(b,p,1.65,.17,6.5,.16,28,coping,s*67)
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
  for(let i=-4;i<=4;i++)cube(b,p,-7,3.07,6.18,1.33,.095,concrete,22+i*1.08)
  cube(b,p,-7,2.89,6.5,.16,9.38,coping,22)
  cube(b,p,-7,4.32,6.43,.15,9.4,concrete,22)
  cube(b,p,-3.93,.09,.11,2.23,1.26,steel,22)
  cube(b,p,-7,5,7,.42,10,tile,22)
}
// Fit the toe apron, head drain and vegetation after terrain refinement.
// They follow the same triangles as the hillside, including both banks.
function damFoot(scene,space,p,ground){
  const b=new Batch(),small=space.mobile||space.modelLite
  const run=u=>-22+4*Math.sin((u-26)*.097)+.12*(u-26)+Math.max(0,u-52)*.19*Math.sin(.154*u)
  const bench=d=>32+.00062*d*d+1.77*Math.sin(d*.048)-.021*Math.max(0,Math.abs(d)-50)**2
  const foot=(u,d,lift)=>{
    const v=vertex(p,u,0,d)
    v[1]=(ground(v[0],v[2])??p.y-19)+lift
    return v
  }
  const stone=col(0x8e8976),gravel=col(0x999177),wet=col(0x56635a),sand=col(0xb1a48b)
  // Inspection track with twin wheel strips and a small culvert at the drain.
  for(let i=-80;i<80;i++){
    const profile=[-2,-1.36,-.69,.69,1.36,2]
    const V=(d,j)=>foot(bench(d)+profile[j]*clamp((80-Math.abs(d))/26,0,1),d,j===0||j===5?-.13:.12)
    for(let j=0;j<5;j++){
      const tint=j===2?gravel:j%2?sand:stone
      b.quad(V(i,j),V(i+1,j),V(i+1,j+1),V(i,j+1),tint)
    }
  }
  for(let i=27;i<101;i++){
    if(Math.abs(i-bench(run(i)))<2.2)continue
    const V=(u,k)=>foot(u,run(u)+k*(1.2+.32*Math.sin(u*.6))*clamp((101-u)/32,0,1),Math.abs(k)>1?-.16:Math.abs(k)>.6?.22:.12)
    for(const k of [-1,1]){
      b.quad(V(i,0),V(i+1,0),V(i+1,k*.62),V(i,k*.62),wet)
      b.quad(V(i,k*.62),V(i+1,k*.62),V(i+1,k),V(i,k),stone)
      b.quad(V(i,k),V(i+1,k),V(i+1,k*1.72),V(i,k*1.72),gravel)
    }
  }
  let seed=1051
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  space.banks??=[];space.canopy??=[]
  for(let i=0;i<(small?92:223);i++){
    const u=38+random()*64,d=run(u)+(random()-.5)*8
    const [x,y,z]=foot(u,d,0)
    if(space.nearLane(x,null,z)||space.occupied(x,z))continue
    space.banks.push([x,y,z,i%4?4:3,.21+random()*(u>84?1.23:.82)])
  }
  for(let i=0;i<(small?485:1130);i++){
    const u=27+random()*72,d=random()*194-97
    const channel=Math.abs(d-run(u))
    if(Math.abs(u-bench(d))<2.36||channel<.96)continue
    const [x,y,z]=foot(u,d,0)
    if(space.nearLane(x,null,z)||space.occupied(x,z))continue
    const mix=Math.sin(d*.31+Math.cos(u*.2))+.58*Math.sin(u*.33)
    if(channel<3.1||u<30.7||mix<-.87)space.banks.push([x,y,z,4,.37+random()*1.26])
    else if((Math.abs(d)>53||u>63)&&mix>.66&&random()<.63)space.canopy.push([x,y,z])
    else if(mix>.12)space.banks.push([x,y,z,3,.41+random()*1.09])
  }
  b.draw(scene,vc(),true).name='Nanqin downstream drain'
}
function workings(b,space){
  const m=17600,p=plot(m,83,5)
  const compact=space.mobile||space.modelLite||space.lite
  const seam=col(0x37464c),curb=col(0x7c807c),trim=col(0xc2c5c1),gold=col(0xe4b64d)
  const glass=col(0x74909a),tint=col(0x1e333e),graphite=col(0x475859)
  const cool=col(0x576d74),pine=col(0xb18c61)
  const box=(x,y,z,w,h,d,c)=>cube(b,p,x,y,w,h,d,c,z)
  foundation(b,space,p,47,75,col(0xaaa79e))
  // Each shed has five framed bays. Keep all glazing, shutters and
  // corrugated roof details in the same static, weather-aware batch.
  for(const [id,z] of [-16,14].entries()){
    const top=id?8.09:8.64,ridge=top+2.84
    const blue=col(id?0x49758a:0x416777),edge=col(id?0x315568:0x304e61)
    const cladding=col(id?0xc5c8c0:0xb9c1bc),green=col(id?0x556565:0x586770)
    box(3,.08,z,27,top-.08,27,cladding)
    box(3,.08,z,27.21,1.03,27.21,curb)
    box(3,top-.66,z,27.26,.57,27.22,edge)
    for(const s of [-1,1]){
      const roof=(u,d,h=0)=>vertex(p,3+s*u,ridge-.21*u+h,z+d)
      b.quad(roof(0,-14),roof(0,14),roof(14,14),roof(14,-14),blue)
      // Close the gables below the ridge and weatherproof each rake.
      const end=(u,h)=>vertex(p,3+u,h,z+s*13.5)
      b.quad(end(-13.5,top-.03),end(13.5,top-.03),end(0,ridge),end(0,ridge),cladding)
      for(const d of [-14,14]){
        b.quad(roof(0,d),roof(14,d),roof(14,d,-.24),roof(0,d,-.24),edge)
      }
      box(3+s*13.95,top-.32,z,.34,.27,28.2,edge)
      box(3,top+.23,z+s*13.59,5,1.34,.19,graphite)
      for(let j=0;j<5;j++)box(3,top+.32+j*.25,z+s*13.74,4.9,.083,.16,steel)
      for(const d of [-6.2,3.7]){
        b.quad(roof(2,d,.044),roof(10,d,.044),roof(10,d+1.71,.044),roof(2,d+1.71,.044),col(0x88a3ab))
      }
      if(!compact)for(let j=-10;j<=10;j++){
        const d=j*1.32
        b.quad(roof(0,d,.082),roof(14,d,.082),roof(14,d+.076,.082),roof(0,d+.076,.082),edge)
      }
      for(const j of [-8.1,0,8.1]){
        const pane=(u,h)=>vertex(p,3+j+u,h,z+s*13.53)
        b.fade(pane(-2.59,top-3.43),pane(2.59,top-3.43),pane(2.59,top-1),pane(-2.59,top-1),tint,glass)
        for(const t of [-1,0,1])box(3+j+t*1.31,top-3.43,z+s*13.59,.103,2.5,.13,trim)
        box(3+j,top-3.55,z+s*13.64,5.42,.16,.28,steel)
      }
    }
    box(3,ridge-.1,z,.79,.21,28.2,edge)
    // Clerestory and louvres above the main production hall.
    if(!id){
      box(3,ridge-.31,z,3.4,1.28,20,graphite)
      box(3,ridge+.97,z,4.04,.25,20.67,blue)
      for(let j=-4;j<=4;j++)box(1.25,ridge-.23,z+j*2,.23,1.19,.136,trim)
    }
    for(let j=0;j<=5;j++){
      const d=z-13.5+j*5.4
      box(-10.64,.08,d,.41,top-.12,.35,trim)
      if(j%2===id)box(-10.98,.08,d,.19,top-.28,.2,steel)
    }
    for(let j=-2;j<=2;j++){
      const d=z+j*5.4
      const face=(u,h,x=-10.55)=>vertex(p,x,h,d+u)
      b.fade(face(-2.39,top-2.96),face(2.39,top-2.96),face(2.39,top-.89),face(-2.39,top-.89),tint,glass)
      box(-10.65,top-3.12,d,.29,.155,4.98,steel)
      for(const i of [-1,0,1])box(-10.61,top-2.96,d+i*1.21,.15,2.1,.095,trim)
      if(!compact)box(-10.64,top-1.58,d,.12,.081,4.94,trim)
      if(j===(id?-1:1)||j===(id?2:-2)){
        box(-10.65,.08,d,.28,4.71,4.72,seam)
        box(-10.81,.08,d,.084,4.53,4.41,green)
        for(let n=1;n<(compact?9:18);n++){
          const h=.115+n*(compact?.49:.245)
          b.quad(face(-2.18,h,-10.875),face(2.18,h,-10.875),face(2.18,h+.055,-10.875),face(-2.18,h+.055,-10.875),graphite)
        }
        box(-11.58,4.81,d,2.56,.19,5.13,edge)
        box(-12.84,4.78,d,.11,.24,5.16,steel)
        for(const i of [-1,1]){
          box(-11.47,.08,d+2.29,.24,1.15,.25,gold)
          box(-11.47,.71,d+2.29,.255,.21,.27,seam)
        }
      }else{
        b.fade(face(-1.75,2.07),face(1.75,2.07),face(1.75,3.97),face(-1.75,3.97),tint,cool)
        box(-10.65,2,d,.32,.116,3.76,steel)
        box(-10.6,3.51,d,.134,.067,3.53,trim)
        for(const k of [-1,1])box(-10.62,2.11,d+k*.57,.14,1.86,.074,trim)
      }
    }
  }
  access(b,space,m,1,6,j=>vertex(p,-23.5,.09,j))
  for(const s of [-1,1]){
    const end=s*6.21
    box(-22,.08,end,.98,2.42,.94,curb)
    box(-22,2.5,end,1.16,.17,1.17,trim)
    box(-22.91,.08,s*21.84,.44,.74,31.16,curb)
    box(-22.91,.82,s*21.84,.55,.116,31.16,trim)
    for(let i=1;i<=5;i++)box(-22.91,.9,end+s*i*6,.24,.92,.24,graphite)
    box(-22.91,1.71,s*21.84,.12,.139,31.16,graphite)
    if(!compact)for(let i=1;i<60;i++)box(-22.91,.93,end+s*i*.5,.052,.78,.051,graphite)
    // Band the loads together. Keep the truck aisle and all four doors free.
    for(let i=0;i<(compact?2:3);i++){
      const x=-17+i*1.76,z=28*s
      for(let k=0;k<1+(i===1);k++){
        const h=.08+k*1.46
        box(x,h,z,1.59,.19,1.93,timber)
        box(x,h+.19,z,1.48,1.27,1.84,pine)
        for(const q of [-.56,.56])box(x,h+.19,z+q,1.51,1.29,.073,graphite)
      }
    }
  }
  // Guardhouse, stacked open gate and the drain across the apron.
  box(-19.4,.08,-8.55,4.15,3.14,4.54,trim)
  const front=(z,y)=>vertex(p,-21.51,y,z),side=(x,y)=>vertex(p,x,y,-6.24)
  b.fade(front(-10.62,1.22),front(-6.48,1.22),front(-6.48,2.67),front(-10.62,2.67),tint,glass)
  b.fade(side(-21.26,1.22),side(-19.22,1.22),side(-19.22,2.67),side(-21.26,2.67),tint,glass)
  for(const d of [-10.62,-9.24,-7.86,-6.48])box(-21.55,1.17,d,.09,1.58,.116,white)
  box(-21.56,1.13,-8.55,.28,.113,4.3,steel)
  box(-20.2,1.19,-6.21,.079,1.52,.12,white)
  box(-18.36,.08,-6.22,1.32,2.56,.16,graphite)
  box(-18.36,1.21,-6.13,1.12,1.27,.05,tint)
  box(-18.77,1.03,-6.07,.066,.38,.09,trim)
  box(-19.4,3.22,-8.55,4.8,.28,5.16,dark)
  box(-19.4,3.5,-8.55,4.85,.087,5.19,trim)
  for(let i=0;i<11;i++)box(-21.59,.08,4.12+i*.15,.25,1.57,.076,steel)
  box(-21.59,1.65,4.87,.29,.12,1.62,graphite)
  box(-22.75,.082,0,.25,.015,11.44,seam)
  if(!compact)for(let i=-21;i<=21;i++)box(-22.75,.097,i*.263,.23,.01,.064,steel)
  for(let i=1;i<=4;i++){
    const q=plot(m,4+i*12,1.07*i)
    space.block({...q,y:q.y-.78},16,15)
    cube(b,q,0,-1,.35,9,.35,stone,-7.2)
    cube(b,q,0,7.6,.25,.29,3.6,steel,-7.2)
  }
  return p
}
function lookout(b,space,season){
  const m=8500,p=plot(m,10,at(m).bank*3.5)
  const compact=space.mobile||space.modelLite||space.lite
  const box=(x,y,z,w,h,d,c)=>cube(b,p,x,y,w,h,d,c,z)
  const granite=col(0x737b7b),cap=col(0xb3b4ac),iron=col(0x383f3e),bronze=col(0xc59a59)
  const wood=col(0x956040),slate=col(0x485454),sand=col(0xb9b3a5)
  foundation(b,space,p,9,28,sand)
  access(b,space,m,1,10,j=>vertex(p,-4.5,.094,j*1.2))
  // Banded paving is inset from the edge. Reuse the site's masonry map
  // for the fine joints; the border breaks follow the rail spacing.
  for(const s of [-1,1]){
    box(s*3.66,.082,0,.33,.019,25.68,granite)
    box(s*3.38,.082,0,.092,.019,25.68,cap)
    box(0,.082,s*12.53,6.67,.019,.31,granite)
  }
  for(let j=-6;j<=6;j++){
    box(4.14,.08,j*2,.49,.24,.48,granite)
    box(4.14,.32,j*2,.31,.98,.3,wood)
    box(4.14,1.3,j*2,.36,.052,.36,bronze)
    box(4.14,1.352,j*2,.4,.088,.4,iron)
    if(j===6)continue
    if(!compact)for(const k of [.42,1,1.58])box(4.14,.49,j*2+k,.074,.74,.066,timber)
    box(4.14,.08,j*2+1,.34,.14,1.56,cap)
  }
  for(const h of [.43,1.18])box(4.14,h,0,.16,.108,25.39,timber)
  box(4.14,1.288,0,.218,.052,25.38,wood)
  space.banks??=[]
  for(const s of [-1,1]){
    const z=s*13.26
    // The public apron fans out from ten metres at the road to twelve
    // on the terrace. Close the remaining wedge below each rail head.
    const shoulder=k=>offset(at(m+s*k),widthAt(m+s*k),.017)
    const a=shoulder(10),end=shoulder(14)
    const f=vertex(p,-4.5,.094,12*s),g=vertex(p,-4.5,.094,14*s)
    b.quad(a,shoulder(12),vertex(p,-4.5,.094,13*s),f,granite)
    b.quad(shoulder(12),end,g,vertex(p,-4.5,.094,13*s),granite)
    const drop=([x,y,z])=>[x,y-1.1,z]
    b.quad(end,g,drop(g),drop(end),granite)
    box(0,.08,z,8.8,.413,1.2,slate)
    box(0,.48,z,8.4,.041,.85,col(0x615344))
    for(const dir of [-1,1]){
      for(let i=0;i<9;i++){
        const x=(i-4)*.97
        box(x,.14,z+dir*.594,.951,.318,.067,i%3?granite:col(0x818983))
        box(x,.46,z+dir*.532,.965,.094,.241,cap)
      }
      box(dir*4.26,.46,z,.217,.094,.827,cap)
    }
    // Seasonal bushes and stones use the same instances as the woodland.
    const count=compact?12:17
    for(let i=0;i<count;i++){
      const x=(i/(count-1)-.5)*7.86,d=z+.098*Math.sin(i*3.3+s)
      const h=.74+.19*Math.sin(i*1.64+s)+.18*Math.cos(x*2.32)
      space.banks.push([...vertex(p,x,.51,d),3,h])
      if(!compact&&i%3===1){
        space.banks.push([...vertex(p,x+.16,.51,z+.3),4,.34])
        if(season!==3){
          const color=col(i%2?0xd3a148:0xb6634b)
          for(const u of [-1,0,1]){
            const h=.39+.08*Math.cos(i+u)
            const d=z-.26+.084*Math.sin(u*3+i)
            box(x+.12*u,.51,d,.018,h,.018,slate)
            box(x+.12*u,.51+h,d,.065,.035,.065,color)
            box(x+.12*u-.032,.5+h,d,.045,.043,.062,color)
          }
        }
      }
    }
    // Cantilevered timber seats on two recessed, bolted steel frames.
    const d=s*8.63
    for(const i of [-1,1]){
      const q=d+i*1.13
      box(2.13,.08,q,.82,.123,.34,granite)
      box(2.13,.2,q,.21,.282,.146,iron)
      box(2.13,.482,q,.75,.075,.154,iron)
      box(2.42,.45,q,.072,.69,.104,iron)
      if(!compact)for(const u of [-1,1])box(2.13+.29*u,.2,q,.055,.041,.056,steel)
    }
    for(let i=0;i<5;i++)box(1.81+i*.149,.557,d,.133,.067,3.17,i%2?wood:col(0x895238))
    for(let i=0;i<3;i++)box(2.353,.73+i*.153,d,.074,.129,3.17,i===1?timber:wood)
    box(3.19,.08,s*11.37,.46,.2,.46,granite)
    box(3.19,.28,s*11.37,.27,.71,.27,iron)
    box(3.19,.99,s*11.37,.24,.19,.24,plaster)
    box(3.19,1.18,s*11.37,.34,.069,.34,iron)
  }
  // Bronze panoramic relief facing the road. The tiny contour bands use
  // vertex tints, avoiding a separate transparent mesh or text atlas.
  for(const s of [-1,1]){
    box(2.36,.08,s*1.42,.41,.24,.48,granite)
    box(2.36,.32,s*1.42,.19,.92,.18,iron)
  }
  box(2.36,.85,0,.17,.93,3.46,col(0x243f3c))
  for(const h of [.82,1.78])box(2.36,h,0,.23,.063,3.59,bronze)
  const panel=(j,h,k)=>vertex(p,2.26-.012*k,h,3.24*(j/22-.5))
  for(let k=0;k<3;k++){
    const h=j=>1.56-.16*k+.107*Math.sin(j*.62+k*3)+.078*Math.cos(j*1.67+k)
    const c=[bronze,col(0x789981),col(0x41635a)][k]
    for(let j=0;j<22;j++)b.quad(panel(j,.94,k),panel(j+1,.94,k),panel(j+1,h(j+1),k),panel(j,h(j),k),c)
  }
  return p
}
export function localSites(scene,space,season){
  const key=current.key,b=new Batch()
  if(key==='nan')reservoirDam(b,space,scene)
  if(key==='mu')parking(b,space)
  if(key==='man')riverTown(b,space,season)
  const frame=key==='wen'?workings(b,space):key==='niu'?lookout(b,space,season):null
  if(b.pos.length){
    const mesh=b.draw(scene,vc(),true)
    mesh.name='local scenery'
    if(key==='nan'){
      masonry(scene,mesh,space,damAxis)
      mesh.material.userData.outdoor=true
    }
    if(frame)masonry(scene,mesh,space,frame)
    mesh.userData.sites=b.sites
  }
}
