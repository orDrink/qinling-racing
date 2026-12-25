import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const cameraNames=['标准跟车','近距跟车','车头','驾驶位','高位跟车']

// Metres forward of vehicle origin, left of centre and above the road.
// Coach and low-floor bus seats are much closer to the nose than a sedan's.
export function driverEye(spec){
  const [len,width]=spec.size
  const [depth,height]=({van:[1.08,1.99],rig:[1.16,2.51],bus:[1.18,2.08],coach:[1.27,2.4]})[spec.fleet]||[len*.45,spec.size[2]*.79]
  return [len*.5-depth,-width*(spec.fleet?.255:.19),height]
}

// A separate near pass keeps the steering wheel in focus without reducing
// the depth precision of the kilometres of scenery beyond the windshield.
export function cabin(){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,8)
  camera.position.z=4
  const sky=new T.HemisphereLight(0xe8f2ff,0x82705c,1.1),sun=new T.DirectionalLight(0xffedcb,1.75)
  sun.position.set(-3,5,2);scene.add(sky,sun)
  const pieces=[]
  const part=(g,x,y,z,color,a=0)=>{
    g.rotateZ(a);g.translate(x,y,z)
    const c=new T.Color(color),v=new Float32Array(g.attributes.position.count*3)
    for(let j=0;j<v.length;j+=3)c.toArray(v,j)
    g.setAttribute('color',new T.BufferAttribute(v,3));pieces.push(g)
  }
  const box=(x,y,z,w,h,d,c,a)=>part(new T.BoxGeometry(w,h,d),x,y,z,c,a)
  const ring=(x,y,z,r,t,c)=>part(new T.TorusGeometry(r,t,8,56),x,y,z,c)
  const metal=0x707f86,leather=0x252a30,rubber=0x10171f
  function mesh(){
    const m=new T.Mesh(mergeGeometries(pieces),new T.MeshStandardMaterial({vertexColors:true,roughness:.63}))
    for(const g of pieces)g.dispose()
    pieces.length=0;scene.add(m);return m
  }
  box(0,-.94,0,12,.38,.13,leather)
  box(0,-.766,.09,12,.028,.03,0x424a4d)
  box(0,-.88,.1,12,.011,.03,metal)
  for(const s of [-1,1]){
    box(s*.68,-.823,.11,.42,.061,.02,rubber)
    for(let j=-4;j<=4;j++)box(s*.68+j*.042,-.823,.125,.008,.053,.009,0x404952,.22)
  }
  box(0,-.824,.16,.74,.278,.16,rubber)
  box(0,-.683,.18,.74,.027,.17,leather)
  for(const s of [-1,1]){
    box(.385*s,-.766,.16,.17,.032,.17,leather,-s*1.23)
    ring(.16*s,-.819,.255,.099,.008,metal)
  }
  for(const s of [-1,1]){
    box(s*.89,-.74,.12,.69,.012,.018,rubber,.043*s)
    box(s*1.07,-.753,.13,.53,.014,.017,rubber,-.057*s)
  }
  const dash=mesh()
  ring(0,0,0,.335,.035,leather)
  ring(0,0,.022,.321,.007,metal)
  for(const s of [-1,1]){
    box(s*.2,0,0,.22,.076,.036,leather,s*.14)
    box(s*.2,-.034,.025,.22,.009,.01,metal,s*.14)
    box(s*.16,.009,.027,.054,.025,.01,rubber)
  }
  box(0,-.19,0,.085,.244,.036,metal)
  box(0,-.19,.022,.055,.247,.01,rubber)
  part(new T.CylinderGeometry(.123,.132,.08,24).rotateX(Math.PI/2),0,0,.015,leather)
  for(const s of [-1,1])box(s*.019,.003,.06,.014,.057,.006,0xd7e3ed,s*.59)
  box(0,.33,.009,.029,.066,.056,0xf2ad36)
  const wheel=mesh(),posts=[]
  for(const s of [-1,1]){
    box(0,0,0,.113,2.72,.08,rubber)
    box(-s*.052,0,.04,.024,2.72,.04,0x4b5558)
    posts.push(mesh())
  }
  const panel=document.createElement('canvas')
  panel.width=768;panel.height=240
  const ctx=panel.getContext('2d'),tex=new T.CanvasTexture(panel)
  tex.colorSpace=T.SRGBColorSpace
  const instruments=new T.Mesh(new T.PlaneGeometry(.7,.219),new T.MeshBasicMaterial({map:tex}))
  instruments.position.set(0,-.817,.269)
  scene.add(instruments)
  let previous=''
  return (gl,a,aspect)=>{
    const fleet=!!a.model.fleet
    const span=Math.min(1,aspect*1.49)
    camera.left=-aspect;camera.right=aspect;camera.updateProjectionMatrix()
    const light=a.weather?.daylight??1
    sky.intensity=.42+light*.95;sun.intensity=.28+light*1.58
    const kph=Math.round(a.speed*3.6),gear=a.gear<0?'R':a.model.ev?'D':a.gear
    const readout=[kph,gear,Math.round(a.rpm/240),fleet].join('/')
    if(previous!==readout){
      previous=readout
      ctx.fillStyle='#07121a';ctx.fillRect(0,0,768,240)
      ctx.textAlign='center';ctx.lineWidth=13
      for(const side of [-1,1]){
        const x=384+side*176
        for(const [portion,ink] of [[1,'#263f49'],[Math.min(1,side<0?kph/(fleet?130:235):a.rpm/7600),side<0?'#7ce6e5':'#ffbb58']]){
          ctx.beginPath();ctx.arc(x,120,83,2.42,2.42+portion*4.59);ctx.strokeStyle=ink;ctx.stroke()
        }
        ctx.fillStyle='#f5f8f8';ctx.font='bold 71px Arial';ctx.fillText(side<0?kph:gear,x,136)
        ctx.font='22px Arial';ctx.fillText(side<0?'KM/H':'GEAR',x,179)
      }
      tex.needsUpdate=true
    }
    for(const o of [dash,instruments]){o.scale.setScalar(span);o.position.y=(o===dash?0:-.817)*span-1+span}
    wheel.scale.setScalar((fleet?1.19:1)*span)
    wheel.position.set(0,-1-(fleet?.015:.04)*span,.49)
    wheel.rotation.z=-a.steer*5.9
    for(const [i,o] of posts.entries()){
      const s=i?1:-1
      o.position.set(s*(aspect+.036),0,-.1)
      o.rotation.z=s*(fleet?.081:.205)*Math.min(1,aspect)
    }
    const auto=gl.autoClear
    gl.autoClear=false;gl.clearDepth();gl.render(scene,camera);gl.autoClear=auto
  }
}
