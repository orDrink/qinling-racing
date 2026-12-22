import {at,offset} from './track.js'
import {cube,col} from './geometry.js'

// Eastbound G344. The fields, red roofs and access road lie beyond the
// southern hairpin. The channel and span are inferred under canopy.
export function valley(b,front,space,season,farmhouse,rand){
  const stone=col(0x978e7e),cap=col(0xd9d4c4),iron=col(0x556669),lane=col(0xb3a999)
  const level=z=>173.48+(z-1778)*.019
  const basis=(x,z,y)=>({x,z,y,bank:0,c:1,s:0})
  const pt=(x,z,r=0)=>[x,level(z)+r,z]
  const path=(x,u,z,v,h=0,color=lane)=>{
    b.quad(pt(x,z,h),pt(u,z,h),pt(u,v,h),pt(x,v,h),color)
    for(const d of [x,u])b.quad(pt(d,z,h),pt(d,v,h),pt(d,v,-3),pt(d,z,-3),stone)
  }
  // Stagger trees in the gaps between yards rather than in the lane.
  space.canopy=[[3322,1797],[3321,1814],[3323,1830],[3357,1800],[3354,1812],
    [3358,1831],[3356,1851],[3377,1799],[3374,1819],[3385,1840],[3374,1862],
    [3332,1852],[3336,1859],[3350,1852],[3361,1848],[3336,1781],[3387,1813]]
    .map(([x,z])=>[x,level(z)-.13,z])
  space.banks=[]
  const bed=(z,d,h)=>[3345+2*Math.sin((z-1773)*.056)+d,171.03+(z-1773)*.016+h,z]
  const aqua=[0x467f80,0x478687,0x3e7776,0x548486].map(col)
  for(let z=1578;z<1878;z+=2){
    const V=(s,h=0,d=0)=>bed(z+d,s,h)
    b.quad(V(-2),V(2),V(2,0,2),V(-2,0,2),aqua[(z/2)%4])
    for(const side of [-1,1]){
      const width=t=>side*(1.67+.26*Math.sin(t*.39+side)+.11*Math.cos(t*.16))
      const u=width(z)
      if(Math.abs(z-1773)>9&&Math.abs(z-1805)>4){
        space.banks.push([...V(u*1.12,.04),4])
        if((z+(side+1))%6===0)space.banks.push([...V(side*4.24,1.23),3])
      }
      b.quad(V(u,-.6),V(width(z+2),-.6,2),V(side*4.65,1.5,2),V(side*4.65,1.5),stone)
      b.quad(V(side*4.65,1.5),V(side*4.65,1.5,2),V(side*7.1,1.95,2),V(side*7.1,1.95),col([0x828947,0x788442,0x9f8d50,0xdee1e2][season]))
      if(z%8===2){
        const k=side*(.7+.4*Math.sin(z*.41))
        b.quad(V(k,.02),V(k+.44,.02),V(k+.74,.02,.08),V(k+.19,.02,.09),col(0xadd1c8))
      }
    }
  }
  space.clear(basis(3345,1728,0),0,16,302)
  space.clear(basis(3354,1826,0),0,86,105)
  // Tie the village turnoff to the outer edge of the actual banked shoulder.
  for(let m=9502;m<9512;m+=2){
    space.gates.add(m+1)
    const lip=l=>offset(at(l),4.33,-.045)
    const end=l=>pt(3363.8+(l-9502)*.44,1779)
    b.quad(lip(m),lip(m+2),end(m+2),end(m),lane)
  }
  path(3363.8,3368.2,1779,1872)
  path(3337,3363.8,1803.4,1807.6,.028)
  path(3335,3358,1803.38,1807.62,.078,cap)
  for(const z of [1803.45,1807.55]){
    const p=basis(3346.5,z,level(z))
    cube(b,p,0,-.52,23,.59,.31,stone)
    cube(b,p,0,.8,23,.11,.13,iron)
    for(let i=-11;i<=11;i+=2)cube(b,p,i,.05,.16,.84,.16,cap)
  }
  // Houses face their own lane. Alternate low tiled roofs, dormitories and
  // walled yards on the two terraces, leaving the bridge entry clear.
  for(const [x,z,s,floors,gate] of [
    [3330,1789,-1,1,3339],[3330,1820,-1,2,3339],[3330,1837,-1,1,3339],
    [3356,1791,-1,1,3364],[3356,1821,-1,2,3364],[3356,1841,-1,1,3364],
    [3377,1789,1,1,3368],[3377,1808,1,2,3368],[3377,1830,1,1,3368],
    [3377,1851,1,2,3368],[3356,1861,-1,1,3364]
  ]){
    const base=basis(x,z,level(z)+.15)
    farmhouse(b,front,base,s,0,floors,rand,season===3,false)
    const A=x-s*5.2
    b.quad(pt(A,z-2,.18),pt(A,z+2,.18),pt(gate,z+2,.026),pt(gate,z-2,.026),lane)
  }
  path(3337,3339.7,1786,1842,.006)
  for(const z of [1782,1815,1849,1868]){
    const p=basis(3368.55,z,level(z))
    cube(b,p,0,-.5,.2,7.1,.2,stone)
    cube(b,p,-.58,6.34,1.42,.11,.11,iron)
    cube(b,p,-1.16,6.25,.42,.1,.23,cap)
  }
}
