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
  const deep=col(0x23685d),shallow=col(0x72937a)
  const lite=space.mobile||space.modelLite
  const row=z=>{
    const x=creekX(z),h=bedLevel(z)
    const line=[-1,-.49,.49,1].map(f=>[x+f*width(z,Math.sign(f)),h,z,f])
    const banks=[-1,1].map(s=>{
      const r=width(z,s),shelf=3.17+.22*Math.sin(z*.41+s)+.15*Math.cos(z*.73+s)
      const outer=x+s*(7.28+.42*Math.sin(z*.18+s))
      const bankTop=Math.min(laneLevel(z)-.24,h+1.88+.28*Math.sin(z*.17+s))
      const profile=(u,y)=>[x+s*u,y,z]
      const atBridge=ease(cover(z)/4)
      return [profile(r-.23,h-.087),profile(r+.24,h+.132),
        profile(shelf,h+.39+.089*Math.sin(z*.62+s)),
        profile(4.4+.24*Math.cos(z*.23+s),mix(h+.67,bankTop-.61,atBridge)),
        profile(5.41+.25*Math.sin(z*.31),mix(h+.88,bankTop,atBridge)),
        [outer,Math.min(bankTop+.49,(ground(outer,z)??bankTop)-.24),z]]
    })
    return {line,banks}
  }
  const tints=[wet,wet,gravel,stone,grass,grass]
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
      if(f>-.31){
        const t=.31+.28*Math.sin(12.85*z+k)
        const [x,y]=b[1].map((v,j)=>mix(v,b[2][j],t))
        space.banks.push([x,y-.019,z,4,.65+.58*Math.abs(Math.sin(z*51.3))])
        if(!lite&&f>.47)for(let m=0;m<5;m++){
          const hand=k?1:-1,u=hand*(m-2)*.075,w=.26+.15*Math.cos(z+m)
          const p=[x+u,y-.15,z+m*.053]
          const tip=[x+u*1.67,y+w,z+m*.05+.12]
          bank.quad(p,[p[0]+.044,p[1],p[2]],tip,[tip[0]-.012,tip[1],tip[2]],grass)
        }
      }
      if(f<-.29&&z%(lite?4:2)===0)space.banks.push([...b[3],3,.61+.68*Math.abs(f)])
    }
    prev=cur
  }
  surface.surface(scene,true)
  bank.draw(scene,bankMaterial(scene)).name='riverbank'
}
