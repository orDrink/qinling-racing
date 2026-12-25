import {current,at,widthAt,offset} from './track.js'
import {Batch,col,cube,vertex,vc} from './geometry.js'
import {terrace} from './embankments.js'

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
  qin:[[1768,1],[3090,-1,'bus','黑龙口']],tian:[[5072,1],[8948,-1,'service','天竺山服务区'],[18536,-1]],
  nan:[[10876,1]],arrow:[[224,1],[2248,1,'fuel','高耀']],wen:[[16900,-1]],man:[[14948,1]],
  lake:[[1354,-1,'bus','黄沙桥']],song:[[1354,-1,'bus','黄沙桥']],
  mang:[[2692,-1,'bus','三道河'],[16378,-1],[19300,1,'camp','北宽坪驿站']],
  ji:[[18284,-1,'fuel','红岩']],mu:[[6988,-1,'fuel','木王山']],
  dan:[[262,1,'fuel','竹林关'],[13900,-1,'fuel','白玉'],[15754,1,'fuel','太吉河']]
}
const none=[],stops=()=>bays[current.key]||none
export function reserved(m,side){
  return stops().some(([station,s])=>side===s&&Math.abs(m-station)<34)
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
    const label=kind==='bus'?name+'站':kind==='fuel'?'加油站':kind==='service'||kind==='camp'?name:'P  停车区'
    cards.push([m-s*56,s,label,'前方 50 m','parking'])
  }
  return cards
}
export function restArea(scene,space){
  for(const stop of stops())layby(scene,space,...stop)
}
function layby(scene,space,m,s,kind,name){
  const r=at(m),edge=widthAt(m),[x,y,z]=offset(r,s*(edge+9))
  const p={...r,x,y:y+.03,z,bank:0},b=new Batch()
  const wall=col(0x827c72),base=col(0x787b7e),white=col(0xf3f0d8),dark=col(0x263441),gold=col(0xefb32f)
  const box=(u,h,d,w,v,l,c)=>cube(b,p,s*u,h,w,v,l,c,d)
  space.block({...p,y:p.y-(kind==='bus'?1.23:.62)},kind==='bus'?21:18,kind==='bus'?38:33)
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
  if(kind==='bus'){
    for(let i=0;i<5;i++)box(-3.8,.076,-8+i*4,.13,.013,2.28,gold)
    for(const d of [-5.2,0,5.2]){
      box(2.73,.1,d,.16,3.23,.16,dark)
      box(2.05,3.19,d,2.96,.11,.18,dark)
    }
    box(2.25,.1,0,3.38,.21,12.4,wall)
    box(2.04,3.34,0,3.18,.18,11.7,col(0x286b66))
    box(.44,3.26,0,.1,.14,11.71,white)
    box(2.86,.52,0,.1,2.5,10.5,col(0x547b79))
    box(2.02,.67,0,.64,.16,8.85,col(0xbd8349))
    for(const d of [-4,0,4])box(2.02,.21,d,.38,.51,.28,dark)
    box(1,.2,6.65,.12,2.84,.12,dark)
    box(1,1.21,6.65,.2,1.91,.88,white)
    box(1,2.62,6.65,.22,.56,.9,col(0x1b847c))
    for(let i=0;i<5;i++)box(1,1.41+i*.2,6.65,.23,.045,.6,dark)
  }else if(kind==='camp'){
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
