import * as T from 'three'
import {at,offset,widthAt} from './track.js'
import {Batch,cube,vertex,col,vc} from './geometry.js'
import {distanceFade} from './transition.js'
import {canvasMap} from './car.js'

const iron=col(0x17232c),slate=col(0x344956),bronze=col(0xaa7942)
const ivory=col(0xfff6db),gold=col(0xffc640),black=col(0x111b24)

// An unlit face keeps the timing text readable in backlight and at dusk.
function fascia(start,span){
  const map=canvasMap(1024,160,(c,w,h)=>{
    const gradient=c.createLinearGradient(0,0,0,h)
    gradient.addColorStop(0,'#233745');gradient.addColorStop(1,'#0b151f')
    c.fillStyle=gradient;c.fillRect(0,0,w,h)
    const aspect=4.05/span
    for(const s of [-1,1]){
      c.save();if(s===1){c.translate(w,0);c.scale(-1,1)}
      for(let k=0;k<3;k++){
        c.fillStyle=['#40545b','#283c43','#101e26'][k]
        c.beginPath();c.moveTo(0,h)
        for(let j=0;j<=23;j++)c.lineTo(19*j,90+19*k+26*Math.sin(j*.5+k)-18*Math.sin(j*.82+1.8*k)+6*Math.cos(4*j))
        c.lineTo(440,h);c.fill()
      }
      c.scale(Math.min(1.1,aspect),1)
      c.fillStyle='#ffca45'
      for(const x of [0,53]){
        c.beginPath();c.moveTo(x,0);c.lineTo(x+37,0);c.lineTo(x+90,80)
        c.lineTo(x+37,160);c.lineTo(x,160);c.lineTo(x+52,80);c.fill()
      }
      if(!start){
        c.fillStyle='#fff7dd'
        for(let j=0;j<4;j++)for(let k=0;k<3;k++)if((j+k)%2===0)c.fillRect(155+j*29,36+k*29,29,29)
      }
      c.restore()
    }
    c.translate(512,0);c.scale(Math.min(start?1.32:1.035,aspect),1);c.translate(-512,0)
    c.textBaseline='middle';c.textAlign='center'
    c.fillStyle='#ffcc4c';c.font='900 93px "Microsoft YaHei", sans-serif'
    c.fillText(start?'起点':'终点',380,85,198)
    c.fillStyle='#fffdf1';c.font='italic 900 102px Arial, sans-serif'
    c.fillText(start?'START':'FINISH',637,86,261)
    c.fillStyle='#879394';c.fillRect(491,43,3,74)
  })
  return new T.MeshBasicMaterial({map,side:T.DoubleSide})
}

function build(stage,start){
  const root=new T.Group(),dir=stage.dir
  // The car sits on the grid at the exact stored start. Leave room ahead
  // for the chase camera to see the gantry without shifting the race clock.
  const station=start?stage.from+dir*11:stage.to
  const p=at(station),w=widthAt(station),span=w+.58
  const b=new Batch(),lit=new Batch(),face=new Batch()
  const high=4.55+Math.abs(p.bank*w)
  const level={...p,bank:0}
  const P=(x,y,z)=>vertex(level,x*dir,y,z*dir)
  function box(batch,x,y,z,width,height,depth,color){
    cube(batch,level,x*dir,y,width,height,depth,color,z*dir)
  }
  function sweep(path,depth,paint){
    const at=(i,d)=>P(path[i][0],path[i][1],d)
    for(let j=0;j<path.length;j++){
      const k=(j+1)%path.length
      b.quad(at(j,-depth),at(k,-depth),at(k,depth),at(j,depth),paint)
    }
    for(const d of [-depth,depth])b.quad(at(0,d),at(1,d),at(2,d),at(3,d),paint)
  }
  for(const side of [-1,1]){
    const base=p.bank*side*dir*span,x=side*span
    box(b,x,base-.56,0,.84,1.12,1.24,iron)
    box(b,x,base+.54,0,.79,.09,1.18,bronze)
    box(b,x,base+.63,0,.68,high-base-.37,.76,slate)
    box(b,x-side*.18,base+.63,0,.31,high-base-.24,.93,iron)
    box(lit,x-side*.23,base+.8,-.476,.075,high-base-1,.026,gold)
    for(const z of [-.4,.4])box(lit,x+side*.11,base+.84,z,.19,.42,.04,ivory)
    for(let j=0;j<3;j++)box(lit,x-side*.11,base+1.54+j*.24,-.483,.27,.086,.03,gold)
    // Flared shoulders and two thin folded roof planes.
    const e=side*(span+.95)
    sweep([[x-side*.34,high-1.37],[x+side*.32,high-1.37],[e,high+.23],[x-side*.34,high+.23]],.38,iron)
    const ridge=high+1.37
    sweep([[0,ridge],[0,ridge+.24],[e,ridge+.08],[e,ridge-.07]],.74,slate)
    sweep([[0,ridge-.055],[0,ridge+.01],[e,ridge-.06],[e,ridge-.135]],.753,bronze)
    box(b,x+side*.13,high-.14,0,.43,1.65,1.04,iron)
    box(lit,x+side*.13,high+.03,-.537,.13,1.18,.022,gold)
    for(let i=0;i<2;i++){
      const end=side*(span+.5+i*.22)
      box(b,end,high+.16+i*.28,0,.14,1.09-i*.13,.77,bronze)
    }
  }
  box(b,0,high-.12,0,2*span,1.48,.98,iron)
  box(lit,0,high-.12,-.51,span*1.94,.055,.038,gold)
  box(lit,0,high-.131,-.06,Math.min(5,span*1.65),.028,.27,ivory)
  const edge=span-.16
  face.quad(P(-edge,high,-.506),P(edge,high,-.506),P(edge,high+1.21,-.506),P(-edge,high+1.21,-.506),ivory)
  // Sample the road itself on each side of the paint, including camber.
  const paint=(m,a,d,left,right,color)=>{
    const q=(t,u)=>offset(at(m+dir*t),u*dir,.034)
    lit.quad(q(a,left),q(a,right),q(d,right),q(d,left),color)
  }
  const mark=start?stage.from:station,edgeLine=widthAt(mark)-.32
  for(const k of [-1,1]){
    paint(mark,k*.49-.055,k*.49+.055,-edgeLine,edgeLine,gold)
    if(start){
      for(const y of [-2.4,2.4])paint(mark,y-.08,y+.08,k*1.23,k*1.91,ivory)
      paint(mark,-2.4,2.4,k*1.23,k*1.31,ivory)
      paint(station,-.12,.12,k*.24,k*(w-.3),ivory)
    }
  }
  if(!start){
    const count=Math.round(edgeLine/.4)*2
    for(let i=0;i<count;i++)for(let j=0;j<2;j++)paint(mark,-.4+j*.4,j*.4,
      edgeLine*(2*i/count-1),edgeLine*(2*(i+1)/count-1),(i+j)%2?black:ivory)
  }
  // Narrow pennants on the shoulders frame the final approach.
  for(const side of [-1,1])for(const distance of [7,14,21]){
    const m=station+dir*distance*(start?1:-1),q=at(m)
    const u=(widthAt(m)+.71)*dir*side
    const v=(x,h)=>vertex(q,u+side*dir*x,h)
    cube(b,q,u,-.46,.079,3.58,.081,iron)
    b.quad(v(0,1.1),v(.5,1.42),v(.5,3.18),v(0,3.05),iron)
    lit.quad(v(0,3.05),v(.5,3.18),v(.5,3.45),v(0,3.32),gold)
    lit.quad(v(0,1.1),v(.5,1.42),v(.5,1.6),v(0,1.28),gold)
  }
  b.draw(root,vc(),true)
  lit.draw(root,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  face.draw(root,fascia(start,span))
  for(const mesh of root.children)distanceFade(mesh.material,296,395)
  return {root,station}
}

export function raceGates(scene,stage){
  const group=new T.Group()
  const ends=[build(stage,true),build(stage,false)]
  for(const {root} of ends)group.add(root)
  scene.add(group)
  return {group,stage,show(m,menu){
    group.visible=!menu
    for(const {root,station} of ends)root.visible=Math.abs(station-m)<520
  }}
}
