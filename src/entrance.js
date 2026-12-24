import * as T from 'three'
import {canvasMap} from './car.js'
import {col} from './geometry.js'
import paths from './data/inscriptions.json'

const [units,glyphs]=paths
const ink=col(0x203336),timber=col(0x573129),cap=col(0xcdb998),brass=col(0xd4a358)
export function inscription(scene,position,yaw,width,height,name,tone){
  const map=canvasMap(1024,256,(c,w,h)=>{
    c.fillStyle=tone;c.fillRect(0,0,w,h)
    c.strokeStyle='#bb955e';c.lineWidth=4;c.strokeRect(12,12,w-24,h-24)
    c.lineWidth=1.7;c.strokeRect(21,21,w-42,h-42)
    const letters=[...name.replaceAll(' ','')]
    const size=Math.min(181,884/letters.length)
    const advance=Math.min(201,size*1.06)
    const left=(w-advance*letters.length)/2-18
    c.fillStyle='#ffe2a1'
    for(const [j,ch] of letters.entries()){
      if(ch==='·'){c.fillRect(left+advance*(j+.5)-7,h/2-7,14,14);continue}
      if(!glyphs[ch]||typeof Path2D==='undefined')continue
      c.save()
      c.translate(left+advance*j,131+size*.34)
      c.scale(size/units,-size/units)
      const path=new Path2D(glyphs[ch])
      c.fill(path);c.strokeStyle=c.fillStyle;c.lineWidth=units*.01;c.stroke(path);c.restore()
    }
    const x=left+letters.length*advance
    c.fillStyle='#c44d34';c.fillRect(x,106,39,49)
    c.strokeStyle='#f1c989';c.lineWidth=3;c.strokeRect(x+5,111,29,39);c.strokeRect(x+13,119,13,23)
  })
  const panel=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map}))
  panel.position.set(...position);panel.rotation.y=yaw
  scene.add(panel)
}

// A lower pair of wings frames a raised centre bay. Each roof is a curved
// hip with a fascia, soffit and ridge, all in the existing forecourt batch.
export function entrance(scene,b,box,V,p,side,key,title,winter){
  const forest=key==='mu',town=key==='man',ridge=key==='jin'
  const roof=col(winter?0xe4e6d9:forest?0x244139:0x29323c)
  const beam=forest?col(0x4c3325):town?timber:col(0x792b21)
  const tone=forest?'#143b30':ridge?'#263740':town?'#412c24':'#5c241e'
  const stone=col(0x827665),edge=col(0x454339)
  const front=-2.35,high=forest?6.5:town?6.8:7.3
  function canopy(center,height,span,half,rise){
    const lift=forest?.43:town?.76:1.03
    const end=(t,d)=>Math.pow(Math.max(0,(Math.abs(d)-span*.61)/(span*.39)),2)*lift*(.35+.65*t)
    const shade=col(winter?0xabafa8:0x192c33)
    for(const s of [-1,1]){
      const R=(t,d,y=0)=>V(front+s*half*t,height+rise*(1-t)**2+end(t,d)+y,d+center)
      for(let j=-12;j<12;j++){
        const a=j*span/12,k=(j+1)*span/12
        for(const t of [0,.5])b.quad(R(t,a),R(t,k),R(t+.5,k),R(t+.5,a),roof)
        b.quad(R(1,a),R(1,k),R(1,k,-.22),R(1,a,-.22),shade)
        b.quad(R(1,a,-.22),R(1,k,-.22),R(1,k,-.3),R(1,a,-.3),brass)
        b.quad(R(0,a,-.3),R(0,k,-.3),R(1,k,-.3),R(1,a,-.3),beam)
        if(!winter)for(const t of [0,.5])
          b.quad(R(t,a,.018),R(t,a+.047,.018),R(t+.5,a+.047,.018),R(t+.5,a,.018),shade)
      }
      for(const k of [-span,span])for(const t of [0,.5])
        b.quad(R(t,k),R(t+.5,k),R(t+.5,k,-.3),R(t,k,-.3),brass)
    }
    box(front,height+rise-.05,center,.32,.23,span*1.77,roof)
    for(const s of [-1,1]){
      box(front,height+rise+.11,center+s*span*.86,.29,.29,.34,brass)
      box(front,height+rise+.38,center+s*span*.86,.15,.19,.18,roof)
    }
  }
  for(let j=0;j<4;j++)box(-3.91+j*.48,.09+j*.087,0,.52,.099,7.7-j*.25,j%2?cap:stone)
  for(const s of [-1,1]){
    for(const d of [3.75,8.32]){
      const top=d<5?high:high-1.75
      box(front,.09,s*d,1.29,.5,1.32,stone)
      box(front,.59,s*d,1.08,.23,1.12,cap)
      box(front,.82,s*d,.64,top-1.1,.66,beam)
      for(const y of [1,1.24,top-1.7])box(front,y,s*d,.69,.096,.7,brass)
      for(let j=0;j<4;j++)box(front,top-1.3+j*.246,s*d,.91+j*.42,.24,.87+j*.43,j===1?brass:beam)
    }
    box(front,high-2.62,s*6,.71,.69,4.44,beam)
    box(front,high-1.92,s*6,1.26,.18,4.7,brass)
    box(front,.09,s*6,.68,.68,4.44,stone)
    for(let j=-4;j<=4;j++)box(front,.77,s*6+j*.399,.19,high-3.39,.127,timber)
    canopy(s*6.6,high-1.68,3.26,1.96,1.08)
    for(const d of [2.98,8.22]){
      const y=d<4?high-1.45:high-2.48
      box(-3.78,y-.81,d*s,.063,1.18,.063,timber)
      box(-3.78,y-1.51,d*s,.55,.75,.55,forest?brass:col(0xc43721))
      for(const h of [-1.57,-.79])box(-3.78,y+h,d*s,.43,.1,.43,brass)
      box(-3.78,y-1.91,d*s,.065,.38,.068,brass)
    }
  }
  box(front,high-1.29,0,1.1,1.11,8.1,beam)
  box(front,high-1.39,0,1.26,.15,8.3,brass)
  canopy(0,high,5.52,2.36,1.42)
  box(front-.74,high-1.99,0,.55,1.93,6.92,brass)
  inscription(scene,V(front-1.03,high-1.025,0),-p.yaw-side*Math.PI/2,6.71,1.76,title,tone)

  // Low garden walls and stepped plinths face both approaches.
  const label=({mu:'木王山',man:'漫川古镇',tian:'天竺山',jin:'新开岭'})[key]
  for(const s of [-1,1]){
    const d=s*7.04
    box(-5.04,.1,d,5.36,.34,1.76,edge)
    box(-5.04,.44,d,5,.16,1.51,cap)
    box(-4.96,.6,d,4.68,1.71,.84,ink)
    box(-4.96,2.32,d,4.78,.11,.93,brass)
    box(-4.96,2.43,d,4.96,.14,1.09,ink)
    inscription(scene,V(-4.96,1.47,d+s*.432),-p.yaw+(s>0?Math.PI:0),4.36,1.35,label,'#1b3433')
    box(-7.04,.11,s*12.91,1.4,.39,9.1,stone)
    for(let i=0;i<8;i++){
      const z=s*(9+i*1.09),height=.41+.28*Math.sin(i*2.4)
      box(-7.04,.49,z,1.24,height,1.13,winter?cap:col(i%2?0x496033:0x324938))
    }
    // Stone approach lanterns with a dark cap and recessed amber glazing.
    for(const z of [4.15,8.52,16.87]){
      box(-7.21,.09,z*s,.53,.88,.53,edge)
      box(-7.21,.97,z*s,.42,.51,.42,col(0xffda7d))
      box(-7.21,1.49,z*s,.69,.15,.69,roof)
      box(-7.21,1.65,z*s,.35,.15,.35,roof)
    }
  }
}
