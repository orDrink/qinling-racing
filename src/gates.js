import * as T from 'three'
import {at,offset,widthAt,dividedEdge} from './track.js'
import {Batch,cube,vertex,col,vc} from './geometry.js'
import {distanceFade} from './transition.js'
import {canvasMap} from './car.js'
import {drum} from './markers.js'
import {roadLimit,reverseLimit} from './roadLimits.js'

const ivory=col(0xfff9e8),gold=col(0xffbf47),black=col(0x293b3d)

// Paired linen timing blades leave the skyline open on narrow mountain roads.
function banner(start){
  const map=canvasMap(256,1024,(c,w,h)=>{
    c.fillStyle='#faf8ee';c.fillRect(0,0,w,h)
    c.fillStyle=start?'#118575':'#e16c30';c.fillRect(0,0,w,166)
    c.fillStyle='#fffcee'
    c.beginPath();c.moveTo(34,117);c.lineTo(110,39);c.lineTo(149,80)
    c.lineTo(173,55);c.lineTo(227,117);c.lineTo(198,117);c.lineTo(173,88)
    c.lineTo(149,113);c.lineTo(110,74);c.lineTo(71,117);c.fill()
    c.textAlign='center';c.fillStyle='#203b3a';c.font='bold 148px "Microsoft YaHei",sans-serif'
    c.fillText(start?'起':'终',128,347);c.fillText('点',128,524)
    c.save();c.translate(85,747);c.rotate(Math.PI/2)
    c.font='bold 100px Arial';c.fillText(start?'START':'FINISH',0,0,318);c.restore()
    if(start){c.fillStyle='#118575';c.fillRect(0,951,w,22)}
    else for(let i=0;i<8;i++)c.fillRect(i*32,936+(i%2)*32,32,32)
  })
  return new T.MeshBasicMaterial({map,side:T.DoubleSide})
}
function build(stage,start,ground){
  const root=new T.Group(),dir=stage.dir,station=start?stage.from+dir*10:stage.to
  const shared=!start&&(stage.course.key==='xiane'&&station===stage.course.length-24||stage.course.key==='lake'&&station===10440)
  const p=at(shared?station-8*dir:station),w=widthAt(station)
  const b=new Batch(),lit=new Batch(),face=new Batch()
  for(const side of [-1,1]){
    const sign=side*dir,edge=dividedEdge(stage.course,sign)??w
    const blocked=u=>{
      const [x,y,z]=offset(p,u*sign)
      return (ground?.(x,z)??y)>y+.84
    }
    // On the cut side, turn the flag inwards above the rail, not into rock.
    const cut=stage.course.points[Math.round((shared?station-8*dir:station)/2)].side*sign>.16||blocked(edge+.82)||blocked(edge+1.66)
    const u=sign*(edge+(cut?.52:.79)),base=offset(p,u),post=col(0xb2b9ae)
    const lift=cut?.68:0
    base[1]+=lift
    const V=(x,y,d)=>[base[0]+dir*(x*p.c+d*p.s),base[1]+y,base[2]+dir*(x*p.s-d*p.c)]
    cube(b,p,u,-.48,.23,1.53,.28,post)
    cube(b,p,u,.99,.086,3.64+lift,.086,ivory)
    const x=side*(cut?.04:.44)
    face.quad(V(x-.44,1.05,0),V(x+.44,1.05,0),V(x+.44,4.57,.13),V(x-.44,4.57,.13),ivory)
    cube(b,p,u+x*dir,4.56+lift,.93,.044,.052,post,dir*.13)
  }
  // Sample the road itself on each side of the paint, including camber.
  const paint=(m,a,d,left,right,color)=>{
    const q=(t,u)=>offset(at(m+dir*t),u*dir,.034)
    lit.quad(q(a,left),q(a,right),q(d,right),q(d,left),color)
  }
  const mark=start?stage.from:station,edgeLine=widthAt(mark)-.32
  // The reset plane is behind the grid and moves with the selected leg.
  // Bracket it at the shoulders. A transverse barricade here would cut
  // through long trailers, oncoming traffic and the shared loop finish.
  // At the lakeside T the two terminal drums already flank the grid.
  // A second pair four metres back would stand on the opposite rail.
  const sharedGrid=stage.course.key==='xiane'&&stage.from===stage.course.length-24
  if(start&&!sharedGrid){
    const m=stage.from-dir*reverseLimit,r=at(m)
    for(const side of [-1,1]){
      const u=roadLimit(stage,m,side)-.28
      drum(b,r,side*u,true)
      paint(m,-.075,.075,side*dir*(u-.28),side*dir*(u-.98),gold)
    }
  }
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
  b.draw(root,vc(),true)
  lit.draw(root,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))
  face.draw(root,banner(start))
  for(const mesh of root.children)distanceFade(mesh.material,296,395)
  return {root,station}
}

export function raceGates(scene,stage,ground){
  const group=new T.Group()
  const ends=[build(stage,true,ground),build(stage,false,ground)]
  for(const {root} of ends)group.add(root)
  scene.add(group)
  return {group,stage,show(m,menu){
    group.visible=!menu
    for(const {root,station} of ends)root.visible=Math.abs(station-m)<520
  }}
}
