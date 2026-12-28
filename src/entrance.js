import * as T from 'three'
import {canvasMap} from './car.js'
import {col} from './geometry.js'
import paths from './data/inscriptions.json'

const [units,glyphs]=paths
// The same licensed outlines on every platform. Bake a pale lower lip,
// a dark chisel cut and a recessed vermilion fill into the plaque once.
export function carvedName(c,w,h,title,ink){
  if(typeof Path2D==='undefined')return
  const text=[...title.replaceAll(' ','')]
  const size=Math.min(h*.81,(w-44)/text.length),step=Math.min(size*1.33,(w-46)/text.length)
  c.save()
  c.lineJoin='round'
  for(const [i,ch] of text.entries()){
    const mid=w*.5+(i-(text.length-1)*.5)*step
    if(ch==='·'){
      c.beginPath();c.arc(mid,h*.5,h*.035,0,Math.PI*2);c.fillStyle=ink;c.fill()
      continue
    }
    const shape=new Path2D(glyphs[ch])
    for(const [dy,weight,color] of [[.018,.037,'#efe3cd'],[-.007,.034,'#76614c'],[0,.021,'#552419'],[.009,.008,ink]]){
      c.save()
      c.translate(mid-size*.5,h*.51+size*(.34+dy))
      c.scale(size/units,-size/units)
      c.fillStyle=c.strokeStyle=color
      c.lineWidth=units*weight
      c.stroke(shape);c.fill(shape)
      c.restore()
    }
  }
  c.restore()
}
const ink=col(0x203336),timber=col(0x573129),cap=col(0xcdb998),brass=col(0xd4a358)
export function inscription(scene,position,yaw,width,height,name,tone){
  // Match the panel's physical aspect. Wider lintels get more blank
  // space between glyphs rather than anamorphic calligraphy.
  const map=canvasMap(Math.round(240*width/height),240,(c,w,h)=>{
    c.fillStyle=tone;c.fillRect(0,0,w,h)
    c.strokeStyle='#bb955e';c.lineWidth=4;c.strokeRect(12,12,w-24,h-24)
    c.lineWidth=1.7;c.strokeRect(21,21,w-42,h-42)
    const letters=[...name.replaceAll(' ','')]
    const size=Math.min(171,(w-104)/(letters.length*1.06))
    const advance=Math.min((w-102)/letters.length,size*1.48)
    const left=(w-advance*letters.length)/2-18
    c.fillStyle='#ffe2a1'
    for(const [j,ch] of letters.entries()){
      if(ch==='·'){c.fillRect(left+advance*(j+.5)-7,h/2-7,14,14);continue}
      if(!glyphs[ch]||typeof Path2D==='undefined')continue
      c.save()
      c.translate(left+advance*j+(advance-size)/2,h*.505+size*.34)
      c.scale(size/units,-size/units)
      const path=new Path2D(glyphs[ch])
      c.fill(path);c.strokeStyle=c.fillStyle;c.lineWidth=units*.01;c.stroke(path);c.restore()
    }
    const x=left+letters.length*advance-5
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
  if(key!=='man'&&key!=='tian')return trailhead(scene,b,box,V,p,side,key,title,winter)
  const forest=key==='mu',town=key==='man',ridge=key==='jin'
  const roof=col(winter?0xe4e6d9:forest?0x244139:0x29323c)
  const beam=forest?col(0x4c3325):town?timber:col(0x792b21)
  const tone=forest?'#143b30':ridge?'#263740':town?'#412c24':'#5c241e'
  const stone=col(0x827665),edge=col(0x454339)
  const front=key==='tian'?1.35:-2.35,high=forest?6.5:town?6.8:7.3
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
  if(key==='tian'){
    // Tianzhushan's three receding tiled roofs and painted galleries,
    // set above broad flights of steps behind the public parking court.
    const red=col(0xb23424),blue=col(0x255782),teal=col(0x328882),white=col(0xdedcd1)
    for(let j=0;j<12;j++){
      const d=j<5?28-j*.69:14-j*.28
      box(-7.69+j*.54,.09,0,.565,(j+1)*.158,d,j%2?cap:white)
      if(j<5)box(-7.69+j*.54,.225+j*.158,0,.58,.032,d,stone)
    }
    box(1.53,.1,0,6.1,1.89,26,cap)
    for(const s of [-1,1]){
      box(-2.99,.1,8.84*s,3.1,1.58,6.9,stone)
      for(let j=0;j<8;j++){
        const u=-5.35+.55*j,h=1.05+.15*j
        box(u,h-.44,5.96*s,.23,1.09,.23,white)
        box(u,h+.65,5.96*s,.29,.13,.29,cap)
        box(u,h+.42,5.96*s,.57,.14,.15,white)
      }
      for(let j=0;j<6;j++){
        const d=6.5+j*1.03
        box(-3.65,1.64,d*s,1.48,.83+j%3*.23,1.07,col(j%2?0x31492e:0x526435))
        box(-3.09,1.86,d*s,1.15,.92,1.02,col(0x334f38))
      }
      box(front+1.81,2,s*9.1,.6,3.5,6.4,white)
      box(front-.43,2.06,s*9.1,.18,3.21,5.89,timber)
      for(let j=-7;j<=7;j++)box(front-.59,2.11,s*9.1+j*.36,.15,3.01,.092,red)
      for(const d of [2.77,5.8,8.78,11.86]){
        const top=d<6?10.1:5.42
        box(front,1.83,s*d,1,.62,.95,stone)
        box(front,2.4,s*d,.53,top-2.4,.51,red)
        for(const h of [2.55,4.85])box(front,h,s*d,.62,.13,.58,brass)
      }
      for(const d of [4.35,9.18]){
        box(front-1.24,4.22,s*d,.048,.84,.048,brass)
        box(front-1.24,3.5,s*d,.58,.76,.6,red)
        for(const h of [3.43,4.22])box(front-1.24,h,s*d,.49,.1,.52,brass)
        box(front-1.24,3.01,s*d,.065,.47,.065,brass)
      }
    }
    for(const [width,h] of [[13,5.68],[10,7.54],[8.29,10.4]]){
      box(front,h-1,0,1.31,.84,width*1.86,blue)
      box(front,h-.98,0,1.46,.12,width*1.91,teal)
      box(front,h-.794,0,1.52,.05,width*1.93,brass)
      const n=Math.floor(width*.86)
      for(let j=-n;j<=n;j++){
        const d=j*width*.89/n
        for(let k=0;k<3;k++)box(front-.71,h-.7+k*.192,d,.88+k*.66,.18,.22+k*.14,[teal,blue,red][k])
        box(front-1.19,h-.69,d,.12,.17,.16,brass)
      }
      canopy(0,h,width,2.56,1.13)
    }
    box(front+.18,7.71,0,.7,1.91,14.2,red)
    for(let i=-8;i<=8;i++)box(front-.2,7.83,i*.78,.25,1.58,.62,blue)
    const yaw=-p.yaw-side*Math.PI/2
    inscription(scene,V(front-2.62,5.75,0),yaw,5.57,1.55,'天竺山','#202d3e')
    inscription(scene,V(front-2.64,9.26,0),yaw,12.37,1.52,'秦岭天竺山','#284364')
    return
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

// Offset the sign from the open trailhead. A shed roof, stone retaining
// wall and cedar screens follow the contour rather than spanning the road.
function trailhead(scene,b,box,V,p,side,key,title,winter){
  const ridge=key==='jin',forest=key==='mu'
  const rock=col(0x979380),pale=col(0xc7bdab),wood=col(0x985d36)
  const pine=col(0x23443c),glazing=col(0x37575a),charcoal=col(0x42504b)
  const accent=col(ridge?0xb65131:forest?0x316454:0x486778)
  const base=-4.85
  // A blade of locally coloured stone, open sky behind the trail sign.
  box(base,.1,-4.7,2.1,.39,11.8,rock)
  for(let i=0;i<10;i++){
    const d=-9.8+i*1.15
    box(base,.49,d,1.38,2.85+.19*Math.sin(i*2.5),1.144,i%3?rock:pale)
  }
  box(base-.79,.78,-4.4,.31,2.4,9.74,pine)
  box(base-.92,3.19,-4.4,.63,.1,9.88,wood)
  inscription(scene,V(base-.965,1.99,-4.4),-p.yaw-side*Math.PI/2,9.1,2.12,title,'#193e34')
  box(base,.12,-10.41,1.92,4.65,1.4,accent)
  for(let j=0;j<3;j++)box(base-.97,3.32+j*.27,-10.41,.04,.085,.85-.19*j,cap)
  for(const s of [-1,1]){
    const yaw=-p.yaw+(s>0?Math.PI:0)
    box(-4.9,.1,s*13.9,5.1,1.83,1.17,rock)
    inscription(scene,V(-4.9,1.15,s*14.51),yaw,4.9,1.42,forest?'木王山':ridge?'新开岭':'天竺山','#21463a')
    for(let j=0;j<5;j++)box(-5.4+j,.09,s*15.4,.94,.72+.26*Math.sin(j*7),1.06,winter?cap:pine)
  }
  // Daylight through the central passage, a glazed ranger desk to one side.
  box(3,.12,2.1,7.8,.39,15.8,pale)
  for(const d of [-4.47,.3,5.4,9.47]){
    for(const a of [.1,5.9])box(a,.41,d,.34,3.92,.34,wood)
    box(3,4.18,d,7.9,.24,.29,wood)
  }
  box(3,.48,7.5,5.73,3.71,3.63,glazing)
  for(let i=0;i<13;i++)box(-.05,.46,5.59+i*.31,.19,3.79,.089,wood)
  box(3,.51,-2,5.57,3.68,4.31,accent)
  for(let j=0;j<5;j++)box(.14,1.28,-3.53+j*.76,.24,2.08,.65,glazing)
  const R=(a,d,h)=>V(a,4.94+h-a*.093,d)
  for(const y of [0,.27])b.quad(R(-2,-6,y),R(-2,11,y),R(7.84,11,y),R(7.84,-6,y),y?winter?cap:charcoal:wood)
  for(const d of [-6,11])b.quad(R(-2,d,0),R(-2,d,.27),R(7.84,d,.27),R(7.84,d,0),wood)
  for(const a of [-2,7.84])b.quad(R(a,-6,0),R(a,11,0),R(a,11,.27),R(a,-6,.27),charcoal)
  for(let j=0;j<4;j++)box(-1.99+j*.37,.1+j*.105,2.78,.42,.112,4.9,rock)
  for(const d of [1.1,2.46,3.95,5.31,6.7])box(-5.8,.1,d,.17,.87,.17,wood)
}
