import {tangents} from './alignment.js'

// Local S307 survey frame, in metres. The G242/G344 centreline follows
// OSM ways 1093721182/83/81/78/77, travelling north portal to south.
// The deck levels and two turning fillets are design estimates. Never
// sample the mountain-top DEM as the elevation of the underground road.
export const confluence=10440
export const registration=[.014*92484,.003*110921]
export function alignShore(lake,shore){
  const last=shore.n-13,a=shore.points[last],b=lake.points[confluence/2]
  const dx=b.x+registration[0]-a.x,dz=b.z+registration[1]-a.z,dy=b.y-a.y
  for(let i=last-155;i<shore.n;i++){
    const p=shore.points[i],t=Math.min(1,(i-last+155)/155),f=t*t*(3-2*t)
    p.x+=dx*f;p.z+=dz*f;p.y+=dy*f
    p.grade+=dy*6*t*(1-t)/310
    p.bank*=1-f
  }
  // Flatten the skewed crossing to a single, shared landing. Ease the
  // residual grade back into each arm outside the pedestrian crossing.
  for(const [road,index] of [[shore,last],[lake,confluence/2]]){
    for(let i=index-13;i<=Math.min(road.points.length-1,index+13);i++){
      const p=road.points[i],t=Math.max(0,(Math.abs(i-index)-4)/9),f=t*t*(3-2*t)
      p.y=b.y+(p.y-b.y)*f
      p.bank*=f
      p.grade*=f
    }
  }
}

// Round off the two acute forks instead of requiring a pivot on the spot.
// Use the original samples everywhere else on the pass, including its bank.
export function makePass(lake){
  const start=2472,leave=10260,rejoin=1920
  const src=lake.points,anchors=[],raw=[]
  const append=(x,z,y)=>anchors.push({x,z,y:y-800})
  const tap=m=>anchors.push(src[m/2])
  for(let m=leave-26;m<=leave;m+=2)tap(m)
  for(let m=leave+2;m<=10316;m+=2)tap(m)
  for(let j=0;j<=12;j++){
    const a=(-57-j*14.3)*Math.PI/180
    append(594+20*Math.cos(a),-1735+20*Math.sin(a),775.7+.018*j)
  }
  append(593,-1700,776);append(625,-1666,776.7);append(657,-1625,777.5)
  append(701,-1546,778.8);append(714,-1513,779.4)
  const north=anchors.length
  append(723,-1471,780);append(721,-1411,780.31);append(703,-1331,780.72)
  append(656,-1173,781.49);append(-54,1091,792.59);append(-101,1224,793.24)
  const south=anchors.length
  append(-152,1344,793.8);append(-188,1423,793.4);append(-251,1522,791)
  append(-287,1575,789.3);append(-329,1629,787.5);append(-401,1708,784.6)
  append(-480,1799,781.8);append(-565,1898,778.1);append(-609,1950,776.2)
  append(-671,2005,773.8);append(-716,2034,772.2);append(-789,2074,769.7)
  append(-837,2100,767);append(-846,2084,766.6)
  for(let m=rejoin;m<=rejoin+26;m+=2)tap(m)
  // Corner cutting keeps the control polygon convex at the two hairpins.
  let knots=anchors
  for(let k=0;k<5;k++){
    const next=[]
    for(let j=1;j<knots.length;j++){
      const a=knots[j-1],b=knots[j]
      for(const t of [.25,.75])next.push({x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z),y:a.y+t*(b.y-a.y)})
    }
    knots=next
  }
  const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
  function nearest(rows,p){
    let k=0
    for(let j=1;j<rows.length;j++)if(dist(rows[j],p)<dist(rows[k],p))k=j
    return k
  }
  // Keep cuts well clear of the smoothed portions of the control polygon.
  const a=src[(leave-18)/2],b=src[(rejoin+18)/2]
  const spine=[a,...knots.slice(nearest(knots,a)+1,nearest(knots,b)),b]
  let total=0
  const length=spine.map((p,i)=>i?total+=dist(p,spine[i-1]):0)
  let n=Math.round(total/2)
  for(let j=0,i=1;j<=n;j++){
    const m=total*j/n
    while(i<spine.length-1&&length[i]<m)i++
    const f=(m-length[i-1])/(length[i]-length[i-1]),p=spine[i-1],q=spine[i]
    raw.push({x:p.x+f*(q.x-p.x),z:p.z+f*(q.z-p.z),y:p.y+f*(q.y-p.y),side:0,
      bank:a.bank*Math.max(0,1-j/22)+b.bank*Math.max(0,1-(n-j)/22)})
  }
  // Ease each turning arc over roughly 20 metres, then restore uniform
  // arclength. The tunnel survey itself is unchanged.
  for(const i of [nearest(raw,anchors[south+13])]){
    const rows=raw.slice(i-36,i+37)
    for(let j=1;j<rows.length-1;j++){
      const f=Math.min(1,Math.min(j,rows.length-1-j)/15)
      const a=raw[i-36+j]={...rows[j]}
      for(const k of ['x','z','y']){
        let v=0,w=0
        for(let l=0;l<rows.length;l++){
          const g=Math.exp(-((j-l)**2)/180)
          v+=rows[l][k]*g;w+=g
        }
        a[k]+=f*f*(3-2*f)*(v/w-a[k])
      }
    }
  }
  const dense=raw.splice(0)
  total=0
  const chain=dense.map((p,i)=>i?total+=dist(p,dense[i-1]):0)
  n=Math.round(total/2)
  for(let j=0,i=1;j<=n;j++){
    const m=total*j/n
    while(i<dense.length-1&&chain[i]<m)i++
    const f=(m-chain[i-1])/(chain[i]-chain[i-1]),p=dense[i-1],q=dense[i]
    raw.push({x:p.x+f*(q.x-p.x),z:p.z+f*(q.z-p.z),y:p.y+f*(q.y-p.y),bank:p.bank+f*(q.bank-p.bank),side:0})
  }
  const old=(from,to)=>src.slice(from/2,to/2).map(p=>({...p}))
  const run=old(start-24,leave-18),station=j=>2*(run.length+nearest(raw,anchors[j]))
  const tunnel=[[station(north),station(south)]],bridge=[[9778-start+24,9824-start+24],[station(north-6),station(north-2)]]
  const points=run.concat(raw,old(rejoin+20,start+26))
  const end=2*(points.length-1)
  for(let i=run.length;i<run.length+raw.length;i++)points[i].grade=(points[i+1].y-points[i-1].y)/4
  tangents(points)
  for(let i=1;i<points.length-1;i++){
    const d=points[i+1].yaw-points[i-1].yaw
    points[i].bend=Math.atan2(Math.sin(d),Math.cos(d))/4
  }
  const peak=lake.peak-start+24
  return {key:'hsloop',mapKey:'lake',name:'黄沙岭环线',ref:'S307 / G242',start:'草庙沟',end:'草庙沟',
    halfWidth:3.6,points,n:points.length,length:end,photo:peak+820,peak,tunnel,bridge,circuit:true,
    villages:[[3030,3240],[7540,7720],[end-510,end-260]],passOffset:start-24,
    northTurn:station(north-13),southTurn:station(south+13)}
}
