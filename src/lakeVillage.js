import {col,cube,vc,vertex,roundedBlock} from './geometry.js'
import {canvasMap} from './car.js'
import {distanceFade} from './transition.js'

// The four lots share a single procedural sheet. Keeping the opaque glass
// in the same batch avoids sorting overlapping panes in wet weather.
function paint(c,w){
  c.scale(w/1024,w/1024)
  let seed=469
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const fill=(x,y,W,H,color)=>{c.fillStyle=color;c.fillRect(x,y,W,H)}
  const stroke=(x,y,W,H,color,s)=>{c.lineWidth=s;c.strokeStyle=color;c.strokeRect(x,y,W,H)}
  const gradient=(y,h,a,b)=>{
    const g=c.createLinearGradient(0,y,0,y+h)
    g.addColorStop(0,a);g.addColorStop(1,b)
    return g
  }
  c.textAlign='center';c.textBaseline='middle'
  fill(0,0,1024,1024,'#564538')
  const text=['湖畔农家菜','仙娥客栈','山里人家','鱼庄']
  for(let i=0;i<4;i++){
    const y=i*64
    const bg=['#673226','#304f4f','#4d3322','#873725'][i]
    fill(0,y,512,64,bg)
    for(let j=0;j<130;j++)fill(rand()*512,y+rand()*63,24,1,'#10070026')
    stroke(7,y+5,498,54,'#d7b883',1.7)
    for(const x of [54,458]){
      c.save();c.translate(x,y+32);c.rotate(Math.PI/4)
      stroke(-9,-9,18,18,'#e4c387',2);fill(-4,-4,8,8,'#e4c387');c.restore()
    }
    c.font='bold 40px KaiTi,STKaiti,serif'
    const label=text[i]
    ;[...label].forEach((t,j)=>{
      const x=256+51*(j-(label.length-1)/2)
      c.fillStyle='#231714';c.fillText(t,x+2,y+34)
      c.fillStyle='#ffe6ae';c.fillText(t,x,y+32)
    })
  }
  // Double door, recessed timber panels and a small transom.
  fill(512,0,256,256,'#372922')
  for(let i=0;i<2;i++){
    const x=520+i*120
    fill(x,8,112,246,'#745543')
    fill(x+9,18,94,166,gradient(18,166,'#5d7881','#1b272b'))
    for(let k=0;k<3;k++)fill(x+8,44+k*48,96,4,'#563b2d')
    fill(x+55,13,4,172,'#583f2c')
    stroke(x+11,197,90,44,'#422b21',5)
    fill(x+(i?9:98),122,6,46,'#e6c898')
  }
  // Warm paper shade and brass rim for small porch lights.
  fill(768,0,256,256,'#f7ca76')
  for(let i=0;i<18;i++)fill(768,i*15,256,2,'#d6974c')
  // Inscribed fascia above the maintenance door, separate from the lamps.
  fill(768,0,256,48,'#254553')
  c.font='bold 29px Microsoft YaHei, sans-serif'
  c.fillStyle='#efeada'
  c.fillText('二 龙 山 水 电 站',896,24)
  for(let i=0;i<4;i++){
    const x=256*i,frame=['#e5e0d4','#9f9989','#624a36','#bec5bf'][i]
    fill(x,256,256,256,'#252e30')
    fill(x+9,264,238,236,gradient(264,236,'#647f8b','#1e2c34'))
    // Clouded hills and curtains give each window a different depth.
    for(let j=0;j<238;j++){
      const y=319+21*Math.sin(j*.032+i*2)+7*Math.sin(j*.091)+rand()*6
      fill(x+9+j,y,1,500-y,'#11242160')
    }
    for(const s of [-1,1])for(let j=0;j<17+i*5;j++){
      const dx=x+(s<0?11+j*2:243-j*2)
      fill(dx,268,2.2,226,j%5<2?'#aaa89a94':'#d6ccc1a3')
    }
    fill(x+10,269,236,47,gradient(269,47,'#100f0e99','#10101000'))
    stroke(x+10,266,236,235,frame,6)
    for(let k=1;k<=(i===2?3:1);k++)fill(x+256*k/(i===2?4:2)-3,266,6,234,frame)
    fill(x+9,318,237,6,frame)
    if(i===3)for(let j=1;j<5;j++)fill(x+10,318+j*34,236,3,'#9daba6')
    fill(x+9,493,238,5,'#6e6c60')
  }
  // Roughcast infill, fine ceramic facing and a shaded row under the eaves.
  for(let i=0;i<2;i++){
    const x=i*512
    fill(x,512,512,256,'#f3f1ea')
    if(i){
      for(let j=0;j<256;j+=10)fill(x,512+j,512,1,'#d9d8cc')
      for(let j=0;j<512;j+=21)fill(x+j,512,1,256,'#deddd6')
    }
    fill(x,512,512,52,gradient(512,52,'#231d1670','#231d1600'))
    fill(x,726,512,42,gradient(726,42,'#73685800','#73685837'))
    for(let j=0;j<96;j++)fill(x+rand()*510,518,1,12+rand()*62,'#3028170a')
  }
  // Fired grey tiles, then random-bond stone for the plinth.
  fill(0,768,512,256,'#423f39')
  for(let j=0;j<16;j++)for(let i=0;i<32;i++){
    const y=768+j*16,x=i*16
    fill(x,y,16,15,gradient(y,15,'#9ca1a1','#656b6c'))
    fill(x,y,2,16,'#55595a');fill(x+3,y,3,15,'#b2b5af')
    if(rand()>.5)fill(x,y,16,14,'#42392423')
  }
  for(let j=0;j<10;j++){
    let x=512
    while(x<1024){
      const width=26+rand()*51,y=768+j*26
      fill(x+1,y+1,width-2,24,['#b8b09f','#c2b9a7','#a7a49b','#aaa490','#a79b8e'][Math.floor(rand()*5)])
      fill(x+1,y+1,width-1,1,'#cec7bd');x+=width
    }
  }
  for(let j=0;j<(w<1024?9500:38500);j++)fill(rand()*1024,512+rand()*512,1.4,1.2,rand()<.5?'#30251321':'#ffffff33')
}

const white=col(0xffffff),tin=col(0x484f50),cream=col(0xebe6d9),base=col(0x8e8b7d)
const wood=col(0x624332),steel=col(0x44545a),iron=col(0x263439),brass=col(0xc79b57)
const posts=[col(0x6d4031),col(0x43605b),col(0x705342),col(0x8a4635)]
const atlas=(batch,a,b,c,d,x,y,w,h,color=white)=>batch.quad(a,b,c,d,color,
  (x+3)/1024,1-(y+h-3)/1024,(x+w-3)/1024,1-(y+3)/1024)

export function drawArt(scene,batch,space,compact){
  const mat=distanceFade(vc(),compact?141:236,compact?208:318)
  const n=compact?512:1024
  mat.map=canvasMap(n,n,paint)
  mat.map.anisotropy=compact?2:4
  const original=mat.onBeforeCompile,key=mat.customProgramCacheKey()
  mat.customProgramCacheKey=()=>key+':tailrace'
  const night=space.paneLight??={value:0}
  mat.onBeforeCompile=function(shader,renderer){
    original.call(this,shader,renderer)
    shader.uniforms.tailDusk=night
    shader.fragmentShader='uniform float tailDusk;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      if(vMapUv.y>.5){
        // Only the panes, porch lamps and gold lettering emit light.
        vec3 a=diffuseColor.rgb;
        float lit=step(.752,vMapUv.y)*smoothstep(.24,.8,a.r);
        float glass=(1.-step(.75,vMapUv.y))*smoothstep(.008,.064,a.b-a.r);
        float warm=step(.25,vMapUv.x)*(1.-step(.75,vMapUv.x));
        outgoingLight+=tailDusk*(lit*a*.96+glass*warm*vec3(.49,.265,.097));
        float edge=1.-abs(dot(normal,normalize(vViewPosition)));
        outgoingLight+=glass*(.012+.13*edge*edge)*(1.-tailDusk)*vec3(.47,.64,.78);
      }
      #include <opaque_fragment>`)
  }
  const mesh=batch.draw(scene,mat,true)
  mesh.name='Xiane shopfronts'
}

export function porchLamp(art,p,x,y,z,w,h){
  const v=(u,k,d)=>vertex(p,x+u,y+k,z+d)
  for(const s of [-1,1]){
    const r=s*w*.5
    atlas(art,v(r,0,-r),v(r,0,r),v(r,h,r),v(r,h,-r),768,52,256,204)
    atlas(art,v(r,0,r),v(-r,0,r),v(-r,h,r),v(r,h,r),768,52,256,204)
  }
}

export function stationPlate(art,p){
  const v=(y,z)=>vertex(p,5.598,y,z)
  atlas(art,v(5.47,-2.4),v(5.47,2.4),v(6.34,2.4),v(6.34,-2.4),768,0,256,48)
}

export function guestHouse(b,detail,art,p,i,compact){
  const accent=posts[i],v=(x,y,z)=>vertex(p,x,y,z)
  const box=(x,y,z,w,h,d,c)=>cube(detail,p,x,y,w,h,d,c,z)
  const stone=(x,y,z,w,h,d,c)=>cube(b,p,x,y,w,h,d,c,z)
  const N=[2,3,2,2][i],span=[6.45,6,5.72,6.15][i],top=3.61+(N-1)*3.03
  const stucco=col([0xeee9dd,0xe3e6e3,0xe5d2b2,0xf5ede3][i]),style=i%2
  const wall=(a,z,r,dx,dz)=>{
    const point=(u,y)=>v(a+dx*u,y,z+dz*u)
    const front=(lo,hi)=>atlas(art,point(-r,lo),point(r,lo),point(r,hi),point(-r,hi),512*style,512,512,256,stucco)
    atlas(art,point(-r,.13),point(r,.13),point(r,.76),point(-r,.76),512,768,512,256,base)
    front(.76,3.61)
    for(let j=1;j<N;j++)front(3.61+(j-1)*3.03,3.61+j*3.03)
  }
  wall(-2.8,0,span,0,-1);wall(5.6,0,span,0,1)
  for(const s of [-1,1])wall(1.4,s*span,4.2,-s,0)
  const windowAt=(x,z,dx,dz,nx,nz,y,width,h,id)=>{
    const P=(u,k,d)=>v(x+dx*u+nx*d,y+k,z+dz*u+nz*d)
    const r=width*.5
    detail.quad(P(-r-.065,-.07,.022),P(r+.065,-.07,.022),P(r+.065,h+.09,.022),P(-r-.065,h+.09,.022),iron)
    atlas(art,P(-r,0,.043),P(r,0,.043),P(r,h,.043),P(-r,h,.043),id*256,256,256,256)
    box(x+nx*.12,y-.12,z+nz*.12,dx?width+.31:.25,.11,dz?width+.31:.25,cream)
    if(!compact)box(x+nx*.088,y+h+.069,z+nz*.088,dx?width+.19:.18,.065,dz?width+.19:.18,tin)
  }
  const bays=i===1?4:3
  for(let j=0;j<N;j++){
    const y=j?3.61+(j-1)*3.03+.73:.83
    for(const s of [-1,1]){
      for(const x of [i===3?-.92:-.53,3.08])
        windowAt(x,s*span,1,0,0,s,y,1.68,1.72,(i+j+(x>0?1:0))%4)
      if(!j)windowAt(-2.8,s*3.38,0,-1,-1,0,.82,3.33,1.89,(i+2)%4)
    }
    if(j)for(let k=0;k<bays;k++){
      const z=(k-(bays-1)/2)*(bays===3?3.85:2.78)
      windowAt(-2.8,z,0,-1,-1,0,y,bays===3?2.33:1.76,1.72,(i+j+k)%4)
    }
    if(!compact)for(let k=-1;k<=1;k++)windowAt(5.6,3.6*k,0,1,1,0,y,1.55,1.58,3)
    box(1.4,j?y+2.17:3.36,0,8.81,.14,span*2+.39,cream)
  }
  // A continuous stone threshold, timber door frame and shaded porch.
  stone(-3.33,.13,0,1.12,.088,2.84,base)
  box(-2.86,.16,0,.22,2.74,2.33,wood)
  atlas(art,v(-2.99,.208,1.04),v(-2.99,.208,-1.04),v(-2.99,2.81,-1.04),v(-2.99,2.81,1.04),512,0,256,256)
  const deep=i===1||i===3
  box(-3.88,3.12,0,2.61,.18,2*span+.3,deep?cream:tin)
  box(-5.16,2.94,0,.16,.27,2*span+.35,accent)
  box(-5.18,3.18,0,.22,.1,2*span+.48,tin)
  for(const s of [-1,1]){
    for(const z of [s*(span-.46),s*1.41]){
      box(-4.88,.17,z,.175,2.97,.175,accent)
      stone(-4.88,.13,z,.31,.38,.31,base)
      box(-4.88,2.84,z,.32,.24,.32,wood)
    }
    const z=s*(span-1.2)
    box(-4.8,2.72,z,.055,.42,.055,iron)
    porchLamp(art,p,-4.8,2.29,z,.4,.47)
    for(const y of [2.23,2.76])box(-4.8,y,z,.45,.066,.45,wood)
    if(!compact){
      for(const j of [0,1,2])box(-3.98,2.97,s*(2.46+j*.96),2.1,.151,.094,wood)
      const end=s*(span+.12)
      box(4.9,.14,end,.096,top-.23,.096,tin)
      box(4.13,3.94,end,.92,.62,.47,cream)
      for(let j=0;j<5;j++)box(4.13,4+j*.092,end+s*.25,.75,.035,.07,steel)
    }
  }
  if(deep){
    for(const y of [3.33,4.28])box(-5.02,y,0,.13,.11,span*2+.09,accent)
    for(let z=-span;z<=span+.01;z+=compact?1.17:.59)box(-5.02,3.37,z,.061,.96,.061,steel)
    for(const s of [-1,1])box(-3.92,4.25,s*span,2.28,.12,.13,wood)
  }
  if(i===0||i===2){
    const z=span+.26
    // Tiled porch carried on wood brackets. Dark fascia seals the soffit.
    atlas(art,v(-5.27,3.29,-z),v(-5.27,3.29,z),v(-2.81,3.91,z),v(-2.81,3.91,-z),0,768,512,256,steel)
    for(const s of [-1,1]){
      detail.quad(v(-5.27,3.19,s*z),v(-2.81,3.19,s*z),v(-2.81,3.91,s*z),v(-5.27,3.29,s*z),wood)
      box(-5.2,2.87,s*(span-.41),.38,.17,.88,wood)
    }
    if(!compact)for(let j=-4;j<=4;j++)box(-5.21,3.03,j*1.08,.33,.14,.1,base)
  }
  const signW=[5.84,5.24,5.34,4.13][i]
  box(-5.15,2.89,0,.28,.89,signW+.19,wood)
  atlas(art,v(-5.31,2.93,signW/2),v(-5.31,2.93,-signW/2),v(-5.31,3.74,-signW/2),v(-5.31,3.74,signW/2),0,i*64,512,64)
  // A tiled gable, low hipped roof or parapet. The dark bargeboard
  // returns around the edge, so the underside reads from the road.
  if(i===1){
    stone(1.4,top-.14,0,8.88,.3,span*2+.56,base)
    for(const s of [-1,1]){
      stone(1.4+s*4.24,top+.12,0,.21,.55,span*2+.27,cream)
      stone(1.4,top+.12,s*span,8.5,.55,.21,cream)
      box(1.4+s*4.24,top+.67,0,.29,.083,span*2+.5,tin)
      box(1.4,top+.67,s*span,8.63,.083,.29,tin)
    }
    stone(3.12,top+.14,2.58,3.29,1.95,4.43,stucco)
    box(3.12,top+2.08,2.58,3.66,.2,4.86,steel)
  }else{
    const ridge=top+(i===2?2.03:1.66),e=span+.51
    for(const s of [-1,1]){
      const r=1.4+4.95*s
      atlas(art,v(r,top-.15,-e),v(r,top-.15,e),v(1.4,ridge,e),v(1.4,ridge,-e),0,768,512,256,tin)
      box(r,top-.32,0,.19,.2,2*e+.12,tin)
      const z=s*span
      const paired=v(1.4,ridge-.046,z)
      detail.quad(v(-2.8,top-.1,z),v(5.6,top-.1,z),paired,paired,stucco)
      box(1.4,top+.23,z+s*.03,1.06,.38,.1,wood)
      for(const x of [-3.55,6.35]){
        const p=(u,y)=>v(u,y,s*e)
        detail.quad(p(x,top-.29),p(x,top-.108),p(1.4,ridge+.03),p(1.4,ridge-.146),wood)
      }
    }
    box(1.4,ridge-.084,0,.33,.18,2*e+.31,tin)
  }
  for(const s of [-1,1]){
    const z=s*7.38
    roundedBlock(b,p,-4.74,.13,z,2.34,.37,.97,base,.13,compact)
    roundedBlock(detail,p,-4.74,.49,z,2.28,.043,.91,wood,.1,true)
    if(!compact)for(let j=0;j<6;j++){
      const x=-5.56+.34*j,k=z+.16*Math.sin(j*8)
      box(x,.53,k,.044,.27,.044,posts[1])
      roundedBlock(detail,p,x,.73,k,.22,.11,.22,(j+i)%2?brass:col(0xb7564b),.069,true)
    }
    if(i===2||i===0){
      const q=s*3.21
      box(-4.02,.13,q,.13,.64,.13,iron)
      box(-4.02,.75,q,.79,.079,1.42,wood)
      if(!compact)for(const a of [-1,1]){
        box(-4.02,.13,q+a*.88,.3,.39,.3,iron)
        box(-4.02,.51,q+a*.88,.85,.086,.37,wood)
      }
    }
  }
}
