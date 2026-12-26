import {pavement,turnout} from './turnouts.js'
import {at,locate,wrap,clamp} from './track.js'

// Replay and network frames carry tractor heading only. The road chord is
// the fallback for these trailers, while live driving uses the hitch solver.
export function trailerPose(hitch,p,m,dir,yaw,joint,lateral=0){
  const rear=at(m-dir*7.15)
  const angle=joint??clamp(wrap(yaw-Math.atan2(p.x-rear.x,rear.z-p.z)),-.99,.99)
  const lot=turnout(m,10)
  if(lot&&lot.s*lateral>1){
    const x=p.x+p.c*lateral-7.15*Math.sin(yaw-angle),z=p.z+p.s*lateral+7.15*Math.cos(yaw-angle)
    const q=locate(x,z,m),surface=pavement(q,q.m,q.offset)
    const pitch=Math.atan2(p.y+p.bank*lateral-surface.y-surface.bank*q.offset,7.15)
    const rel=yaw-p.yaw
    hitch.rotation.set(pitch-p.grade*Math.cos(rel)-p.bank*Math.sin(rel),angle,
      (surface.bank-p.bank)*dir,'YXZ')
    return
  }
  hitch.rotation.set(Math.atan2(p.y-rear.y,7.15)-p.grade*dir,angle,(rear.bank-p.bank)*dir,'YXZ')
}
