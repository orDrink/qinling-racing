import {at,offset,widthAt,mix} from './track.js'
import {cube,col,vertex,roundedBlock} from './geometry.js'
import {laneLevel as level} from './creek.js'
import {abutment} from './spans.js'
import {resident} from './residents.js'

// A concrete village lane follows the graded terrace. The transverse
// bridge uses exactly the same grade at every point along both seams.
export const west=3339.7,east=3353.9,crossingZ=1805.5,half=2.17
const basis=(x,z,y=level(z))=>({x,z,y,bank:0,c:1,s:0})
export const lanePoint=(x,z)=>[x,level(z),z]
export const bridgeFrame=()=>({x:(west+east)*.5,y:level(crossingZ),z:crossingZ,bank:.019,c:0,s:1})

const concrete=col(0xaaa699),rim=col(0xc1bdb0),joint=col(0x807f75),stone=col(0x827d6f)
const dark=col(0x525c5b),cap=col(0xccc8bc),iron=col(0x536063)
const earth=col(0x806044)

export function approach(m,t){
  const lip=offset(at(m),widthAt(m)+.83,-.06)
  const end=lanePoint(3363.8+(m-9502)*.44,1779)
  // Aim down the lane before joining it, keeping the fan in road order.
  return [mix(lip[0],end[0],t*(2-t)),mix(lip[1],end[1],t),mix(lip[2],end[2],t)]
}

function crossing(b,lite){
  const p=bridgeFrame(),length=east-west
  const beam=(u,h,w,d,l,c,a=0)=>cube(b,p,u,h,w,d,l,c,a)
  const under=-.663
  beam(0,-.235,half*2,.235,length,concrete)
  beam(0,-.345,half*2+.1,.11,length,cap)
  beam(0,under,half*2-.28,-.345-under,length,stone)
  const soffit=(s,d)=>vertex(p,s*(half-.14),under,d*length*.5)
  b.quad(soffit(-1,-1),soffit(1,-1),soffit(1,1),soffit(-1,1),dark)
  for(const d of [-1,1]){
    const x=half-.156
    beam(0,.002,3.77,.007,.061,dark,d*(length/2-.036))
    abutment(b,{...p,x:p.x+d*(length/2-.97)},half,under,d,4.8,lite)
    beam(d*x,0,.31,.212,length,rim)
    beam(d*x,.212,.29,.066,length,cap)
    for(const h of [.547,.963])beam(d*x,h,.096,.094,length,iron)
    for(let i=0;i<=7;i++){
      const z=(length-.32)*(i/7-.5)
      roundedBlock(b,p,d*x,.26,z,.206,.86,.205,cap,.027,lite)
      beam(d*x,1.12,.254,.071,.254,rim,z)
      if(i<7)for(let j=1;j<=3;j++)beam(d*x,.269,.049,.724,.049,iron,z+j*(length-.32)/28)
    }
    // Retain the gravel fill under each end of the crossing.
    beam(0,-2.82,4.21,2.16,.34,stone,d*(length/2-.19))
  }
}

// The canal-side lane sits above the low bank. Keep the coping and two
// steel rails continuous with the grade, except at the bridge approach.
function riverEdge(b,lo,hi,lite){
  const n=Math.ceil((hi-lo)/2.56)
  const top=(z,x,y)=>[west+x,level(z)+y,z]
  const strip=(z,w,x,y,u,h,c)=>b.quad(top(z,x,y),top(w,x,y),top(w,u,h),top(z,u,h),c)
  for(let j=0;j<n;j++){
    const a=mix(lo,hi,j/n),d=mix(lo,hi,(j+1)/n)
    strip(a,d,-.14,0,-.14,.16,rim)
    strip(a,d,-.14,.16,.14,.16,cap)
    strip(a,d,.14,.16,.14,-.19,concrete)
    strip(a,d,.14,-.19,.55,-3.34,stone)
    // The foot of the battered wall is buried at low water.
    if(!lite)for(let row=0;row<8;row++){
      const count=row%2?4:3
      const corner=(u,v)=>top(mix(a,d,u),.149+v*.13,-.19-v)
      for(let k=0;k<count;k++){
        const l=(k+.012)/count,r=(k+.988)/count
        const y=row*.35+.009,h=y+.328
        b.quad(corner(l,y),corner(r,y),corner(r,h),corner(l,h),
          [joint,stone,concrete,rim][(j*7+k*3+row*row)%4])
      }
    }
    if(!j)cube(b,basis(west,a),0,.13,.156,.91,.153,concrete)
    cube(b,basis(west,d),0,.13,.156,.91,.153,concrete)
    for(const h of [.56,.94]){
      strip(a,d,-.041,h,.041,h,iron)
      for(const s of [-1,1])strip(a,d,s*.041,h,s*.041,h-.079,iron)
    }
  }
}

function garden(b,x,z,count,len,lite,season){
  const p=basis(x,z),frost=season===3
  // Narrow raised vegetable rows, with a small headland at the gate.
  const colors=[0x465b28,0x52662e,0x6b862e,0x61713f].map(col)
  for(let i=0;i<count;i++){
    const u=i*.83
    cube(b,p,u,-.54,.77,.57,len,frost?cap:earth)
    if(frost)continue
    const step=lite?1.8:.79
    for(let j=-len/2+step/2;j<len/2;j+=step){
      const leaf=colors[(i+Math.floor(9+j))%4]
      const h=.19+.086*Math.sin(x+j*8+i*46)
      const v=(a,y,d)=>vertex(p,u+a,y,d+j)
      for(const s of [-1,1]){
        const r=step*.48*s
        b.fade(v(-.33,.02,r),v(.33,.02,r),v(.21,h,r*.48),v(-.21,h,r*.48),colors[0],leaf)
        b.fade(v(.33*s,.02,-step*.48),v(.33*s,.02,step*.48),v(.21*s,h,step*.23),v(.21*s,h,-step*.23),colors[0],leaf)
      }
      b.quad(v(-.21,h,-step*.23),v(-.21,h,step*.23),v(.21,h,step*.23),v(.21,h,-step*.23),leaf)
    }
  }
}

export function valley(b,front,space,season,farmhouse,rand){
  const lite=space.lite||space.mobile
  const toes=[]
  const skirt=(a,c)=>{
    const n=Math.ceil(Math.hypot(a[0]-c[0],a[2]-c[2])/1.25)
    let p=a
    for(let j=1;j<=n;j++){
      const q=a.map((v,k)=>mix(v,c[k],j/n))
      toes.push(b.pos.length+6,b.pos.length+9)
      b.fade(p,q,q,p,stone,dark)
      p=q
    }
  }
  // Hamlet vertices are uploaded later, when the road tile is attached.
  // Resolve all skirts against the same triangles used by the vegetation.
  space.fitVillage=ground=>{
    for(const p of trees)p[1]=ground(p[0],p[2])??p[1]
    for(const j of toes){
      const x=b.pos[j],z=b.pos[j+2],y=b.pos[j+1]
      b.pos[j+1]=Math.min(y-.13,(ground(x,z)??y-2)-.25)
    }
  }
  function paving(A,B,C,D){
    b.quad(A,B,C,D,concrete)
    skirt(A,D);skirt(B,C)
  }
  const road=(x,u,z,v)=>{
    const n=Math.ceil((v-z)/4.7)
    for(let j=0;j<n;j++){
      const lo=mix(z,v,j/n),hi=mix(z,v,(j+1)/n)
      const pt=(x,z)=>lanePoint(x,z)
      paving(pt(x,lo),pt(u,lo),pt(u,hi),pt(x,hi))
      if(j&&!lite){
        const seam=(a,d)=>[a,level(d)+.004,d]
        b.quad(seam(x,lo),seam(u,lo),seam(u,lo+.024),seam(x,lo+.024),joint)
      }
      for(const s of [-1,1]){
        const a=s<0?x:u
        const verge=(z,t)=>[a+s*t,level(z)-.018-t*.72,z]
        b.fade(verge(lo,0),verge(hi,0),verge(hi,.49),verge(lo,.49),joint,stone)
      }
    }
    skirt(lanePoint(x,z),lanePoint(u,z))
    skirt(lanePoint(x,v),lanePoint(u,v))
  }
  // Concrete thresholds start at the actual yard edge, including varying
  // farmhouse widths. A short flared apron reaches the near side of the lane.
  function home(x,z,s,floors,flat,gate){
    const p=basis(x,z,level(z)+.09)
    const yard=farmhouse(b,front,p,s,0,floors,rand,season===3,false,flat,lite)
    const face=x-s*(yard.w/2+1.51)
    const tip=k=>[face,p.y+.03,z+k*1.84]
    const toe=k=>lanePoint(gate,z+k*2.13)
    paving(tip(-1),tip(1),toe(1),toe(-1))
  }
  // Keep trees off both driveways, the bridge and the stream.
  const trees=[[3322,1797],[3321,1814],[3323,1830],[3357,1800],[3360.6,1812],
    [3358,1831],[3355,1851],[3377,1799],[3374,1819],[3385,1840],[3374,1862],
    [3332,1852],[3336,1859],[3352,1852],[3361,1848],[3336,1781],[3387,1813]]
    .map(([x,z])=>[x,level(z)-.13,z])
  space.canopy??=[]
  space.canopy.push(...trees)
  space.banks??=[]
  space.clear(basis(3345,1728),0,16,327)
  space.clear(basis(3354,1826),0,86,105)
  space.clear(basis(3316,1789),0,36,51)
  for(let m=9502;m<9512;m+=2){
    space.closedEntry(m+1)
    for(let j=0;j<6;j++){
      const a=approach(m,j/6),c=approach(m+2,j/6)
      const d=approach(m+2,(j+1)/6),e=approach(m,(j+1)/6)
      b.quad(a,c,d,e,concrete)
      if(m===9502)skirt(a,e)
      if(m===9510)skirt(c,d)
    }
  }
  road(3363.8,3368.2,1779,1872)
  road(3336.96,west,1786,1842)
  riverEdge(b,1786.1,crossingZ-half-.19,lite)
  riverEdge(b,crossingZ+half+.19,1841.9,lite)
  road(3315,3318.7,1769,1808)
  for(const [x,u] of [[3318.7,3336.96],[east,3363.8]]){
    const a=crossingZ-half,c=crossingZ+half
    paving(lanePoint(x,a),lanePoint(x,c),lanePoint(u,c),lanePoint(u,a))
  }
  crossing(b,lite)
  for(const [x,z] of [[3306,1772],[3307.5,1792]]){
    space.block(basis(x,z,level(z)-.26),18,18)
    home(x,z,-1,1,true,3315)
  }
  for(const [x,z,s,floors] of [
    [3329,1789,-1,1],[3329,1820,-1,2],[3329,1837,-1,1],
    [3356,1791,-1,1],[3356,1821,-1,2],[3356,1841,-1,1],
    [3377,1789,1,1],[3377,1808,1,2],[3377,1830,1,1],
    [3377,1851,1,2],[3356,1861,-1,1]
  ])home(x,z,s,floors,x===3329||z===1791||z===1830,x===3329?3336.96:s===1?3368.2:3363.8)
  for(const [x,z,n,d] of [[3324,1778,7,5],[3326,1810.6,8,3.6],[3354,1811.4,6,3.6],
    [3369.8,1780,6,4],[3370,1839.7,9,4.6],[3357,1851,4,5.2]])garden(b,x,z,n,d,lite,season)
  road(3368.2,3371.93,1815,1822.5)
  const paved=(_,z)=>level(z)
  resident(space,2340001,'car',basis(3370.07,1818.8),0,0,paved)
  resident(space,2340002,'person',basis(3342,1804.31),0,0,paved,-.96)
  resident(space,2340003,'walk',basis(3367.5,1797),0,0,paved,0,5.2)
  resident(space,2340004,'cycleRack',basis(3317.99,1798),0,0,paved)
  for(const z of [1782,1815,1849,1868]){
    const p=basis(3368.55,z)
    cube(b,p,0,-.5,.2,7.1,.2,stone)
    cube(b,p,-.58,6.34,1.42,.11,.11,iron)
    cube(b,p,-1.16,6.25,.42,.1,.23,cap)
  }
}
