import {at,current,widthAt,offset,clamp,mix} from './track.js'

// Station and side are in the survey frame, independent of race direction.
// Keep sites, collision shapes and the ramp profile available without WebGL.
const sites={
  qin:[[1768,1]],tian:[[5072,1],[8948,-1,'service','天竺山服务区'],[18536,-1],[22672,1,'visitor','秦岭天竺山']],
  nan:[[10876,1]],arrow:[[224,1],[2248,1,'fuel','高耀']],wen:[[16900,-1]],
  man:[[14948,1],[15226,-1,'visitor','漫川古镇']],
  mang:[[16378,-1],[19300,1,'camp','北宽坪驿站']],
  ji:[[18284,-1,'fuel','红岩']],mu:[[6988,-1,'fuel','木王山'],[5912,1,'forest','木王山停车场']],
  jin:[[9144,-1,'visitor','金丝峡']],
  dan:[[262,1,'fuel','竹林关'],[13900,-1,'fuel','白玉'],[15754,1,'fuel','太吉河']]
}
const empty=[],cache=new WeakMap()
export const halfAccess=36,halfDeck=13.5
// Survey-frame distances for the two rows along a visitor square.
// The paved central aisle stays clear from the throat to the steps.
export const plaza={front:-6.5,back:17.5,half:19,first:-4.25,pitch:2.72,count:8,row:14.66,stop:16.9}
const smooth=t=>t*t*(3-2*t)
export const stops=key=>sites[key]||empty
export function accessAt(m,side,key=current.key){
  for(const [centre,s] of stops(key))if(side===s&&Math.abs(m-centre)<halfAccess)return true
  return false
}
export function turnout(m,padding=0){
  const rows=stops(current.key)
  for(let i=0;i<rows.length;i++)if(Math.abs(rows[i][0]-m)<=halfAccess+padding){
    let layouts=cache.get(current)
    if(!layouts){layouts=[];cache.set(current,layouts)}
    return layouts[i]??=layout(...rows[i])
  }
}

// Local coordinates in the level deck frame. U increases away from the
// highway, D along the forward survey. Both directions see the same lot.
export function local(lot,x,z){
  const {p,s}=lot,dx=x-p.x,dz=z-p.z
  return {u:s*(dx*p.c+dz*p.s),d:dx*p.s-dz*p.c}
}
export function point(lot,u,d){
  const {p,s}=lot
  return [p.x+p.c*s*u+p.s*d,p.z+p.s*s*u-p.c*d]
}
function layout(m,s,kind='parking',name){
  const r=at(m),w=widthAt(m),branch=kind!=='fuel'
  const centre=kind==='forest'?26.5:w+(branch?22.5:14.5)
  const [x,,z]=offset(r,s*centre),level=r.y+r.bank*w*s
  const p={...r,x,z,y:level-.07,bank:0}
  const lot={m,s,kind,name,p,centre,level,branch,islands:[],beds:[],rows:[],solids:[],cars:[],stalls:[]}
  // Invert the projection of the actual road edge onto the forecourt axis.
  // The two short sides of the slab then meet a sample exactly, even on bends.
  for(let j=-72;j<=72;j++){
    const d=j*.5
    let station=m+d,edge,q
    for(let n=0;n<3;n++){
      edge=offset(at(station),s*widthAt(station))
      q=local(lot,edge[0],edge[2])
      if(n<2)station+=d-q.d
    }
    const blend=smooth(clamp((halfAccess-Math.abs(d))/(halfAccess-halfDeck),0,1))
    const out=branch&&Math.abs(d)>=halfDeck?q.u+.4:mix(q.u+.4,-6.5,blend)
    const road=at(station),angle=road.yaw-r.yaw
    const slope=s*(road.bank*Math.cos(angle)+road.grade*Math.sin(angle))
    lot.rows.push({d,u:q.u,y:edge[1],slope,out})
  }
  const add=(type,u,d,width,length,clearance=0,yaw=r.yaw)=>{
    const [x,z]=point(lot,u,d),a=Math.sin(yaw),b=Math.cos(yaw)
    lot.solids.push({type,x,z,axes:[{x:a,z:-b},{x:b,z:a}],half:[length*.5,width*.5],
      radius:Math.hypot(length,width)*.5,clearance})
  }
  // Solid curb segments meet tangentially, and guide a glancing vehicle
  // along the merge instead of teleporting it sideways as the width shrinks.
  for(let j=0;j<144;j+=3){
    const a=lot.rows[j],b=lot.rows[j+3]
    if(Math.abs((a.d+b.d)*.5)<halfDeck)continue
    const angle=Math.atan2(s*(b.out-a.out),b.d-a.d)
    add('curb',(a.out+b.out)*.5+.13,(a.d+b.d)*.5,.26,Math.hypot(b.d-a.d,b.out-a.out)+.04,0,r.yaw+angle)
  }
  if(branch){
    // Two flared corners lead to a two-way throat. Leave a turning aisle
    // between the islands and the first row of stalls. Both the visual
    // kerbs and the collision segments use this same half-metre section.
    const kerb=(a,b,field)=>{
      const du=b[field]-a[field],dd=b.d-a.d
      add('island',(a[field]+b[field])/2,(a.d+b.d)/2,.22,Math.hypot(dd,du)+.03,0,r.yaw+Math.atan2(s*du,dd))
    }
    for(const side of [-1,1]){
      const strip=[]
      for(let j=0;j<=16;j++){
        const d=side*(5.5+j*.5),edge=lot.rows[72+2*d].u+.4
        const spread=Math.sqrt(1-(1-j/16)**2)
        const inner=mix(edge,-11.5,.56)
        const row={d,left:mix(inner,edge,spread),right:mix(inner,-14.74,spread)}
        if(j){
          kerb(strip[j-1],row,'left')
          kerb(strip[j-1],row,'right')
        }
        strip.push(row)
      }
      lot.islands.push(strip)
      add('curb',-10.62,side*13.46,8.24,.24)
      if(kind!=='forest'){
        // The central straight stays clear for buses and reversing cars.
        // Two planted turnarounds close the unused edges of the forecourt.
        const u=-11.32,d=side*6.48,r=.83
        lot.beds.push({u,d,r})
        for(let j=0;j<10;j++){
          const a=(j+.5)*Math.PI/5
          add('island',u+.74*Math.cos(a),d+.74*Math.sin(a),.19,.49,0,p.yaw-s*a)
        }
      }
    }
  }
  const car=(u,d,angle,id)=>{
    lot.cars.push({u,d,angle,id})
    add('vehicle',u,d,1.93,4.43,0,r.yaw+angle)
  }
  const bench=(u,d)=>{
    add('bench',u,d,.63,2.35)
    add('bin',u+.1,d+1.96,.59,1.05)
  }
  if(kind==='visitor'){
    lot.plaza=plaza
    const {front,back,half,first,pitch,count,row,stop}=plaza
    for(const k of [-1,1]){
      add('curb',front+.12,k*(half+halfDeck)/2,.24,half-halfDeck)
      add('planter',(front+back)/2,k*(half-.58),back-front,1.16)
      for(let i=0;i<count;i++){
        const u=first+pitch*i,d=k*row,id=(m+3*i+5*k)&15
        add('stop',u,k*stop,1.54,.2)
        if((i+k+m)%3===0)car(u,d,k>0?Math.PI:0,id)
        else lot.stalls.push({u,d})
      }
    }
    add('curb',back-.29,0,.58,half*2)
    add('sign',-8.84,-s*12.78,.26,.34)
    add('signboard',-8.84,-s*11.42,.32,3.38,2.67)
    return lot
  }
  if(kind==='forest'){
    const c=40-centre,inner=c-19.5
    for(const k of [-1,1]){
      add('curb',(-6.5+inner)/2,k*13.35,inner+6.5,.3)
      add('curb',inner+.13,k*22.5,.26,18)
      add('curb',c,k*31.35,39,.3)
      add('hedge',c,k*23,33,1.22)
      for(const u of [-12,13])add('lamp',c+u,k*22,.2,.2)
      for(let i=0;i<11;i++){
        const u=c-14+i*2.67+1.32
        if((i+k+5)%3===0)car(u,k*12,k>0?Math.PI:0,i+4+k)
        else lot.stalls.push({u,d:k*12})
      }
      for(const t of [-1,1])add('column',c-8.63-t*3.49,k*13.9,.22,.23)
      add('canopy',c-8.63,k*12,8.08,5.58,3.24)
      bench(c+17,k*12)
    }
    add('curb',c+19.35,0,.3,63)
    return lot
  }
  for(const k of [-1,1]){
    add('planter',0,k*13,12.9,.68)
    add('lamp',k===-s?-.92:-5.8,k*12.15,.17,.17)
  }
  add('curb',6.14,0,.41,26)
  add('sign',-4.89,-s*11.92,.26,.34)
  add('signboard',-4.89,-s*10.56,.32,3.38,2.67)
  if(kind==='camp'){
    for(const d of [-8,7]){
      add('camper',2.6,d,2.63,6.94)
      add('step',.83,d+2.41,1.02,.98)
      for(const k of [-1,1])add('column',-1.56,d+2.86*k,.1,.1)
      add('awning',-.15,d,3,5.94,2.9)
    }
    add('table',2.42,0,2.7,2.71)
    add('bikes',.42,0,1.71,2.08)
    bench(4.6,-.38)
  }else if(kind==='fuel'||kind==='service'){
    const fuel=kind==='fuel'
    for(const d of [-6.2,6.2]){
      add('column',fuel?.7:5.64,d,.65,.7)
      if(fuel)for(const k of [-1,1])add('pump',.66,d+1.45*k,1.14,1.38)
      else add('charger',5.02,d,1.14,1.38)
      for(const k of [-1,1])add('stop',.63,d+k*2.75,1.28,.21)
    }
    add('shop',4.65,0,3.09,7.55)
    add('awning',3.04,0,1.07,7.51,2.57)
    if(!fuel){
      bench(2.36,-1.43)
      car(2.42,6.23,-s*Math.PI/2,3)
      lot.stalls.push({u:2,d:-6.2})
    }
  }else{
    for(const k of [-1,1])add('column',4.44,7.89+k*2.34,.23,.22)
    add('canopy',2.54,7.89,5.6,5.78,3.16)
    add('charger',5.21,8.21,1.14,1.38)
    add('bench',1.5,11.76,2.35,.63)
    add('bin',1.5-s*1.96,11.86,1.05,.59)
    for(let i=-4;i<4;i++){
      const d=(i+.5)*2.74,id=(m*7+i*3+13)%37
      add('stop',5.13,d,.24,1.48)
      if((m+i)%3===0)car(2.64,d,(id%2?1:-1)*s*Math.PI/2,id)
      else lot.stalls.push({u:2.56,d})
    }
  }
  return lot
}

// Cubic Hermite interpolation preserves the road's crossfall at entry
// and ends level at the deck, independent of the longitudinal grade.
export function rampHeight(lot,u,d){
  const j=clamp((d+halfAccess)*2,0,144),i=Math.min(143,Math.floor(j))
  const a=lot.rows[i],b=lot.rows[i+1],edge=mix(a.u,b.u,j-i)
  const t=clamp((u-edge)/(-6.5-edge),0,1)
  return mix(mix(a.y,b.y,j-i),lot.level,smooth(t))+mix(a.slope,b.slope,j-i)*(-6.5-edge)*t*(1-t)**2
}
export function pavement(p,m,lateral){
  if(Math.abs(lateral)<=widthAt(m))return p
  const lot=turnout(m)
  if(!lot||lateral*lot.s<=0)return p
  const {u,d}=local(lot,p.x+p.c*lateral,p.z+p.s*lateral)
  if(u>=-6.5)return {...p,y:lot.level,grade:0,bank:0}
  const y=rampHeight(lot,u,d)
  const du=(rampHeight(lot,u+.1,d)-rampHeight(lot,u-.1,d))*5*lot.s
  const along=(rampHeight(lot,u,d+.1)-rampHeight(lot,u,d-.1))*5
  const co=p.c*lot.p.c+p.s*lot.p.s,si=p.s*lot.p.c-p.c*lot.p.s
  const bank=du*co-along*si
  return {...p,y:y-bank*lateral,grade:along*co+du*si,bank}
}

export function parkingArea(a){
  if(a.flight||Math.abs(a.offset)<=widthAt(a.m)+1.1)return
  const lot=turnout(a.m)
  if(lot&&lot.s*a.offset>0&&insideLot(lot,a.x,a.z,.06))return lot
}

export function insideLot(lot,x,z,tolerance=0){
  const {u,d}=local(lot,x,z),a=Math.abs(d)
  if(lot.plaza&&u>=plaza.front-tolerance&&u<=plaza.back+tolerance&&a<=plaza.half+tolerance)return true
  for(const bed of lot.beds)if(Math.hypot(u-bed.u,d-bed.d)<bed.r-tolerance)return false
  if(lot.kind==='forest'&&Math.abs(u+lot.centre-40)<19.5+tolerance&&a<31.5+tolerance)return true
  if(a>halfAccess+tolerance)return false
  if(lot.branch&&a>=5.5&&a<=halfDeck){
    const strip=lot.islands[+(d>0)],t=(a-5.5)*2,j=Math.min(15,Math.floor(t))
    if(u>mix(strip[j].left,strip[j+1].left,t-j)+tolerance&&
      u<mix(strip[j].right,strip[j+1].right,t-j)-tolerance)return false
  }
  const row=lot.rows[clamp(Math.round(d*2)+72,0,144)]
  return u>=row.u-tolerance&&u<=(a<=halfDeck+tolerance?6.5:row.out)+tolerance
}
