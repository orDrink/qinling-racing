import {turbineHall} from './tailraceHall.js'
import {guestHouse,porchLamp,drawArt,stationPlate} from './lakeVillage.js'
import {at,offset,widthAt} from './track.js'
import {roadSteps} from './alignment.js'
import {Batch,cube,vc,col,vertex,roundedBlock} from './geometry.js'
import {distanceFade} from './transition.js'
import {masonry} from './masonry.js'
import {apronFoot} from './embankments.js'
import {tailLevel} from './tailrace.js'

// Interlock mixed woodland and low scrub on the broad banks upstream.
// Keep the low points open for sight lines to the water. Reuse the existing
// streamed forest rather than allocating a separate mesh for each grove.
export function lakeFringe(space,lite){
  const trees=space.canopy??=[],low=space.banks??=[]
  const compact=lite||space.mobile
  for(const [lo,hi] of [[1560,3690],[4120,5300]])for(let m=lo;m<hi;m+=compact?16:9){
    const p=at(m),seed=m*3.71
    const gap=Math.sin(m*.042)+.61*Math.cos(m*.076)
    if(gap< -1.24)continue
    for(let k=0;k<(compact?4:7);k++){
      const q=seed+k*11.21
      const u=-(k<2?13.4+3.7*Math.sin(q):15+6.7*Math.cos(3*q))
      const [x,,z]=vertex(p,u,0,5.7*Math.cos(q*3.48))
      const y=space.groundAt(x,z)
      if(y==null||y<p.y-1.5||y>p.y+12||space.nearLane(x,null,z)||space.occupied(x,z)||
         space.cultivated(x,z)||space.roadConflict?.({...p,x,y,z},5,5,true))continue
      if(k===0||k===1&&!compact&&gap>.18)trees.push([x,y,z])
      else if(k===3&&Math.sin(q)<-.34)low.push([x,y,z,4,1.15+.82*Math.abs(Math.cos(q))])
      else low.push([x,y,z,3,1.9+.97*Math.cos(q*1.34)])
    }
  }
}

// The service deck meets the outside of a banked curve, a metre below
// the crest. Fan the last twelve metres into the actual shoulder stations.
export function crestAccess(space,origin,b){
  const stone=col(0xb0ab9f),paving=col(0xc6c0b1),cap=col(0xe1ddcf)
  const point=(i,t)=>{
    const m=710+i*2,f=i/7
    const a=vertex(origin,64,0,-7+7*f)
    const q=offset(at(m),-widthAt(m)-.83,-.06)
    const along=(q[0]-a[0])*origin.c+(q[2]-a[2])*origin.s
    const turn=((q[0]-a[0])*origin.s-(q[2]-a[2])*origin.c)*t*t
    return vertex(origin,64+along*t,(q[1]-a[1])*t,-7+7*f+turn)
  }
  const shift=(v,h,s=0)=>[v[0]+origin.s*s,v[1]+h,v[2]-origin.c*s]
  const edge=[0]
  for(let i=0;i<7;i++){
    const m=710+i*2
    space.closedEntry(m)
    const steps=roadSteps(at(m),at(m+2),widthAt(m))
    for(let k=1;k<=steps;k++)edge.push(i+k/steps)
  }
  for(let j=0;j<5;j++){
    const t=j*.2,u=(j+1)*.2
    for(let i=1;i<edge.length;i++)
      b.quad(point(edge[i-1],t),point(edge[i],t),point(edge[i],u),point(edge[i-1],u),j%2?stone:paving)
    for(const i of [0,7]){
      const a=point(i,t),c=point(i,u),s=i?1:-1
      b.quad(a,c,shift(c,-17),shift(a,-17),stone)
      for(const [lo,hi] of [[.18,.01],[.49,.41],[1,.79]]){
        for(const sign of [-1,1]){
          const k=.1*sign
          b.quad(shift(a,lo,k),shift(c,lo,k),shift(c,hi,k),shift(a,hi,k),cap)
        }
        b.quad(shift(a,lo,-.1),shift(c,lo,-.1),shift(c,lo,.1),shift(a,lo,.1),cap)
      }
      const [x,y,z]=shift(c,0,.04*s)
      cube(b,{...origin,x,y,z},0,-.08,.21,1.09,.26,cap)
    }
  }
  // Retain the service-only restriction without a guardrail across the junction.
  const red=col(0xb23c26)
  for(const side of [-1,1])cube(b,origin,64.12,0,.38,1.17,.38,red,-3.5+side*2.89)
  for(let i=0;i<12;i++)cube(b,origin,64.12,.81,.12,.14,.48,i%2?red:cap,-.86-i*.48)
}

// Tailrace district. Stations are measured from the reservoir end in both
// directions. Grade the lots before scattering the trees and buildings.
export function lakeside(scene,space,season){
  const b=new Batch(),art=new Batch(),detail=new Batch(),compact=space.mobile||space.modelLite
  const trim=col(0xd5d2c3),wood=col(0x845d43),iron=col(0x33454a),steel=col(0x516365)
  const stone=col(0x928e83),path=col(0xb7b3a8),border=col(0xa3a298),mortar=col(0x757669)
  const trees=space.canopy??=[],shrubs=space.banks??=[],sides=[],courts=[]
  // Grade the road frontage before placing the footings. Split each forecourt
  // into shallow bands of concrete, leaving its centre free for access.
  function lot(m,u,w,d,h){
    const r=at(m),[x,y,z]=offset(r,u)
    const p={...r,x,y:y+h,z,bank:0}
    space.block({...p,y:p.y-.32},w,d)
    const corner=(u,z,h)=>vertex(p,u*w/2,h,z*d/2)
    // A darker water line and a narrow cap break up the high foundations.
    const section=(a,along)=>{
      const point=(u,h)=>along?corner(u,a,h):corner(a,u,h)
      const low=Math.min(-.38,tailLevel(p.z)-p.y+.39)
      let last=.13
      for(const [y,tint] of [[-.035,border],[low,stone],[-7,col(0x656d63)]]){
        b.quad(point(-1,last),point(1,last),point(1,y),point(-1,y),tint)
        last=y
      }
    }
    for(const s of [-1,1]){section(s,false);section(s,true)}
    const n=Math.ceil(d/3)
    for(let j=0;j<n;j++){
      const k=-d/2+j*d/n,t=k+d/n
      const q=(u,v)=>vertex(p,u,.13,v)
      const across=u>0?1:-1,a=-across*w*.5
      let lo=a
      for(const [dist,tint] of [[.24,border],[3.61,j%3?path:col(0xb3afa3)],[w,stone]]){
        const hi=a+across*dist
        b.quad(q(lo,k),q(lo,t),q(hi,t),q(hi,k),tint)
        lo=hi
      }
    }
    return p
  }
  // Sample both road edges and the graded deck. Side faces go down to the
  // actual terrain after the ground pass, including the steep hall access.
  function entry(m,s,step,w){
    const curb=k=>offset(at(m+k),s*(widthAt(m+k)+.83),-.06)
    const rows=Math.abs(step(0)[1]-curb(0)[1])>1?6:2
    const ramp=(j,t)=>{
      const a=curb(j),b=step(j),h=t+.65*t*(1-t)*(2*t-1)
      return [a[0]+t*(b[0]-a[0]),a[1]+h*(b[1]-a[1]),a[2]+t*(b[2]-a[2])]
    }
    for(let j=-w;j<w;j+=2){
      const n=roadSteps(at(m+j),at(m+j+2),widthAt(m+j))
      for(let i=0;i<n;i++){
        const a=j+2*i/n,c=j+2*(i+1)/n
        for(let k=0;k<rows;k++){
          const t=k/rows,v=(k+1)/rows
          b.quad(ramp(a,t),ramp(c,t),ramp(c,v),ramp(a,v),k===0?border:path)
        }
        sides.push([curb(a),curb(c)])
      }
      space.gates.add(m+j+(s>0))
    }
    for(const j of [-w,w])for(let k=0;k<rows;k++){
      const a=ramp(j,k/rows),c=ramp(j,(k+1)/rows)
      sides.push([a,c])
      const up=(q,h)=>[q[0],q[1]+h,q[2]]
      const outer=q=>[q[0]+at(m).s*.16*Math.sign(j),q[1],q[2]-at(m).c*.16*Math.sign(j)]
      b.quad(a,c,up(c,.12),up(a,.12),border)
      b.quad(up(a,.12),up(c,.12),up(outer(c),.12),up(outer(a),.12),trim)
      sides.push([up(outer(a),.12),up(outer(c),.12)])
    }
  }
  for(const [i,m] of [20,42,66,88].entries()){
    const p=lot(m,14,13,17,.32)
    courts.push(p)
    entry(m,1,k=>vertex(p,-6.5,.13,k*.83),4)
    guestHouse(b,detail,art,p,i,compact)
    for(const s of [-1,1]){
      for(const x of [-5.51,-4.76,-4.04])shrubs.push([...vertex(p,x,.52,s*7.38),3,.56])
      const band=s*(i%2?7.87:7.69)
      cube(b,p,-6,.13,.32,.32,3.87,stone,s*5.51)
      cube(b,p,-6,.45,.37,.078,3.97,trim,s*5.51)
      cube(detail,p,-5.96,.147,.18,.68,.18,iron,s*3.71)
      if(!compact)for(let j=0;j<4;j++)shrubs.push([...vertex(p,-5.62,.16,s*(4.26+.67*j)),3,.59+.065*(j%2)])
      // Low courtyard wall, inset pillars and a street tree in the side yard.
      cube(b,p,1.92,.13,8.6,.67,.18,border,band)
      cube(b,p,1.92,.8,8.66,.09,.25,trim,band)
      for(const x of [-2.36,1.9,6.1])cube(b,p,x,.13,.32,1.03,.32,stone,band)
      if(s===1){
        roundedBlock(b,p,-2.98,.13,band,1.39,.29,1.1,border,.15,compact)
        trees.push([...vertex(p,-2.98,.41,band),'street'])
      }
    }
    // Drainage at the lip of the driveway, set back from the carriageway.
    cube(detail,p,-6.29,.13,.2,.018,6.62,iron)
    if(!compact)for(let k=-22;k<=22;k++)cube(detail,p,-6.29,.146,.19,.012,.063,stone,k*.146)
  }
  // Both sides of the promenade use the same stations. Bending the walks
  // and the coping together avoids overlapping decks along the first bend.
  const walk=(m,u,h=0)=>offset(at(m),u,h-.37)
  for(let m=10;m<=60;m+=10){
    const p=at(m),[x,y,z]=walk(m,-11)
    const q={...p,x,y,z,bank:0}
    space.block({...q,y:y-.49},9,10)
    if(m===10||m===50)entry(m,-1,k=>walk(m+k,-6.5),2)
    const box=(x,y,z,w,h,d,c)=>cube(detail,q,x,y,w,h,d,c,z)
    const r=m%20===0?1:-1
    roundedBlock(b,q,-1.76,-.14,2.36,2.37,.47,2.22,border,.19,compact)
    roundedBlock(detail,q,-1.76,.32,2.36,2.15,.058,1.98,mortar,.16,true)
    trees.push([...vertex(q,-1.76,.35,2.36),'street'])
    for(const s of [-1,1]){
      shrubs.push([...vertex(q,-1.76+.7*s,.36,2.94),3,.62])
      box(-1,-.06,-1.78+.93*s,.64,.48,.096,steel)
      box(-.72,.32,-1.78+.93*s,.078,.62,.073,steel)
    }
    for(let i=0;i<4;i++)box(-1.27+.16*i,.405,-1.78,.125,.075,2.53,wood)
    for(let i=0;i<3;i++)box(-.77,.558+i*.143,-1.78,.075,.115,2.53,wood)
    if(!compact&&r>0){
      for(const i of [-1,1]){
        box(-1.24,-.08,-3.74+i*.196,.41,.83,.36,i<0?steel:col(0x467272))
        box(-1.24,.76,-3.74+i*.196,.44,.1,.38,iron)
      }
    }
    box(-3.69,-.16,0,.26,.57,.26,iron)
    box(-3.69,.36,0,.092,2.91,.092,iron)
    box(-3.69,3.24,0,.45,.12,.45,steel)
    porchLamp(art,q,-3.69,3.36,0,.368,.48)
    box(-3.69,3.83,0,.548,.1,.548,steel)
    for(let j=0;j<4;j++){
      const s=j%2?1:-1,t=j<2?1:-1
      box(-3.69+.185*s,3.34,t*.185,.031,.52,.031,iron)
    }
    // Alternating low beds leave the access ramps and the views across
    // the lower pool clear. Keep the long edge inside the promenade.
    if(m!==10&&m!==50){
      const z=r*.89
      roundedBlock(b,q,3.79,-.09,z,1.04,.37,5.74,border,.14,true)
      box(3.79,.28,z,.85,.028,5.57,mortar)
      for(let j=-3;j<=3;j++){
        const d=z+.73*j
        shrubs.push([...vertex(q,3.79,.31,d),3,.65+.17*Math.sin(m+j*2)])
        if(!compact){
          box(3.44,.3,d,.035,.31,.035,steel)
          box(3.44,.59,d,.115,.1,.13,j%2?col(0xc8614b):col(0xe4b257))
        }
      }
    }
  }
  for(let m=5;m<65;m+=2){
    const link=(u,y,d,h,c)=>b.quad(walk(m,u,y),walk(m+2,u,y),walk(m+2,d,h),walk(m,d,h),c)
    link(-6.5,-4,-6.5,0,stone)
    link(-6.5,0,-6.91,0,border)
    link(-6.91,0,-10.15,0,m%4===1?path:col(0xbab6ab))
    link(-10.15,0,-10.36,0,mortar)
    link(-10.36,0,-14.91,0,path)
    link(-14.91,0,-14.91,.21,border)
    link(-14.91,.21,-15.5,.21,trim)
    link(-15.5,.21,-15.5,-7,stone)
    for(const h of [.48,1.12]){
      link(-15.15,h,-15.15,h+.082,steel)
      link(-15.15,h+.082,-15.24,h+.082,iron)
    }
    const [x,y,z]=walk(m,-15.205)
    cube(b,{...at(m),x,y,z},0,.2,.19,1.04,.19,stone)
    if(!compact)for(let j=1;j<=5;j++){
      const [x,y,z]=walk(m+j/3,-15.2)
      const p={...at(m),x,y,z}
      // Square balusters are only seen side-on against the water.
      detail.quad(vertex(p,0,.48,-.023),vertex(p,0,.48,.023),
        vertex(p,0,1.18,.023),vertex(p,0,1.18,-.023),iron)
    }
  }
  for(const m of [5,65])b.quad(walk(m,-6.5),walk(m,-15.5),walk(m,-15.5,-7),walk(m,-6.5,-7),stone)

  const hall=lot(86,-24,19,31,-2.31)
  entry(86,-1,k=>vertex(hall,9.5,.13,k*.83),4)
  turbineHall(b,detail,hall,compact,season===3)
  stationPlate(art,hall)
  // A small closed silhouette for the reflection pass. Never share the
  // main camera's trimmed index, or reflect the whole village in the lake.
  space.reflectTail=water=>{
    const proxy=new Batch()
    cube(proxy,hall,0,-7,19,7.13,31,stone)
    cube(proxy,hall,-1,.13,12,8.1,24,col(0x979990))
    cube(proxy,hall,-1,8.2,12.8,1.42,25,steel)
    cube(proxy,hall,-13,-6,7.2,6.13,15.9,border)
    for(const p of courts){
      cube(proxy,p,1.4,.13,8.4,p===courts[1]?9.54:6.51,12,trim)
      cube(proxy,p,1.4,p===courts[1]?9.67:6.64,9.4,1.05,13,iron)
    }
    water.includeTail(proxy)
  }
  const finish=space.finishBanks
  space.finishBanks=ground=>{
    finish?.(ground)
    // Fit planting to the final graded surface. Keep every fan-out,
    // doorway and pedestrian crossing clear. No scene-level random state.
    const plant=(p,u,d,k,size)=>{
      const [x,,z]=vertex(p,u,0,d),h=ground(x,z)
      if(h==null||h<tailLevel(z)+.04||h>p.y+.52||space.nearLane(x,h,z))return
      shrubs.push([x,h,z,k,size])
    }
    for(const p of courts)for(const sign of [-1,1]){
      for(let j=0;j<8;j++){
        const a=Math.sin(p.x*.37+j*4.7)
        plant(p,-6.98-.38*a,sign*(4.73+j*.51),j%4===0?4:3,.51+.29*a)
      }
      for(let j=0;j<5;j++)plant(p,-5.1+j*1.59,sign*(9.29+.28*Math.cos(j)),3,.75+.34*Math.sin(j))
    }
    for(let j=0;j<42;j++){
      const a=j*.65,z=a-13.6
      if(Math.abs(z)<5.35)continue
      plant(hall,10.54+.56*Math.sin(j*1.73),z,j%4?3:4,.9+.48*Math.sin(j*2.12))
    }
    for(let j=0;j<26;j++){
      const x=j*.7-8.9
      plant(hall,x,-16.29+.32*Math.cos(j),j%3?3:4,.61+.24*Math.cos(j))
    }
    for(let j=7;j<65;j+=compact?2.4:1.4){
      const a=at(j)
      plant(a,-16.16-.4*Math.cos(j),0,j%4<1?4:3,.46+.12*Math.sin(j*1.8))
    }
    for(const [a,c] of sides)b.fade(a,c,...apronFoot(ground,a,c),stone,mortar)
    const material=distanceFade(vc(),compact?172:262,compact?244:356)
    material.userData.outdoor=true
    const group=masonry(scene,b.draw(scene,material,true),space,hall)
    group.name='Xiane tailrace park'
  }
  const fittings=detail.draw(scene,distanceFade(vc(),compact?110:179,compact?178:264),true)
  fittings.name='Xiane street fittings'
  drawArt(scene,art,space,compact)
}
