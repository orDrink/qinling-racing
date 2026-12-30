// Approximate footprints flanking the two interchanges. Coordinates use
// the ring road's local frame (east, south, width, depth, yaw, floors).
// Use the same footprints when looking up from the old G242 alignment.
const yangtai=[
  // The three wings along the west frontage, then yards either side of G242.
  [-1079,-991,45,14,0.18,4,2],
  [-1091,-959,13,39,0.18,4,2],
  [-1062,-954,12,34,0.18,4,2],
  [-1071,-1027,49,11,0.17,2],
  [-1086,-1056,45,14,0.16,2],
  [-1047,-1071,25,20,0.19,2],
  [-1015,-964,16,25,0.16,2],
  [-1008,-1002,21,15,0.16,3],
  [-1018,-1027,14,27,0.15,3],
  [-1003,-811,33,16,0.19,8],
  [-1012,-778,35,15,0.12,8],
  [-1018,-732,44,17,0.06,9],
  [-1009,-694,36,16,0.1,7],
  [-1077,-788,16,32,0.08,2],
  [-981,-729,13,30,0.09,4],
  // Workshops following the curve north of the bridge.
  [-947,-1382,14,28,0.77,2],
  [-975,-1358,18,23,0.63,3],
  [-998,-1327,19,32,0.56,3],
  [-1029,-1297,29,20,0.55,2],
  [-1047,-1276,30,21,0.41,3],
  [-1048,-1239,41,16,0.33,3],
  [-1067,-1213,48,19,0.29,3],
  [-1071,-1181,41,20,0.19,2],
  [-1071,-1142,46,18,0.15,2],
  [-1070,-1109,45,18,0.12,3],
  [-994,-1204,15,24,-0.15,2],
  [-977,-1170,14,33,-0.17,3],
  [-978,-1128,16,31,-0.15,3],
  [-1007,-1151,13,19,0.11,3]
]
const east=[
  // The oblique rows at Luhedong and the roofs facing the southwest exit.
  [3019,1271,32,14,0.47,3],
  [3076,1303,50,14,0.56,3],
  [2999,1301,17,22,0.44,3],
  [3038,1336,17,43,0.74,3],
  [3062,1354,16,49,0.79,3],
  [3084,1368,13,43,0.78,3],
  [3103,1383,13,47,0.78,3],
  [3031,1408,16,29,0.81,3],
  [3058,1434,17,17,0.79,4],
  [2928,1506,53,15,0.62,3],
  [2912,1530,43,14,0.6,3],
  [2895,1552,45,13,0.55,2],
  [2877,1574,33,13,0.51,4],
  [2942,1570,31,17,0.6,3],
  [2981,1537,17,28,0.68,2],
  [2738,1427,16,33,-0.21,3],
  [2760,1403,11,26,-0.21,3],
  [2679,1370,29,21,0.32,2],
  [2667,1415,18,34,0.29,3],
  [2628,1426,34,15,0.29,2],
  [2603,1449,38,16,0.31,3],
  [2701,1488,35,18,-0.45,3],
  [3065,1705,27,15,0.42,3],
  [3033,1684,26,15,0.51,3]
]

export function junctionBlocks(space,ring,points,overlaps,lots){
  function add(rows,first,last,group){
    for(const [i,[east,south,w,d,yaw,levels,roof=0]] of rows.entries()){
      const x=east-(ring?0:185),z=south+(ring?0:3771)
      const p={x,z,y:0,s:Math.sin(yaw),c:Math.cos(yaw),bank:0}
      const lot={p,w,d,levels,roof,id:i,district:group}
      if(space.roadConflict?.(p,w+5,d+5)||lots.some(q=>overlaps(lot,q)))continue
      const pads=space.urban.get(Math.floor(x/32)+2048*Math.floor(z/32))
      if(pads?.some(a=>overlaps(lot,{p:a,w:2*a.w,d:2*a.d})))continue
      // Test against the whole road corridor including the other deck.
      let best=Infinity,m
      for(let j=first;j<=last;j+=4){
        const a=points[j],r=(a.x-x)**2+(a.z-z)**2
        if(r<best){best=r;m=j*2}
      }
      if(best<(Math.hypot(w,d)/2+(ring?19:13))**2)continue
      p.y=points[m/2].y
      space.clear(p,0,w+3,d+3)
      lot.m=m
      lots.push(lot)
    }
  }
  add(yangtai,ring?900:270,ring?1350:820,ring?2300:970)
  if(ring)add(east,3040,Math.min(points.length-1,3480),6830)
}
