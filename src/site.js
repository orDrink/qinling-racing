import {cycleWidth} from './cycleways.js'
import {bayWidth} from './bus.js'
import {continuation} from './continuations.js'
import {isCulvert} from './roadside.js'
import {riverMaterial} from './water.js'
import {valleyGrade} from './creek.js'
import {Batch,vc,col,cube,vertex} from './geometry.js'
import {current,onHuangsha,points,offset,widthAt,clamp,mix,at,length} from './track.js'

// Level the immediate corridor and terrace occupied plots. The same elevation
// query is used for terrain vertices and vegetation roots.
export function grading(space,driving){
  const grid=new Map(),ring=current.key==='ring',lake=onHuangsha()
  const divided=current.motorway||current.urban
  const ridge=current.key==='wen',wide=ridge||current.key==='mang'
  const margin=current.key==='xiane'?8:6
  const key=(x,z)=>Math.floor(x/32)+Math.floor(z/32)*2048
  for(let i=0;i<points.length;i+=3){
    if(current.circuit&&i*2>current.tunnel[0][0]+18&&i*2<current.tunnel[0][1]-18)continue
    const p=points[i],k=key(p.x,p.z)
    for(let j=-1;j<=1;j++)for(let l=-1;l<=1;l++){
      const t=k+j*2048+l
      if(!grid.has(t))grid.set(t,[])
      grid.get(t).push(i)
    }
  }
  // The bank and retaining-slope scatters are in world coordinates. Check
  // their feet against the finished road, including the far side of a loop.
  space.nearLane=(x,y,z)=>{
    const list=grid.get(key(x,z))
    if(list)for(const i of list){
      const p=points[i],dx=x-p.x,dz=z-p.z
      if(y!=null&&Math.abs(p.y-y)>2.5||Math.abs(dx*p.s-dz*p.c)>3.8)continue
      const u=dx*p.c+dz*p.s+(ring?4.265*driving:0)
      if(divided&&Math.abs(u+7)<(current.urban?18:15.5))return true
      if(Math.abs(u)<(ring?11.45:widthAt(i*2)+cycleWidth(i*2,current.key)+.9))return true
    }
    return false
  }
  // Room for a crown, measured from the finished outer edge rather than
  // the road centreline. Include both limbs of switchbacks and any bus
  // bay. A tree high on a cut or deep under a viaduct can keep its spread.
  space.crownRoom=(x,y,z,h)=>{
    const list=grid.get(key(x,z))
    if(!list)return Infinity
    let room=Infinity
    for(const i of list){
      const p=points[i],dx=x-p.x,dz=z-p.z,along=dx*p.s-dz*p.c
      if(Math.abs(along)>4.5)continue
      const offset=dx*p.c+dz*p.s
      const level=p.y+p.grade*along+p.bank*offset
      if(y>level+3.8||y+1.23*h<level-.65)continue
      const m=i*2+along,side=Math.sign(offset)
      const edge=divided?Math.abs(offset+7)-(current.urban?18:15.5):
        ring?Math.abs(offset+4.265*driving)-8.53-cycleWidth(m,current.key):
        Math.abs(offset)-widthAt(m)-cycleWidth(m,current.key)
      room=Math.min(room,edge-.68-bayWidth(m,side,current.key))
    }
    return room
  }
  return (x,z,h)=>{
    if(current.key==='arrow'&&x>3292&&x<3338&&z>1758&&z<1815){
      const blend=clamp(Math.min(x-3292,3338-x,z-1758,1815-z)/7,0,1)
      h=mix(h,173.06+(z-1778)*.019,blend)
    }
    if(ring){
      const river=riverDistance(x,z)
      if(river<68)h=mix(Math.min(h,-82),h,clamp((river-39)/27,0,1))
    }
    const list=grid.get(key(x,z))
    let dist=1e6,index
    if(list)for(const i of list){
      const p=points[i],d=(p.x-x)**2+(p.z-z)**2
      if(d<dist){dist=d;index=i}
    }
    if(index!=null){
      const p=points[index],dx=x-p.x,dz=z-p.z,along=p.s*dx-p.c*dz
      const u=p.c*dx+p.s*dz,m=index*2+along,y=p.y+p.grade*along+p.bank*u
      // The final road tangent used to cut a trench through the summit
      // for another 55 m beyond the plaza. This is a footpath, not a road.
      if(current.key==='xiong'&&m>length+2)return h
      const edge=widthAt(m)+cycleWidth(m,current.key)+bayWidth(m,Math.sign(u),current.key)
      if(current.key==='xiane'&&m>560&&m<7060&&dist<42*42&&h>y-.3){
        // The coarse shore DEM can rise eight metres over the first four
        // metres behind the wall. Cut back the toe, feathering the bench
        // into the natural hillside. Never lift the downhill water's edge.
        const t=clamp(Math.max((Math.sqrt(dist)-14)/28,(660-m)/100,(m-7000)/60),0,1)
        const toe=y-.31+.82*Math.max(0,Math.abs(u)-edge-3.5)
        h=mix(Math.min(h,toe),h,t*t*(3-2*t))
      }
      if(wide&&h>y-.4&&Math.abs(u)>edge&&dist<31*31){
        // Leave the stream bed alone. Grade the high bank back in three
        // dimensions, with a shallow toe and a smooth return to the DEM.
        const t=clamp((Math.sqrt(dist)-(ridge?17:14))/(ridge?14:17),0,1)
        const reach=Math.max(0,Math.abs(u)-edge-3.4)
        const bench=y-.41+(ridge?.61:.49)*reach*reach/(reach+2.3)
        h=mix(Math.min(h,bench),h,t*t*(3-2*t))
      }
      // Opposite legs below the Wen summit can be only 24 m apart with
      // an 18 m vertical gap. Blend the two edge elevations across the
      // cut rather than switching abruptly at the nearest-road bisector.
      if(ridge&&dist<27*27&&Math.abs(u)>edge+3.6){
        let far=28*28,other
        for(const j of list){
          if(Math.abs(j-index)<32)continue
          const q=points[j],r=(x-q.x)**2+(z-q.z)**2
          if(r<far){far=r;other=q}
        }
        if(other&&Math.abs(other.y-p.y)>3){
          const a=Math.sqrt(dist),b=Math.sqrt(far)
          const dx=x-other.x,dz=z-other.z
          const alt=other.y+other.grade*(dx*other.s-dz*other.c)+other.bank*(dx*other.c+dz*other.s)
          const bottom=y<alt?a:b,top=y<alt?b:a
          const t=clamp((bottom-edge-3.6)/Math.max(.1,top+bottom-2*edge-4.2),0,1)
          const f=clamp((28-b)/7,0,1)*clamp((Math.abs(alt-y)-3)/5,0,1)
          h=mix(h,mix(Math.min(y,alt),Math.max(y,alt),t)-.46,f*clamp((Math.abs(u)-edge-3.6)/1.5,0,1))
        }
      }
      if(divided){
        const distance=Math.abs(u+7),clear=current.urban?19:17
        const depth=current.motorway&&current.bridge.some(([a,b])=>m>=a-4&&m<=b+4)?2.4:.68
        h=mix(Math.min(h,y-depth),h,clamp((distance-clear)/6,0,1))
      }
      if(isCulvert(m)&&Math.abs(u)<11)h=Math.min(h,y-1.94)
      if(lake&&m<70&&m>0){
        const w=Math.abs(m-31)
        h=mix(Math.min(h,y-4.7),h,clamp((w-9)/13,0,1))
        if(w<19)return Math.min(h,y-.28)
      }
      const d=Math.abs(u+(ring?4.265*driving:0))
      if(Math.abs(u)>edge+.4){
        let ceiling=Infinity
        for(const pad of space.pads.get(index)||[]){
          const dx=x-pad.x,dz=z-pad.z
          const f=Math.max(Math.abs(dx*pad.c+dz*pad.s)-pad.w,Math.abs(dx*pad.s-dz*pad.c)-pad.d,0)
          if(f<4)h=mix(pad.y-.26,h,f*.25)
          // Cut a shallow apron right back to the shoulder even for long drives.
          const across=(dx*pad.c+dz*pad.s)*Math.sign(pad.access)
          const along=Math.abs(dx*pad.s-dz*pad.c)
          if(across<0&&across> -Math.abs(pad.access)&&along<pad.d+1.5){
            ceiling=Math.min(ceiling,pad.y-.64+Math.max(0,along-pad.d))
          }
          // A single coarse DEM face extends beyond the corners of a plot.
          if(f<29){
            const ramp=pad.y-.58+Math.max(0,f-margin)*.89
            ceiling=Math.min(ceiling,mix(ramp,h,clamp((f-18)/11,0,1)))
          }
        }
        h=Math.min(h,ceiling)
      }
      // Cut after grading yards. Otherwise a level uphill yard can lift a
      // terrain triangle through the asphalt between adjacent road samples.
      // The opposing decks of the Jiangjunmiao switchbacks can be just
      // 14 m apart. Preserve the bank graded between both shoulders.
      const tight=current.key==='jiang'&&m>8310&&m<8750
      if(d<(ring?13:edge+(tight?1.16:current.key==='xiane'?4.3:3.6)))h=Math.min(y-.24,h)
    }
    if(space.dam){
      const p=space.dam,dx=x-p.x,dz=z-p.z
      const u=Math.abs(dx*p.c+dz*p.s),v=Math.abs(dx*p.s-dz*p.c)
      const f=clamp(Math.min((29-u)*2.5,85-v)/8,0,1)
      h=mix(h,Math.min(h,p.y-1.1-Math.max(0,u-4)/1.15),f*f*(3-2*f))
    }
    const city=space.urban.get(key(x,z))
    if(city)for(const pad of city){
      const dx=x-pad.x,dz=z-pad.z
      const f=Math.max(Math.abs(dx*pad.c+dz*pad.s)-pad.w,Math.abs(dx*pad.s-dz*pad.c)-pad.d,0)
      if(f<7){
        const level=pad.y-.42
        const target=ring||pad.city?clamp(h,level-1.1,level):Math.min(h,level)
        h=mix(target,h,clamp((f-1.5)/5.5,0,1))
      }
    }
    for(const cut of space.ends){
      const x0=x-cut.x,z0=z-cut.z
      const a=(x0*cut.s-z0*cut.c)*cut.dir,u=x0*cut.c+z0*cut.s
      if(a>=0&&a<42&&Math.abs(u)<27){
        const radius=Math.hypot(u,a-16)
        const bench=cut.y+cut.grade*Math.min(a,10)+cut.bank*u-.46
        h=mix(bench,h,clamp((radius-13)/11,0,1))
      }
    }
    if(current.key==='arrow')return valleyGrade(x,z,h)
    return space.riverCut?space.riverCut(x,z,h):h
  }
}
export function riverDistance(x,z){
  return Math.abs(x+2256+(z+1659)*.36)
}

export function endings(scene,space,driving){
  if(current.circuit)return
  const b=new Batch(),grey=col(0x56585b),white=col(0xfff6da)
  for(const dir of [-1,1]){
    if(current.key==='xiane'&&dir>0)continue
    const p=dir===1?points[points.length-1]:points[0],hw=widthAt(dir===1?length:0)
    if(dir>0&&current.key==='xiong')continue
    if(dir>0&&current.key==='song'){
      // A summit turning court, with the reverse start inside the bollards.
      space.ends.push({...p,dir})
      space.clear(p,0,29,66)
      const pt=(x,d,h=0)=>vertex(p,x,h+p.grade*Math.min(10,d),d)
      for(let k=0;k<2;k++){
        const s=k===0?-1:1
        const profile=[[hw,0],[hw,4],[8,9],[10,14],[10,19],[8,23],[4,26],[0,27]]
        for(let j=1;j<profile.length;j++){
          const [a,d]=profile[j-1],[v,e]=profile[j]
          b.quad(pt(0,d),pt(a*s,d),pt(v*s,e),pt(0,e),grey)
          b.quad(pt(a*s,d,-7),pt(v*s,e,-7),pt(v*s,e,.48),pt(a*s,d,.48),col(0x998e7f))
          b.quad(pt(a*s,d,.48),pt(v*s,e,.48),pt((v+.26)*s,e,.48),pt((a+.26)*s,d,.48),white)
        }
      }
      for(const s of [-1,1])for(let i=0;i<4;i++){
        const u=s*(2.4+i*1.8),d=19-i
        cube(b,p,u,p.grade*10,.32,.83,.34,col(0x24363a),d)
        cube(b,p,u,p.grade*10+.74,.34,.08,.36,col(0xc4a16a),d)
      }
      continue
    }
    continuation(scene,space,dir,p,hw,driving)
  }
  if(b.pos.length)b.draw(scene,vc(),true).name='summit square'
}
export function waterways(scene){
  const lake=onHuangsha()
  if(!lake&&current.key!=='ring')return
  const b=new Batch(),walls=new Batch()
  const p=at(31)
  const V=(u,d,h)=>lake?vertex({...p,bank:0},d,h-3.21,u):[-2256-.36*d+u,-78.3+h,-1659+d]
  const size=lake?10:43
  for(let k=0;k<2;k++){
    const s=k?1:-1
    const reach=lake?95:610
    const point=(d,y,x)=>V(s*x,d,y)
    for(let i=-reach;i<reach;i+=5){
      const a=point(i,0,0),v=point(i,0,size),e=point(i+5,0,size),q=point(i+5,0,0)
      const channel=col(lake?0x3c7862:0x326952),bank=col(lake?0x709479:0x58826c)
      b.fade(a,q,e,v,channel,bank)
      const h=lake?2.95:1.38
      walls.quad(point(i,-2,size),point(i+5,-2,size),point(i+5,h,size+2),point(i,h,size+2),col(0x928d81))
      if(lake&&(i>=10||i<=-15)){
        // A stepped river walk, interrupted at both bridge abutments.
        const beam=(lo,hi,a,z,c)=>walls.quad(point(i,lo,a),point(i+5,lo,a),point(i+5,hi,z),point(i,hi,z),c)
        beam(-.2,.54,size+.5,size+.95,col(0x546566))
        beam(.54,.55,size+.95,size+1.1,col(0xadad9c))
        beam(2.72,h+.04,size+1.76,size+1.82,col(0xb9b5ab))
        beam(h+.04,h+.05,size+1.82,size+2.35,col(0xe9deca))
        const bank={...p,bank:0},rail=col(0x626c65)
        for(const y of [.55,1.07])cube(walls,bank,i+2.5,h-3.21+y,5,.086,.12,rail,s*(size+2.12))
        for(const u of [0,2.5]){
          cube(walls,bank,i+u,h-3.21,.18,1.15,.19,col(0xc7c3b5),s*(size+2.12))
          cube(walls,bank,i+u,h-2.08,.25,.09,.25,col(0xeae3cd),s*(size+2.12))
        }
        cube(walls,bank,i+2.5,h-3.21,5,.32,1.17,col(0x838674),s*(size+5.17))
        for(let t=0;t<5;t++)
          cube(walls,bank,i+t+.5,h-2.94,1,.47+.18*Math.cos(i+t),1.06,col(t%2?0x5f7836:0x526c39),s*(size+5.17))
      }
      if(!lake||Math.abs(i)>10||i===10)walls.quad(point(i,h,size+2),point(i+5,h,size+2),point(i+5,h,size+6),point(i,h,size+6),col(0xbcb6a4))
    }
  }
  b.draw(scene,riverMaterial(scene,lake)).name='river channel'
  walls.draw(scene,vc())
}
