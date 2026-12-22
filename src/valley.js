import {at,offset} from './track.js'
import {cube,col,vertex} from './geometry.js'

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
  // Approach slabs stop at the abutments. Leave the stream open below.
  path(3352,3363.8,1803.4,1807.6,.028)
  const bridge=basis(3345.5,1805.5,level(1805.5))
  cube(b,bridge,0,-.54,13.5,.61,4.37,stone)
  cube(b,bridge,0,.07,13.55,.06,4.3,lane)
  for(const s of [-1,1]){
    cube(b,bridge,s*6.2,-4,1.03,3.5,4.8,stone)
    cube(b,bridge,0,.08,13.51,.19,.32,cap,s*2.08)
    for(const h of [.56,1.07])cube(b,bridge,0,h,13.46,.09,.12,iron,s*2.08)
    for(let i=-3;i<=3;i++)cube(b,bridge,i*2.15,.18,.21,.99,.21,cap,s*2.08)
    for(const j of [-1,1]){
      const v=(x,z,y)=>vertex(bridge,s*x,y,j*z)
      b.quad(v(5.9,2.2,-3),v(7.8,4.5,-3),v(7.8,4.5,-.18),v(5.9,2.2,.21),stone)
    }
  }
  // Low concrete homes at the western edge of the bend, facing a short lane.
  path(3315,3318.7,1771,1804)
  path(3315,3337,1802,1805.5,.007)
  for(const [x,z] of [[3306,1772],[3308,1792]]){
    const house=basis(x,z,level(z)+.14)
    space.block({...house,y:house.y-.35},18,18)
    farmhouse(b,front,house,-1,0,1,rand,season===3,false,true)
    path(x+5,3316,z-1.9,z+1.9,.058)
  }
  space.clear(basis(3316,1789,0),0,36,51)
  // Houses face their own lane. Alternate low tiled roofs, dormitories and
  // walled yards on the two terraces, leaving the bridge entry clear.
  for(const [x,z,s,floors,gate] of [
    [3330,1789,-1,1,3339],[3330,1820,-1,2,3339],[3330,1837,-1,1,3339],
    [3356,1791,-1,1,3364],[3356,1821,-1,2,3364],[3356,1841,-1,1,3364],
    [3377,1789,1,1,3368],[3377,1808,1,2,3368],[3377,1830,1,1,3368],
    [3377,1851,1,2,3368],[3356,1861,-1,1,3364]
  ]){
    const base=basis(x,z,level(z)+.15)
    farmhouse(b,front,base,s,0,floors,rand,season===3,false,x===3330||z===1791||z===1830)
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
