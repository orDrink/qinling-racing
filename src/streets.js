import {current,at,widthAt,offset} from './track.js'
import {Batch,col,cube,vertex,vc} from './geometry.js'
import {terrace} from './embankments.js'

// Settlement nodes projected onto the driving line. Bounds are the visible
// built-up section of the road, not administrative boundaries.
const places={
  ji:[[18104,18616,'红岩寺','柞水方向']],
  mang:[[14098,14410,'庙湾','会峪河'],[18976,19550,'北宽坪','商州区']],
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
const bays={qin:[1768,1],tian:[5072,1],nan:[10876,1],arrow:[224,1],wen:[16900,-1],man:[14948,1]}
export function reserved(m,side){
  const bay=bays[current.key]
  return !!bay&&side===bay[1]&&Math.abs(m-bay[0])<34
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
  const bay=bays[key]
  if(bay)cards.push([bay[0]-bay[1]*56,bay[1],'P  停车区','前方 50 m','parking'])
  return cards
}
export function restArea(scene,space){
  const bay=bays[current.key]
  if(!bay)return
  const [m,s]=bay,r=at(m),edge=widthAt(m),[x,y,z]=offset(r,s*(edge+9))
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
  for(const end of [-1,1]){
    box(0,.08,end*13,12.9,.37,.58,wall)
    box(.6,.44,end*13,11.35,.64,.66,col(0x486044))
    box(-5.8,.08,end*12.15,.14,5.2,.14,dark)
    box(-5.25,5.28,end*12.15,1.33,.16,.53,white)
  }
  box(6.14,.08,0,.41,.62,26,wall)
  const mesh=b.draw(scene,vc(),true)
  mesh.name='roadside parking'
  mesh.userData.sites=[{p,w:13,d:27}]
}
