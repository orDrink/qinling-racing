import {current,at,widthAt,offset} from './track.js'
import {Batch,col,cube,vertex,vc} from './geometry.js'
import {canvasMap} from './car.js'
import * as T from 'three'
import {busStops,halfBay,bayWidth} from './bus.js'
import {terrace,embankment} from './embankments.js'

// Settlement nodes projected onto the driving line. Bounds are the visible
// built-up section of the road, not administrative boundaries.
const places={
  ji:[[18104,18616,'红岩寺','柞水方向']],
  mang:[[2530,2820,'三道河','蟒岭绿道'],[7670,7990,'何家塬','会峪河'],[12690,12850,'张河村','会峪河'],[16176,16580,'小宽坪','五色花海'],[14098,14410,'庙湾','会峪河'],[18976,19550,'北宽坪','商州区']],
  dan:[[78,268,'竹林关','丹凤县'],[15664,16068,'金丝峡镇','商南县']],
  qin:[[1210,2080,'黑龙口村','牧护关镇'],[2890,3610,'','']],
  ring:[[168,410,'陈塬街道','商州区'],[6330,6590,'大赵峪街道','商州区']],
  ma:[[6150,6790,'麻街镇','集镇路段']],
  arrow:[[164,642,'高耀镇','洛南县']],
  niu:[[17928,18272,'北沟口','黄花岭']],
  man:[[14760,15610,'漫川关镇','山阳县']],
  tian:[[4640,5330,'法官镇','山阳县']],
  nan:[[10480,11010,'松树咀','沿线村庄']],
  wen:[[17150,17880,'黄龙铺','村庄方向']],
  lake:[[1280,1620,'',''],[1860,2220,'','']],
  song:[[1280,1620,'',''],[1860,2220,'','']]
}
// Scenic rest stops on straight benches, clear of bridge decks and rivers.
// These bays are scenery outside the timed carriageway.
// Fuel and rest sites use the nearest suitable shoulder to mapped POIs.
// Village bus shelters and greenway facilities are interpretive scenery.
const bays={
  qin:[[1768,1]],tian:[[5072,1],[8948,-1,'service','天竺山服务区'],[18536,-1]],
  nan:[[10876,1]],arrow:[[224,1],[2248,1,'fuel','高耀']],wen:[[16900,-1]],man:[[14948,1]],
  mang:[[16378,-1],[19300,1,'camp','北宽坪驿站']],
  ji:[[18284,-1,'fuel','红岩']],mu:[[6988,-1,'fuel','木王山']],
  dan:[[262,1,'fuel','竹林关'],[13900,-1,'fuel','白玉'],[15754,1,'fuel','太吉河']]
}
const none=[],stops=()=>bays[current.key]||none
export function reserved(m,side){
  return busStops(current.key).some(([station,s])=>side===s&&Math.abs(m-station)<halfBay+15)||stops().some(([station,s])=>side===s&&Math.abs(m-station)<34)
}
export function highStreet(m){
  return current.key!=='ring'&&places[current.key]?.some(([a,b])=>m>=a&&m<b)
}
export function streetSigns(){
  const cards=[],key=current.key
  for(const [a,b,name,region] of places[key]||[]){
    if(!name)continue
    for(const d of [1,-1]){
      let m=d>0?a-64:b+64
      for(let t=0;t<15;t++,m-=d*6){
        if(m<38||m>current.length-38)break
        if([...(current.bridge||[]),...(current.tunnel||[])].some(([l,r])=>m>l-9&&m<r+9))continue
        if(Math.abs(at(m).bend)>.025||reserved(m,d))continue
        cards.push([m,d,name,region,'place'])
        break
      }
    }
  }
  for(const [m,s,kind,name] of stops()){
    const label=kind==='fuel'?'加油站':kind==='service'||kind==='camp'?name:'P  停车区'
    cards.push([m-s*56,s,label,'前方 50 m','parking'])
  }
  for(const [m,s,name] of busStops(current.key))cards.push([m-s*68,s,name+'站','前方公交停靠区','bus'])
  return cards
}
export function restArea(scene,space){
  for(const stop of stops())layby(scene,space,...stop)
  for(const [m,s,name] of busStops(current.key))busBay(scene,space,m,s,name)
}
function layby(scene,space,m,s,kind,name){
  const r=at(m),edge=widthAt(m),[x,y,z]=offset(r,s*(edge+9))
  const p={...r,x,y:y+.03,z,bank:0},b=new Batch()
  const wall=col(0x827c72),base=col(0x787b7e),white=col(0xf3f0d8),dark=col(0x263441),gold=col(0xefb32f)
  const box=(u,h,d,w,v,l,c)=>cube(b,p,s*u,h,w,v,l,c,d)
  space.block({...p,y:p.y-.62},18,33)
  space.clear(r,s*(edge+7),16,35)
  terrace(space,p,13,27,4,-s,23,1.28)
  box(0,-8,0,13,8,27,wall)
  box(0,0,0,13,.07,27,base)
  for(let j=-14;j<14;j+=2){
    space.gates.add(m+j+(s>0))
    const road=i=>offset(at(m+i),s*widthAt(m+i),.018)
    const lip=i=>vertex(p,-s*6.5,.07,i*.96)
    b.quad(road(j),road(j+2),lip(j+2),lip(j),base)
    if(Math.abs(j+1)===13){
      const n=Math.sign(j)*14,A=road(n),B=lip(n)
      b.quad(A,B,[B[0],B[1]-7,B[2]],[A[0],A[1]-7,A[2]],wall)
    }
  }
  if(kind==='camp'){
    for(const d of [-8,7]){
      for(const u of [1.6,3.6])for(const v of [-2,2])box(u,.1,d+v,.34,.71,.72,dark)
      box(2.6,.67,d,2.61,2.55,6.89,white)
      box(2.6,3.22,d,2.46,.28,6.65,white)
      box(2.6,3.5,d,1.06,.17,1.05,wall)
      box(1.27,1.21,d,.1,.19,6.72,col(0x217262))
      for(const v of [-1.79,.28])box(1.27,1.76,d+v,.08,1.02,1.64,dark)
      box(1.28,.75,d+2.41,.1,2.24,.99,base)
      box(-.15,2.97,d,3,.09,5.94,col(0xd6aa67))
      for(const v of [-2.86,2.86])box(-1.56,.09,d+v,.07,2.89,.07,white)
    }
    for(let i=-1;i<=1;i++)box(2.42+i,.1,0,.68,i?.44:.8,2.71,col(0x926440))
  }else if(kind==='fuel'||kind==='service'){
    const trim=col(kind==='fuel'?0xbd3e30:0x387264)
    for(const d of [-6,6]){
      box(.7,.1,d,.49,5.13,.59,white)
      box(.7,.12,d,2.18,.24,4.9,wall)
      for(const x of [-1.15,1.15]){
        box(.64,.33,d+x,.78,1.73,.98,trim)
        box(.24,1.29,d+x,.075,.56,.76,dark)
        box(.16,1.59,d+x,.095,.1,.57,white)
      }
    }
    box(.78,5.23,0,10.2,.27,20.2,white)
    box(.78,5.51,0,10.26,.71,20.24,trim)
    box(.78,6.22,0,10.31,.08,20.25,gold)
    box(4.72,.1,0,2.89,3.41,8.86,white)
    for(let j=-2;j<=2;j++)box(3.25,1.11,j*1.62,.1,1.87,1.52,col(0x39545e))
  }else{
  for(let i=-4;i<=4;i++)box(2.96,.075,i*2.74,5.5,.014,.115,white)
  for(let i=-4;i<4;i++){
    const d=(i+.5)*2.74
    box(5.13,.082,d,.24,.15,1.48,gold)
    if((i+m)%3!==0)continue
    const paint=col([0xe0dbd3,0x435a6f,0x944b3a][(m+i+11)%3])
    box(2.73,.29,d,4.52,.73,1.83,paint)
    box(2.83,1.01,d,2.78,.56,1.67,dark)
    box(2.83,1.56,d,2.64,.09,1.7,paint)
    for(const side of [-1,1]){
      for(const u of [1.31,4.15])box(u,.075,d+side*.85,.66,.58,.24,dark)
      box(.45,.72,d+side*.57,.06,.15,.53,white)
      box(2.86,1,d+side*.84,.11,.58,.04,paint)
    }
  }
  }
  for(const end of [-1,1]){
    box(0,.08,end*13,12.9,.37,.58,wall)
    box(.6,.44,end*13,11.35,.64,.66,col(0x486044))
    box(-5.8,.08,end*12.15,.14,5.2,.14,dark)
    box(-5.25,5.28,end*12.15,1.33,.16,.53,white)
  }
  box(6.14,.08,0,.41,.62,26,wall)
  const mesh=b.draw(scene,vc(),true)
  mesh.name=name||'roadside parking'
  mesh.userData.sites=[{p,w:13,d:27}]
}

function busBay(scene,space,m,s,name){
  const b=new Batch(),r=at(m),W=widthAt(m)
  const pavement=col(0x595b5c),cream=col(0xefece1),gold=col(0xffbf36),base=col(0xaaa599)
  const green=col(0x10655d),dark=col(0x203540),glass=col(0x41646a),wood=col(0xb27446)
  const edge=(d,u,h)=>{
    const p=at(m+d)
    return offset(p,s*(widthAt(m+d)+u),h)
  }
  const margin=d=>bayWidth(m+d,s,current.key)
  const verge=[]
  for(let j=-halfBay;j<halfBay;j++){
    const a=margin(j),c=margin(j+1),p=at(m+j)
    if(!(j%2))space.gates.add(m+j+(s>0))
    space.clear(p,s*(W+3.5),10,5)
    const strip=(l,v,h,k,color)=>b.quad(edge(j,a+l,h),edge(j,a+v,k),edge(j+1,c+v,k),edge(j+1,c+l,h),color)
    b.quad(edge(j,0,0),edge(j,a,0),edge(j+1,c,0),edge(j+1,0,0),pavement)
    strip(0,0,0,.165,base)
    strip(0,.23,.165,.165,Math.floor(j/3)%2?cream:gold)
    const w=d=>.78+2.57*Math.min(1,margin(d)/3)
    b.quad(edge(j,a+.23,.16),edge(j,a+w(j),.16),edge(j+1,c+w(j+1),.16),edge(j+1,c+.23,.16),j%3?base:col(0xb9b5aa))
    if(a>3.6&&c>3.6)strip(.44,.78,.172,.172,gold)
    if(a>1.1&&c>1.1)strip(-.31,-.18,.022,.022,gold)
    if(Math.abs(j)<11&&j%3===0)strip(-3.86,-3.71,.021,.021,gold)
    if(j===-11||j===10)b.quad(edge(j,.32,.023),edge(j,3.97,.023),edge(j+.15,3.97,.023),edge(j+.15,.32,.023),gold)
    verge.push([edge(j,a+w(j),.16),edge(j,a+w(j)+3,0)])
  }
  verge.push([edge(halfBay,.78,.16),edge(halfBay,3.78,0)])
  embankment(space,verge)
  const [x,y,z]=edge(0,4.18,.16),p={...r,x,y,z,bank:0}
  space.block({...p,y:y-1.2},11,36)
  const box=(u,h,d,w,v,l,c)=>cube(b,p,s*u,h,w,v,l,c,d*s)
  for(const d of [-5,-2.5,0,2.5,5]){
    box(2.82,-.25,d,.118,3.5,.118,dark)
    box(1.84,3.03,d,2.36,.096,.09,dark)
  }
  for(const d of [-3.75,-1.25,1.25,3.75]){
    box(2.81,.43,d,.052,2.43,2.34,glass)
    box(2.77,1.48,d,.026,.09,2.33,cream)
    for(const u of [1.65,1.88,2.11])box(u,.54,d,.19,.09,2.35,wood)
    for(const k of [-.84,.84])box(1.89,-.1,d+k,.34,.65,.102,dark)
  }
  for(let j=0;j<4;j++)
    box(.71+j*.66,3.12+.07*Math.sin(j*.96),0,.67,.14,11.5-j*.04,green)
  box(.39,3.07,0,.08,.09,11.5,gold)
  for(const d of [-3.6,0,3.6])box(1.55,3,d,.29,.06,2.2,cream)
  box(1,-.15,-7,.11,3.14,.11,dark)
  box(1,1,-7,.23,1.84,.85,cream)
  box(1,2.51,-7,.25,.51,.94,green)
  const print=canvasMap(192,448,(c,w,h)=>{
    c.fillStyle='#f9f6e9';c.fillRect(0,0,w,h)
    c.fillStyle='#0b554c';c.fillRect(0,0,w,102)
    c.fillStyle='#ffbc2d';c.fillRect(0,100,w,6)
    c.textAlign='center';c.fillStyle='#fff'
    c.font='bold 41px Microsoft YaHei';c.fillText('1 路',96,48)
    c.font='bold 26px Microsoft YaHei';c.fillText('商 洛 公 交',96,87)
    c.fillStyle='#153838';c.font='bold 38px Microsoft YaHei';c.fillText(name,96,167,171)
    c.fillStyle='#15836f';c.fillRect(19,207,154,6)
    for(let j=0;j<5;j++){
      c.fillStyle=j===2?'#ca4a2b':'#156156'
      c.beginPath();c.arc(24+36*j,210,j===2?11:7,0,Math.PI*2);c.fill()
    }
    c.font='bold 23px Microsoft YaHei';c.fillText('港 湾 停 靠 站',96,262)
    c.fillStyle='#19615a';c.fillRect(19,286,154,3)
    c.font='26px Microsoft YaHei';c.fillText('先下后上',96,341);c.fillText('有序乘车',96,387)
  })
  const V=(d,h)=>vertex(p,s*.862,h,d*s)
  const face=new Batch()
  face.quad(V(-6.55,1.02),V(-7.45,1.02),V(-7.45,3.01),V(-6.55,3.01),cream)
  face.draw(scene,new T.MeshLambertMaterial({map:print,side:T.DoubleSide}))
  const mesh=b.draw(scene,vc(),true)
  mesh.name=name+' · bus bay'
  mesh.userData.bay=[m,s]
}
