import {MeshLambertMaterial,DoubleSide,BufferAttribute} from 'three'
import {col,vertex} from './geometry.js'
import {canvasMap} from './car.js'

// Share one print sheet with the entrance signs. Only shop glass, signs
// and lamp diffusers get a small night contribution, never the pavement.
const paper=col(0xffffff),steel=col(0x394653),alloy=col(0xa6b2b5),brass=col(0xe9ac41)
const face=(batch,a,b,c,d,x,y,w,h,size=1024)=>batch.quad(a,b,c,d,paper,
  (x+2)/size,1-(y+h-2)/size,(x+w-2)/size,1-(y+2)/size)
// Both sheets reserve their lower left corner for lit diffusers.
const light=(art,a,b,c,d)=>art.quad(a,b,c,d,paper,.006,.006,.012,.012)

export function display(scene,batch,space,map){
  const mat=new MeshLambertMaterial({map,side:DoubleSide})
  const dusk=space.paneLight??={value:0}
  mat.customProgramCacheKey=()=>'stop glass and prints'
  mat.onBeforeCompile=shader=>{
    shader.uniforms.duskLight=dusk
    shader.fragmentShader='uniform float duskLight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 ink=diffuseColor.rgb;
      outgoingLight+=ink*vec3(.76,.68,.52)*duskLight*(.39+.61*smoothstep(.08,.78,ink.r));
      if(max(vMapUv.x,vMapUv.y)<.016)outgoingLight+=vec3(.83,.87,.88)*duskLight;
      #include <opaque_fragment>`)
  }
  batch.draw(scene,mat).name='Stop artwork'
}

export function stopSheet(compact,fuelName){
  const n=compact?768:1024
  return canvasMap(n,n,c=>{
    c.scale(n/1024,n/1024)
    const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
    c.textAlign='center'
    const text=['P   停车休息',fuelName?fuelName+'加油站':'加 油 站','天竺山服务区','北宽坪驿站','EV   充电区','便 民 商 店','休 息 大 厅','骑 行 补 给']
    for(let i=0;i<8;i++){
      rect(0,i*80,1024,80,['#16486b','#af2724','#11564e','#71472c'][i%4])
      c.fillStyle='#fff9e2';c.font='bold 67px Microsoft YaHei, sans-serif'
      c.save();c.translate(512,i*80+63);c.scale(1.39,1)
      c.fillText(text[i].split('').join(' '),0,0,672)
      c.restore()
    }
    // An opaque window impression with the floor, counter and mountains
    // offset behind the mullions. No alpha sorting or second interior mesh.
    for(const service of [0,1]){
      const y=640+192*service
      c.save();c.translate(0,y)
      const g=c.createLinearGradient(0,0,0,192)
      g.addColorStop(0,'#2e393e');g.addColorStop(.43,'#688088');g.addColorStop(1,'#283b3f')
      rect(0,0,768,192,g)
      for(let j=0;j<8;j++){
        const x=j*96
        rect(x+23,21,51,4,'#fff3cb')
        rect(x+32,33,31,2,'#bbc1b6')
        if(j===3||j===4)continue
        if(service){
          rect(x+7,55,82,77,'#294648')
          for(let k=0;k<9;k++)rect(x+12+k*8,58,3,71,'#8e7054')
          rect(x+17,108,61,33,j%2?'#a47b54':'#80624b')
          rect(x+8,127,78,18,'#463f38')
          rect(x+21,145,5,22,'#242f37');rect(x+72,145,5,22,'#242f37')
        }else{
          rect(x+4,59,88,88,'#25373a')
          for(let i=0;i<3;i++){
            for(let k=0;k<9;k++)rect(x+9+k*8,69+i*24+k%4,6,17-k%4,
              ['#a44638','#d6b274','#6c908b','#af804e','#d6cfb7'][(j+i*3+k*4)%5])
            rect(x+7,86+i*24,82,4,'#979482')
          }
        }
      }
      c.fillStyle='rgba(18,42,43,.38)';c.beginPath();c.moveTo(0,192)
      for(let x=0;x<=768;x+=4)c.lineTo(x,67+18*Math.cos(x*.034)+8*Math.sin(x*.13)+3*Math.cos(x*1.5))
      c.lineTo(768,192);c.fill()
      c.fillStyle='rgba(189,220,233,.12)'
      for(let i=0;i<4;i++){
        c.beginPath();const x=i*192+92
        c.moveTo(x,0);c.lineTo(x+33,0);c.lineTo(x-58,192);c.lineTo(x-91,192);c.fill()
      }
      rect(768,0,256,192,'#1d3844')
      c.font='bold 83px Arial';c.fillStyle='#ffefcf'
      c.fillText(service?'02':'01',896,82)
      rect(768,104,256,88,service?'#ebba32':'#167a69')
      c.font='bold 63px Arial';c.fillStyle=service?'#322c24':'#f6f5ed'
      c.fillText(service?'95 #':'92 #',896,170)
      c.restore()
    }
    rect(0,1006,18,18,'#fffeef')
  })
}

// Deck UVs are specified in real metres. The seamless approach at u=-6.5
// follows the existing ramp color, even on the opposite side of the road.
const decks=new WeakMap()
function deckTexture(scene,compact,parking){
  const local=decks.get(scene)??{}
  if(local[parking])return local[parking]
  decks.set(scene,local)
  const n=compact?256:512
  const texture=canvasMap(n,n,c=>{
    c.scale(n/512,n/512)
    let seed=781
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    const rect=(x,y,w,h,tint)=>{c.fillStyle=tint;c.fillRect(x,y,w,h)}
    rect(0,0,512,512,'white')
    c.save();c.translate(8,8)
    // 36 px across the lane, 18 px along it, gutter at each edge.
    c.scale(36,18);c.translate(6.5,13.5)
    for(let i=-4;i<=4;i++){
      for(let a=0;a<4;a++){
        const x=-6.5+3.25*a,y=3*i-1.5
        rect(x,y,3.25,3,'rgba(38,45,52,'+(.025+rand()*.035)+')')
        rect(x,y,.029,3,'#b3b1ac')
      }
      rect(-6.5,3*i-1.5,13,.048,'#acaaa4')
    }
    for(let j=0;j<1800;j++)rect(rand()*13-6.5,rand()*27-13.5,.014+rand()*.065,.024+rand()*.065,'#cbc9c7')
    for(const side of [-1,1]){
      const x=-2.65+side*.89
      const band=c.createLinearGradient(x-.39,0,x+.39,0)
      band.addColorStop(0,'#69686700');band.addColorStop(.5,'#69686725');band.addColorStop(1,'#69686700')
      rect(x-.39,-12.6,.78,25.2,band)
    }
    if(parking)for(let i=-4;i<4;i++){
      const y=2.74*(i+.5)
      for(const j of [-1,1])for(let k=0;k<5;k++){
        const x=rand()*2.1
        rect(x,y+j*.88+rand()*.12-.08,2+rand()*.8,.09,'#554a3d0e')
      }
    }
    const fade=c.createLinearGradient(-6.5,0,-4.9,0)
    fade.addColorStop(0,'white');fade.addColorStop(1,'#ffffff00')
    rect(-6.5,-13.5,1.6,27,fade)
    c.restore()
    rect(482,0,30,512,'white')
  })
  texture.anisotropy=compact?1:4
  local[parking]=texture
  return texture
}

export function pavementFinish(mesh,scene,compact,lot,deck){
  const uv=new Float32Array(mesh.geometry.attributes.position.count*2)
  uv.fill(.975)
  const a=8/512,b=(8+13*36)/512,d=1-8/512,e=1-(8+27*18)/512
  const l=lot.s>0?a:b,r=lot.s>0?b:a
  uv.set([l,d,r,d,r,e,l,e],deck*2)
  mesh.geometry.setAttribute('uv',new BufferAttribute(uv,2))
  mesh.material.map=deckTexture(scene,compact,lot.kind==='parking')
}

// One irregular hedgerow strip above the planter curb. The profile rolls
// over the coping and stays within the existing obstacle dimension.
export function hedge(b,p,s,compact,x,d,y,length,depth,seed){
  const n=Math.ceil(length/(compact?.91:.48)),colors=[0x486039,0x66834d,0x728848,0x526c3d].map(col)
  let previous
  for(let i=0;i<=n;i++){
    const u=x+length*(i/n-.5),h=.41+.104*Math.sin(seed+i*2.6)+.08*Math.sin(i*5.19)
    const base=typeof y==='function'?y(u):y
    const v=(k,t)=>vertex(p,s*u,base+t,d+depth*k)
    const row=[v(-.39,0),v(-.49,h*.58),v(-.18,h),v(.24,h+.026),v(.5,h*.59),v(.37,0)]
    if(previous){
      for(let k=0;k<5;k++)b.quad(previous[k],row[k],row[k+1],previous[k+1],colors[(k===2?2:k===1||k===3?1:0)+(i%3===1?1:0)])
    }
    if(i===0||i===n){
      b.quad(row[0],row[1],row[4],row[5],colors[0])
      b.quad(row[1],row[2],row[3],row[4],colors[1])
    }
    previous=row
  }
}

// Static detail on the existing 13 x 27 m platform. Paint and the drain
// gratings stay flush with the slab. Do not obstruct the returning aisle.
export function forecourt(b,signs,lot,box,compact,trim){
  const {p,s,kind}=lot
  const v=(u,y,d)=>vertex(p,s*u,y,d)
  const plate=(u,y,z,w,h,x,dy,sw,sh)=>{
    const a=z+s*w/2,c=z-s*w/2
    face(signs,v(u,y,a),v(u,y,c),v(u,y+h,c),v(u,y+h,a),x,dy,sw,sh)
  }
  const strip=(u,h,z,w,l,tint)=>b.quad(v(u-w/2,h,z-l/2),v(u+w/2,h,z-l/2),v(u+w/2,h,z+l/2),v(u-w/2,h,z+l/2),tint)
  const stone=col(0xb7b4a9),cold=col(0xd5d7d0),ink=col(0x242b2e)
  const service=kind==='service',parking=kind==='parking'
  const meter=(u,d,grade)=>{
    if(grade)plate(u-.296,1.745,d,.69,.242,768,grade===92?744:936,256,88)
    for(const k of [-1,1]){
      // Socket handle, trigger and a recessed protective rail.
      box(u-.303,.512,d+.289*k,.083,.377,.084,steel)
      box(u-.347,.721,d+.289*k,.085,.146,.091,grade?brass:alloy)
    }
    if(!compact){
      for(let j=0;j<4;j++)box(u-.282,.375+j*.049,d,.035,.024,.37,ink)
      for(let j=0;j<5;j++)box(u-.335,1.089,d+.093*(j-2),.014,.066,.058,j===4?trim:alloy)
    }
    const x=u-.391
    light(signs,v(x,1.493,d-.162),v(x,1.493,d+.162),v(x,1.514,d+.162),v(x,1.514,d-.162))
  }
  // Low parapet with a stone sill, paving edge and inset drains.
  box(6.14,.70,0,.48,.095,25.62,stone)
  for(const k of [-1,1]){
    box(0,.443,k*13,12.96,.079,.672,stone)
    hedge(b,p,s,compact,0,k*13,.515,12.46,.63,p.x*1.4+k)
    strip(.1,.086,k*12.54,12.32,.143,cold)
    for(const x of [-3.64,3.78]){
      const z=k*12.19
      strip(x,.087,z,1.58,.31,ink)
      const n=compact?7:13
      for(let i=0;i<n;i++)strip(x-.78+1.56*(i+.5)/n,.091,z,.61/n,.29,alloy)
    }
    const post=k===-s?-.92:-5.8
    box(post,.074,k*12.15,.16,.56,.16,alloy)
    box(post,5.265,k*12.15,1.37,.118,.559,steel)
    light(signs,v(post+.12,5.26,k*12.15-.194),v(post+1.15,5.26,k*12.15-.194),
      v(post+1.15,5.26,k*12.15+.194),v(post+.12,5.26,k*12.15+.194))
  }
  if(parking){
    meter(5.21,8.21)
    // Photovoltaic canopy edge, segmented aluminum frame, wall joints.
    for(const k of [-1,1]){
      box(2.55,3.46,7.89+k*2.9,5.62,.23,.08,trim)
      box(4.44,.08,7.89+k*2.34,.243,.43,.24,alloy)
      box(4.44,.51,7.89+k*2.34,.248,.093,.246,brass)
      const d=7.89+k*1.72
      box(2.28,3.27,d,3.3,.105,.33,alloy)
      light(signs,v(.74,3.265,d-.114),v(3.82,3.265,d-.114),v(3.82,3.265,d+.114),v(.74,3.265,d+.114))
    }
    for(let j=-5;j<=5;j++)box(5.906,.08,j*2.36,.072,.62,.134,stone)
    box(5.91,.119,0,.085,.112,25.24,steel)
    // Stencilled bay numbers face a driver heading into the stalls.
    const segments=[6,91,79,102,109,125,7,127]
    const bars=[[.183,0,.041,.22],[.09,-.107,.194,.039],[-.09,-.107,.194,.039],
      [-.18,0,.041,.22],[-.09,.107,.194,.039],[.09,.107,.194,.039],[0,0,.041,.22]]
    for(let j=-4;j<4;j++){
      const d=(j+.5)*2.74
      strip(.39,.109,d-1.31,.54,.095,cold)
      for(const k of [-1,1])box(5.13,.227,d+k*.45,.236,.015,.26,steel)
      const digit=segments[j+4]
      for(let i=0;i<7;i++)if((digit>>i)&1){
        const [x,t,w,l]=bars[i]
        strip(.924+x,.09,d+s*t,w,l,cold)
      }
      if(j>=2){
        // Bolt and two staggered bars indicate the charging bays.
        const xy=(u,t)=>v(u,.11,d+t)
        b.quad(xy(2.91,.74),xy(1.99,-.06),xy(2.7,-.06),xy(3.54,.74),cold)
        b.quad(xy(2.38,.095),xy(2.96,-.79),xy(3.01,-.79),xy(2.95,.095),cold)
      }
    }
    return
  }
  // A dark soffit and inset luminaires seal the old open-bottom canopy.
  strip(.78,5.223,0,10.21,20.21,col(0xcac8bb))
  box(-4.36,5.39,0,.07,.098,20.25,brass)
  box(-4.36,5.28,0,.075,.076,20.25,trim)
  for(const k of [-1,1]){
    const d=6.2*k,pillar=service?5.64:.7
    if(service)meter(5.02,d)
    else for(const j of [-1,1])meter(.66,d+j*1.45,j===k?92:95)
    box(.78,5.4,k*10.118,10.29,.078,.075,brass)
    box(.78,5.266,k*10.118,10.29,.082,.069,trim)
    box(-4.368,5.5,k*3.48,.048,.86,.076,cold)
    // A pair of chevrons at the returns. The service station has a
    // narrower white inlay in place of the petrol canopy's amber band.
    for(let j=0;j<3;j++){
      const z=k*(8.36+j*.41)
      b.quad(v(-4.366,5.53,z),v(-4.366,5.53,z+.21*k),v(-4.366,6.345,z+.59*k),v(-4.366,6.345,z+.38*k),
        j===2?cold:brass)
    }
    for(const [y,w,h,c] of [[.085,.642,.15,alloy],[.94,.64,.18,brass],[1.12,.603,.055,alloy],[4.15,.627,.17,brass],[4.99,.87,.222,alloy]]){
      box(pillar,y,d,w,h,w+.035,c)
    }
    box(pillar-.278,3.03,d,.105,.72,.637,trim)
    plate(pillar-.34,3.175,d,.604,.318,768,d*s<0?640:832,256,102)
    if(!compact)for(const dz of [-.254,.254])box(pillar-.264,1.23,d+dz,.038,1.78,.047,alloy)
    // Shopper windows sit inside their jambs. Fluted end walls and the
    // downpipe on the outside corners catch light on an oblique approach.
    box(4.72,.081,3.738*k,2.89,.27,.075,steel)
    box(4.72,2.8,3.748*k,2.98,.24,.066,trim)
    const count=compact?4:10
    for(let j=0;j<count;j++)box(3.43+(2.56*j)/(count-1),.35,3.74*k,.059,2.45,.066,stone)
    box(3.14,.09,3.49*k,.216,3.04,.19,alloy)
    box(3.16,.091,2.17*k,.216,.27,2.54,steel)
    box(3.095,2.22,2.168*k,.087,.062,2.54,alloy)
    box(3.009,.99,.14*k,.066,.66,.043,cold)
    for(const y of [.996,1.586])box(3.06,y,.14*k,.1,.038,.042,cold)
    for(const a of [-1,1]){
      const z=d+a*1.54
      // Recessed diffusers sit under each light fixture.
      box(.6,5.05,z,5.96,.066,.42,alloy)
      light(signs,v(-2.21,5.043,z-.124),v(3.41,5.043,z-.124),v(3.41,5.043,z+.124),v(-2.21,5.043,z+.124))
      if(service){
        strip(2.85,.075,d+a*.92,4.06,1.74,col(0x34675f))
        if(!compact)for(let j=0;j<4;j++)strip(1.14+j*.73,.092,d+a*1.65,.42,.086,cold)
      }else{
        box(.63,.229,d+a*2.75,.64,.013,.216,steel)
        strip(.658,.082,d+a*1.36,1.32,2.63,col(0xa39e8a))
      }
    }
    if(!compact)for(let j=1;j<=4;j++)box(.78,5.196,k*j*2,10.05,.036,.041,alloy)
  }
  plate(3.146,.247,0,6.85,2.36,0,service?832:640,768,192)
  box(4.68,3.472,0,3.06,.091,7.57,steel)
  box(3.22,2.82,0,.199,.623,7.32,trim)
  box(2.481,2.71,0,.052,.066,7.48,brass)
  box(3.11,.089,0,.21,.066,1.81,alloy)
  box(3.109,.874,0,.066,.063,6.84,brass)
  for(let j=-4;j<=4;j++)box(3.112,.216,j*.857,.14,2.473,.078,steel)
  for(let j=0;j<7;j++)strip(-.93,.092,(j-3)*.44,1.97,.22,cold)
}

function busSheet(name,color,compact){
  const n=compact?384:512
  return canvasMap(n,n,c=>{
    c.scale(n/512,n/512)
    const rect=(x,y,w,h,tint)=>{c.fillStyle=tint;c.fillRect(x,y,w,h)}
    const text=(label,x,y,size,max,tint)=>{
      c.fillStyle=tint;c.font='bold '+size+'px Microsoft YaHei, sans-serif'
      c.fillText(label,x,y,max)
    }
    c.textAlign='center'
    rect(0,0,512,512,'#f4f3e9')
    rect(0,0,192,103,color);rect(0,101,192,6,'#e1ac4f')
    text('1 路',96,49,42,165,'white');text('商 洛 公 交',96,88,26,174,'#f1faef')
    text(name,96,169,40,172,'#143e34')
    text('港湾停靠站',96,277,26,172,color)
    rect(19,302,154,3,color)
    text('先下后上',96,353,26,174,color);text('有序乘车',96,401,26,174,color)
    rect(192,0,320,51,color)
    text(name+'站',352,39,36,285,'white')
    // Frosted landscape film, repeated on the two wind screens.
    const glass=c.createLinearGradient(0,51,0,256)
    glass.addColorStop(0,'#475f67');glass.addColorStop(.47,'#97b5b9');glass.addColorStop(1,'#556d70')
    rect(192,51,320,205,glass)
    for(let j=0;j<3;j++){
      c.fillStyle=['#819ea4','#64878c','#3c6469'][j];c.beginPath();c.moveTo(192,256)
      for(let x=0;x<=320;x+=4)c.lineTo(192+x,139+20*j+15*Math.cos(.041*x+j*2)+4*Math.sin(x*.22))
      c.lineTo(512,256);c.fill()
    }
    for(let i=0;i<3;i++){
      c.fillStyle='rgba(212,235,244,.1)';const x=272+i*97
      c.beginPath();c.moveTo(x,52);c.lineTo(x+28,52);c.lineTo(x-48,255);c.lineTo(x-76,255);c.fill()
    }
    rect(192,260,320,51,color)
    text('商洛公交  ·  1 路',352,296,28,271,'white')
    text(name,352,362,38,268,'#163439')
    text('文明候车　安全出行',352,476,24,278,color)
    for(const [x,y,d] of [[24,217,36],[222,411,65]]){
      rect(x,y-3,d*4,6,color)
      for(let j=0;j<5;j++){
        c.fillStyle=j===2?'#d46634':color
        c.beginPath();c.arc(x+d*j,y,j===2?12:7,0,Math.PI*2);c.fill()
        c.fillStyle='#fdfae8';c.beginPath();c.arc(x+d*j,y,3,0,Math.PI*2);c.fill()
      }
    }
  })
}

export function busShelter(scene,space,b,art,p,s,box,name,cream,gold,wood){
  const compact=space.mobile||space.modelLite
  const color=name.startsWith('黄沙')?'#125a53':name.startsWith('黑龙')?'#275473':'#815335'
  const green=col(color),dark=steel
  const v=(u,y,d)=>vertex(p,s*u,y,d*s)
  const decal=(u,h,d,w,r,x,y,X,Y)=>{
    const a=d+w/2,e=d-w/2
    face(art,v(u,h,a),v(u,h,e),v(u,h+r,e),v(u,h+r,a),x,y,X,Y,512)
  }
  for(const d of [-5,-2.5,0,2.5,5]){
    box(2.82,-.25,d,.126,3.5,.136,dark)
    box(2.82,-.16,d,.226,.43,.225,alloy)
    box(1.84,3.03,d,2.36,.096,.09,dark)
    // Triangular brace below each cantilevered roof rail.
    for(const k of [-1,1]){
      const a=d+k*.047
      b.quad(v(2.77,2.52,a),v(1.64,3.035,a),v(1.84,3.035,a),v(2.77,2.646,a),steel)
    }
  }
  for(const d of [-3.75,-1.25,1.25,3.75]){
    box(2.81,.43,d,.052,2.43,2.34,dark)
    decal(2.772,.496,d,2.26,2.246,192,51,320,205)
    if(d===-1.25){
      box(2.702,.903,d,.114,1.65,2.045,dark)
      decal(2.632,.943,d,1.94,1.553,192,259,320,253)
    }else box(2.74,1.48,d,.026,.055,2.33,cream)
    for(const u of [1.65,1.88,2.11])box(u,.51,d,.19,.077,2.334,wood)
    for(const k of [-.84,.84]){
      box(1.89,-.16,d+k,.34,.67,.092,dark)
      if(!compact)box(1.88,-.1,d+k,.61,.175,.21,alloy)
    }
    for(let j=0;j<(compact?1:3);j++)box(2.212+j*.035,.644+j*.115,d,.078,compact?.29:.088,2.33,wood)
    if(!compact)for(const k of [-.86,.86])box(2.22,.48,d+k,.08,.49,.074,steel)
    else box(2.207,.48,d,.082,.187,1.72,steel)
  }
  for(const k of [-1,1]){
    const a=k*5.012
    box(1.224,-.17,a,.085,3.241,.107,steel)
    for(const y of [.37,2.744])box(1.989,y,a,1.51,.087,.111,dark)
    face(art,v(1.254,.43,a),v(2.786,.43,a),v(2.786,2.778,a),v(1.254,2.778,a),192,51,320,205,512)
    box(2.015,1.42,a,1.54,.053,.068,cream)
  }
  // Continuous curved sheet, sealed end caps, rolled fascia with stop name.
  const N=compact?4:8
  const roof=(i,h,d)=>v(.36+2.66*i/N,3.13+.21*Math.sin(i*Math.PI/N)+h,d)
  for(let i=0;i<N;i++){
    for(const h of [0,.072])b.quad(roof(i,h,-5.76),roof(i,h,5.76),roof(i+1,h,5.76),roof(i+1,h,-5.76),h?green:alloy)
    for(const d of [-5.76,5.76])b.quad(roof(i,0,d),roof(i,.072,d),roof(i+1,.072,d),roof(i+1,0,d),green)
  }
  box(.374,3.012,0,.092,.24,11.52,green)
  box(.347,3.016,0,.119,.049,11.54,gold)
  box(3.023,3.012,0,.112,.226,11.52,steel)
  box(.339,2.848,0,.18,.608,3.86,green)
  decal(.236,2.87,0,3.78,.562,192,0,320,51)
  for(const d of [-3.6,0,3.6]){
    box(1.55,3,d,.29,.06,2.2,cream)
    light(art,v(1.45,2.99,d-1),v(1.66,2.99,d-1),v(1.66,2.99,d+1),v(1.45,2.99,d+1))
  }
  box(1,-.22,-7,.11,3.19,.11,dark)
  box(1,1,-7,.23,1.84,.85,cream)
  box(1,2.51,-7,.25,.51,.94,green)
  decal(.862,1.02,-7,.9,1.99,0,0,192,448)
  display(scene,art,space,busSheet(name,color,compact))
}
