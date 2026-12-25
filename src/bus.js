// Station, side in the survey frame and stop name. The route through the
// taper is the same for the pavement, physical boundary and chase camera.
const stops={
  lake:[[1354,-1,'黄沙桥'],[1558,1,'黄沙桥北']],
  qin:[[3090,-1,'黑龙口'],[1580,1,'黑龙口村']],
  mang:[[2692,-1,'三道河']],
  tian:[[4850,1,'法官镇']]
}
const none=[]
export const busStops=key=>stops[key==='song'?'lake':key]||none
export const halfBay=36
export function bayWidth(m,side,key){
  for(const [station,s] of busStops(key)){
    const d=Math.abs(m-station)
    if(s!==side||d>=halfBay)continue
    const t=Math.min(1,(halfBay-d)/23)
    return 4.18*t*t*(3-2*t)
  }
  return 0
}
