import {dividedEdge,widthAt} from './track.js'
import {bayWidth} from './bus.js'
import {cycleRoom} from './cycleways.js'

// Survey-frame limits for the body of the car, before subtracting its
// projected half width. Lot entrances have their own collision shapes.
export const reverseLimit=4

// The last 24 m of survey samples at the reservoir are NOT a through road.
// Stop the camera car inside the S307 carriageway, allowing the nose of a
// long vehicle to overhang the hardened shoulder. Keep the actual finish
// tick (and the network/ghost position) unchanged.
export function finishRun(car){
  const {stage,model,m}=car,{course,dir,to}=stage
  const run=Math.min(11,car.speed*.71)
  if(course.key!=='xiane'||dir<0||to!==course.length-24)return run
  const radius=Math.hypot(model.size[0],model.size[1])*.5
  return Math.min(run,Math.max(0,Math.min(3.05,6.1-radius)-(m-to)))
}

export function roadLimit(stage,m,side){
  const {course}=stage
  const edge=dividedEdge(course,side)
  if(edge!=null)return edge
  if(course.key==='ring'){
    if(m>4496&&m<5032)return 3.71
    if(side*stage.dir<0)return 3.86
  }
  return widthAt(m,course)+cycleRoom(m,side,stage)+Math.max(.4,bayWidth(m,side,course.key))
}
