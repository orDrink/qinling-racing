import {cube,col,vertex,roundedBlock} from './geometry.js'

const coal=col(0x212931),glass=col(0x304759),steel=col(0xb5c2c8),white=col(0xfffae6)
const red=col(0xd13525),jade=col(0x068477),yellow=col(0xe2b14a),wood=col(0x986244)
const paint=[0xeeeae1,0x516a80,0xbbc1bc,0x304e54,0x924537,0xf6f5f0,0x777d81,0x2f3642].map(col)

// Parked traffic lives in the site's static mesh. Forward is positive along
// the stall, with the wheel contact plane at the supplied surface height.
export function parked(b,p,x,y,z,angle,id,lite){
  const [X,Y,Z]=vertex(p,x,y,z),yaw=Math.atan2(p.s,p.c)+angle
  const q={x:X,y:Y,z:Z,c:Math.cos(yaw),s:Math.sin(yaw),bank:0}
  const van=id%5===0,suv=id%3===0,h=van?1.96:suv?1.72:1.48
  const body=paint[id%paint.length],nose=van?1.48:1.17,rear=van?-2.08:suv?-1.87:-1.49
  const box=(u,a,d,w,v,l,c)=>cube(b,q,u,a,w,v,l,c,d)
  box(0,.006,0,1.84,.009,4.18,coal)
  box(0,.2,0,1.8,.24,4.28,coal)
  roundedBlock(b,q,0,.34,0,1.86,.62,4.4,body,.21,true)
  const V=(s,t,f)=>vertex(q,s*(t?.744:.89),t?h-.07:.94,
    f>0?nose-(t?(van?.33:.68):0):rear+(t?(suv||van?.19:.64):0))
  for(const k of [-1,1]){
    b.quad(V(k,0,k),V(-k,0,k),V(-k,1,k),V(k,1,k),glass)
    b.quad(V(k,0,-k),V(k,0,k),V(k,1,k),V(k,1,-k),glass)
    const pillar=(z,t)=>vertex(q,k*(t?.763:.91),t?h:.93,z)
    b.quad(pillar(-.39,0),pillar(-.24,0),pillar(-.24,1),pillar(-.39,1),coal)
    box(k*.942,.98,.85,.21,.105,.22,body)
    box(k*.59,.67,2.19,.46,.14,.04,white)
    box(k*.59,.69,-2.19,.49,.18,.04,red)
    box(0,.47,k*2.208,.46,.14,.024,col(id%2?0x285286:0x6caa87))
    for(const axle of [-1.43,1.43]){
      box(k*.825,.022,axle,.23,.55,.57,coal)
      const rim=(i,r,offset)=>vertex(q,k*offset,.332+r*Math.sin(i*Math.PI/4),axle+r*Math.cos(i*Math.PI/4))
      for(let i=0;i<8;i+=2){
        b.quad(rim(i,.337,.952),rim(i+1,.337,.952),rim(i+2,.337,.952),rim(0,0,.952),coal)
        if(!lite)b.quad(rim(i,.19,.96),rim(i+1,.19,.96),rim(i+2,.19,.96),rim(0,0,.96),steel)
      }
    }
  }
  box(0,h-.09,(nose+rear+(van?-.14:suv?-.49:-.04))*.5,1.54,.105,
    nose-rear-(van?.42:suv?.81:1.26),body)
  box(0,.52,2.203,.63,.23,.032,coal)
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
