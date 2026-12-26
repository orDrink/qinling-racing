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
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(68,1,.035,8)
  camera.position.set(0,0,0)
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
  // Metres relative to a left-hand driver's eyes. The centre stack is
  // on the passenger side of the binnacle, the near pillar is much closer.
  box(.45,-.575,-.855,2.2,.46,.57,leather)
  box(.45,-.392,-.556,2.18,.017,.032,metal)
  box(.45,-.415,-.552,2.18,.018,.028,rubber)
  box(-.015,-.309,-.765,.444,.205,.213,rubber)
  box(-.015,-.201,-.757,.451,.021,.24,leather)
  for(const side of [-1,1]){
    box(-.015+side*.214,-.252,-.742,.026,.135,.21,leather,side*.24)
  }
  for(const x of [-.348,.43,.99]){
    box(x,-.358,-.559,.174,.048,.02,rubber)
    for(let k=-5;k<=5;k++)box(x+k*.014,-.358,-.547,.003,.04,.004,metal,.15)
    box(x,-.354,-.541,.043,.006,.009,metal)
  }
  box(.432,-.308,-.671,.31,.193,.04,rubber)
  box(.432,-.308,-.648,.285,.166,.009,0x132433)
  for(let j=0;j<7;j++)box(.32+j*.037,-.317,-.639,.021,.05+.019*Math.sin(j),.004,0x49899a)
  box(.432,-.25,-.638,.245,.006,.003,0xc5a978)
  for(const x of [.304,.557]){
    ring(x,-.426,-.541,.022,.004,metal)
    box(x,-.406,-.536,.003,.009,.004,0xf6c78f)
  }
  box(-.425,-.39,-.23,.135,.38,.84,rubber,.22)
  box(-.37,-.296,-.32,.041,.027,.41,metal,.15)
  for(const x of [-.23,.193])box(x,-.338,-.537,.145,.016,.019,rubber,x*.53)
  const dash=mesh()
  function rod(x1,y1,z1,x2,y2,z2,r,c){
    const a=new T.Vector3(x1,y1,z1),b=new T.Vector3(x2,y2,z2)
    const geo=new T.CylinderGeometry(r*.84,r,a.distanceTo(b),8)
    geo.rotateX(Math.PI/2);geo.lookAt(b.clone().sub(a))
    part(geo,(x1+x2)/2,(y1+y2)/2,(z1+z2)/2,c)
  }
  rod(-.61,-.4,-1.14,-.45,.39,-.42,.054,leather)
  rod(-.575,-.4,-1.14,-.424,.39,-.42,.019,rubber)
  rod(1.375,-.4,-1.14,1.21,.39,-.42,.055,leather)
  box(.375,.423,-.575,2.04,.131,.238,rubber)
  const pillars=mesh()
  // A shallow painted bonnet and parked wipers are below the sight line.
  const hood=new T.BoxGeometry(1.74,.079,1.06,15,1,4)
  const skin=hood.attributes.position
  for(let i=0;i<skin.count;i++)skin.setY(i,skin.getY(i)-.054*skin.getX(i)**2+.095*skin.getZ(i))
  hood.computeVertexNormals()
  part(hood,.394,-.51,-1.51,0xffffff)
  const bonnet=mesh()
  for(const x of [-.18,.46]){
    rod(x+.27,-.364,-1.09,x-.255,-.333,-1.08,.006,rubber)
    rod(x+.17,-.387,-1.08,x-.178,-.348,-1.07,.008,leather)
  }
  const wipers=mesh()
  box(.37,.28,-.625,.035,.178,.04,rubber)
  box(.358,.225,-.55,.324,.095,.045,rubber,-.031)
  box(.358,.225,-.525,.302,.073,.006,0x445965,-.031)
  box(.358,.242,-.521,.296,.03,.004,0x8c9fa7,-.031)
  const mirror=mesh()
  const glass=new T.Mesh(new T.PlaneGeometry(.294,.071),new T.MeshBasicMaterial({color:0xe0e6ea}))
  glass.position.set(.358,.225,-.516);glass.rotation.z=-.031;mirror.add(glass)
  // Higher windscreen and a vertical divider on commercial vehicles.
  rod(-.775,-.52,-1.09,-.686,.63,-.94,.052,rubber)
  rod(1.45,-.52,-1.09,1.37,.63,-.94,.052,rubber)
  box(.66,.041,-1.08,.023,1.32,.023,leather)
  box(-.82,-.054,-1.02,.15,.278,.048,rubber)
  box(-.82,-.054,-.992,.132,.256,.009,0x617683)
  const cab=mesh()
  const sideGlass=new T.Mesh(new T.PlaneGeometry(.127,.25),new T.MeshBasicMaterial({color:0xcadae2}))
  sideGlass.position.set(-.82,-.054,-.984);cab.add(sideGlass)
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
  const wheel=mesh()
  const panel=document.createElement('canvas')
  panel.width=768;panel.height=240
  const ctx=panel.getContext('2d'),tex=new T.CanvasTexture(panel)
  tex.colorSpace=T.SRGBColorSpace
  const instruments=new T.Mesh(new T.PlaneGeometry(.387,.121),new T.MeshBasicMaterial({map:tex}))
  instruments.position.set(-.015,-.278,-.651)
  scene.add(instruments)
  let previous=''
  return (gl,a,aspect,reflection)=>{
    const fleet=!!a.model.fleet
    const span=Math.min(1,aspect/.94)
    camera.aspect=aspect;camera.fov=68+Math.max(0,1-aspect)*21;camera.updateProjectionMatrix()
    camera.position.set(.078*span,0,0)
    camera.rotation.y=-.032
    bonnet.visible=pillars.visible=mirror.visible=!fleet
    cab.visible=fleet
    bonnet.material.color.set(a.settings.paints?.[a.settings.model]??a.model.paint)
    mirror.position.x=Math.min(0,aspect*.31-.44)
    mirror.position.y=.032
    glass.visible=!!reflection
    if(reflection)(fleet?sideGlass:glass).material.map=reflection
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
    const drop=(fleet?.022:0)+(1-span)*.036
    dash.position.y=wipers.position.y=bonnet.position.y=-drop
    instruments.position.y=-.264-drop
    instruments.material.color.setScalar(.64+.36*light)
    wheel.scale.setScalar(fleet?.568:.513)
    wheel.position.set(-.018,-.436-drop,-.516)
    wheel.rotation.order='YXZ'
    wheel.rotation.x=fleet?-.58:-.265
    wheel.rotation.z=-a.steer*5.9
    const auto=gl.autoClear
    gl.autoClear=false;gl.clearDepth();gl.render(scene,camera);gl.autoClear=auto
  }
}
