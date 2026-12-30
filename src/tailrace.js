// Xian'e survey coordinates in metres. The lower pool opens into the Danjiang.
// Banks follow OSM 470409748, then the valley of 86869961. Heights below
// the stilling basin are fitted to the DEM and the east-bank access road.
// Southing, west bank and east bank.
const channel=[
  [1356,-1030,-901],[1420,-1021,-898],
  [1530,-1023,-918],[1610,-1028,-941],
  [1675,-1031,-950],[1754,-1026,-958],
  [1910,-1030,-960],[1992,-1038,-963],
  [2053,-1046,-970],[2149,-1064,-982],
  [2225,-1084,-1002],[2300,-1110,-1036],
  [2470,-1198,-1113],[2600,-1251,-1165],
  [2742,-1322,-1205],[2965,-1411,-1298],
  [3189,-1495,-1416],[3353,-1531,-1459],
  [3524,-1526,-1446],[3693,-1517,-1429],
  [3969,-1476,-1388],[4231,-1430,-1352],
  [4480,-1354,-1270],[4740,-1282,-1212]
]
// Match the drop beside the scenery road, then flatten into the valley.
export function tailLevel(z){
  return -78.6-.0155*Math.max(0,Math.min(378,z-1675))
    -.0025*Math.max(0,Math.min(689,z-2053))-.004*Math.max(0,z-2742)
    -.024*Math.max(0,z-4480)
}
export function tailSection(z){
  let i=1
  while(i<channel.length-1&&channel[i][0]<z)i++
  const a=channel[i-1],b=channel[i],t=Math.max(0,Math.min(1,(z-a[0])/(b[0]-a[0])))
  const blend=k=>a[k]+t*(b[k]-a[k])
  return {west:blend(1),east:blend(2),level:tailLevel(z)}
}

// The two long edges run below the banks. Only terrain intersections form
// the visible shoreline. Start under the sloping dam and bury the last row
// beyond the bend. Share one material, reflection and draw with the pool.
export function tailSurface(){
  const out=[]
  let prev
  for(const [z,west,east] of channel){
    const h=tailLevel(z),pad=z<1650?80:z<2400?36:51
    const point=x=>[x,h,z===1356?z-.15*(x+960):z]
    const row=[point(west-pad),point(east+(z<1650?22:pad))]
    if(prev)out.push(...prev[0],...row[0],...row[1],...prev[0],...row[1],...prev[1])
    prev=row
  }
  return out
}

// Only refine the narrow strip where the coarse DEM spans the river.
// Preserve the original dam, park, houses and timed road.
export function refineTail(x,z,length2){
  if(z<1635||z>4590||x< -1720||x> -810||length2<(z<2300?12:32)**2)return false
  const {west,east}=tailSection(z),margin=25+Math.sqrt(length2)*.5
  return x>west-margin&&x<east+margin
}
export function gradeTail(xyz){
  for(let i=0;i<xyz.length;i+=3){
    const x=xyz[i],z=xyz[i+2]
    if(z<=1640||z>=4520||x< -1710||x> -855)continue
    const {west,east,level}=tailSection(z)
    const bar=2.9*Math.sin(z*.039)+1.6*Math.sin(z*.081+x*.14)
    const bank=Math.max(west-x,x-east)+bar
    if(bank>85)continue
    const t=Math.min(1,(z-1640)/90,(4520-z)/100,(85-bank)/24)
    const h=xyz[i+1]
    // The river bed sits a few metres below the water. Hold the outer
    // bank above it without lowering a hillside or raising the road.
    const profile=level+Math.max(-3.3,Math.min(.74,bank*.18))
    const target=bank>0?Math.max(h,profile):Math.min(h,profile)
    xyz[i+1]=h+(target-h)*t*t*(3-2*t)
  }
}

// Broken groups of bank vegetation share the forest's instance buffers,
// distance fade and mirror silhouettes. Keep the view out of the park open.
export function plantTail(space){
  const compact=space.mobile||space.modelLite
  const banks=space.banks??=[]
  for(let z=1670;z<(compact?2180:2630);z+=compact?11:7){
    const {west,east,level}=tailSection(z)
    for(const s of [-1,1]){
      const a=z*.073+s*3.7,wave=Math.sin(a)+.71*Math.cos(z*.031)
      if(wave<-.53)continue
      for(let k=0;k<(compact?2:3);k++){
        const q=a*14+k*7.1,along=z+3*Math.sin(q)
        const x=(s>0?east:west)+s*(3+6*k+3.9*Math.cos(q)+k*4.8*Math.sin(z*.12+q))
        const y=space.groundAt(x,along)
        if(y==null||y<level+.12||y>level+12||space.occupied(x,along))continue
        const n=.5+.5*Math.sin(q*2.63)
        if(!k)banks.push([x,y,along,n<.33?4:3,.68+1.4*n])
        else if(n>.45&&wave>.24)space.canopy.push([x,y,along])
        else banks.push([x,y,along,5,3.4+6.3*n+wave])
      }
    }
  }
}
