import {at,wrap,clamp} from './track.js'

// Replay and network frames carry tractor heading only. The road chord is
// the fallback for these trailers, while live driving uses the hitch solver.
export function trailerPose(hitch,p,m,dir,yaw,joint){
  const rear=at(m-dir*7.15)
  const angle=joint??clamp(wrap(yaw-Math.atan2(p.x-rear.x,rear.z-p.z)),-.99,.99)
  hitch.rotation.set(Math.atan2(p.y-rear.y,7.15)-p.grade*dir,angle,(rear.bank-p.bank)*dir,'YXZ')
}
