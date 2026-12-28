import {cube,col,vertex} from './geometry.js'

const coal=col(0x212931),glass=col(0x182a38),steel=col(0xb5c2c8),white=col(0xfffae6)
const rubber=col(0x12161a),tint=col(0x192632),lens=col(0x741522),headlamp=col(0x526574)
export const parkedGlass=glass
const red=col(0xd13525),jade=col(0x068477),yellow=col(0xe2b14a),wood=col(0x986244)
const TAU=Math.PI*2
const paint=[0xeeeae1,0x516a80,0xbbc1bc,0x304e54,0x924537,0xf6f5f0,0x777d81,0x2f3642,
  0x3e576b,0xd4c8af,0x734249,0xe4e7e9,0x376867,0x4f515a,0xcfcfc3,0x364861].map(col)

// Parked traffic lives in the site's static mesh. Forward is positive along
// the stall, with the wheel contact plane at the supplied surface height.
export function parked(b,p,x,y,z,angle,id,lite){
  const [X,Y,Z]=vertex(p,x,y,z),yaw=Math.atan2(p.s,p.c)+angle
  const q={x:X,y:Y,z:Z,c:Math.cos(yaw),s:Math.sin(yaw),bank:0}
  // Hatchback, two sedans, crossover and MPV. The wheelbase, belt line,
  // roof crown and overhangs vary independently with the silhouette.
  const style=[0,1,2,3,1,4,2,0,3,2,4,1,2,3,0,4][id&15]
  const [rear,end,back,front,C,A,belt,height,axle,width]=[
    [-2.19,2.21,-1.96,1.24,-1.71,.51,1.01,1.87,1.42,.914],
    [-2.18,2.2,-1.58,1.14,-.91,.35,.91,1.47,1.39,.886],
    [-2.04,2.06,-1.81,1.15,-1.44,.42,.94,1.53,1.31,.861],
    [-2.14,2.18,-1.92,1.2,-1.57,.46,1.02,1.71,1.38,.919],
    [-2.21,2.19,-1.74,1.07,-.82,.27,.89,1.4,1.42,.893]
  ][style]
  const body=paint[id&15],high=style===0||style===3
  const plate=id%4===1?col(0x6cc8a8):col(0x3767a4)
  const V=(u,h,d)=>vertex(q,u,h,d)
  const panel=(a,c,d,e,tint)=>b.quad(V(...a),V(...c),V(...d),V(...e),tint)
  const sides=[-1,1]
  const rect=(w,h,d,v,color)=>panel([-w,h,d],[w,h,d],[w,h,v],[-w,h,v],color)
  // The lower edge tucks in under the doors. The shoulder tapers at both
  // ends and descends toward the grille without a flat horizontal shelf.
  function ring(y,w,inset,slope){
    const out=[]
    for(const s of sides){
      const stations=[[back,0,w],[rear+.143+inset,.018,w-.068],
        [rear+inset,.069,w-.228],[end-inset,.139,w-.233],
        [end-.24-inset,.072,w-.058],[front,0,w]]
      const row=stations.map(([d,drop,u])=>[s*u,y-drop*slope,d])
      out.push(s<0?row:row.reverse())
    }
    return out.flat()
  }
  const rim=ring(.224,width-.079,.062,0)
  const deck=ring(belt,width-.032,.059,1)
  const profiles=[rim,ring(.41,width,0,0)]
  if(!lite)profiles.push(ring(belt-.176,width+.007,.009,.46))
  profiles.push(deck)
  const perimeter=[0,1,2,9,10,11,6,7,8,3,4,5]
  for(let j=1;j<profiles.length;j++){
    const a=profiles[j-1],e=profiles[j]
    for(let k=0;k<12;k++){
      const i=perimeter[k],n=perimeter[(k+1)%12]
      panel(a[i],a[n],e[n],e[i],j===1?coal:body)
    }
  }
  rect(width-.124,.221,rear+.182,end-.21,coal)
  // A tapered contact patch stays behind the tyre footprints.
  rect(width-.165,.009,-axle-.094,axle+.094,rubber)
  for(const [a,i,k,d,v,w] of [[0,1,2,9,10,11],[5,4,3,8,7,6]]){
    panel(deck[a],deck[i],deck[k],deck[d],body)
    panel(deck[a],deck[d],deck[v],deck[w],body)
  }
  const roofWidth=width-(high?.149:.183)
  const T=(side,z)=>[side*roofWidth,height-.083,z+(z===C?-.084:.083)]
  for(const s of sides){
    const point=(t,upper)=>upper?[s*roofWidth,height-.083,C-.084+(A-C+.167)*t]:[s*(width-.032),belt,back+(front-back)*t]
    // Separate windscreen, rear screen and pillars meet at the same
    // corners. No coplanar panels on the windows in moving views.
    let last=0
    for(const [u,c] of [[style===2?.17:.105,body],[.48,glass],[.532,coal],[.953,glass],[1,body]]){
      panel(point(last,0),point(u,0),point(u,1),point(last,1),c)
      last=u
    }
    const left=s<0?0:5,right=s<0?11:6,r=s<0?C:A
    const crownEnd=k=>[k*(roofWidth-.115),height,r]
    panel(T(-1,r),T(1,r),crownEnd(1),crownEnd(-1),body)
    if(lite)panel(deck[left],deck[right],T(1,r),T(-1,r),glass)
    else{
      const L=deck[left],R=deck[right],l=T(-1,r),u=T(1,r)
      const inset=p=>[p[0]*.87,p[1],p[2]]
      panel(L,inset(L),inset(l),l,body)
      panel(inset(R),R,u,inset(u),body)
      // Keep the seal, headrests and high brake lamp on the glass slope.
      const screen=(x,t,d=.007)=>{
        const low=inset(R),upper=inset(u)
        return [x*(low[0]+(upper[0]-low[0])*t),low[1]+(upper[1]-low[1])*t+d*.43,
          low[2]+(upper[2]-low[2])*t+d*s]
      }
      const band=(x,x2,y,y2,c,d)=>panel(screen(x,y,d),screen(x2,y,d),screen(x2,y2,d),screen(x,y2,d),c)
      band(-1,1,0,1,glass,0)
      band(-1,1,.908,1,coal)
      band(-1,1,0,.074,coal)
      for(const k of sides){
        band(k*.963,k,.035,.965,coal)
        band(k*.272,k*.588,.083,.294,tint)
      }
      if(s<0)band(-.262,.262,.844,.893,lens)
      else for(const k of sides){
        const w=(x,t)=>screen(k*x,t,.013)
        panel(w(.015,.078),w(.823,.142),w(.823,.166),w(.015,.098),coal)
      }
    }
    const crown=z=>[s*(roofWidth-.115),height,z]
    panel(T(s,C),T(s,A),crown(A),crown(C),body)
    const z0=front-.307
    const mirror=(x,h,d)=>[s*x,belt+h,z0+d]
    panel(mirror(.8,.042,0),mirror(.973,.057,0),mirror(.952,.147,.032),mirror(.824,.152,.032),body)
    if(!lite){
      panel(mirror(.973,.057,0),mirror(.952,.147,.032),mirror(.94,.12,.148),mirror(.946,.057,.134),body)
      panel(mirror(.8,.042,0),mirror(.973,.057,0),mirror(.946,.057,.134),mirror(.816,.078,.127),coal)
      for(const d of [back+.33,-.021]){
        const handle=(u,t)=>[s*(width+.012),belt-.163+t,d+u]
        panel(handle(0,0),handle(.154,0),handle(.151,.038),handle(.01,.038),steel)
      }
      const trim=(d,t)=>[s*(width+.009),.413+t,d]
      panel(trim(-1.04,0),trim(1.04,0),trim(1.02,.034),trim(-1.02,.034),high?coal:steel)
      const sill=(d,h)=>[s*(width-.025),belt+h,d]
      panel(sill(back+.123,-.019),sill(front-.035,-.019),sill(front-.046,.005),sill(back+.142,.005),high?coal:steel)
      const seam=(d,h,x)=>[s*(width+x),h,d]
      const gap=back+(front-back)*.5
      panel(seam(gap,.448,.01),seam(gap+.012,.448,.01),seam(gap+.027,belt-.157,.01),seam(gap+.015,belt-.157,.01),coal)
      if(high){
        const post=(d,t)=>[s*(roofWidth-.114),height+t,d]
        panel(post(C+.082,0),post(A-.06,0),post(A-.172,.054),post(C+.2,.054),steel)
      }
    }
    // Rounded bumper fascias, contrasting intakes and wraparound lights.
    const nose=s>0,edge=nose?end:rear
    const F=(x,y,d=0)=>[x,y,edge+s*d]
    for(const k of sides){
      const y=belt-(nose?.30:.256)
      const l=k*(nose?.32:.27),u=k*(width-.228)
      const sweep=(high?.029:style===4?.073:.045)
      panel(F(l,y),F(u,y+sweep),F(u-k*.02,y+.135,-.021),F(l,y+.106,-.014),
        lite?(nose?white:red):(nose?headlamp:lens))
      if(!lite){
        const corner=(x,t,d)=>F(k*x,y+t,d)
        const depth=nose?-.237:-.141
        panel(F(u,y+sweep),corner(width-.049,.077,depth),
          corner(width-.063,.17,depth-.019),F(u-k*.02,y+.135,-.021),nose?headlamp:lens)
        panel(F(l,y+.045,.009),F(u,y+.083,.002),F(u-k*.012,y+.117,-.008),F(l,y+.089,.002),nose?white:red)
        panel(F(u,y+.083,.002),corner(width-.044,.108,depth+.003),corner(width-.055,.137,depth-.003),F(u-k*.012,y+.117,-.008),nose?white:red)
        if(!nose&&(style===3||style===4))panel(F(0,y+.056,.004),F(l,y+.045,.009),F(l,y+.083,.004),F(0,y+.074,.003),red)
        if(nose)panel(corner(.371,-.185,.012),corner(.579,-.156,.012),corner(.562,-.068,.014),corner(.397,-.096,.014),coal)
        else panel(corner(.453,-.162,.009),corner(.58,-.153,.009),corner(.582,-.125,.009),corner(.456,-.137,.009),lens)
      }
    }
    if(nose)panel(F(-.43,.36,.01),F(.43,.36,.01),F(.314,belt-.2,.005),F(-.314,belt-.2,.005),coal)
    panel(F(-.21,.462,.017),F(.21,.462,.017),F(.21,.596,.017),F(-.21,.596,.017),plate)
    if(!lite){
      if(nose)for(let j=0;j<3;j++){
        const h=.379+.037*j
        panel(F(-.349,h,.014),F(.349,h,.014),F(.339,h+.011,.014),F(-.339,h+.011,.014),headlamp)
      }
      panel(F(-.079,.623,.018),F(.079,.623,.018),F(.058,.663,.016),F(-.058,.663,.016),steel)
      panel(F(-.653,.328,-.009),F(.653,.328,-.009),F(.619,.357,-.009),F(-.619,.357,-.009),steel)
      const ink=id%4===1?coal:white
      for(let j=0;j<7;j++){
        const x=-.179+j*.052
        panel(F(x,.494,.02),F(x+.021,.494,.02),F(x+.022,.55,.02),F(x,.55,.02),ink)
      }
    }
    for(const d of [-axle,axle]){
      const radius=high?.348:.314,N=lite?8:10
      const wheel=(i,r,x)=>[s*x,radius-r*Math.cos(i*TAU/N),d+r*Math.sin(i*TAU/N)]
      const outside=width+.018
      if(lite){
        const cap=i=>wheel(i,radius*.625,outside+.006)
        panel(cap(0),cap(1),cap(2),cap(3),steel)
        panel(cap(0),cap(3),cap(4),cap(7),steel)
        panel(cap(4),cap(5),cap(6),cap(7),steel)
      }else for(let t=-2;t<2;t++){
        const lip=(i,r,x)=>wheel(i+N/2,r,x)
        panel(lip(t,radius,outside-.006),lip(t+1,radius,outside-.006),
          lip(t+1,radius+.048,width-.021),lip(t,radius+.048,width-.021),high?coal:body)
      }
      for(let j=-N/2;j<N/2;j++){
        if(Math.abs(j+.5)<N*.31)
          panel(wheel(j,radius,outside),wheel(j+1,radius,outside),
            wheel(j+1,radius,width-.192),wheel(j,radius,width-.192),coal)
      }
      for(let j=0;j<N;j+=2){
        const disc=(r,x,c)=>panel(wheel(j,r,x),wheel(j+1,r,x),wheel(j+2,r,x),wheel(0,0,x),c)
        disc(radius,outside,coal)
        if(!lite)disc(radius*.625,outside+.006,steel)
        if(!lite)panel(wheel(j,.065,outside+.009),wheel(j+.27,radius*.56,outside+.009),
          wheel(j+1.45,radius*.56,outside+.009),wheel(j+1,.065,outside+.009),rubber)
      }
    }
  }
  rect(roofWidth-.115,height,C,A,body)
}

// The Beikuanping stop serves the greenway. Wheels and frame share the
// same batch as the rack, including at the lowest quality setting.
export function cycleRack(b,p,s){
  for(let i=0;i<3;i++){
    const x=-.05+i*.48,paint=[yellow,jade,red][i]
    const V=(z,y)=>vertex(p,x*s,y,z)
    for(const z of [-.62,.62]){
      const wheel=(j,r)=>V(z+r*Math.cos(j*Math.PI/8),.46+r*Math.sin(j*Math.PI/8))
      for(let j=0;j<16;j++)b.quad(wheel(j,.38),wheel(j,.328),wheel(j+1,.328),wheel(j+1,.38),coal)
    }
    const bar=(z,a,u,h,c)=>b.quad(V(z,a),V(u,h),V(u+.046,h+.049),V(z+.046,a+.049),c)
    bar(-.62,.44,-.23,.89,paint)
    bar(-.62,.44,0,.39,paint)
    bar(-.23,.89,0,.39,paint)
    bar(0,.39,.38,.84,paint)
    bar(.38,.84,-.23,.89,paint)
    bar(.62,.43,.32,1.16,coal)
    cube(b,p,x*s,.94,.17,.069,.25,coal,-.23)
    cube(b,p,x*s,1.14,.48,.044,.072,steel,.32)
  }
  cube(b,p,.42*s,.08,1.71,.15,.21,steel,.74)
}

// A shared language for roadside charging and fuel islands.
export function dispenser(b,p,s,u,z,fuel,lite){
  const box=(x,y,d,w,h,l,c)=>cube(b,p,s*(u+x),y,w,h,l,c,z+d)
  box(0,.08,0,1.13,.19,1.34,steel)
  box(0,.27,0,.56,1.76,.83,fuel?red:jade)
  box(-.28,.94,0,.085,.89,.75,white)
  box(-.33,1.24,0,.04,.43,.58,coal)
  box(-.36,1.47,0,.03,.07,.39,col(0x77d5c7))
  for(const a of [-1,1]){
    box(-.42,.26,a*.55,.109,.78,.1,yellow)
    box(-.42,.72,a*.55,.119,.16,.108,coal)
  }
  if(lite)return
  const hose=(i,t)=>vertex(p,s*(u-.16+t),1.79-1.24*Math.sin(i*Math.PI/8),z+.36+.38*Math.sin((i-4)*Math.PI/8)+.38)
  for(let i=0;i<8;i++)b.quad(hose(i,0),hose(i,.065),hose(i+1,.065),hose(i+1,0),coal)
  box(-.127,1.59,.77,.086,.33,.73,coal)
}

export function shelter(b,p,s,u,z,length,lite){
  const box=(x,y,d,w,h,l,c)=>cube(b,p,s*(u+x),y,w,h,l,c,z+d)
  for(const k of [-1,1]){
    box(1.9,.08,k*(length/2-.55),.23,3.39,.22,coal)
    box(0,3.27,k*(length/2-.55),5.23,.22,.19,steel)
  }
  box(0,3.48,0,5.58,.19,length,coal)
  box(-2.8,3.46,0,.08,.24,length,jade)
  for(let i=0;i<Math.floor(length);i++){
    box(0,3.68,i-(Math.floor(length)-1)*.5,5.36,.055,.955,glass)
  }
  if(!lite)for(let i=-2;i<=2;i++)box(i,3.737,0,.031,.022,length,steel)
}

export function seating(b,p,s,u,z){
  const box=(x,y,d,w,h,l,c)=>cube(b,p,s*(u+x),y,w,h,l,c,z+d)
  for(const k of [-1,1])box(0,.12,k*.88,.42,.46,.1,coal)
  for(let j=-1;j<=1;j++)box(j*.19,.57,0,.16,.084,2.35,wood)
  box(.25,.62,0,.08,.48,2.35,wood)
  for(const k of [-1,1]){
    box(.1,.13,1.96+k*.26,.53,.87,.48,k>0?jade:glass)
    box(.1,1,1.96+k*.26,.57,.084,.52,steel)
    box(-.17,.77,1.96+k*.26,.03,.14,.32,coal)
  }
}
