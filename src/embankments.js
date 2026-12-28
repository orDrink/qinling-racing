import {Batch,vertex,col} from './geometry.js'
import {clamp} from './track.js'

// Queue cross sections while laying out plots. Resolve their feet against the
// graded terrain once, before the mobile renderer trims the triangle index.
export function embankment(space,sections,tile=-1){
  space.slopes??=[]
  space.slopes.push({sections,tile})
}

// A common mitre at every corner keeps adjacent strips watertight.
// The opening on the front edge is reserved for a driveway or river stairs.
export function terrace(space,p,w,d,reach,front=0,opening=0,frontReach=reach,tile=-1){
  const W=w*.5,D=d*.5
  function side(a,b,c,e){
    const n=Math.ceil(Math.hypot(c-a,e-b)/1.7),row=[]
    for(let j=0;j<=n;j++){
      const u=a+(c-a)*j/n,z=b+(e-b)*j/n
      const k=1+.12*Math.sin(p.x+z*.83+u*1.1)+.11*Math.cos(p.z-u*.49+z)
      const x=u*(1+k*(u*front>0?frontReach:reach)/W)
      const v=z*(1+k*reach/D)
      row.push([vertex(p,u,-.14,z),vertex(p,x,0,v)])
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
      const phase=Math.sin(A[0]*2.731+A[2]*1.79),t=.41+phase*.09
      const B=[A[0]+dx*t,A[1]-depth*(t*.74+.07*phase),A[2]+dz*t]
      const mid=grass.clone().lerp(soil,.25).lerp(rock,.78*steep).multiplyScalar(.93+.14*phase)
      const lip=soil.clone().lerp(rock,steep).multiplyScalar(.72+.1*phase)
      if(prev){
        b.fade(prev.A,A,B,prev.B,lip,mid,prev.lip,prev.mid)
        b.fade(prev.B,B,C,prev.C,mid,grass,prev.mid,prev.grass)
      }
      if(span>1.15&&phase>(lite?.55:.24)&&depth<8){
        space.banks.push([...B,steep>.55||phase>.86?4:3])
      }
      prev={A,B,C,lip,mid,grass}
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
