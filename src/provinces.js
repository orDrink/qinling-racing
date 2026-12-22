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
  return {key,pine,height,patch,tint:col(tint),rock:col(rock),fields:['xiong','nan','tian'].includes(key)}
}

// Change the continuous terrain before grading yards and computing normals.
// Leave the road corridor and the stream bed at their surveyed elevations.
export function relief(region){
  if(!region||!['luo','wen'].includes(region.key))return null
  const cliff=region.key==='luo',banks=new Set()
  const cell=(x,z)=>Math.floor(x/22)+4096*Math.floor(z/22)
  if(cliff)for(const row of current.streams)for(const [x,z] of row){
    if(!region.patch(x,z))continue
    const id=cell(x,z)
    for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)banks.add(id+j+k*4096)
  }
  const ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v)
  return (x,z,y,d)=>{
    if(d<38)return y
    const f=region.patch(x,z)
    if(f<.08||banks.has(cell(x,z)))return y
    const weight=ease((d-38)/90)*ease((f-.08)*2.2)
    if(cliff){
      const ridge=1-Math.abs(Math.sin(x*.024+z*.013+.7*Math.cos(z*.018)))
      return y+weight*(11+ridge*ridge*34+6*Math.cos(x*.073-z*.055))
    }
    // Benches cut into the hillside, with an inclined haul road.
    const level=12.5,step=y+z*.035
    const t=step/level-Math.floor(step/level)
    return y+weight*(level*(ease((t-.66)*3)-t)-6)
  }
}

export function lithology(ground,land,region,season){
  if(!region)return
  const {key,rock,patch}=region
  const {position:p,normal:n,color:colors}=ground.attributes
  const cliff=key==='luo',quarry=key==='wen',c=col(0),snow=col(0xd7d9d6)
  for(let i=0;i<p.count;i++){
    const d=land[i*4+3]*.1
    if(d<10)continue
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),slope=1-Math.abs(n.getY(i))
    const cover=patch(x,z),wobble=Math.sin(x*.067+z*.043)+Math.sin(y*.247+z*.004)
    const exposed=clamp((slope-.14)*2.1+.08*wobble+(region.fields?0:cover),0,1)
    const intensity=quarry&&cover>.22?.83:cliff?.97:.58
    c.fromBufferAttribute(colors,i)
    c.lerp(rock,exposed*intensity).multiplyScalar(1+.084*wobble)
    if(quarry&&cover>.25)c.lerp(rock,.72).multiplyScalar(.85+.16*Math.sin(y*.46))
    if(season===3)c.lerp(snow,.52*(1-slope))
    colors.setXYZ(i,c.r,c.g,c.b)
  }
}

const stone=col(0x948c7b),plaster=col(0xf1e6d4),tile=col(0x353b3e),timber=col(0x753821),red=col(0xcc3823)
const dark=col(0x384952),steel=col(0x8e999b),white=col(0xe5ded0)
function foundation(b,space,p,w,d,cap=stone){
  b.sites??=[]
  b.sites.push({p,w,d})
  const margin=current.key==='mu'?40:w>30?29:6
  space.block({...p,y:p.y-(current.key==='mu'?2.2:.48)},w+margin,d+margin)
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
    b.quad(a,q,[q[0],q[1]-5,q[2]],[a[0],a[1]-5,a[2]],stone)
  }
}
function parking(b,space){
  const m=5912,p=plot(m,40,at(m).bank*widthAt(m))
  foundation(b,space,p,39,63,col(0x676b6b))
  // Continue the visitor pavilion's apron into the marked parking rows.
  for(const end of [-1,1]){
    const z=end*12
    cube(b,p,-17,.08,5,.07,6,stone,z)
    for(let i=0;i<12;i++){
      const u=-14+i*2.67
      cube(b,p,u,.101,.11,.023,5.45,white,z)
      if(i===11||(i+end+5)%3!==0)continue
      const car=col([0x28565e,0xcdcecd,0xbc6946,0x3e4652][(i+3+end)%4])
      cube(b,p,u+1.32,.24,1.88,.72,4.44,car,z)
      cube(b,p,u+1.32,.95,1.71,.62,2.62,dark,z)
      cube(b,p,u+1.32,1.57,1.66,.1,2.54,car,z)
      for(const a of [-1,1])for(const k of [-1,1])cube(b,p,u+1.32+.87*a,.08,.22,.45,.65,tile,z+k*1.41)
    }
    for(const u of [-12,13]){
      cube(b,p,u,.06,.16,5.9,.16,steel,22*end)
      cube(b,p,u,5.96,1.9,.08,.65,tile,22*end)
      cube(b,p,u,5.78,1,.16,.3,white,22*end)
    }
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
    const w=10+(j%3),l=12.7,h=5.3+(j*7%3)*2.4
    foundation(b,space,p,19,14.4)
    if(j===3||j===8||j===9){
      space.canopy??=[]
      for(const k of [-4,3])space.canopy.push(vertex(p,3,.08,k))
      for(let k=0;k<8;k++)cube(b,p,8+k*.54,-k*.28-.2,.6,.32,8,stone)
      continue
    }
    cube(b,p,0,.08,w,h,l,j%4===1?col(0xcabcd0):j%3===1?col(0xb49c7d):plaster)
    const roof=season===3?white:tile
    for(const s of [-1,1]){
      const V=(u,y,z)=>vertex(p,u,y,z)
      b.quad(V(0,h+2,-7),V(0,h+2,7),V(s*(w/2+1),h,7),V(s*(w/2+1),h,-7),roof)
      for(let k=0;k<3;k++){
        cube(b,p,0,0,w-3*k,h+.25+k,.23,plaster,s*6.4)
        cube(b,p,0,h+.25+k,w+.4-3*k,.14,.39,roof,s*6.4)
      }
    }
    for(let y=1;y<h-1;y+=2.47)for(let k=-2;k<=2;k++){
      cube(b,p,w*.5,y,.26,1.55,1.56,timber,k*2.35)
      cube(b,p,w*.5+.15,y+.13,.07,1.28,1.28,dark,k*2.35)
    }
    cube(b,p,w*.5,2.98,2.5,.21,l,tile)
    for(let k=-2;k<=2;k++)cube(b,p,w*.5+1,2.24,.43,.63,.43,red,k*2.39)
    cube(b,p,9,.11,.37,.49,14.4,stone)
    for(let n=-3;n<=3;n++)cube(b,p,9,.56,.39,.49,.36,plaster,n*2)
  }
}
function reservoirDam(b,space){
  // Crest follows the mapped northeast bank of OSM way 159520695.
  const a=[2059,-5594],v=[107,-63],w=Math.hypot(...v)
  const p={x:a[0]+v[0]/2,z:a[1]+v[1]/2,y:-26,s:v[0]/w,c:-v[1]/w,bank:0}
  foundation(b,space,p,10,w)
  for(const s of [-1,1]){
    for(let j=0;j<4;j++){
      const A=(d,n)=>vertex(p,s*(5+n*4),-n*4,d)
      b.quad(A(-w/2,j),A(w/2,j),A(w/2,j+1),A(-w/2,j+1),j%2?stone:steel)
    }
    cube(b,p,4.7*s,.09,.18,.8,w,plaster)
    for(let i=-55;i<=55;i+=10)cube(b,p,4.7*s,.81,.36,.26,.36,red,i)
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
      for(let j=0;j<10;j++){
        const r=(u,k)=>vertex(p,u,-k*.67,side*(14+.51*k))
        b.quad(r(-4.5,j),r(4.5,j),r(4.5,j+1),r(-4.5,j+1),j%2?col(0x776f5d):col(0x847c68))
      }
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
