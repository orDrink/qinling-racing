import {foundation} from './benches.js'
import {linkPremises} from './accessPaths.js'
import {highStreet,reserved} from './streets.js'
import {channelMask} from './riverbank.js'
import {terrace} from './embankments.js'
import {valley} from './valley.js'
import * as T from 'three'
import {current,widthAt,fork,onHuangsha,points,offset,at} from './track.js'
import {Batch,col,vertex,vc,cube,roundedBlock} from './geometry.js'
import {canvasMap} from './car.js'
import {paintShopfronts} from './frontages.js'
import {resident} from './residents.js'
import shoreLand from './data/xiane/land.bin'
import structures from './data/structures.json'

// Keep trees out of courtyards and off the secondary decks. Only index occupied cells.
export function clearings(){
  const cells=new Set(),key=(x,z)=>Math.floor(x/4)+Math.floor(z/4)*8192
  return {
    nearRiver:channelMask(current),
    urban:new Map(),
    block(p,w,d){
      const pad={...p,w:w*.5+1,d:d*.5+1}
      const radius=Math.max(2,Math.ceil((Math.hypot(pad.w,pad.d)+7)/32))
      for(let i=-radius;i<=radius;i++)for(let j=-radius;j<=radius;j++){
        const key=Math.floor(p.x/32)+i+(Math.floor(p.z/32)+j)*2048
        if(!this.urban.has(key))this.urban.set(key,[])
        this.urban.get(key).push(pad)
      }
      this.clear(p,0,w+4,d+4)
    },
    gates:new Set(),pads:new Map(),ends:[],
    clear(p,u,w,d){
      for(let i=-w/2;i<w/2+2;i+=2)for(let j=-d/2;j<d/2+2;j+=2){
        const [x,,z]=vertex(p,u+i,0,j)
        cells.add(key(x,z))
      }
    },
    occupied:(x,z)=>cells.has(key(x,z))
  }
}
const steel=col(0x586168),tile=col(0x454748),mortar=col(0xb4afa0),stone=col(0x827d73)
const wood=col(0x57352c),trim=col(0xe2ddd0),red=col(0xa21e13),glass=col(0x385565)
const wire=col(0x262329)
const sites={
  jin:[[95,325],[496,645]],ji:[[140,485],[14104,14218],[17400,17770],[18100,18650]],
  mang:[[160,481],[2530,2820],[7670,7990],[12690,12850],[14080,14440],[16176,16580],[18910,19560]],
  niu:[[95,280],[17280,17690],[18020,18300]],mu:[[5710,5780],[6240,6790],[9030,9180]],
  luo:[[90,622]],xiong:[[80,495],[873,1490],[2370,2910],[3260,3760]],
  song:[[485,815],[1140,1680],[1870,2480],[fork+840,fork+990],[fork+1210,fork+1380]],ma:[[90,360],[5120,5620],[6030,6990]],
  arrow:[[72,740],[1300,1740],[3230,3880],[4880,5370],[7180,7410],[8920,9130],[9170,9260]],
  lake:[[485,815],[1140,1680],[1870,2480],[5480,5710],[10012,10208],[10510,10960]],
  qin:[[45,760],[1150,2450],[2750,3660],[4150,4800],[5720,6060],[8200,8400]],
  xiane:[[1720,2140],[2590,3380],[4760,5190],[6590,6820]]
}
// Approximate road stations and side of the closest roof clusters visible
// in the valley imagery. Setbacks fit the graded scenery, not property lines.
const clusters={
  arrow:[[3346,17],[3650,-16],[3672,-17],[3714,-18],[3766,-17],[3856,18],[3876,17],[3890,-18],
         [3938,-16],[3966,-17],[4016,-18],[4058,-17],[4284,-18],[9240,-17]],
  lake:[[1314,-17],[1384,-18],[1436,-17],[1468,-16],[1508,-16],[1546,-17],[1582,-13],[1632,-13],
        [1716,-14],[1882,-15],[1910,-17],[1892,16],[1970,17],[2010,17],[1984,-16],[2082,-18],
        [2056,17],[2192,-16],[2220,-17],[2250,-17]],
  qin:[[2920,17],[2962,16],[3024,17],[3122,17],[3154,17],[3254,16],[3288,16],[3328,16],
       [3534,15],[3560,14],[3598,15],[3630,13],[3668,16],[3710,13],[3748,13],[3930,-13]],
  xiane:[[2606,-13],[2724,-13],[2850,13],[2942,14],[2992,-13]]
}
const lines={
  song:[[411,1790,1],[1820,2490,-1],[fork+620,fork+1560,1]],ma:[[90,440,1],[5130,7020,-1]],
  arrow:[[80,1850,-1],[3210,4120,1],[4830,5670,1],[6900,7630,-1]],
  lake:[[411,1790,1],[1820,2490,-1],[5400,5810,1],[9920,10260,1],[10468,11003,1]],
  qin:[[55,1060,1],[1220,2350,-1],[2580,4520,1],[5730,6700,1],[8030,8715,-1],[17020,17360,1]],
  xiane:[[110,420,1],[1680,2260,1],[2590,3540,1],[4690,5310,1],[6550,6910,1]]
}

function farmhouse(b,front,p,s,u,levels,rand,winter,shop,flatRoof=false,lite=false,plot){
  // Hash the plot, not the build order. Changing roof detail must never
  // move the next yard, including when switching between graphics tiers.
  const id=(Math.imul(Math.round(p.x+u*p.c),73856093)^Math.imul(Math.round(p.z+u*p.s),19349663))>>>0
  const w=5.52+rand()*1.99,d=8.26+rand()*2.94
  const style=id%7,form=(id>>>5)%9,slot=(id>>>11)%6
  const wall=col([0xf4eada,0xe0d8c5,0xd5b994,0xd9d3c2][Math.floor(rand()*4)])
  const tiles=[0x465158,0x333b40,0x81473a,0x46505e][Math.floor(rand()*4)]
  const oldTown=current.key==='man',hamlet=current.key==='xiong',industrial=current.key==='wen'
  const special=oldTown||flatRoof||hamlet
  const originalFlat=flatRoof||oldTown&&style<3
  const flat=originalFlat||!special&&(form===1||form===4||shop&&form===6),stepped=oldTown&&style>=5
  const hip=!special&&!flat&&(form===0||form===7),gable=!special&&!flat&&form===5
  const timber=!shop&&!special&&(form===3||form===7)
  if(!special&&flat&&(form===4||shop))levels=Math.max(levels,shop?3:2)
  const h=levels*3.05
  if(timber)wall.set(style%2?0xdbbd8e:0xf6ead1)
  if(!special&&form===2)wall.set([0xba7757,0xc99b71,0xb27756][style%3])
  if(!special&&flat)wall.set([0xd5d6ca,0xe6e4de,0xc3c6bf,0xe3c698][style%4])
  if(oldTown)wall.set([0xe2d4bc,0xbcbdb4,0xe6d5ac,0xf3f0e5,0xdbbf93,0xedece2,0xf3f0e5][style])
  if(hamlet)wall.set(rand()<.5?0xc49768:0xe9d2a5)
  const roof=col(winter?0xdce4e9:oldTown?0x34383b:hamlet?0x654435:industrial&&rand()<.4?0x356c92:tiles)
  const face=u-s*w/2
  const box=(x,y,a,width,height,depth,c)=>cube(b,p,x,y,width,height,depth,c,a)
  // Level stone plinth, gate and yard on the road-facing side.
  box(u-s*1.45,-5,0,w+3.8,5,d+1.6,stone)
  box(u-s*1.45,-.16,0,w+3.92,.19,d+1.72,mortar)
  // Only the level, generous plots have space to turn into a side bay.
  // Keep the original throat and the entire front of the doorway free.
  const bay=plot?.parking&&d<9.8
  if(bay){
    const z=d*.5+2.38,x=u-s*1.45
    box(x,-3.1,z,w+3.78,3.1,3.08,stone)
    box(x,-.15,z,w+3.92,.18,3.04,mortar)
    for(const a of [-1,1])box(x,.031,z+1.41*a,5.86,.012,.073,trim)
    for(const a of [-1,1])box(u+s*2.03,.03,z+a*.68,.19,.13,.56,steel)
    resident(plot.space,plot.id,'car',p,u-s*.94,z,.03,-s*Math.PI/2)
  }
  if(plot&&d>9.84&&!shop&&!hamlet&&!timber&&form!==2&&form!==8&&id%5===0){
    // The broad half of the porch has room to pace parallel to the facade.
    resident(plot.space,plot.id+1,'walk',p,face-s*2.26,2.34,.03,0,4.02)
  }else if(plot&&(shop||id%4!==0)){
    const close=hamlet?1:!special&&!shop&&(form===2||form===8)?(style%2?-1:1):id%2?1:-1
    const bike=id%3===2
    // Stay beyond the edge of the 4.48 m opening and inside the two
    // end walls. A shopper faces the display; a resident faces the road.
    resident(plot.space,plot.id+1,bike?'cycleRack':'person',p,face-s*2.39,
      close*(d*.5-(bike?.83:1.25)),.03,bike?0:(shop?s:-s)*1.38)
    if(shop||id%7===0&&!hamlet&&(special||form!==2&&form!==8))
      resident(plot.space,plot.id+2,'person',p,face-s*2.09,-close*2.85,.03,s*1.22)
  }
  roundedBlock(b,p,u,0,0,w,h,d,wall,.13,lite)
  // Bake the eave shadow into the same house batch. Keep the plaster
  // slightly inside the drip line, including along the gable walls.
  const shade=wall.clone().multiplyScalar(timber?.43:.59)
  const apron=(x,z,y)=>vertex(p,x,y,z)
  const eave=flat?.24:timber?.73:.47
  for(const k of [-1,1]){
    const side=k*(d*.5+.018),x=u+k*(w*.5-.138)
    b.fade(apron(x,side,h-eave),apron(2*u-x,side,h-eave),
      apron(2*u-x,side,h-.05),apron(x,side,h-.05),wall,shade)
  }
  for(const k of [-1,1]){
    const x=u+k*(w*.5+.018),side=d*.5-.138
    b.fade(apron(x,side,h-eave),apron(x,-side,h-eave),
      apron(x,-side,h-.05),apron(x,side,h-.05),wall,shade)
  }
  // Rainwater pipes, sill courses and shadow gaps separate plaster from stone.
  if(!lite)for(const k of [-1,1]){
    const end=k*(d*.5-.25)
    box(face-s*.055,.25,end,.096,h-.21,.095,steel)
    box(face-s*.084,.32,end,.187,.164,.14,stone)
    box(face-s*.083,h-.22,end,.164,.114,.156,trim)
  }
  box(face-s*.065,.53,0,.162,.085,d-.1,mortar)
  if(!timber&&!shop&&!oldTown&&levels===2&&style%3!==1){
    const rail=face-s*1.014
    box(face-s*.52,2.96,0,1.22,.17,5.26,trim)
    for(const k of [-1,1]){
      box(face-s*.48,3.09,k*2.5,1.04,.86,.094,mortar)
      box(face-s*.55,2.59,k*2.3,.73,.37,.176,stone)
    }
    for(let j=-6;j<=6;j+=lite?2:1)box(rail,3.09,j*.397,.066,.88,.052,steel)
    box(rail,3.89,0,.106,.093,5.18,wood)
    box(rail,3.28,0,.06,.055,5.1,steel)
    for(const z of [-1.6,1.4]){
      box(rail-s*.08,3.18,z,.32,.22,1.03,col(0xa5553a))
      box(rail-s*.08,3.4,z,.35,.17,1.06,col(winter?0xe0dfdb:0x608247))
    }
  }
  box(u,.02,0,w+.06,.55,d+.06,stone)
  for(const sign of [-1,1]){
    const far=sign*(d*.5+.52)
    if(!(bay&&sign===1)){
      box(face-s*1.55,0,far,3,.83,.22,wall)
      box(face-s*1.55,.82,far,3.13,.12,.36,tile)
      box(face-s*3,.01,far,.31,1.26,.34,mortar)
      box(face-s*3,1.25,far,.43,.13,.44,roof)
      if(!lite){
        box(face-s*1.55,.114,far,3,.145,.247,stone)
        box(face-s*3,1.09,far,.365,.093,.392,tile)
      }
    }
    // Plastered gable ends and the vent under each ridge.
    if(!flat&&!stepped&&!hip&&!gable){
      const V=(a,y)=>vertex(p,u+a,y,sign*d*.5)
      b.quad(V(-w*.5,h-.01),V(w*.5,h-.01),V(0,h+1.55),V(0,h+1.55),wall)
      box(u,h+.23,sign*(d*.5+.012),.82,.43,.05,steel)
    }
    for(let floor=0;floor<levels;floor++){
      const y=floor*3.05+1.05
      box(u,y,sign*(d*.5+.035),1.74,1.37,.09,glass)
      box(u,y-.07,sign*(d*.5+.09),1.99,.11,.22,trim)
      box(u,y,sign*(d*.5+.09),.07,1.37,.04,trim)
      if(!lite){
        const z=sign*(d*.5+.111)
        box(u,y+1.02,z,1.78,.06,.055,trim)
        box(u,y+1.37,z,2.04,.103,.31,mortar)
        // Split transom with a partially drawn curtain or timber shutter.
        const hand=(floor+style+sign)%2?1:-1
        if(timber||oldTown||style===4){
          box(u+hand*1.16,y,z,.5,1.35,.079,wood)
          for(const a of [.22,1.11])box(u+hand*1.16,y+a,z+sign*.04,.57,.09,.081,tile)
        }else if((id+floor)%3!==2){
          const curtain=style%2?mortar:col(0xc8ae87)
          box(u+hand*.702,y+.05,z,.29,.96,.044,curtain)
        }
      }
    }
    // Roof planes project beyond the plaster with a separate fascia and ridge.
    if(flat){
      box(u,h+.2,sign*d*.5,w,.48,.16,wall)
      box(u+sign*w*.5,h+.2,0,.16,.48,d,wall)
      continue
    }
    if(hip||gable){
      const A=(x,y,z)=>vertex(p,u+x,h+y,z)
      const X=sign*(w*.5+.57),Z=sign*(d*.5+.55)
      if(hip){
        const end=sign*(d*.5-2.68)
        b.quad(A(X,0,-Z),A(X,0,Z),A(0,1.91,end),A(0,1.91,-end),roof)
        b.quad(A(X,0,Z),A(-X,0,Z),A(0,1.91,end),A(0,1.91,end),roof)
        box(u+X,h-.17,0,.12,.18,d+1.15,tile)
      }else{
        b.quad(A(-X,0,Z),A(X,0,Z),A(X,2.19,0),A(-X,2.19,0),roof)
        const x=sign*w/2
        b.quad(A(x,-.03,-d*.5),A(x,-.03,d*.5),A(x,2.16,0),A(x,2.16,0),wall)
        box(u+x,h+.57,0,.15,.59,1.33,wood)
        box(u+x,h+.72,0,.17,.29,1.03,glass)
      }
      box(u,h-.18,Z,w+1.15,.19,.14,tile)
      continue
    }
    const e=sign*(w*.5+.56),overhang=stepped?0:.46
    const V2=(x,y,k)=>vertex(p,u+x,y,k*(d*.5+overhang))
    b.quad(V2(0,h+1.57,-1),V2(e,h-.1,-1),V2(e,h-.1,1),V2(0,h+1.57,1),roof)
    box(u+e,h-.24,0,.15,.17,d+2*overhang,tile)
    for(const k of [-1,1])b.quad(V2(0,h+1.57,k),V2(e,h-.1,k),V2(e,h-.25,k),V2(0,h+1.4,k),tile)
    if(stepped||lite)continue
    for(let z=-d*.5;z<=d*.5;z+=.63){
      const A=(x,y,a)=>vertex(p,u+x,y,z+a)
      b.quad(A(0,h+1.593,0),A(e,h-.079,0),A(e,h-.079,.047),A(0,h+1.593,.047),winter?trim:steel)
    }
  }
  if(flat)box(u,h,0,w+.51,.21,d+.5,trim)
  else if(hip)box(u,h+1.84,0,.27,.23,d-5.04,tile)
  else if(gable)box(u,h+2.1,0,w+1.35,.24,.29,tile)
  else box(u,h+1.48,0,.29,.24,d+(stepped?0:1.25),tile)
  for(let f=0;f<levels;f++){
    if(f)box(u,3.05*f-.13,0,w+.24,.18,d+.25,mortar)
    for(let j=-1;j<=1;j++){
      const a=j*d*.32,y=1.01+f*3.05
      if(!j&&!f){
        box(face,.03,0,.22,2.4,1.85,wood)
        box(face-s*.09,.04,0,.07,2.28,.05,steel)
        for(const k of [-1,1])box(face-s*.09,.21,k*.99,.075,2.11,.16,red)
        box(face-s*.12,2.36,0,.13,.22,2.26,red)
        box(face-s*.42,.04,0,.88,.16,2.27,mortar)
        if(!lite&&!shop){
          const brass=col(0xc49353)
          for(const k of [-1,1]){
            box(face-s*.126,.38,k*.45,.046,.52,.62,tile)
            box(face-s*.126,1.28,k*.45,.046,.82,.62,glass)
            box(face-s*.157,1.01,k*.155,.073,.18,.065,brass)
          }
          const width=2.47+(id%3)*.26
          box(face-s*.32,2.59,0,.87,.13,width,timber?wood:tile)
          box(face-s*.34,2.72,0,.93,.071,width+.1,winter?trim:roof)
          // Low pot and a bench occupy the existing raised courtyard slab.
          const z=(id%2?1:-1)*d*.32
          if(!timber&&form!==2&&form!==8){
            box(face-s*.72,.36,z,.48,.092,1.79,wood)
            for(const t of [-.66,.66])box(face-s*.72,.03,z+t,.36,.34,.147,wood)
          }
          if(!winter){
            box(face-s*.64,.05,-z,.46,.35,.46,col(0x925438))
            box(face-s*.64,.37,-z,.53,.097,.53,col(0xb77b55))
            for(let t=-1;t<=1;t++)box(face-s*(.64+.07*t),.46,-z+t*.19,.32,t?.26:.45,.28,col(t?0x557040:0x75884c))
          }
        }
      }else{
        box(face,y-.05,a,.13,1.48,1.98,steel)
        box(face-s*.09,y,a,.1,1.34,1.85,glass)
        box(face-s*.15,y,a,.05,1.37,.065,trim)
        box(face-s*.15,y+.94,a,.05,.065,1.89,trim)
        box(face-s*.14,y-.1,a,.29,.12,2.17,trim)
      }
    }
  }
  if(stepped){
    for(const k of [-1,1]){
      box(u,.01,k*(d*.5+.15),w+.3,h-.04,.3,wall)
      box(u,0,k*(d*.5+.15),w+.35,.52,.34,stone)
      for(let f=0;f<levels;f++){
        const y=f*3.05+1.03
        box(u,y,k*(d*.5+.32),1.36,1.14,.06,wood)
        box(u,y+.09,k*(d*.5+.37),1.15,.96,.06,glass)
        box(u,y+.09,k*(d*.5+.42),.09,.96,.06,wood)
      }
    }
    for(const t of [-.48,-.165,.165,.48]){
      box(face-s*.13,.11,t*d,.2,h-.21,.2,wood)
      box(face-s*.14,0,t*d,.3,.44,.3,stone)
    }
    for(let f=1;f<=levels;f++)box(face-s*.14,f*3.05-.29,0,.31,.17,d,wood)
  }
  if(stepped)for(const k of [-1,1]){
    for(let j=0;j<3;j++){
      const l=w+1.12-j*w*.32
      box(u,h-.04+j*.72,k*(d*.5+.15),l,.73,.30,wall)
      box(u,h+.68+j*.72,k*(d*.5+.15),l+.18,.12,.39,roof)
    }
    box(face-s*.65,2.62,k*2.15,1.33,.12,1.3,wood)
    box(face-s*.9,1.93,k*2.15,.51,.64,.51,red)
    box(face-s*.9,1.73,k*2.15,.09,.21,.09,col(0xdd9e36))
  }
  if(timber){
    // A recessed veranda with timber posts, shaded galleries and low rails.
    const x=face-s*1.41
    for(const t of [-.43,-.17,.17,.43]){
      box(x,0,t*d,.2,h,.2,wood)
      box(x,0,t*d,.35,.52,.35,stone)
    }
    for(let j=1;j<=levels;j++){
      box(face-s*.83,j*3.05-.25,0,1.74,.22,d,wood)
      if(j<levels)for(const y of [.3,.93])box(x,j*3.05+y,0,.12,.11,d*.9,wood)
    }
  }else if(!special&&!shop&&(form===2||form===8)){
    // Lean-to store room or a trellised drying yard.
    const z=(style%2?1:-1)*d*.301
    box(face-s*1.12,2.47,z,2.44,.17,d*.376,form===2?tile:wood)
    if(form===2){
      box(face-s,0,z,2,2.47,d*.347,wall)
      box(face-s*2,.11,z,.13,2.08,1.67,steel)
      if(!lite)for(let j=1;j<=6;j++)box(face-s*2.08,j*.29,z,.07,.052,1.65,mortar)
    }else{
      for(const k of [-1,1])box(face-s*2.06,0,z+k*1.33,.17,2.47,.16,wood)
      box(face-s*1.79,.07,z,.71,.52,2.52,col(0x89503b))
      box(face-s*1.79,.57,z,.81,.39,2.62,col(winter?0xbbb7a3:0x607439))
    }
  }
  if(hamlet){
    for(let j=0;j<8;j++)box(face-s*1.42,.06+j*.24,-d*.36,1.62,.19,.92,col(j%2?0x926039:0xba8c5d))
  }
  if(shop){
    // A continuous shopfront with a shaded arcade and recessed shutters.
    const x=face-s*.44
    box(x,2.49,0,.22,.84,6.8,red)
    const awning=oldTown?wood:current.key==='tian'?col(0x276a59):current.key==='arrow'?col(0x365573):red
    for(let j=0;j<14;j++){
      const shade=j%2===0?awning:awning.clone().lerp(trim,.23)
      const V=(u,h,k)=>vertex(p,face-s*u,h,(j-7+k)*.5)
      b.quad(V(.03,2.54,0),V(1.67,2.31,0),V(1.67,2.31,1),V(.03,2.54,1),shade)
      b.quad(V(1.67,2.31,0),V(1.67,2.12,0),V(1.67,2.12,1),V(1.67,2.31,1),shade)
    }
    for(const k of [-1,1]){
      box(face-s*1.45,0,3.25*k,.12,2.42,.12,wood)
      box(face-s*.17,.3,2.07*k,.15,2.02,1.84,glass)
      box(face-s*.26,.25,2.07*k,.08,.16,1.88,trim)
      box(face-s*.26,.28,2.07*k,.08,2.03,.06,mortar)
      box(face-s*.97,0,2.3*k,.82,.43,1.41,wood)
      for(let t=0;t<3;t++)box(face-s*.97,.43,2.3*k+(t-1)*.46,.75,.18,.42,col(t===1?0xb8803a:0x758947))
    }
    const V=(a,y,depth)=>vertex(p,face-s*depth,y,-a*s)
    const v=(5-slot)/6,split=v+124/1152,white=col(0xffffff)
    front.quad(V(-3.3,2.51,.56),V(3.3,2.51,.56),V(3.3,3.3,.56),V(-3.3,3.3,.56),white,0,split+.001,1,v+1/6-.001)
    front.quad(V(-3,.16,.34),V(3,.16,.34),V(3,2.4,.34),V(-3,2.4,.34),white,0,v+.001,1,split-.001)
  }
  const chimney=!originalFlat&&rand()<.56
  if(flat){
    if(!originalFlat){
      box(u+s*1.21,h+.2,-d*.23,2.8,2.2,3.34,wall)
      box(u+s*1.21,h+2.4,-d*.23,3.14,.22,3.62,trim)
      for(const j of [-1,1])box(face-s*.1,0,j*d*.42,.31,h,.51,steel)
    }
    box(u-.45,h+.21,1.1,2.1,.88,1.27,steel)
    box(u-.45,h+1.09,1.1,2.14,.08,1.31,trim)
  }else if(hip||gable){
    if(chimney)box(u,h+1.5,0,.67,1.22,.81,stone)
  }else if(chimney){
    box(u+.82,h+.75,-d*.31,.59,1.79,.73,col(0x825340))
    box(u+.82,h+2.49,-d*.31,.75,.2,.94,stone)
  }else{
    // Rooftop solar collector, raised tank and mounting legs.
    box(u-.6,h+1.72,1,.5,.48,2.25,trim)
    for(let k of [0,2])box(u-.6,h+1.15,k,.085,.65,.085,steel)
    for(let k=0;k<10;k++){
      const V=(x,y,t)=>vertex(p,u+x,h+y,.2*k+t)
      b.quad(V(-.61,1.82,0),V(-2.45,.72,0),V(-2.45,.72,.18),V(-.61,1.82,.18),col(0x2e485c))
    }
  }
  return {w:w+3.8,d:d+1.6}
}

function powerLine(tiles,lo,hi,s,space){
  const width=widthAt(lo)
  let last=[]
  for(let m=lo;m<Math.min(hi,current.length);m+=38){
    if(reserved(m,s)||space.gates.has(2*Math.round(m/2)+(s>0))||current.bridge?.some(([a,b])=>m>a-10&&m<b+10))continue
    const b=tiles[Math.floor(m/160)],p=at(m),u=s*(width+2.03)
    cube(b,p,u,-1.95,.235,11.05,.235,mortar)
    cube(b,p,u,8.62,2.52,.13,.13,steel)
    cube(b,p,u,.5,.26,.48,.26,col(0x272f32))
    cube(b,p,u,.77,.27,.17,.27,col(0xf4ac26))
    for(let k=0;k<3;k++){
      const x=u+(k-1)*1.07
      cube(b,p,x,8.75,.12,.28,.14,glass)
      const [X,Y,Z]=offset(p,x,9.05)
      if(last[k]){
        const [a,h,c]=last[k]
        const v=(t,r)=>[a+(X-a)*t,h+(Y-h)*t-3.42*t*(1-t)+r,c+(Z-c)*t]
        for(let i=0;i<6;i++)b.quad(v(i/6,0),v((i+1)/6,0),v((i+1)/6,.033),v(i/6,.033),wire)
      }
      last[k]=[X,Y,Z]
    }
  }
}

// The lakeside road cuts through several spurs. A level yard there would
// require excavating a cliff. Reject plots whose uphill face is too steep.
function steepShore(x,z,y){
  const a=new Int16Array(shoreLand.buffer,shoreLand.byteOffset,shoreLand.length/2)
  for(let i=0;i<a.length;i+=4){
    const dx=a[i]*.25-x,dz=a[i+1]*.25-z
    if(dx*dx+dz*dz<6*6&&a[i+2]*.05>y+6)return true
  }
  return false
}
export function villages(scene,season,space){
  const key=current.key
  // The trail survey has already rejected tight bends and occupied plots.
  // Keep to the concrete side court of the single-storey farmhouses only.
  // The central gate, doorway steps and garden trellises stay clear.
  for(const {p,s,id,m} of space.farmPads||[]){
    if(id!==1)continue
    const stroll=m>500
    resident(space,2150000+m,stroll?'walk':'person',p,-s*4.55,stroll?5.18:3.47,
      .1,stroll?0:-s*1.35,stroll?4.34:0)
  }
  const settlements=sites[key]??current.villages
  if(!settlements)return
  let seed=8461
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const groups=Array.from({length:Math.ceil(points.length/80)},()=>new Batch()),front=new Batch(),plots=[]
  function* candidates(){
    const fixed=current.anchors??clusters[onHuangsha()?'lake':key]??[]
    yield* fixed
    for(const [lo,hi] of settlements)for(let m=lo;m<hi;m+=22+rand()*18){
      if(!fixed.some(([station])=>Math.abs(station-m)<49))yield [m]
    }
  }
  for(const [m,anchor] of candidates()){
    if(key==='tian'&&Math.abs(m-22672)<62||key==='mu'&&Math.abs(m-5912)<65||key==='man'&&Math.abs(m-15226)<48)continue
    if(current.bridge?.some(([a,b])=>m>a-22&&m<b+22))continue
    const index=Math.floor(m/2),p=points[index]
    if(onHuangsha()&&(m>5400&&m<5800||m<1100))continue
    if(Math.abs(p.bend)>.019||Math.abs(p.side)>(key==='xiane'?.38:anchor?.31:.23))continue
    let s=anchor?Math.sign(anchor):key==='arrow'&&m>9160?-1:key==='xiane'||key==='lake'&&m>10000?1:rand()>.5?1:-1
    if(reserved(m,s))continue
    const hw=widthAt(index*2)
    let u=anchor??s*(hw+8.7+rand()*3.2)
    if(current.streams?.length){
      // Protect the plinth, sloped toes and the strip back to the shoulder.
      // First shorten the drive, then try the other side of the same road.
      const safe=lateral=>{
        const extent=Math.abs(lateral)+7.8
        const [x,,z]=offset(p,Math.sign(lateral)*(extent+hw)/2)
        return !space.nearRiver({x,z,c:p.c,s:p.s},(extent-hw)/2,10.6)
      }
      if(!safe(u)){
        const inset=s*(hw+8.8)
        if(Math.abs(u)>Math.abs(inset)&&safe(inset))u=inset
        else if(!reserved(m,-s)&&safe(-inset)){u=-inset;s=-s}
        else continue
      }
    }
    const [x,,z]=offset(p,u)
    if(space.roadConflict?.({...p,x,z},13,17))continue
    if(space.riverPath&&space.riverPath.some(({path})=>path.some(q=>(q.x-x)**2+(q.z-z)**2<13**2)))continue
    // Leave clearance to both legs of switchbacks and to adjacent plots.
    if(key==='wen'&&s>0&&Math.abs(m-17600)<24)continue
    if(plots.some(q=>(q.x-x)**2+(q.z-z)**2<16**2))continue
    if(points.some(q=>(q.x-x)**2+(q.z-z)**2<(hw+8.3)**2))continue
    if(key==='xiane'&&steepShore(x,z,p.y))continue
    plots.push({x,z})
    const base={...p,bank:0,y:p.y+s*p.bank*hw+.18}
    const pad={...base,access:u,m:index*2,x:x-p.c*s*1.25,z:z-p.s*s*1.25,w:6,d:7.5}
    for(let j=index-16;j<=index+16;j++){
      if(!space.pads.has(j))space.pads.set(j,[])
      space.pads.get(j).push(pad)
    }
    if(current.title)space.block({...pad,y:pad.y-.86},23,23)
    space.clear(base,u-s*1.3,17,19)
    space.clear(base,u*.55,Math.abs(u),7)
    const b=groups[Math.floor(m/160)],lane=hw*s
    const shop=highStreet(m)&&!['lake','song'].includes(key)&&plots.length%3===1
    const parking=plots.length%4===1&&!shop&&Math.abs(p.side)<.105&&Math.abs(p.bend)<.01&&
      Math.abs(p.grade)<.055&&Math.abs(u)>hw+9.3&&!reserved(m+8,s)&&
      !space.roadConflict?.({...p,x,z},14,21)&&!space.nearRiver({...p,x,z},7.6,10.5)
    const plot={space,parking,id:2100000+plots.length*4}
    const yard=farmhouse(b,front,base,s,u,shop||rand()>.53?2:1,rand,season===3,shop,false,space.lite,plot)
    if(parking&&yard.d<11.4){
      const [xx,,zz]=vertex(base,u-s*1.45,0,yard.d*.5+1.58)
      space.block({...base,x:xx,y:base.y-.48,z:zz},yard.w,3.35)
    }
    const [cx,,cz]=vertex(base,u-s*1.45,0)
    const gap=Math.abs(u)-1.45-yard.w/2-hw
    terrace(space,{...base,x:cx,z:cz},yard.w,yard.d,2.45,-s,2.25,Math.max(.1,Math.min(1.9,(gap-.55)*.65)),Math.floor(m/160))
    // Widen the entrance at the shoulder and ease into the level courtyard.
    pad.drive=(j,t)=>{
      const a=offset(points[index+j],lane,.012),v=t*t*(3-2*t)
      const z=j*(1.12+.88*(1-t)**3)
      const x=vertex(base,u-s*(1.45+yard.w/2-.16),.039,z)
      return [a[0]+t*(x[0]-a[0])+base.s*(z-2*j)*(1-t),
        a[1]+v*(x[1]-a[1]),a[2]+t*(x[2]-a[2])-base.c*(z-2*j)*(1-t)]
    }
    const color=t=>col(0x827e74).lerp(mortar,t)
    for(let j=-2;j<2;j++){
      space.gates.add((index+j)*2+(s>0))
      for(let k=0;k<5;k++){
        const t=k/5,v=(k+1)/5
        const a=pad.drive(j,t),e=pad.drive(j+1,t),L=pad.drive(j,v),R=pad.drive(j+1,v)
        b.fade(a,e,R,L,color(t),color(v))
        if(j===-2||j===1){
          const P=j<0?a:e,Q=j<0?L:R
          const toe=(p,t)=>[p[0]+base.s*j*t*.5,p[1]-1.25,p[2]-base.c*j*t*.5]
          b.fade(P,Q,toe(Q,v),toe(P,t),stone,col(0x69633b))
        }
      }
    }
  }
  if(key==='arrow')valley(groups[Math.floor(9490/160)],front,space,season,farmhouse,rand)
  for(const span of lines[key]??settlements.filter(([a,b])=>b-a>265).map(([a,b])=>[a,b,1]))powerLine(groups,...span,space)
  const mat=vc()
  space.paneLight={value:0}
  mat.onBeforeCompile=shader=>{
    shader.uniforms.paneLight=space.paneLight
    shader.uniforms.windowTint={value:glass}
    shader.vertexShader='varying vec3 buildingPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nbuildingPos=position;')
    shader.fragmentShader='varying vec3 buildingPos;uniform float paneLight;uniform vec3 windowTint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float pane=1.-step(.003,distance(vColor.rgb,windowTint));
      float warm=step(.45,fract(sin(dot(floor(buildingPos.xz/4.),vec2(71.15,33.35)))*338.7));
      // A glazing highlight at grazing angles. Night light is limited
      // to the inset glass so shutters and door frames stay in silhouette.
      float edge=1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
      outgoingLight+=pane*(warm*paneLight*vec3(.75,.37,.11)
        +edge*edge*(1.-paneLight)*vec3(.079,.115,.14));
      #include <opaque_fragment>`)
  }
  space.houses=(i,g)=>groups[i].draw(g,mat,true)
  if(front.pos.length){
    const local=({qin:'黑龙口豆腐干',man:'漫川茶楼',arrow:'山货供销',tian:'法官农家菜',ma:'麻街面馆',nan:'乡村便民店',niu:'山里人家',wen:'汽车服务',mang:'绿道客栈',dan:'丹江鱼庄',ji:'红岩客栈'})[key]||'乡村小店'
    const names=[local,'便民商店','秦岭山货','农家面馆','茶舍客栈','果蔬铺']
    const width=space.lite?512:768
    const tex=canvasMap(width,width*1.5,(c,w)=>paintShopfronts(c,w,names))
    front.draw(scene,new T.MeshLambertMaterial({map:tex,side:T.DoubleSide}))
  }
}
export function streetBlocks(scene,space,material){
  const walls=material.map(()=>new Batch()),caps=new Batch(),lots=[],sites=[]
  for(const [x,z,y,w,d,yaw] of structures.blocks){
    const p={x,y,z,c:Math.cos(yaw),s:Math.sin(yaw),bank:0}
    if(Math.abs(x+2256+(z+1659)*.36)<60)continue
    if(space.roadConflict?.(p,w,d))continue
    space.clear(p,0,w+5,d+5)
    lots.push({p,w,d})
  }
  space.blocks.push(...lots)
  return ground=>{
  for(const lot of lots){
    if(lot.skip)continue
    const depth=foundation(lot,ground)
    if(!depth){lot.skip=true;continue}
    const {p,w,d}=lot,{x,z}=p
    sites.push({p,w,d})
    const id=Math.abs(Math.round(x+z)),b=walls[id%4]
    cube(caps,p,0,-depth,w+.86,depth,d+.86,mortar)
    const h=(2+Math.floor(Math.abs(Math.sin(x*4+z))*3))*3.15
    const wall=col([0xf1ede1,0xd5c2af,0xd0d3cb][Math.abs(Math.floor(x))%3])
    for(const s of [-1,1]){
      const W=w/2*s,D=d/2*s,V=(a,g,k)=>vertex(p,a,g,k)
      const u=((id+s)&3)/4,v=((id*3+s)&7)/8
      b.quad(V(-W,-6,D),V(W,-6,D),V(W,h,D),V(-W,h,D),wall,u,v-6/25.2,u+Math.round(w/3)/4,v+h/25.2)
      b.quad(V(W,-6,D),V(W,-6,-D),V(W,h,-D),V(W,h,D),wall,u,v-6/25.2,u+Math.round(d/3)/4,v+h/25.2)
      if(!space.lite&&w>10&&d>8){
        const bay=Math.min(w*.19,3.7)
        cube(caps,p,0,.02,bay,h+.51,.38,id%3?mortar:tile,D)
        cube(caps,p,0,.34,bay*.59,h-.71,.12,glass,D+s*.19)
        cube(caps,p,0,2.7,bay+.75,.22,1.11,trim,D)
      }
    }
    cube(caps,p,0,h-.22,w+.49,.31,d+.49,stone)
    cube(caps,p,0,h,w*.3,1.9,d*.34,mortar)
    if(!space.lite)cube(caps,p,0,h+1.89,w*.3+.36,.14,d*.34+.36,trim)
  }
  linkPremises(space,lots,ground,()=>caps)
  walls.forEach((b,i)=>b.draw(scene,material[i],true))
  const mesh=caps.draw(scene,vc(),true)
  if(mesh){mesh.name="North Ring foundations";mesh.userData.sites=sites}
  }
}
