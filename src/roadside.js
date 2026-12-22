import * as T from 'three'
import {current,widthAt,onHuangsha,fork,points,n,at} from './track.js'
import {Batch,col,vc,vertex,cube} from './geometry.js'
import {canvasMap} from './car.js'

const steel=col(0x727979),black=col(0x292f34),white=col(0xf7f7ef),amber=col(0xffb219)
const cream=col(0xdcd7c9)
// Follow the uphill side of a cut. Share edge positions across tile seams,
// tapering the rock back into the relief at both ends of each exposed band.
export function outcrop(b,i,side,hw,winter){
  const section=j=>{
    const p=points[j],slope=side*p.side
    const band=.79+.22*Math.sin(j*.135)+.31*Math.cos(j*.053)+.1*Math.sin(j*.417)
    const edge=Math.min(1,Math.max(0,(slope-.35)*6))*Math.max(0,band)
    const seam=.5+.31*Math.sin(j*.217)+.2*Math.cos(j*.731)
    const cliff=current.key==='luo',quarry=current.key==='wen'
    const h=edge*(cliff?3.3+2.4*seam:quarry?4.5+2.6*seam:2.65+1.6*seam+.76*Math.sin(j*1.71+seam*4))
    const V=(x,t)=>vertex(p,side*(hw+x),-.27+h*t)
    return [V(1.46,0),V(1.81+.28*seam,.36+seam*.2),V(2.7+.33*seam,.54+seam*.22),V(2.62+.2*seam,.63+seam*.16),
      V(3.47+seam*.66,1),V(4.96+seam*.66,.88),V(6.18,0)]
  }
  if(Math.max(points[i].side*side,points[i+1].side*side)<=.35)return
  const a=section(i),q=section(i+1)
  const palette=current.key==='luo'?[0x5d5756,0x88807c,0xbbb8ad,0x716961,winter?0xe3ebef:0xb0aca3,0x888375]:
    current.key==='wen'?[0xab8258,0xb48a62,0x92744d,0x9f8661,winter?0xe8eef1:0xc29f77,0x846d51]:
    [0x827364,0xab9679,0x615847,0x8a7e6f,winter?0xe8eef1:0x978568,0x756951]
  for(let k=0;k<palette.length;k++){
    const c=col(palette[k]).multiplyScalar(.88+.11*Math.sin(i*.81+k)+.1*Math.cos(i*3.84))
    b.quad(a[k],q[k],q[k+1],a[k+1],c)
  }
}
// Stations projected from OSM stream crossings tagged tunnel=culvert.
const drains=[11066,11432,14212,14526,17276]
export const isCulvert=m=>current.key==='qin'&&drains.some(d=>m>=d-4&&m<d+4)
export function headwall(b,ribbon,p,m,hw){
  for(const s of [-1,1]){
    const edge=(hw+.52)*s
    ribbon(b,edge,edge,-1.72,.58,cream)
    ribbon(b,edge-s*.17,edge+s*.28,.58,.58,white)
    ribbon(b,edge+s*.28,edge+s*.28,.58,-1.65,steel)
    cube(b,p,edge,.58,.19,.29,.2,cream)
    cube(b,p,edge-s*.103,.65,.02,.13,.15,amber)
    if(!drains.includes(m))continue
    // Dark opening, lintel and splayed concrete wing walls.
    const x=edge+s*.32
    cube(b,p,x,-1.58,.065,1.24,2.13,black)
    cube(b,p,x,-.34,.46,.25,2.52,cream)
    for(const sign of [-1,1]){
      const V=(r,y)=>vertex(p,x+s*r,y,sign*(1.08+.42*r))
      b.quad(V(0,-1.88),V(2.5,-1.88),V(2.5,-.69),V(0,-.1),cream)
    }
  }
}
export function parapet(ribbon,b,p,hw,i,ornamental,short=false){
  const bottom=short?-.78:-2.35
  for(const side of [-1,1]){
    const x=side*(hw+.56)
    ribbon(b,x,x,bottom,.45,cream)
    ribbon(b,x-side*.16,x+side*.15,.45,.45,white)
    ribbon(b,x,x,.88,1.05,ornamental?cream:steel)
    ribbon(b,x-side*.1,x+side*.11,1.05,1.05,white)
    if(i%2===0){
      cube(b,p,x,-.05,.32,1.18,.33,cream)
      cube(b,p,x,1.13,.4,.1,.41,white)
      cube(b,p,x,1.23,.26,.12,.27,cream)
      if(ornamental)cube(b,p,x-side*.165,.55,.025,.35,.16,col(0x98674a))
    }
    for(let k=0;k<3;k++)cube(b,p,x,.41,.096,.48,.097,ornamental?cream:steel,.34+.65*k)
  }
  ribbon(b,-hw-.56,hw+.56,bottom,bottom,steel)
  if(!short&&i%13===0)cube(b,p,0,-17,2.3,15,2.14,col(0x9f9a90))
}
export function joint(b,p,half){
  for(const [a,width,color] of [[0,.094,black],[-.073,.042,steel],[.073,.042,steel]])
    cube(b,p,0,.017,half*2,.005,width,color,a)
}
export function drain(b,p,hw,side,wall=true){
  const x=(hw+.26)*side
  // Recesses and sloped grate built into the shoulder.
  const V=(u,y,a)=>vertex(p,x+u*side,y,a)
  const slat=(a,d,y,c)=>b.quad(V(-.182,y,a),V(.182,y-.019,a),V(.182,y-.019,d),V(-.182,y,d),c)
  slat(-.42,.42,.003,black)
  for(let j=-.39;j<.42;j+=.115)slat(j,j+.052,.012,steel)
  if(!wall)return
  const hole=(dx,h,w,c)=>{
    const point=(a,y)=>V(.22+dx+y*.29,y,a)
    b.quad(point(-w,h),point(w,h),point(w,h+w*1.7),point(-w,h+w*1.7),c)
  }
  hole(.028,.59,.115,steel);hole(.017,.62,.083,black)
}

// All warning faces share one atlas. Back plates are opaque so a returning
// driver sees the unprinted metal back, never a reversed speed or curve.
function symbols(){
  const map=canvasMap(1024,512,c=>{
    const line=(pts,width,ink)=>{
      c.beginPath();for(const [x,y] of pts)c.lineTo(x,y)
      c.lineWidth=width;c.strokeStyle=ink;c.stroke()
    }
    const path=(pts,ink)=>{
      c.beginPath();for(const [x,y] of pts)c.lineTo(x,y)
      c.closePath();c.fillStyle=ink;c.fill()
    }
    const disk=(r,color)=>{c.fillStyle=color;c.beginPath();c.arc(128,128,r,0,Math.PI*2);c.fill()}
    for(let i=0;i<8;i++){
      c.save();c.translate(i%4*256,Math.floor(i/4)*256)
      if(i<4||i===6){
        const edge=[[128,19],[241,222],[15,222],[128,19]]
        c.lineJoin='round'
        path(edge,i===6?'#9cacae':'#ffcb17');line(edge,17,i===6?'#7a868a':'#171a1b')
        if(i<2){
          if(!i){c.translate(256,0);c.scale(-1,1)}
          line([[99,193],[99,144],[123,119],[147,119]],18,'#151617')
          path([[139,93],[174,118],[139,145]],'#151617')
        }
        if(i===2){
          path([[129,74],[114,121],[126,146],[83,201],[56,201]],'#171816')
          for(const [x,y,r] of [[131,107,7],[144,125,6],[154,151,10],[146,176,8],[174,192,12]])
            path([[x-r,y-3],[x,y-r],[x+r,y-3],[x+r*.7,y+r],[x-r,y+r*.3]],'#171816')
        }
        if(i===3){
          line([[81,175],[102,175],[122,130],[134,130],[154,175],[175,175]],17,'#141617')
        }
      }else{
        disk(119,i===7?'#75828a':'#c62818');disk(97,i===7?'#9cacae':'#fff')
        if(i!==7){
          c.fillStyle='#15181c';c.font='bold 126px Arial';c.textAlign='center'
          c.fillText(i===4?'40':'70',128,173)
        }
      }
      c.restore()
    }
  })
  return new T.MeshBasicMaterial({map,alphaTest:.48})
}

export function warnings(scene,dir){
  const b=new Batch(),boards=new Batch(),hw=current.halfWidth,ring=current.key==='ring'
  const sign=(m,d,id)=>{
    if(onHuangsha()&&Math.abs(m-fork)<36)return
    const p=at(m),u=(widthAt(m)+.92)*d
    const size=ring?1.34:1.11
    cube(b,p,u,-.62,.108,3.42,.108,steel)
    for(const s of [1,-1]){
      const k=s===1?id:id<4?6:7
      const x=k%4*.25,y=k<4?.5:0
      const V=(a,h)=>vertex(p,u+a*size*d*s,2.68+h*size,-d*(s===1?.105:.085))
      boards.quad(V(-.5,-.5),V(.5,-.5),V(.5,.5),V(-.5,.5),white,x,y,x+.25,y+.5)
    }
  }
  if(ring){
    for(const m of dir===1?[210,1180,4410,5160]:[5185,4370,1160,248])
      sign(m,dir,(m===210||m===4410||m===5185||m===1160)?4:5)
  }else{
    let prev=-200
    const limit=current.key==='xiane'?.036:.027
    for(let i=40;i<n-40;i++){
      const p=points[i],c=Math.abs(p.bend)
      if(i-prev<85||c<limit||Math.abs(points[i-1].bend)>c||Math.abs(points[i+1].bend)>c)continue
      for(const d of [1,-1]){
        const m=i*2-d*(current.key==='xiane'?34:48)
        if(Math.abs(at(m).bend)<.02)sign(m,d,+(p.bend*d>0))
      }
      prev=i
    }
    const rock=current.key==='xiane'?[1300,3850,5680,6290]:current.key==='song'?[2940,4870]:current.key==='lake'?[2940,4870,6610,8050]:[7660,11010,14150,16200]
    for(const m of rock)if(m<current.length-55)sign(m,1,2)
    // Textured bands warn of the narrow crossing and the village approaches.
    for(const m of current.title?({niu:[17110],mu:[5390,6120],man:[14120],nan:[3840,10290],tian:[3960,10470],luo:[740],wen:[4510,16800],xiong:[]})[current.key]:current.key==='lake'?[987,1815,9720]:current.key==='xiane'?[1700,7030]:current.key==='ma'?[245,6240]:current.key==='arrow'?[480,3600,5070]:current.key==='song'?[987,1815]:[1030,3020]){
      sign(m-33,1,3)
      for(const t of [0,1.25,2.5,5,6.25,7.5]){
        const p=at(m+t)
        cube(b,p,0,.018,(widthAt(m)-.4)*2,.004,.21,cream)
      }
    }
  }
  b.draw(scene,vc(),true)
  boards.draw(scene,symbols())
}
