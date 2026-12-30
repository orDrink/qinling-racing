import {Batch,col} from './geometry.js'
import {River,bankMaterial} from './water.js'
import {mix,clamp} from './track.js'

// The DEM, stream and road crossings all use this local frame. The water
// drops northward under G344. Keep the road-facing terrace below the lane.
export const laneLevel=z=>173.48+(z-1778)*.019
export const bedLevel=z=>171.03+(z-1773)*.016
export const creekX=z=>3345+2*Math.sin((z-1773)*.056)
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
const cover=z=>Math.min(Math.abs(z-1773)-5.4,Math.abs(z-1805.5)-2.6)
const span=z=>ease((z-1566)/14)*ease((1890-z)/14)
function width(z,s){
  const r=2.06+.33*Math.sin(z*.19+s)+.22*Math.sin(z*.47+s*2)+.19*Math.cos(z*.086)
  return mix(1.98,r,ease(cover(z)/6))*span(z)
}
export function valleyGrade(x,z,y){
  if(x<3290||x>3404||z<1560||z>1896)return y
  // Road cut takes precedence where the two sides of the bend meet.
  const terrace=Math.min(x-3293,3397-x,z-1773,1882-z)
  if(terrace>0)y=mix(y,laneLevel(z)-.157,ease(terrace/6))
  if(z>1760&&z<1780&&x>3356&&x<3372)y=Math.min(y,laneLevel(z)-.25)
  const r=Math.abs(x-creekX(z))
  if(r<7.9){
    const cut=bedLevel(z)-.49+Math.max(0,r-3.8)*.56
    y=mix(y,Math.min(y,cut),span(z)*ease((7.9-r)/2.5))
  }
  return y
}

// Finish after grading. The last skirt is embedded in the actual terrain
// triangles, including the high bank on the outside of each bend.
export function villageCreek(scene,space,season){
  const surface=new River(),bank=new Batch(),ground=space.groundAt
  space.fitVillage(ground)
  space.fitVillage=null
  const stone=col(0x918579),gravel=col(0xa8997c),wet=col(0x5e6056)
  const grass=col([0x728143,0x536936,0x917f48,0xdce1df][season])
  const deep=col(0x427969),shallow=col(0x95b194)
  const lite=space.mobile||space.modelLite
  const row=z=>{
    const x=creekX(z),h=bedLevel(z)
    const line=[-1,-.49,.49,1].map(f=>[x+f*width(z,Math.sign(f)),h,z,f])
    const banks=[-1,1].map(s=>{
      const r=width(z,s),shelf=3.17+.22*Math.sin(z*.41+s)+.15*Math.cos(z*.73+s)
      const outer=x+s*(7.28+.42*Math.sin(z*.18+s))
      const land=ground(outer,z)??laneLevel(z)
      const bankTop=Math.max(h+.46,Math.min(land-.11,laneLevel(z)-.39,h+1.15+.15*Math.sin(z*.17+s)))
      const profile=(u,y)=>[x+s*u,y,z]
      const atBridge=ease(cover(z)/4)
      return [profile(r-.23,h-.087),profile(r+.24,h+.132),
        profile(shelf,h+.39+.089*Math.sin(z*.62+s)),
        profile(4.4+.24*Math.cos(z*.23+s),mix(h+.54,bankTop-.22,atBridge)),
        profile(5.41+.25*Math.sin(z*.31),mix(h+.68,bankTop,atBridge)),
        [outer,land-.16,z]]
    })
    return {line,banks}
  }
  const tints=[wet,wet,gravel,stone,grass,grass]
  const trees=space.canopy??=[],lastStem=[0,0]
  let prev=row(1566)
  const step=lite?2:1
  for(let z=1566+step;z<=1890;z+=step){
    const cur=row(z)
    surface.segment(prev.line,cur.line,deep,shallow,1890-z+step,1890-z)
    for(let k=0;k<2;k++){
      const a=prev.banks[k],b=cur.banks[k]
      for(let i=0;i<5;i++)bank.fade(a[i],b[i],b[i+1],a[i+1],tints[i],tints[i+1])
      if(cover(z)<1.4||z<1580||z>1875)continue
      // Place stones and reeds in loose clusters on the interpolated
      // gravel bench. Vary both burial and size along each bank.
      const f=Math.sin(z*.17+k*2)+.71*Math.cos(z*.413-k)
      const scatter=Math.sin(z*127.36+k*87.5)
      // The village reservation extends across this dry inner lip. Use
      // the actual bank vertices where the terrain beneath is submerged.
      if(z<1762&&z>1580&&scatter>(lite?.58:.47)&&f>-.92){
        const [x,y]=b[4]
        const side=k?1:-1
        const last=lastStem[k]
        if(z-last>(lite?7:4.5)&&!space.nearLane(x+side*2.1,null,z)){
          trees.push([x,Math.max(y,ground(x,z)??y),z])
          lastStem[k]=z
        }
      }
      if(f>-.74&&scatter<.73){
        const t=.45+.39*Math.sin(37.85*z+k)
        const [x,y]=b[1].map((v,j)=>mix(v,b[2][j],t))
        space.banks.push([x,y-.019,z,4,.65+.58*Math.abs(Math.sin(z*51.3))])
        if(!lite&&f>.47)for(let m=0;m<5;m++){
          const hand=k?1:-1,u=hand*(m-2)*.075,w=.26+.15*Math.cos(z+m)
          const p=[x+u,y-.15,z+m*.053]
          const tip=[x+u*1.67,y+w,z+m*.05+.12]
          bank.quad(p,[p[0]+.044,p[1],p[2]],tip,[tip[0]-.012,tip[1],tip[2]],grass)
        }
      }
      if(f<.33&&scatter>(lite?.64:.05)){
        const t=.5+.48*Math.cos(z*14.17+k)
        const pt=b[3].map((v,j)=>mix(v,b[4][j],t))
        space.banks.push([...pt,3,.66+.69*Math.abs(f)+.3*scatter])
      }
      if(!lite&&f>.44&&scatter<-.23)space.banks.push([...b[4],5,.69+.56*f],[...b[2],4,.54-.3*scatter])
    }
    prev=cur
  }
  surface.surface(scene,true)
  bank.draw(scene,bankMaterial(scene)).name='riverbank'
  // The channel clearance includes the channel itself, so sample the dry
  // terrace separately. Stop before the village crossing and leave gaps
  // on alternate banks instead of planting two parallel rows.
  for(const side of [-1,1])for(let j=0;j<(lite?26:40);j++){
    const n=j*21.94+side*5.1
    const z=1578+j*(lite?6.8:4.45)+1.73*Math.cos(n)
    const patch=Math.sin(z*.104+side*2.26)+.6*Math.cos(.172*z)
    if(patch<-.88)continue
    for(let k=0;k<(!lite&&patch>.27?2:1);k++){
      const d=z+k*2.64,x=creekX(d)+side*(10.45+2.61*Math.sin(n)+5.68*k)
      const y=ground(x,d)
      if(y==null||y<bedLevel(d)+.14||space.occupied(x,d)||space.nearLane(x,null,d)||
          space.roadConflict?.({x,y,z:d,c:1,s:0},5,5,true))continue
      trees.push([x,y,d])
      if(!lite){
        const X=x-side*1.58,h=ground(X,d)
        if(h!=null&&h>bedLevel(d)+.23&&!space.nearLane(X,h,d))space.banks.push([X,h,d,3,1.1+.56*Math.cos(n)])
      }
    }
  }
  // Plant the two unoccupied terraces immediately downstream of the bridge.
  // Keep the bridge sight triangle and garage access unobstructed.
  for(const [s,z,r] of [[-1,1757,8.4],[1,1758,9.3],[1,1749,14],[-1,1746,12]]){
    const x=creekX(z)+s*r,y=ground(x,z)
    if(y!=null&&y>bedLevel(z)+.23&&!space.nearLane(x+s*2.3,null,z)&&
       !space.roadConflict?.({x,y,z,c:1,s:0},4,4,true))trees.push([x,y,z])
  }
}
