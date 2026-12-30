import * as T from 'three'
import {at,current,offset,widthAt,clamp,onPavedLink} from './track.js'
import {Batch,col,vc,vertex,cube} from './geometry.js'
import {canvasMap} from './car.js'
import {distanceFade} from './transition.js'
import {vergeFill} from './roadside.js'
import {embankment,terrace} from './embankments.js'
import {houseMaterial,finish,castSlab} from './houseMaterials.js'
import {stoneFace,lowWall,shrub,planter,provisions,sideBench} from './farmyards.js'
import {planMotorway,motorwayMouth} from './motorway.js'
import {bands,roughHeight} from './rough.js'
import {castColumn} from './spans.js'

// The cross sections are in survey coordinates in both directions.
// The timed G4015 carriageway is the westbound one at u = 0.
const white=col(0xf7f7e8),zinc=col(0xbac4c7),steel=col(0x717c83),concrete=col(0xabab9f)
const dark=col(0x374047),teal=col(0x087363),amber=col(0xffb731),black=col(0x23282e)
const bright=col(0xfff5cf).multiplyScalar(3.4),green=col(0x42f9aa).multiplyScalar(3)
const grey=col(0x656765),dirt=col(0x968066),chalk=col(0xd6d6cc)
const grass=[0x77863c,0x546536,0x897137,0xd8e3e7].map(col)
const rural=()=>current.key==='taer'||current.key==='jiang'
const spanAt=m=>current.bridge.find(([a,b])=>a<=m&&m<b)
const boreAt=m=>current.tunnel.find(([a,b])=>a<=m&&m<b)
const carriages=[0,-14]
const sides=[-1,1]
const beam=col(0x88929a)
const track=col(0xd3d7dc),edge=col(0xc2bfb9)

function pier(b,p,u,ground){
  // Seat each shaft on its own piece of the valley, not on the centre
  // sample: the two legs may stand on opposite sides of a steep bank.
  for(const k of sides){
    const x=u+k*2.68
    const [a,y,z]=offset(p,x)
    const depth=Math.max(5,y-(ground(a,z)??y-25)+2)
    if(b.skin)castColumn(b,p,x,-depth,-2.64,1.58,2.04)
    else cube(b,p,x,-depth,1.58,depth-2.42,2.04,concrete)
    cube(b,p,x,-2.64,2.24,.7,2.28,beam)
    if(depth>13)cube(b,p,x,-depth+1,2.47,1.7,2.71,beam)
  }
  cube(b,p,u,-2.91,9.95,.95,2.44,concrete)
  if(b.skin){
    cube(b,p,u,-2.03,10.04,.12,2.52,chalk)
    for(const x of [-3.92,-1.32,1.32,3.92])cube(b,p,u+x,-1.93,1.02,.27,1.67,dark)
  }else cube(b,p,u,-2.01,9.36,.4,2.21,dark)
}

// Cover the small remaining strip between the graded shoulder and the DEM.
// No fill is drawn under bridges. The soffit and edge beams are visible
// from the opposite side of the valley.
function motorwayEdge(b,p,q,x,s,ground){
  const foot=v=>{
    const f=offset(v,x+s*4.25,-1)
    f[1]=(ground(f[0],f[2])??f[1])-.33
    return f
  }
  b.fade(offset(p,x,-.023),offset(q,x,-.023),foot(q),foot(p),grey,grass[1])
}
function vault(rail,p,q,m,ribbon,bore,lite){
  const [a,b]=bore
  const portal=m===a||m+2===b
  const face=m===a?p:q,dir=m===a?1:-1
  const cuts=lite?5:8
  const wall=m%20<2?concrete:chalk
  const crown=m%12===0?steel:grey
  const radius=5.95
  // A four-metre chord is sufficient for the gradual motorway arches.
  // Keep portal and 160 m tile boundaries exact. Lights and markings
  // still use the original two-metre stations.
  const next=lite&&m%4===0&&m+4<=b?current.points[m/2+2]:q
  const skip=lite&&m%4!==0&&m!==a
  const strip=(x,u,y,t,c)=>{
    if(!lite)ribbon(rail,x,u,y,t,c)
    else if(!skip)rail.quad(offset(p,x,y),offset(p,u,t),offset(next,u,t),offset(next,x,y),c)
  }
  for(const centre of [.75,-14.75]){
    for(const s of sides){
      const x=centre+radius*s
      strip(x,x,-.51,3.48,wall)
      strip(x-s*.018,x-s*.018,1.04,1.48,teal)
      strip(x-s*.02,x-s*.02,1.53,1.6,amber)
      strip(x,x-s*.55,.35,.35,zinc)
      strip(x-s*.55,x-s*.7,.35,-.07,grey)
      const arch=(j,extra=0)=>{
        const t=j/cuts*Math.PI*.5
        return [centre+s*(radius+extra)*Math.cos(t),3.48+(4.08+extra)*Math.sin(t)]
      }
      if(!skip||portal)for(let j=0;j<cuts;j++){
        const [u,y]=arch(j),[v,z]=arch(j+1)
        strip(u,v,y,z,j===0?wall:crown)
        if(portal){
          // Each arch closes into its share of the rectangular hillside
          // retaining face. A recessed rim shades the approach at noon.
          const V=(i,w,d)=>vertex(face,...arch(i,w),d*dir)
          const C=i=>vertex(face,arch(i,.58)[0],10.16,-.25*dir)
          rail.quad(V(j,.58,-.25),V(j+1,.58,-.25),C(j+1),C(j),concrete)
          rail.quad(V(j,0,-.94),V(j+1,0,-.94),V(j+1,.58,-.94),V(j,.58,-.94),chalk)
          rail.quad(V(j,0,-.94),V(j+1,0,-.94),V(j+1,0,.05),V(j,0,.05),steel)
          rail.quad(V(j,.58,-.94),V(j+1,.58,-.94),V(j+1,.58,-.25),V(j,.58,-.25),zinc)
        }
      }
      if(portal){
        const outside=centre*s>0,colWidth=outside?.6:1.22
        const toe=(u,h)=>vertex(face,x-s*u,h,0)
        rail.quad(toe(0,-.07),toe(.7,-.07),toe(.55,.35),toe(0,.35),grey)
        cube(rail,face,x+s*colWidth/2,-2.25,colWidth,12.41,1.63,concrete)
        cube(rail,face,x+s*.275,-.3,.55,3.8,1.9,chalk)
        for(let j=0;j<7;j++)cube(rail,face,x+s*.275,.23+j*.37,.56,.33,.06,j%2?black:amber,-dir*.97)
      }
      const lx=centre+2.76*s
      if(!lite)strip(lx-.085,lx+.085,6.51,6.51,dark)
      if(m%8===0||Math.min(m-a,b-m)<50&&m%4===0){
        if(!lite)cube(rail,p,lx,6.46,.38,.13,2.48,steel)
        const V=(x,z)=>vertex(p,lx+x,6.44,z)
        rail.quad(V(-.175,-1.18),V(.175,-1.18),V(.175,1.18),V(-.175,1.18),bright)
        if(lite){
          const marker=(h,d)=>vertex(p,x-s*.59,h,d)
          rail.quad(marker(.48,-.17),marker(.6,-.17),marker(.6,.17),marker(.48,.17),green)
        }else cube(rail,p,x-s*.56,.48,.08,.12,.34,green)
      }
      if(!lite&&m%84===0){
        cube(rail,p,x-s*.1,.54,.16,1.72,.99,col(0xac402c))
        cube(rail,p,x-s*.21,1.5,.1,.43,.51,chalk)
      }
    }
    if(portal){
      cube(rail,face,centre,9.94,13.06,.31,1.42,zinc)
      cube(rail,face,centre,8.53,6.13,.86,.22,teal,-.43*dir)
      for(const k of sides)for(const j of sides){
        const v=(x,h)=>vertex(face,centre+k*1.9+j*x,h,-.61*dir)
        rail.quad(v(0,8.66),v(.42,9.06),v(.42,9.18),v(0,8.78),green)
      }
    }
  }
  if(portal){
    cube(rail,face,-7,-1.36,2.55,11.55,1.53,concrete)
    cube(rail,face,-7,9.94,2.62,.31,1.67,zinc)
  }
}

function expressway(i,p,q,ribbon,road,marks,rail,space,ground,season){
  const m=2*i,bore=boreAt(m),bridge=spanAt(m),lite=space.lite
  const kerb=(x,s,median)=>{
    const h=median?1.01:.88
    ribbon(rail,x,x+s*.18,-.24,h*.63,concrete,160,248,8)
    ribbon(rail,x+s*.18,x+s*.22,h*.63,h,zinc,248,288,8)
    ribbon(rail,x+s*.22,x+s*.45,h,h,chalk)
    if(m%12===0)cube(rail,p,x+s*.15,h-.32,.15,.17,.11,median?amber:white)
    if(!median&&!lite){
      if(i%2===0)cube(rail,p,x+s*.33,h,.093,.29,.096,steel)
      ribbon(rail,x+s*.33,x+s*.33,h+.18,h+.28,beam)
    }
  }
  for(const centre of carriages){
    const side=centre?-1:1
    if(centre)ribbon(road,centre-3.75,centre+3.75,0,0,track)
    ribbon(road,centre-3.75*side,centre-4.58*side,0,0,edge)
    const mouth=space.motorwayOpen.get(m+(side>0))
    if(mouth)motorwayMouth(mouth,m,p,q,road,marks,rail,bridge,lite,ground)
    else ribbon(road,centre+3.75*side,centre+6.12*side,0,0,edge)
    if(m%12<6)ribbon(marks,centre-.084,centre+.084,.018,.018,white)
    for(const k of sides){
      if(mouth&&k>0)continue
      const x=centre+k*side*3.64
      ribbon(marks,x-.085,x+.085,.019,.019,k>0?white:amber)
    }
    if(!mouth&&m%8===0&&!lite)cube(rail,p,centre+side*3.93,.007,.11,.024,.17,white)
    if(bore)continue
    const outer=centre+side*6.1
    kerb(centre-side*4.55,-side,true)
    if(!mouth)kerb(outer,side,false)
    if(bridge){
      const a=centre-side*5,b=outer+side*.45
      ribbon(rail,a,b,-1.68,-1.68,steel)
      ribbon(rail,a,a,-1.68,.88,beam)
      if(!mouth)ribbon(rail,b,b,-1.68,.88,beam)
      if(m===bridge[0]||m+2===bridge[1])cube(rail,p,centre+side*.82,.009,10.5,.012,.14,dark)
      if(m%38===0&&m>bridge[0]+8&&m<bridge[1]-8){
        const u=centre+.79*side,[x,y,z]=offset(p,u)
        if(space.motorwaySupport(x,y,z))pier(rail,p,u,ground)
      }
    }else if(!mouth)motorwayEdge(marks,p,q,outer,side,ground)
  }
  if(bore){vault(rail,p,q,m,ribbon,bore,lite);return}
  ribbon(rail,-9.02,-4.98,.05,.05,bridge?grey:grass[season])
  for(const x of [-9.02,-4.98])ribbon(rail,x,x,1.01,.04,steel)
  if(i%2===0)cube(rail,p,-5.02,.99,.09,.72,.42,teal)
  if(m%96===0){
    cube(rail,p,-7,-.46,.65,1.22,.62,steel)
    cube(rail,p,-7,.73,.21,8.34,.21,zinc)
    for(const k of sides){
      const V=(d,h)=>vertex(p,-7+k*d,h)
      rail.quad(V(0,8.64),V(4.8,9.11),V(4.8,9.29),V(0,8.82),zinc)
      cube(rail,p,-7+k*4.8,8.99,1.26,.21,.45,steel)
      cube(rail,p,-7+k*4.8,8.9,1.1,.11,.37,bright)
    }
  }
}

// Share vertices along and across dirt roads. The main surface and its
// gravel shoulders remain in the original draw call, including on phones.
export class TrailDeck extends Batch{
  indices=[]
  distant=[]
  boundaries=[]
  rims={}
  last=-1
  quad(...args){
    const k=this.pos.length/3
    super.quad(...args)
    this.indices.push(k,k+1,k+2,k,k+2,k+3)
    this.distant.push(k,k+1,k+2,k,k+2,k+3)
  }
  section(i,p,q,cuts,w,strip){
    const {steps,values,gravel}=strip
    let prev=this.last===i-1?this.end:null
    this.start=prev??this.pos.length/3
    this.steps=steps
    for(let j=prev==null?0:1;j<=steps;j++){
      const v=j===0?p:j===steps?q:cuts[j],base=this.pos.length/3
      for(let l=0;l<=bands;l++){
        const u=l/bands,x=w*(2*u-1),idx=j*(bands+1)+l,mm=values[idx]
        this.pos.push(v.x+v.c*x,v.y+v.bank*x+mm*.001,v.z+v.s*x)
        this.uv.push(u,(i+j/steps)/5)
        // Compacted soil and fine sediment are darker in the hollows.
        const edge=Math.max(0,Math.abs(u-.5)*8-3)
        const shade=(1+mm*(mm<0?.0058:.0054))*(1-edge*(.026+.059*Math.sin(1.7*(i+j/steps)+u*9)))
        const lip=(gravel?.[idx]??0)/255
        this.color.push(.784*shade+.445*lip,.799*shade+.387*lip,.855*shade+.301*lip)
        if(prev!=null&&l){
          const a=prev+l-1,b=base+l-1
          this.indices.push(a,a+1,b+1,a,b+1,b)
        }
      }
      // Drop intermediate cross-road samples far from the camera. Keep
      // every shoulder and tile-boundary vertex to avoid cracks at LODs.
      const end=j===steps&&i%80===79
      if(end||j===0&&i%80===0)this.boundaries.push({base,v,m:2*(i+j/steps),w})
      if(prev!=null){
        const da=j===1&&i%80===0?1:4,db=end?1:4
        for(let a=0,b=0;a<bands||b<bands;){
          if(a+da<=b+db){
            this.distant.push(prev+a,prev+a+da,base+b);a+=da
          }else{
            this.distant.push(prev+a,base+b+db,base+b);b+=db
          }
        }
      }
      prev=base
    }
    this.end=prev;this.last=i
  }
  // Continue the actual deck, including every washout sample. A flat
  // coloured ribbon here used to end the mineral texture in a straight line.
  join(a,b,c,d,s){
    if(s<0){const t=b;b=d;d=t}
    this.indices.push(a,b,c,a,c,d)
    this.distant.push(a,b,c,a,c,d)
  }
  shoulder(i,s,a,b){
    const last=this.rims[s]
    const first=last?.i===i-1?last.end:this.pos.length/3
    let outer=first,previous=this.start+(s>0?bands:0)
    for(let j=0;j<=this.steps;j++){
      if(!j&&last?.i===i-1)continue
      const t=j/this.steps,k=i+t
      const inner=j?this.end+(j-this.steps)*(bands+1)+(s>0?bands:0):previous
      const x=a[0]+(b[0]-a[0])*t,z=a[2]+(b[2]-a[2])*t
      const span=Math.hypot(x-this.pos[3*inner],z-this.pos[3*inner+2])
      const index=this.pos.length/3
      this.pos.push(x,a[1]+(b[1]-a[1])*t,z)
      this.uv.push((s>0?1:0)+s*Math.min(.253,span*.18),k/5)
      const sun=.91+.11*Math.sin(.79*k+s)+.06*Math.cos(k*3.51)
      this.color.push(.771*sun,.796*sun,.797*sun)
      if(j)this.join(previous,outer,index,inner,s)
      outer=index;previous=inner
    }
    this.rims[s]={i,first,end:outer,prev:last?.i===i-1?last.toe:undefined}
  }
  bank(i,s,a,b,left,right){
    const rim=this.rims[s]
    // Recover the sampled hillside tint after multiplying by the local
    // gravel/earth map. Keep its grain but avoid repeating tyre tracks.
    const gravel=current.key==='taer'
    const toe=(k,v,c,edge)=>{
      const index=this.pos.length/3
      this.pos.push(...v)
      // Fold the dry margin back over the bank at the outer ridge.
      // Preserving texel density here avoids long streaks on steep cuts.
      const span=Math.hypot(v[0]-this.pos[3*edge],v[1]-this.pos[3*edge+1],v[2]-this.pos[3*edge+2])
      const u=(s>0?1:0),rise=s*(this.uv[2*edge]-u)-span*.18
      this.uv.push(u+s*Math.max(-.246,rise),k/5+.058*Math.sin(k*.74+s))
      this.color.push(c.r*(gravel?3.28:2.92),c.g*(gravel?3.92:5.04),c.b*(gravel?5.48:10.3))
      return index
    }
    const first=rim.prev??toe(i,a,left,rim.first)
    rim.toe=toe(i+1,b,right,rim.end)
    this.join(rim.first,first,rim.toe,rim.end,s)
  }
  draw(group,mat){
    if(!this.pos.length)return
    this.completeUV()
    const g=new T.BufferGeometry()
    g.setIndex(this.indices)
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setAttribute('color',new T.Float32BufferAttribute(this.color,3))
    g.computeVertexNormals()
    // Both tiles use the same slope through a boundary, even after eviction.
    for(const {base,v,m,w} of this.boundaries)for(let l=0;l<=bands;l++){
      const x=w*(2*l/bands-1)
      const a=v.bank+roughHeight(current,m,x+.5)-roughHeight(current,m,x-.5)
      const b=v.grade+roughHeight(current,m+.5,x)-roughHeight(current,m-.5,x)
      const scale=1/Math.hypot(1,a,b)
      g.attributes.normal.setXYZ(base+l,(-v.c*a-v.s*b)*scale,scale,(v.c*b-v.s*a)*scale)
    }
    const mesh=new T.Mesh(g,mat)
    if(this.distant.length<this.indices.length){
      const full=this.indices.length,low=this.distant.length
      g.setIndex(this.indices.concat(this.distant))
      g.setDrawRange(0,full)
      g.computeBoundingSphere()
      const limit=(g.boundingSphere.radius+(mat.userData.compact?58:118))**2
      mesh.onBeforeRender=(gl,scene,camera)=>{
        const near=g.boundingSphere.center.distanceToSquared(camera.position)<limit
        g.setDrawRange(near?0:full,near?full:low)
      }
    }
    mesh.receiveShadow=true;group.add(mesh)
    return mesh
  }
}

function trailPost(rail,p,x,s,lite,base=-.27){
  cube(rail,p,x,base,.285,.74-base,.26,chalk)
  cube(rail,p,x,.4,.298,.19,.273,s>0?col(0xb54126):dark)
  cube(rail,p,x,.71,.302,.052,.28,concrete)
  if(!lite)cube(rail,p,x,.444,.16,.089,.288,s>0?amber:white)
}
function trailEdge(i,p,q,w,ribbon,road,marks,rail,space,ground,season){
  const gravel=current.key==='taer',next=widthAt(i*2+2),paved=onPavedLink(i*2)
  // G211 is a two-lane through road. The village concrete link remains
  // unmarked. Paint and kerbs follow the width taper into each turn.
  if(paved&&gravel){
    if(i%5<3)ribbon(marks,-.065,.065,.018,.018,amber)
    for(const s of sides)ribbon(marks,s*(w-.24),s*(w-.12),.017,.017,white)
  }
  const span=spanAt(i*2)
  if(span){
    // Preserve the curb, deck and edge beams under the closer bridge posts.
    ribbon(rail,-w-.33,w+.33,-.76,-.76,grey)
    for(const s of sides){
      const u=s*(w+.33)
      ribbon(rail,s*w,u,0,0,concrete)
      ribbon(rail,u,u,0,-.76,grey)
      ribbon(rail,s*w,u,.16,.16,chalk)
      ribbon(rail,s*w,s*w,0,.16,concrete)
      ribbon(rail,u,u,.16,0,grey)
      if((i*2-span[0])%4===0)trailPost(rail,p,u-s*.165,s,space.lite,.14)
    }
    return
  }
  for(const s of sides){
    const soil=season===3?chalk:col(gravel?0x998b78:0x957c61).multiplyScalar(.93+.09*Math.cos(i*.32+s))
    const verge=season===3?grass[season]:soil.clone().lerp(grass[season],.16+.11*Math.sin(i*.22+s))
    const yard=space.farmPads?.find(pad=>pad.s===s&&Math.abs(i*2+1-pad.m)<(pad.id===2?10:14))
    const clearance=m=>yard?Math.abs(m-yard.m)-(yard.id===2?3:8):Infinity
    const edge=(v,j)=>{
      const reach=1.28+.27*Math.sin(j*.81+s)+.24*Math.cos(j*.15+s)+.13*Math.sin(j*2.71+s)
      // The driveway starts at the surveyed deck edge. Retract the
      // loose gravel under its toe without exposing the terrain below.
      const f=clamp(clearance(j*2)/4,0,1),t=f*f*(3-2*f)
      const d=.19+(reach-.19)*t
      return offset(v,s*((j===i?w:next)+d),-d*(.089+.029*Math.sin(j*2.81+s))-.05*(1-t))
    }
    const a=edge(p,i),b=edge(q,i+1)
    if(!paved)road.shoulder(i,s,a,b)
    else marks.fade(offset(p,s*w),offset(q,s*next),b,a,soil,verge)
    if(space.gates.has(i*2+(s>0))||clearance(i*2+1)<=0)continue
    vergeFill(marks,i,s,a,b,season,ground,space,verge,paved?null:road)
    if(clearance(i*2+1)<3)continue
    if(i%6===0)trailPost(rail,p,(w+.55)*s,s,space.lite)
    if(!paved&&!space.lite&&season!==3){
      const seed=i*37.162+s*15.22
      const count=Math.floor(1.66+1.65*Math.sin(seed))
      for(let j=0;j<count;j++){
        const m=i*2+.26+.53*j+.2*Math.sin(3*seed+j),r=at(m)
        const dx=.11+.66*Math.sin(seed+j)**2,x=s*(widthAt(m)+dx)
        const size=.075+.044*Math.sin(seed*5-j)+.033*dx
        const t=m*.5-i
        const bed=-dx*(.089+.029*((1-t)*Math.sin(i*2.81+s)+t*Math.sin((i+1)*2.81+s)))
        const pt=(u,z,h)=>vertex(r,x+u*size,h+z*size*r.grade+bed,z*size)
        const lower=[pt(-1,-.91,-.024),pt(1,-.64,-.024),pt(.82,1,-.024),pt(-.91,.82,-.024)]
        const upper=[pt(-.42,-.45,.45*size),pt(.56,-.31,.4*size),pt(.46,.47,.35*size),pt(-.26,.49,.4*size)]
        marks.quad(...upper,j?soil:concrete)
        for(let k=0;k<4;k++)marks.quad(lower[k],lower[(k+1)%4],upper[(k+1)%4],upper[k],j?dirt:soil)
      }
    }
  }
}

export function varietySection(i,p,q,w,ribbon,road,marks,rail,space,ground,season){
  if(current.key==='danning')expressway(i,p,q,ribbon,road,marks,rail,space,ground,season)
  else if(rural())trailEdge(i,p,q,w,ribbon,road,marks,rail,space,ground,season)
  else return false
  return true
}

const farms={
  taer:[[128,-1,1],[194,1,2],[742,-1,0],[992,-1,2],[1536,1,3],[1960,-1,2],
    [2184,-1,0],[2768,1,2],[2860,-1,1],[3298,-1,1],[3370,1,0],[4108,1,2],
    [4612,1,1],[4940,-1,2],[5702,-1,0],[5972,1,3],[6648,1,2],[6890,1,1],
    [8730,-1,0],[8782,1,1],[8824,-1,3],[9038,1,2],[9258,-1,1],[9484,-1,2],[9812,1,0]],
  jiang:[[142,-1,0],[524,1,2],[666,1,3],[1020,-1,2],[1256,1,1],[1318,-1,2],
    [1426,1,0],[1904,-1,2],[2182,1,1],[2252,-1,3],[3290,1,0],[3334,-1,2],
    [4288,-1,2],[4614,1,1],[4876,1,2],[5056,-1,3],[5324,-1,2],[5676,1,1],
    [6108,-1,2],[6508,1,3],[6872,-1,0],[7156,-1,2],[7628,-1,2],
    [7830,1,3],[8770,1,1],[9126,-1,2],[9526,1,3],[9692,1,2],[9936,-1,0]]
}
function farmDrive(p,s,m,garden){
  return (k,t)=>{
    const a=m+k*(garden?3:8),v=at(a),e=offset(v,s*widthAt(a),.014)
    const g=vertex(p,-6.5*s,.1,k*(garden?2.4:9)),r=t*t*(3-2*t)
    return [e[0]+(g[0]-e[0])*t,e[1]+(g[1]-e[1])*r+.05*Math.sin(t*Math.PI),e[2]+(g[2]-e[2])*t]
  }
}
function plotTrail(space){
  space.farmPads=[]
  for(const [m,s,id] of farms[current.key]){
    const r=at(m),u=s*(id===2?15:17)
    const [x,,z]=offset(r,u)
    const p={...r,x,z,y:r.y+clamp(current.points[Math.round(m/2)].side*u*.38,-.82,.82),bank:0}
    // Keep the entire plot off the other arm of every tight switchback.
    let blocked=false
    for(let j=0;j<=current.length;j+=4){
      const q=current.points[j/2],dx=q.x-x,dz=q.z-z
      if(Math.abs(dx*p.c+dz*p.s)<12&&Math.abs(dx*p.s-dz*p.c)<15){blocked=true;break}
    }
    if(blocked||space.occupied(x,z))continue
    space.block({...p,y:p.y-.55},23,29)
    const garden=id===2,lane=farmDrive(p,s,m,garden)
    const corners=terrace(space,p,13,18,5.6,-s,garden?2.4:9,.8)
    for(const k of sides){
      const row=[]
      for(let j=0;j<=4;j++){
        // Both strips share the entire corner profile, not just the
        // topmost point, even when the driveway meets a steep valley.
        if(j===4){row.push(corners[k]);break}
        const v=lane(k,j/4),d=k*j*(garden?.4:1.45)
        row.push([[v[0],v[1]-.14-.34*Math.sin(j*.7854),v[2]],[v[0]+p.s*d,0,v[2]-p.c*d]])
      }
      embankment(space,row)
    }
    space.farmPads.push({p,s,id,m,lane})
    // Only the vehicle-width farm tracks resemble a public junction.
    if(!garden)for(let j=-6;j<6;j+=2)space.closedEntry(m+j+(s>0))
  }
}

function homestead(b,p,s,id,m,season,lite,lane){
  const box=(u,y,d,w,h,l,c)=>cube(b,p,s*u,y,w,h,l,c,d)
  const V=(u,y,d)=>vertex(p,s*u,y,d)
  const tile=season===3?chalk:col(id===0?0x565c61:0x5b4a40)
  const timber=col(0x664a34),clay=col(0xa47a54)
  const stone=col(0x898477),wall=[0xe1d6bc,0xd1b995,0xa88060,0xdccac0].map(col)[id]
  const garden=id===2
  // The top and the approach share UVs along the full 18 m front edge.
  const apron=(k,u)=>V(u,.1,9*k)
  for(const k of sides){
    stoneFace(b,apron(k,-6.5),apron(k,6.5),V(6.5,-11,9*k),V(-6.5,-11,9*k))
    stoneFace(b,apron(-1,6.5*k),apron(1,6.5*k),V(6.5*k,-11,9),V(6.5*k,-11,-9))
  }
  if(garden)b.quad(apron(-1,-6.5),apron(1,-6.5),apron(1,6.5),apron(-1,6.5),dirt)
  else{
    castSlab(b,apron(-1,-6.5),apron(1,-6.5),apron(1,-2),apron(-1,-2),col(0xd2cec4),0,1,.64,1)
    castSlab(b,apron(-1,-2),apron(1,-2),apron(1,6.5),apron(-1,6.5),col(0xbcb7ad),0,1,.14,1)
  }
  const tracks=garden?[-1,-.5,0,.5,1]:[-1,-.75,-.5,-.25,0,.25,.5,.75,1]
  const paving=garden?(season===3?chalk:col(0xbda789)):col(0xd2cec4)
  const across=t=>garden?.583+.173*t:.5+.5*t
  for(let i=0;i<4;i++){
    const t=i/4,r=(i+1)/4
    for(let j=1;j<tracks.length;j++){
      const a=tracks[j-1],c=tracks[j]
      castSlab(b,lane(a,t),lane(c,t),lane(c,r),lane(a,r),paving,across(a),across(c),.64*t,.64*r)
    }
    for(const k of sides){
      const toe=f=>{const a=lane(k,f);a[1]-=1.16;return a}
      stoneFace(b,lane(k,t),lane(k,r),toe(r),toe(t))
    }
  }
  for(const k of sides){
    if(garden)lowWall(b,p,-6.29*s,k*5.58,.08,.3,6.28,.51)
    else planter(b,p,-5.77*s,.1,k*7.49,1.06,2.28,season,m+3*k,lite)
    lowWall(b,p,0,k*8.84,.08,13,.31,.64)
    if(!lite)for(const x of [-6.27,-1.98,2.29,6.27]){
      box(x,.09,k*8.82,.39,.72,.4,stone)
      box(x,.8,k*8.82,.48,.08,.48,concrete)
    }
  }
  if(id===2){
    // Sown strips, small trellises and a covered water tank.
    for(let j=-3;j<=3;j++){
      box(j*1.48,.11,-1,1.16,.14,12.8,col(0x785642))
      const row=grass[season].clone().multiplyScalar(1+.35*Math.sin(j*7+p.x))
      if(lite||season===3)box(j*1.48,.25,-1,.61,.17,12.6,row)
      if(season!==3)for(let k=-6;k<=4;k+=lite?3:1)
        shrub(b,p,j*1.48+.11*Math.sin(k),.25,k,.5,.38+.14*Math.sin(k+j),j*8+k,season,true)
    }
    box(4.3,.1,6.81,2.12,1.47,2.04,zinc)
    box(4.3,1.59,6.81,2.24,.13,2.16,steel)
    for(let j=-5;j<=5;j+=2)box(j,.11,-.4,.09,1.94,.1,timber)
    box(0,2.04,-.4,10.23,.09,.11,timber)
    return
  }
  const h=id===3?6.04:3.31,ridge=h+1.53
  const casing=id===0?zinc:timber,sky=col(0x7493a0)
  const panes=(point,w,h,hand)=>{
    const r=w*.5-.045
    finish(b,id===1?8:hand>0?6:7,point(-r,.04),point(r,.04),point(r,h-.04),point(-r,h-.04))
  }
  for(const k of sides){
    const x=1.37+k*3.52,z=k*5.5
    finish(b,id===3?2:3,V(x,.1,-5.5),V(x,.1,5.5),V(x,h,5.5),V(x,h,-5.5),wall)
    finish(b,3,V(-2.15,.1,z),V(4.89,.1,z),V(4.89,h,z),V(-2.15,h,z),wall)
    stoneFace(b,V(x+.04*k,.67,-5.55),V(x+.04*k,.67,5.55),V(x+.04*k,.1,5.55),V(x+.04*k,.1,-5.55))
    stoneFace(b,V(-2.19,.67,z+.05*k),V(4.93,.67,z+.05*k),V(4.93,.1,z+.05*k),V(-2.19,.1,z+.05*k))
    box(x+.04*k,.67,0,.12,.052,11.12,concrete)
    box(1.37,.67,z+.05*k,7.18,.052,.12,concrete)
    const gable=V(1.37,ridge,5.52*k)
    b.quad(V(-2.15,h,5.52*k),V(4.89,h,5.52*k),gable,gable,clay)
    const r=1.37+4.51*k
    finish(b,1,V(r,h-.2,-6.28),V(r,h-.2,6.28),V(1.37,ridge,6.28),V(1.37,ridge,-6.28),tile)
    box(r,h-.36,0,.16,.25,12.74,timber)
    box(-3.12,.1,5*k,.21,h-.38,.23,timber)
    for(let y=1.26;y<h-1;y+=2.8){
      box(.48,y,5.52*k,1.34,1.16,.1,casing)
      box(.48,y-.06,5.61*k,1.52,.1,.24,white)
      panes((a,t)=>V(.48+a,y+t,5.592*k),1.34,1.16,k)
      if(!lite)box(.48,y+1.15,5.57*k,1.56,.095,.21,concrete)
    }
  }
  box(1.37,ridge-.05,0,.26,.22,12.9,steel)
  box(-2.18,.11,0,.12,2.42,1.51,timber)
  const lacquer=col(m%3===0?0x813b2c:0x74462f),brass=col(0xbc9053)
  for(const k of sides){
    const panel=(y,top,w,x,color)=>{
      const a=k*(.37-w),d=k*(.37+w)
      b.fade(V(x,y,a),V(x,y,d),V(x,top,d),V(x,top,a),color,color.clone().multiplyScalar(.63))
    }
    panel(.29,2.46,.35,-2.267,lacquer)
    panel(1.36,2.26,.258,-2.29,sky)
    if(!lite)panel(.42,.95,.258,-2.29,timber)
    box(-2.31,1.05,k*.122,.073,.176,.052,brass)
    box(-2.22,.23,k*.83,.23,2.35,.15,timber)
    box(-2.22,.23,k*.83,.29,.37,.23,stone)
  }
  box(-2.25,2.52,0,.34,.15,2.02,timber)
  box(-2.29,2.67,0,.45,.082,2.18,tile)
  for(const z of [-3.44,3.44])for(let y=1.14;y<h-1;y+=2.8){
    box(-2.19,y,z,.16,1.28,2.12,casing)
    box(-2.27,y-.04,z,.29,.09,2.23,white)
    panes((a,t)=>V(-2.296,y+t,z+a),2.12,1.28,Math.sign(z))
    if(!lite)box(-2.23,y+1.27,z,.27,.088,2.32,concrete)
  }
  if(id===3){
    box(-3.04,3.14,0,1.88,.22,11.8,stone)
    box(-3.92,4.06,0,.11,.11,11.78,timber)
    for(let j=-5;j<=5;j++)box(-3.92,3.32,j,.08,.81,.08,timber)
  }
  box(-3.04,.1,0,1.86,.14,4.01,stone)
  box(-3.04,.235,0,1.91,.046,4.1,concrete)
  provisions(b,p,-.53*s,.1,-6.44,m,lite)
  provisions(b,p,1.38*s,.1,-6.69,m+1,lite)
  if(!lite){
    provisions(b,p,2.35*s,.1,6.52,m+2,false)
    sideBench(b,p,-2.73*s,-3.37,s,false)
    box(-2.33,2.52,1.41,.32,.18,.21,steel)
    box(-2.38,2.43,1.41,.18,.12,.14,chalk)
  }
  if(id===0)box(2.63,h,2.65,.74,2.24,.71,stone)
}

// Simplified continuations follow the western viaduct and the eastern
// interchange. Offsets are metres in the OSM survey frame. Both ribbons
// share one spline until the ramps turn away from the sightline.
const exits=[
  [[49,-36],[89,-67],[133,-109],[190,-138],[249,-157],[435,-182],[588,-201],[680,-209],[764,-195]],
  [[-44,-40],[-76,-83],[-109,-135],[-147,-211],[-185,-290],[-229,-380],[-272,-444],[-330,-514],[-382,-569],[-444,-619],[-516,-658]]
]
function exitRoad(scene,space,dir){
  const end=at(dir>0?current.length:0),v=(x,z)=>new T.Vector3(x,0,z)
  const path=new T.CatmullRomCurve3([v(0,0),v(16*dir*end.s,-16*dir*end.c),
    ...exits[dir>0?1:0].map(([x,z])=>v(x,z))])
  const n=Math.ceil(path.getLength()/4),samples=path.getSpacedPoints(n)
  const road=new Batch(),curb=new Batch(),lines=new Batch()
  const grid=space.linkGrid??=new Map(),flanks=[[],[]]
  let p=end,last=offset(p,-7)
  for(let j=1;j<=n;j++){
    const a=samples[j],b=samples[Math.min(j+1,n)].clone().sub(samples[j-1]).normalize()
    const q={x:end.x+a.x,z:end.z+a.z,s:dir*b.x,c:-dir*b.z,bank:end.bank*Math.max(0,1-j/12),
      y:end.y+dir*end.grade*Math.min(j*4,40)-Math.max(0,j-24)*.062}
    const [x,y,z]=offset(q,-7),dx=x-last[0],dz=z-last[2]
    const seg={x:last[0],y:last[1],z:last[2],dx,dz,dy:y-last[1],r:14.8,first:j===1,inv:1/(dx*dx+dz*dz)}
    const cell=Math.floor(x/36)+Math.floor(z/36)*2048
    for(let l=-2;l<=2;l++)for(let k=-2;k<=2;k++){
      const id=cell+2048*l+k
      if(!grid.has(id))grid.set(id,[])
      grid.get(id).push(seg)
    }
    space.clear(q,-7,34,9)
    const v=(dir>0?current.length/10:0)+dir*j*.4
    const band=(b,l,r,h,t,c)=>b.quad(offset(p,l,h),offset(p,r,t),offset(q,r,t),offset(q,l,h),c,0,v-dir*.4,1,v)
    for(const u of carriages){
      const side=u?-1:1
      band(road,u-side*4.55,u+side*6.1,0,0,track)
      if(j%3!==0)band(lines,u-.08,u+.08,.02,.02,white)
      for(const s of sides){
        const edge=u+3.65*side*s,wall=u+side*(s===1?6.1:-4.55)
        band(lines,edge-.08,edge+.08,.02,.02,s>0?white:amber)
        band(curb,wall,wall+.15*side*s,-.2,.36,grey)
        band(curb,wall+.15*side*s,wall+.19*side*s,.36,.85,concrete)
        if(j%4===0){
          cube(curb,q,wall+.26*side*s,.85,.116,.27,.13,steel)
          cube(curb,q,wall+.26*side*s,1.01,.127,.085,.135,s>0?white:amber)
        }
        band(curb,wall+.19*side*s,wall+.42*side*s,.85,.85,white)
      }
      const row=flanks[+(side>0)],section=r=>[offset(r,u+6.1*side,-.04),offset(r,u+10.56*side)]
      if(!row.length)row.push(section(p))
      row.push(section(q))
    }
    band(curb,-9.45,-4.55,0,0,grass[1])
    last=[x,y,z];p=q
  }
  for(const row of flanks)embankment(space,row)
  const material=vc()
  ;(space.linkDecks??=[]).push({deck:material})
  const mesh=road.draw(scene,material)
  mesh.geometry.setAttribute('uv',new T.Float32BufferAttribute(road.uv,2))
  mesh.userData.continuationDir=dir
  for(const o of [mesh,curb.draw(scene,vc()),lines.draw(scene,vc())]){
    o.name='road continuation'
    distanceFade(o.material,480,680)
  }
}

export function varietySurvey(scene,space){
  if(current.key==='danning'){
    for(const dir of sides)exitRoad(scene,space,dir)
    planMotorway(space)
  }
  if(rural())plotTrail(space)
}

function guideBoards(scene,space){
  const atlas=canvasMap(1024,1024,c=>{
    const signs=[
      ['山阳   宁陕','SHANYANG    NINGSHAN'],['竹林关   丹凤','ZHULINGUAN    DANFENG'],
      ['隧道群','TUNNELS AHEAD'],['桥梁路段','BRIDGE SECTION']
    ]
    for(const [i,[title,english]] of signs.entries()){
      const top=i*256
      c.fillStyle='#066c54';c.fillRect(0,top,1024,256)
      c.strokeStyle='#fffce8';c.lineWidth=6;c.strokeRect(13,top+12,998,232)
      c.fillStyle='#f9f8ed';c.fillRect(67,top+55,240,139)
      c.fillStyle='#bb2639';c.fillRect(72,top+60,230,43)
      c.fillStyle='#056345';c.fillRect(72,top+104,230,86)
      c.fillStyle='#fffce8';c.textAlign='center'
      c.font='bold 30px Microsoft YaHei,sans-serif';c.fillText('国 家 高 速',187,top+93)
      c.font='bold 67px Arial';c.fillText('G4015',187,top+171)
      c.font='bold 94px Microsoft YaHei,sans-serif';c.fillText(title,616,top+121,508)
      c.font='bold 36px Arial';c.fillText(english,616,top+185,517)
      c.beginPath();c.moveTo(924,top+57);c.lineTo(968,top+121);c.lineTo(937,top+121)
      c.lineTo(937,top+184);c.lineTo(911,top+184);c.lineTo(911,top+121);c.lineTo(880,top+121);c.fill()
    }
  })
  // Frustum and distance culling operate per gantry. Share the atlas,
  // shader and backing material across the whole 17 km course.
  const finish=new T.MeshBasicMaterial({map:atlas,color:0xcdd8c9,side:T.DoubleSide})
  const frame=vc()
  for(const mat of [frame,finish])distanceFade(mat,space.lite?235:370,space.lite?315:515)
  for(const [m,kind] of [[322,0],[1214,2],[3230,0],[4482,3],[7752,0],[10048,2],[12716,2],[15064,2],[16602,0]]){
    const b=new Batch(),panels=new Batch()
    const p=at(m)
    for(const x of [-5.32,6.63]){
      cube(b,p,x,-.26,.57,1.54,.76,concrete)
      cube(b,p,x,1.24,.28,8.12,.34,zinc)
      for(let j=0;j<3;j++)cube(b,p,x,1.33+.28*j,.32,.14,.38,j%2?dark:amber)
    }
    for(const y of [6.29,9.09])cube(b,p,.65,y,12,.16,.45,zinc)
    for(let j=-4;j<=5;j++)cube(b,p,j,6.59,.076,2.29,.21,steel)
    cube(b,p,.46,6.35,10.67,2.68,.39,teal)
    for(const dir of sides){
      const slot=dir>0?kind:boreAt(m-360)?2:1
      const V=(x,y)=>vertex(p,.46+x*dir,y,-dir*.223)
      panels.quad(V(-5.29,6.36),V(5.29,6.36),V(5.29,9.02),V(-5.29,9.02),white,0,(3-slot)/4+.001,1,(4-slot)/4-.001)
    }
    b.draw(scene,frame,true).name='Danning guide boards'
    panels.draw(scene,finish).name='Danning guide boards'
  }
}
export function varietySites(scene,space,season,lamps){
  if(current.key==='danning'){
    guideBoards(scene,space)
    for(let m=0;m<current.length;m+=96){
      if(boreAt(m))continue
      for(const x of [-2.2,-11.8])lamps.push(new T.Vector3(...offset(at(m),x,8.86)))
    }
  }
  const finishMat=space.farmPads?.length&&distanceFade(houseMaterial(space),space.lite?176:285,space.lite?250:398)
  for(const {p,s,id,m,lane} of space.farmPads||[]){
    const b=new Batch()
    homestead(b,p,s,id,m,season,space.mobile||space.lite,lane)
    const mesh=b.draw(scene,finishMat,true)
    mesh.name=id===2?'Trail gardens':'Trail farmhouse'
    mesh.userData.sites=[{p,w:13,d:18}]
  }
}
