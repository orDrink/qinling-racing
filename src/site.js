import {isCulvert} from './roadside.js'
import {levelDistrict} from './districts.js'
import * as T from 'three'
import {Batch,vc,col,cube,vertex} from './geometry.js'
import {current,onHuangsha,points,offset,widthAt,clamp,mix,at,length} from './track.js'

// Level the immediate corridor and terrace occupied plots. The same elevation
// query is used for terrain vertices and vegetation roots.
export function grading(space,driving){
  const grid=new Map(),ring=current.key==='ring',lake=onHuangsha()
  const margin=current.key==='xiane'?8:6
  const key=(x,z)=>Math.floor(x/32)+Math.floor(z/32)*2048
  for(let i=0;i<points.length;i+=3){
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
      if(Math.abs(p.y-y)>2.5||Math.abs(dx*p.s-dz*p.c)>3.8)continue
      const u=dx*p.c+dz*p.s+(ring?4.265*driving:0)
      if(Math.abs(u)<(ring?9:widthAt(i*2)+.9))return true
    }
    return false
  }
  return (x,z,h)=>{
    if(current.key==='arrow'&&x>3292&&x<3338&&z>1758&&z<1815){
      const blend=clamp(Math.min(x-3292,3338-x,z-1758,1815-z)/7,0,1)
      h=mix(h,173.06+(z-1778)*.019,blend)
    }
    if(current.key==='arrow'&&x>3351&&x<3377&&z>1760&&z<1784){
      // The outside of the southern bend meets a narrow, level village lane.
      h=Math.min(h,173.02)
    }
    if(ring){
      h=levelDistrict(space,x,z,h)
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
      const edge=widthAt(m)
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
          if(across<0&&across> -Math.abs(pad.access)&&along<7){
            ceiling=Math.min(ceiling,pad.y-.64+Math.max(0,along-5))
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
      if(d<(ring?13:edge+(current.key==='xiane'?4.3:3.6)))h=Math.min(y-.24,h)
    }
    const city=space.urban.get(key(x,z))
    if(city)for(const pad of city){
      const dx=x-pad.x,dz=z-pad.z
      const f=Math.max(Math.abs(dx*pad.c+dz*pad.s)-pad.w,Math.abs(dx*pad.s-dz*pad.c)-pad.d,0)
      if(f<7){
        const level=pad.y-.42
        const target=ring?clamp(h,level-1.1,level):Math.min(h,level)
        h=mix(target,h,clamp((f-1.5)/5.5,0,1))
      }
    }
    for(const cut of space.ends){
      const x0=x-cut.x,z0=z-cut.z
      const a=(x0*cut.s-z0*cut.c)*cut.dir,u=x0*cut.c+z0*cut.s
      if(cut.turnaround){
        if(a>=0&&a<42&&Math.abs(u)<27){
          const radius=Math.hypot(u,a-16)
          const bench=cut.y+cut.grade*Math.min(a,10)+cut.bank*u-.46
          h=mix(bench,h,clamp((radius-13)/11,0,1))
        }
        continue
      }
      if(a>=-6&&a<185&&Math.abs(u)<cut.hw+17)h=Math.min(h,cut.y+cut.bank*u+cut.grade*a*cut.dir-1.2-Math.max(0,a-8)*.065)
    }
    return h
  }
}
export function riverDistance(x,z){
  return Math.abs(x+2256+(z+1659)*.36)
}

export function endings(scene,space,driving){
  const b=new Batch(),ring=current.key==='ring'
  const grey=col(0x56585b),white=col(0xfff6da),yellow=col(0xf4b728)
  for(const dir of [-1,1]){
    const p=dir===1?points[points.length-1]:points[0],hw=widthAt(dir===1?length:0)
    const lanes=ring?[0,-8.53*driving]:[0]
    if(dir>0&&current.key==='xiong')continue
    if(dir>0&&current.key==='song'){
      // A summit turning court, with the reverse start behind the cones.
      space.ends.push({...p,dir,turnaround:true})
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
    space.clear({...p,x:p.x+p.s*dir*80,z:p.z-p.c*dir*80},0,ring?32:hw*2+9,161)
    space.ends.push({...p,hw:ring?13:hw,dir})
    const V=(x,d,h=0)=>vertex(p,x,h+p.grade*d*dir,d*dir)
    const strip=(x,u,d,t,h,c)=>b.quad(V(x,d,h),V(u,d,h),V(u,t,h),V(x,t,h),c)
    for(const centre of lanes){
      const edge=ring?4.265:hw
      strip(centre-edge,centre+edge,0,155,0,current.key==='xiong'?col(0xa6a29a):grey)
      for(const k of [-1,1]){
        const x=centre+k*edge
        if(current.key!=='xiong')strip(x-k*.32,x-k*.19,0,153,.012,white)
        b.quad(V(x,0,-14),V(x,155,-14),V(x,155,.52),V(x,0,.52),col(0x959087))
        for(let j=0;j<148;j+=6)cube(b,p,x,j*p.grade*dir,.15,.96,.17,white,j*dir)
        if(hw>5)for(let j=0;j<152;j+=10)strip(3.42*k,3.55*k,j,j+5,.02,white)
      }
      if(current.key!=='xiong')for(let j=0;j<151;j+=10)strip(centre-.065,centre+.065,j,j+6,.015,ring?white:yellow)
    }
    // A clear run-out lets the road continue naturally past either timer.
    for(const side of [-1,1])for(let j=0;j<4;j++){
      const u=side*(hw-.04),d=dir*(8+j*9)
      cube(b,p,u,p.grade*d,.22,1.04,.24,col(0x374549),d)
      cube(b,p,u,p.grade*d+.83,.24,.13,.26,col(0xf2ca73),d)
    }
  }
  b.draw(scene,vc(),true)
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
      b.quad(a,v,e,q,col(0x347b80).multiplyScalar(.87+.1*Math.sin(i)))
      const h=lake?2.95:1.38
      walls.quad(point(i,-2,size),point(i+5,-2,size),point(i+5,h,size+2),point(i,h,size+2),col(0x928d81))
      if(!lake||Math.abs(i)>10)walls.quad(point(i,h,size+2),point(i+5,h,size+2),point(i+5,h,size+6),point(i,h,size+6),col(0xbcb6a4))
    }
  }
  b.draw(scene,new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:32,specular:0x476371}))
  walls.draw(scene,vc())
}
