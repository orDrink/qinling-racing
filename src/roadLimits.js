import {dividedEdge,widthAt} from './track.js'
import {bayWidth} from './bus.js'
import {cycleRoom} from './cycleways.js'

// Survey-frame limits for the body of the car, before subtracting its
// projected half width. Lot entrances have their own collision shapes.
export const reverseLimit=4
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
