// Only taper at grade separations and portals. An at-grade driveway
// crosses the cycle lane and must not change its paved width or physics.
function taper(distance,width){
  const t=Math.max(0,Math.min(1,distance/38))
  return width*t*t*(3-2*t)
}
export function cycleWidth(m,key){
  if(key==='ring'){
    // Leave the full length of the Yangtai tapers free of a cycle kerb.
    const margin=Math.min(m-39,6470-m,Math.max(4476-m,m-5052),Math.max(2390-m,m-2574))
    return taper(margin,2.55)
  }
  if(key==='lake'||key==='song')return taper(Math.min(m-70,442-m),2.35)
  return 0
}
export function cycleRoom(m,side,stage){
  return stage.course.key==='ring'&&side!==stage.dir?0:cycleWidth(m,stage.course.key)
}
