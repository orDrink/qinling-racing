import {Batch,vertex,col} from './geometry.js'
import {clamp} from './track.js'

// Seat the exposed edge of a driveway below the finished slope. Sample the
// middle as well as the corners: a drainage hollow can cross a long edge.
// Keep the two feet equally deep for the stone courses on sloping drives.
export function apronFoot(ground,a,b){
  const n=Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/.8)||1
  let depth=.25
  for(let i=0;i<=n;i++){
    const t=i/n,x=a[0]+t*(b[0]-a[0]),y=a[1]+t*(b[1]-a[1]),z=a[2]+t*(b[2]-a[2])
    depth=Math.max(depth,y-(ground(x,z)??y-3)+.35)
  }
  return [[b[0],b[1]-depth,b[2]],[a[0],a[1]-depth,a[2]]]
}

// Queue cross sections while laying out plots. Resolve their feet against the
// graded terrain once, before the mobile renderer trims the triangle index.
export function embankment(space,sections,tile=-1){
  space.slopes??=[]
  space.slopes.push({sections,tile})
}

// A common mitre at every corner keeps adjacent strips watertight.
// The opening on the front edge is reserved for a driveway or river stairs.
export function terrace(space,p,w,d,reach,front=0,opening=0,frontReach=reach,tile=-1){
  const W=w*.5,D=d*.5,corners={}
  function side(a,b,c,e){
    const n=Math.ceil(Math.hypot(c-a,e-b)/(space.mobile||space.lite?1.7:1.24)),row=[]
    for(let j=0;j<=n;j++){
      const u=a+(c-a)*j/n,z=b+(e-b)*j/n
      const k=1+.09*Math.sin(p.x+z*.51+u*.74)+.085*Math.cos(p.z-u*.49+z*.6)
      const x=u*(1+k*(u*front>0?frontReach:reach)/W)
      const v=z*(1+k*reach/D)
      const pair=[vertex(p,u,-.14,z),vertex(p,x,0,v)]
      row.push(pair)
      if(opening&&Math.abs(u-front*W)<.001&&Math.abs(Math.abs(z)-Math.min(opening,D))<.001)
        corners[Math.sign(z)]=pair
    }
    embankment(space,row,tile)
  }
  for(const s of [-1,1]){
    side(-W,s*D,W,s*D)
    if(s===front&&opening){
      if(opening>=D)continue
      for(const j of [-1,1])side(s*W,j*D,s*W,j*opening)
    }else side(s*W,-D,s*W,D)
  }
  return corners
}

// Reuse the same spatial index as trees and verges. No second or third
// scan of the entire terrain mesh is needed for plots and tunnel flanks.
export function sampleTerrain(groundAt,slopes){
  for(const {sections} of slopes)for(const section of sections){
    const point=section[1],tint=col(0)
    const y=groundAt(point[0],point[2],tint)
    if(y==null)continue
    point[1]=Math.min(section[0][1]-.12,y-.2)
    section[2]=tint
  }
}
export function fitSlopes(scene,space,groundAt,season,lite,ground){
  if(!space.slopes?.length)return
  sampleTerrain(groundAt,space.slopes)
  const batches=new Map(),soil=col(season===3?0xcad0ca:0x89755d),rock=col(0x756d60)
  space.banks??=[]
  for(const {sections,tile} of space.slopes){
    if(!batches.has(tile))batches.set(tile,new Batch())
    const b=batches.get(tile)
    let prev
    for(const [A,C,grass] of sections){
      if(!grass){prev=null;continue}
      const dx=C[0]-A[0],dz=C[2]-A[2],depth=A[1]-C[1]
      const span=Math.hypot(dx,dz),steep=clamp(depth/Math.max(span,.1)-.45,0,1)
      const phase=Math.sin(A[0]*.827+A[2]*.75),t=.38+phase*.05
      const B=[A[0]+dx*t,A[1]-depth*(t*.79+.028*phase),A[2]+dz*t]
      const smooth=!lite&&!space.mobile
      const D=smooth?[A[0]+dx*.78,A[1]-depth*(.85+.02*phase),A[2]+dz*.78]:null
      const mid=grass.clone().lerp(soil,.25).lerp(rock,.78*steep).multiplyScalar(.93+.14*phase)
      const lip=soil.clone().lerp(rock,steep).multiplyScalar(.72+.1*phase)
      if(prev){
        b.fade(prev.A,A,B,prev.B,lip,mid,prev.lip,prev.mid)
        if(D&&prev.D){
          const earth=mid.clone().lerp(grass,.74)
          const last=prev.mid.clone().lerp(prev.grass,.74)
          b.fade(prev.B,B,D,prev.D,mid,earth,prev.mid,last)
          b.fade(prev.D,D,C,prev.C,earth,grass,last,prev.grass)
        }else b.fade(prev.B,B,C,prev.C,mid,grass,prev.mid,prev.grass)
      }
      if(span>1.15&&phase>(lite?.55:.24)&&depth<8&&
          (tile<0||!space.occupied(B[0],B[2]))){
        space.banks.push([...B,steep>.55||phase>.86?4:3])
      }
      prev={A,B,C,D,lip,mid,grass}
    }
  }
  space.slopes=null
  // Retain the terrain's world-space texture scale on the fill. Small yards
  // disappear with their own 160 m road tile, even in the mobile profile.
  for(const b of batches.values())for(let i=0;i<b.pos.length;i+=3){
    b.uv[i/3*2]=b.pos[i]/26
    b.uv[i/3*2+1]=b.pos[i+2]/26
  }
  space.drawSlopes=(tile,group)=>{
    const b=batches.get(tile)
    if(b?.pos.length)b.draw(group,ground).name='graded slopes'
    batches.delete(tile)
  }
  space.drawSlopes(-1,scene)
}
