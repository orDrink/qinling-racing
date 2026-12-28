// Extra paved width outside the motor lane. Taper before portals, the
// Huangsha bridge and side-road openings. Metres are scene estimates.
const mouths=[88,2845,2966,3903]
function taper(distance,width){
  const t=Math.max(0,Math.min(1,distance/38))
  return width*t*t*(3-2*t)
}
export function cycleWidth(m,key){
  if(key==='ring'){
    // Leave the full length of the Yangtai tapers free of a cycle kerb.
    let margin=Math.min(m-39,6948-m,Math.max(4476-m,m-5052),Math.max(2390-m,m-2574))
    for(const station of mouths)margin=Math.min(margin,Math.abs(m-station)-17)
    return taper(margin,2.55)
  }
  if(key==='lake'||key==='song')return taper(Math.min(m-70,442-m,Math.abs(m-207)-10),2.35)
  return 0
}
export function cycleRoom(m,side,stage){
  return stage.course.key==='ring'&&side!==stage.dir?0:cycleWidth(m,stage.course.key)
}
