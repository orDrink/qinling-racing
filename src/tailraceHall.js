import {col,cube,vertex} from './geometry.js'
import {tailLevel} from './tailrace.js'

// Local +X faces the road. The two batches share the park's existing
// draw calls, including their weather and distance transitions.
export function turbineHall(b,facade,hall,compact,winter){
  const v=(x,y,z)=>vertex(hall,x,y,z)
  const box=(x,y,z,w,h,d,c)=>cube(facade,hall,x,y,w,h,d,c,z)
  const cast=(x,y,z,w,h,d,c)=>cube(b,hall,x,y,w,h,d,c,z)
  const plaster=col(0xd0ccbc),pier=col(0xebe6d8),base=col(0x98978c),sill=col(0xc3c1b4)
  const iron=col(0x344348),frame=col(0x859695),shadow=col(0x253238),door=col(0x57736f)
  const roof=winter?col(0xdbe2e2):col(0x526769),rib=winter?col(0xf1f4f1):col(0x718484)
  const caution=col(0xe5ab39),red=col(0xa53b2d)
  const plinth=.13
  // Draw a recessed industrial window in the local tangent of each wall.
  // Only the sill projects. The gradient and narrow steel muntins need no
  // extra material, and the mobile version keeps the outer divisions.
  function glazing(x,z,dx,dz,nx,nz,width,bottom,top,seed){
    const p=(u,h,k)=>v(x+dx*u+nx*k,h,z+dz*u+nz*k)
    const strip=(a,d,h,H,k,c,t=c)=>facade.fade(p(a,h,k),p(d,h,k),p(d,H,k),p(a,H,k),c,t)
    const w=width/2,light=col([0x789094,0x8b9c99,0x758f93,0x7e9595][seed%4])
    strip(-w-.1,w+.1,bottom-.12,top+.11,.012,shadow)
    strip(-w,w,bottom,top,.036,col(0x2e454b),light)
    const rows=compact?3:5,cols=compact?2:4
    for(let i=1;i<rows;i++){
      const h=bottom+(top-bottom)*i/rows
      strip(-w,w,h-.038,h+.038,.065,i===rows-1?frame:iron)
    }
    for(let i=1;i<cols;i++){
      const u=-w+width*i/cols
      strip(u-.042,u+.042,bottom,top,.072,i===cols/2?frame:iron)
    }
    if(!compact)strip(-w,w,top-.18,top,.067,iron)
    box(x+nx*.12,bottom-.15,z+nz*.12,Math.abs(dx)*(width+.36)+Math.abs(nx)*.28,
      .13,Math.abs(dz)*(width+.36)+Math.abs(nz)*.28,sill)
  }

  box(-1,plinth,0,12,8.03,24,plaster)
  cast(-1,plinth,0,12.09,1.05,24.12,base)
  box(-1,7.68,0,12.38,.27,24.38,pier)
  box(-1,7.97,0,12.5,.18,24.5,iron)
  for(const s of [-1,1]){
    const x=-1+6*s
    for(let i=-3;i<=3;i++){
      if(s===1&&!i)continue
      cast(x+s*.12,.11,i*4,.36,7.57,.39,pier)
    }
    for(let j=-10;j<=10;j+=4){
      if(s>0&&Math.abs(j)<4)continue
      glazing(x,j,0,1,s,0,3.12,1.79,7.03,(j+10)/4)
    }
    for(let i=0;i<3;i++){
      const u=-5+4*i
      glazing(u,s*12,1,0,0,s,3.16,1.79,7.03,i)
      if(i<2)cast(u+2,.11,s*12.09,.37,7.57,.31,pier)
    }
    // Shallow tiled gable, metal drip edge and folded seams.
    const edge=-1+s*6.52
    const slope=(u,z,dy=0)=>v(-1+s*u,9.43-.194*u+dy,z)
    facade.quad(v(-7,8.16,s*12),v(5,8.16,s*12),v(-1,9.43,s*12),v(-1,9.43,s*12),plaster)
    facade.quad(slope(0,-12.56),slope(6.52,-12.56),slope(6.52,12.56),slope(0,12.56),roof)
    for(const side of [-1,1]){
      const z=side*12.56
      facade.quad(slope(0,z),slope(6.52,z),slope(6.52,z,-.15),slope(0,z,-.15),frame)
      box(x+s*.35,.17,side*11.89,.14,7.99,.14,frame)
    }
    box(edge-.03*s,8.03,0,.23,.19,25.22,iron)
    if(!compact)for(let z=-12;z<=12;z+=1.2)
      facade.quad(slope(0,z,.025),slope(6.52,z,.025),slope(6.52,z+.052,.025),slope(0,z+.052,.025),rib)
  }
  box(-1,9.35,0,.22,.16,25.18,rib)
  // Raised ridge ventilation monitor, inset louvers and weather cap.
  box(-1,9.12,0,2.48,.91,18.88,shadow)
  for(const s of [-1,1]){
    if(!compact)for(let i=0;i<3;i++)box(-1+s*1.27,9.36+i*.18,0,.13,.07,18.82,frame)
    for(let i=-4;i<=4;i++)box(-1+s*1.31,9.18,i*2.28,.11,.82,.125,sill)
  }
  box(-1,9.96,0,2.92,.22,19.28,roof)

  // Maintenance access, aligned to the driveway between the two bays.
  // The portal projects past the plinth without entering the graded ramp.
  box(5.14,.13,0,.37,4.97,6.98,shadow)
  box(5.33,.15,0,.065,4.63,6.42,door)
  if(!compact)for(let j=1;j<16;j++)box(5.37,.14+j*.285,0,.034,.037,6.39,iron)
  glazing(5,0,0,1,1,0,6.59,6.49,7.43,1)
  box(5.28,5.41,0,.61,.99,4.94,iron)
  for(const s of [-1,1]){
    cast(5.22,.1,s*3.44,.56,4.95,.43,pier)
    box(5.53,.22,s*3.44,.085,.94,.27,iron)
    for(let j=0;j<3;j++)box(5.58,.32+j*.31,s*3.44,.05,.143,.28,caution)
    box(6.66,.12,s*3.17,.21,1.06,.21,iron)
    for(let j=0;j<2;j++)box(6.66,.5+j*.4,s*3.17,.224,.19,.224,caution)
    box(7.52,.14,s*2.7,3.92,.012,.11,sill)
  }
  box(6.02,4.94,0,2.17,.19,7.91,roof)
  box(7.075,4.83,0,.12,.16,7.98,iron)
  box(5.94,4.86,0,.28,.086,1.85,pier)
  box(5.1,1.07,-4.24,.23,.49,.59,red)

  // Galvanised guard along the raised service deck. The apron stays open
  // at the maintenance door and at the head of the three outlet bays.
  for(const s of [-1,1]){
    for(const y of [.61,1.14]){
      box(9.29,y,s*9.47,.077,.073,11.89,iron)
      box(-.02,y,s*15.31,18.63,.073,.077,iron)
      box(-9.28,y,s*11.58,.077,.073,7.52,iron)
    }
    for(let j=0;j<=6;j++)box(9.29,.113,s*(3.54+j*1.963),.096,1.12,.096,frame)
    for(let j=0;j<10;j++)box(-9.28+1.857*j,.113,s*15.31,.096,1.12,.096,frame)
    for(let j=0;j<4;j++)box(-9.28,.113,s*(7.92+1.84*j),.096,1.12,.096,frame)
    // Back-to-back roof drains discharge just outside the lower wall.
    box(-6.83,.14,s*12.17,.145,7.94,.144,frame)
    if(!compact){
      for(let j=0;j<5;j++)box(-6.83,.88+j*1.52,s*12.17,.23,.072,.21,iron)
      box(5.17,1.31,s*10.65,.42,1.13,1.29,sill)
      box(5.4,1.42,s*10.65,.087,.88,1.12,door)
      box(5.22,2.44,s*10.65,.69,.085,1.51,iron)
      box(5.06,2.5,s*10.66,.088,4.88,.076,iron)
    }
  }

  // Recessed culverts between four solid piers. The darker low-water line
  // follows the actual lower pool, independent of the rail and road grade.
  const water=tailLevel(hall.z)-hall.y,foot=water-1.2
  const damp=col(0x5b645e),deep=col(0x1a292a)
  cast(-12.51,foot,0,6.08,-.39-foot,15.52,base)
  cast(-13.1,-.42,0,7.2,.55,15.94,sill)
  for(let j=0;j<4;j++){
    const z=5*j-7.5
    cast(-15.97,foot,z,1.32,-.39-foot,.68,base)
    box(-16.66,foot,z,.09,water-foot+.43,.69,damp)
  }
  for(const z of [-5,0,5]){
    const p=(y,d)=>v(-15.58,y,z+d)
    facade.fade(p(foot,-2.17),p(foot,2.17),p(-.41,2.17),p(-.41,-2.17),deep,shadow)
    for(let i=1;i<(compact?6:12);i++)
      box(-15.68,foot,z-2.16+4.32*i/(compact?6:12),.13,-.4-foot,.069,iron)
    box(-15.72,water+.68,z,.17,.14,4.36,damp)
  }
  for(const y of [.63,1.07])box(-16.33,y,0,.105,.086,15.68,iron)
  for(let i=-4;i<=4;i++)box(-16.33,.11,i*1.945,.09,1.05,.09,frame)
  for(const s of [-1,1]){
    for(const y of [.63,1.07])box(-11.83,y,s*7.79,9.04,.086,.105,iron)
    for(let j=1;j<=5;j++)box(-16.33+1.79*j,.11,s*7.79,.09,1.05,.09,frame)
  }
}
