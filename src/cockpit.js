import {display} from './instruments.js'
import {tunnels,tunnelDepth,transition} from './tunnels.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const cameraNames=['标准跟车','近距跟车','车头','驾驶位','高位跟车']

// Metres forward of vehicle origin, left of centre and above the road.
// Coach and low-floor bus seats are much closer to the nose than a sedan's.
// Trim, ambient light, cluster, centre screen proportions/height/yaw and wheel.
const cockpits=[
 [0xffe2be,0xefab57,.76,1.18,1.24,-.255,-.13,1.03],
 [0xf4cfb1,0xeb922a,.96,1.08,1.13,-.259,-.09,1.07],
 [0xffe0b7,0x8de4c0,.58,.68,.81,-.287,-.13,.91],
 [0xe7eaf0,0x90ceff,0,1.23,1.37,-.268,-.09,.95],
 [0xfff2d4,0xffd28b,.46,1.01,1.09,-.254,-.04,.97],
 [0xe3e9f2,0x65c5ec,.99,.91,.93,-.293,-.24,1],
 [0xff9194,0xf46360,.86,.79,1.69,-.308,-.13,1],
 [0xe2a6a0,0xe5b895,.71,1.06,1.55,-.29,-.17,1.03],
 [0xe6c0a4,0xf9c693,.81,1.21,1.19,-.247,-.13,1.02]
]
export function driverEye(spec){
  const [len,width]=spec.size
  const [depth,height]=({van:[1.08,1.99],rig:[1.16,2.51],bus:[1.18,2.08],coach:[1.27,2.4]})[spec.fleet]||[len*.45,spec.size[2]*.79]
  return [len*.5-depth,-width*(spec.fleet?.255:.19),height]
}

// A separate near pass keeps the steering wheel in focus without reducing
// the depth precision of the kilometres of scenery beyond the windshield.
export function cabin(mac=false){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(68,1,.035,8)
  camera.position.set(0,0,0)
  const sky=new T.HemisphereLight(0xe8f2ff,0x82705c,1.1),sun=new T.DirectionalLight(0xffedcb,1.75)
  sun.position.set(-3,5,2);scene.add(sky,sun)
  const pieces=[]
  const part=(g,x,y,z,color,a=0)=>{
    if(g.index)g=g.toNonIndexed()
    g.rotateZ(a);g.translate(x,y,z)
    const c=new T.Color(color),v=new Float32Array(g.attributes.position.count*3)
    for(let j=0;j<v.length;j+=3)c.toArray(v,j)
    g.setAttribute('color',new T.BufferAttribute(v,3));pieces.push(g)
  }
  const box=(x,y,z,w,h,d,c,a)=>part(new T.BoxGeometry(w,h,d),x,y,z,c,a)
  const ring=(x,y,z,r,t,c)=>part(new T.TorusGeometry(r,t,8,56),x,y,z,c)
  const metal=0x95a4ad,brushed=0x566774,leather=0x282d36,rubber=0x10141b,grain=0x3a424c
  const cream=0xdce7ec
  // A small repeating grain follows local geometry as the wheel turns.
  // Mip filtering keeps the texture stable on lower-resolution displays.
  const fibers=new Uint8Array(128*128*4)
  for(let i=0;i<fibers.length;i+=4){
    const grey=212+(Math.imul((i*37)^(i>>5),0x5692a57)>>>27)
    fibers.set([grey,grey,grey,255],i)
  }
  const grainMap=new T.DataTexture(fibers,128,128)
  grainMap.wrapS=grainMap.wrapT=T.RepeatWrapping
  grainMap.generateMipmaps=true;grainMap.magFilter=T.LinearFilter
  grainMap.minFilter=T.LinearMipmapLinearFilter;grainMap.needsUpdate=true
  // Rounded pieces are batched by moving assembly. Small decorative parts
  // share a material and the same draw call as the part they attach to.
  const soft=(x,y,z,w,h,d,r,c,a=0)=>part(new RoundedBoxGeometry(w,h,d,1,r),x,y,z,c,a)
  function mesh(){
    const m=new T.Mesh(mergeGeometries(pieces),new T.MeshStandardMaterial({vertexColors:true,roughness:.58}))
    for(const g of pieces)g.dispose()
    pieces.length=0;scene.add(m);return m
  }
  function upholstery(){
    const m=mesh(),{position:p,uv}=m.geometry.attributes
    for(let i=0;i<p.count;i++)uv.setXY(i,(p.getX(i)+p.getZ(i)*.41)*5,(p.getY(i)+p.getZ(i)*.8)*5)
    m.material.map=grainMap
    return m
  }
  function rod(x1,y1,z1,x2,y2,z2,r,c){
    const a=new T.Vector3(x1,y1,z1),b=new T.Vector3(x2,y2,z2)
    const geo=new T.CylinderGeometry(r*.84,r,a.distanceTo(b),12)
    geo.rotateX(Math.PI/2);geo.lookAt(b.clone().sub(a))
    part(geo,(x1+x2)/2,(y1+y2)/2,(z1+z2)/2,c)
  }
  // Wrap the passenger trim around the cowl. The returns meet the doors.
  soft(.4,-.597,-.972,2.06,.41,.507,.045,leather)
  soft(.4,-.429,-.963,2.07,.092,.49,.037,grain)
  soft(.4,-.514,-.726,2.06,.172,.079,.028,leather)
  soft(.4,-.438,-.685,2.03,.009,.012,.004,metal)
  box(.4,-.453,-.684,2.03,.006,.01,rubber)
  for(let i=0;i<114;i++)box(-.527+i*.015,-.411,-.715,.009,.0015,.006,0xcfa889)
  // A raised cowl blends into the centre stack and masks its mounting rail.
  soft(.406,-.405,-.831,.39,.158,.247,.026,leather)
  soft(.41,-.437,-.715,.394,.097,.079,.019,rubber)
  for(const x of [-.372,.859]){
    soft(x,-.374,-.83,.255,.2,.267,.031,leather)
    soft(x,-.327,-.704,.253,.132,.039,.019,grain)
  }
  const fascia=upholstery()
  // Sculpted instrument hood, dark recess and bright inner lip.
  soft(-.008,-.299,-.917,.527,.213,.345,.066,leather)
  soft(-.008,-.293,-.761,.466,.18,.058,.026,brushed)
  soft(-.008,-.293,-.755,.455,.172,.059,.023,rubber)
  soft(-.008,-.203,-.809,.471,.032,.222,.015,grain)
  const cluster=upholstery()
  for(const side of [-1,1]){
    soft(-.008+side*.242,-.284,-.808,.038,.203,.178,.018,leather,side*.205)
    rod(.09*side,-.356,-.616,.255*side,-.335,-.604,.009,rubber)
    soft(.238*side,-.333,-.606,.063,.026,.029,.01,rubber,.15*side)
    for(let k=0;k<4;k++)box((.244+k*.005)*side,-.334,-.591,.001,.014,.002,metal)
  }
  function vent(x,y,z,width){
    soft(x,y,z,width,.075,.072,.015,metal)
    soft(x,y,z+.006,width-.006,.069,.069,.014,rubber)
    for(let i=-2;i<=2;i++)box(x,y+i*.011,z+.041,width-.019,.003,.008,brushed)
    box(x,y,z+.044,.004,.057,.006,grain)
    soft(x,y,z+.049,.049,.009,.014,.003,metal)
  }
  vent(-.372,-.318,-.692,.158)
  vent(.323,-.427,-.693,.132)
  vent(.502,-.427,-.693,.132)
  vent(.859,-.311,-.698,.216)
  for(let j=0;j<3;j++){
    const t=Math.PI*2*j/3
    box(.412+.009*Math.sin(t),-.427-.009*Math.cos(t),-.649,.03,.004,.005,0xf35542,t)
  }
  for(const x of [.29,.542]){
    ring(x,-.484,-.655,.025,.005,metal)
    ring(x,-.484,-.652,.019,.004,brushed)
    box(x,-.466,-.648,.003,.012,.004,cream)
  }
  // Near door cap, window sill, latch surround and tweeter.
  soft(-.498,-.474,-.386,.167,.48,.99,.036,rubber,.17)
  soft(-.452,-.334,-.458,.102,.13,.75,.032,grain,.17)
  soft(-.389,-.333,-.431,.041,.019,.431,.007,metal,.14)
  rod(-.478,-.275,-.878,-.39,-.255,-.23,.018,rubber)
  const dash=upholstery()
  // Additional dash furniture is built once per view. All mobile variants
  // use the existing two dynamic displays, even on a twin-panel dashboard.
  for(const x of [-.37,.325,.502,.856]){
    const y=x>0&&x<.6?-.436:-.328
    box(x,y,-.666,.157,.119,.04,grain)
    ring(x,y,-.635,.05,.008,metal)
    ring(x,y,-.634,.039,.005,rubber)
    for(let j=-2;j<=2;j++)box(x,y+j*.013,-.628,.072,.004,.008,brushed)
  }
  const round=mesh()
  soft(.72,-.253,-.731,.341,.184,.036,.014,rubber)
  box(.72,-.253,-.711,.322,.168,.005,0x172f45)
  for(let j=0;j<14;j++)box(.602+j*.018,-.256,-.706,.011,.014+.054*Math.sin(j*1.42)**2,.003,0x6bc7da)
  const passenger=mesh()
  soft(.409,-.434,-.643,.257,.132,.026,.011,rubber)
  for(const x of [.331,.482])ring(x,-.429,-.625,.029,.004,metal)
  const lower=mesh()
  part(new T.SphereGeometry(.044,14,10),.392,-.128,-.83,rubber)
  for(const x of [.38,.404])box(x,-.124,-.788,.007,.014,.004,cream)
  const assistant=mesh()
  for(const [x,width] of [[-.342,.206],[.818,.443]]){
    box(x,-.452,-.673,width,.003,.004,0xffffff)
  }
  const accent=mesh()
  dash.add(accent)
  const instruments=display(768,238,.419,.136,mac)
  instruments.panel.position.set(-.008,-.287,-.723);dash.add(instruments.panel)

  // Navigation unit leans in towards the driver.
  soft(0,0,0,.33,.18,.04,.017,brushed)
  soft(0,0,.006,.325,.176,.04,.015,rubber)
  box(0,-.083,.026,.069,.002,.002,metal)
  const consoleUnit=mesh(),nav=display(512,264,.303,.151,mac)
  nav.panel.position.z=.027;consoleUnit.add(nav.panel)
  consoleUnit.rotation.order='YXZ';consoleUnit.rotation.set(-.17,-.24,0,'YXZ')
  // Weather strips, layered A pillars, visor and the mirror socket.
  for(const [x,end] of [[-.63,-.44],[1.39,1.22]]){
    const s=Math.sign(x)
    rod(x,-.399,-1.12,end,.426,-.43,.058,grain)
    rod(x-s*.037,-.399,-1.12,end-s*.04,.426,-.43,.022,rubber)
    rod(x+s*.049,-.399,-1.12,end+s*.049,.426,-.43,.015,rubber)
  }
  soft(.375,.44,-.575,2.04,.136,.245,.036,leather)
  soft(-.063,.425,-.566,.568,.112,.113,.024,grain)
  const pillars=mesh()
  const hood=new T.BoxGeometry(1.74,.079,1.06,15,1,4)
  const skin=hood.attributes.position
  for(let i=0;i<skin.count;i++)skin.setY(i,skin.getY(i)-.054*skin.getX(i)**2+.095*skin.getZ(i))
  hood.computeVertexNormals()
  part(hood,.394,-.51,-1.51,0xffffff)
  const bonnet=mesh()
  // A wiper spindle is fixed at the windscreen base. Both blades rotate
  // through the raked glass plane when it rains.
  const arms=[]
  for(const x of [.097,.757]){
    rod(0,0,0,-.39,.032,0,.008,brushed)
    rod(-.126,.02,0,-.65,.052,0,.007,rubber)
    rod(-.156,.027,0,-.615,.055,0,.003,grain)
    const arm=mesh();arm.position.set(x,-.351,-1.065)
    arms.push(arm)
  }
  rod(.015,.046,-.054,.015,.46,-.068,.016,rubber)
  soft(0,0,-.019,.339,.104,.047,.019,leather)
  soft(0,0,-.006,.333,.097,.027,.013,rubber)
  soft(0,-.051,-.003,.075,.011,.014,.005,brushed)
  box(.106,-.044,.009,.009,.002,.003,0x75dbb2)
  const mirror=mesh()
  const glass=new T.Mesh(new T.PlaneGeometry(.309,.077),new T.MeshBasicMaterial({color:0xe0e6ea}))
  glass.position.z=.008;mirror.add(glass)
  // Higher windscreen and a metal mirror arm on commercial vehicles.
  rod(-.775,-.52,-1.09,-.686,.63,-.94,.052,rubber)
  rod(1.45,-.52,-1.09,1.37,.63,-.94,.052,rubber)
  rod(-.71,-.48,-1.09,-.622,.63,-.94,.012,brushed)
  box(.79,.041,-1.08,.019,1.72,.023,leather)
  const cab=mesh()
  soft(0,0,0,.158,.291,.062,.024,rubber)
  soft(0,0,.023,.149,.274,.024,.011,brushed)
  rod(.026,.088,-.053,.152,.14,-.082,.013,rubber)
  rod(.026,-.088,-.053,.152,-.14,-.082,.013,rubber)
  const sideMirror=mesh()
  const sideGlass=new T.Mesh(new T.PlaneGeometry(.135,.256),new T.MeshBasicMaterial({color:0xcadae2}))
  sideGlass.position.z=.036;sideMirror.add(sideGlass)
  // Contoured rim, thumb rests, twin switch packs and a centre marker.
  const radius=.194
  part(new T.TorusGeometry(radius,.0185,16,100),0,0,0,leather)
  ring(0,0,.012,radius-.013,.0018,brushed)
  ring(0,0,.012,radius+.013,.0013,0x866349)
  for(const side of [-1,1]){
    const s=side
    soft(s*.129,.007,-.002,.131,.053,.033,.012,grain,s*.13)
    soft(s*.126,-.017,.006,.112,.012,.023,.005,metal,s*.13)
    soft(s*.137,.009,.016,.075,.046,.02,.009,rubber,s*.13)
    for(let i=0;i<3;i++){
      soft(s*(.118+i*.017),.009+i*.002,.025,.014,.024,.008,.003,brushed,s*.13)
      box(s*(.118+i*.017),.009+i*.002,.029,.008,.0016,.002,cream)
    }
    soft(s*.18,.04,0,.04,.086,.038,.017,leather,s*.23)
    ring(s*.18,0,0,.015,.002,grain)
    soft(s*.127,.039,-.023,.032,.068,.014,.006,brushed,s*.38)
  }
  soft(0,-.117,-.002,.056,.122,.037,.011,metal)
  soft(0,-.117,.008,.038,.126,.033,.011,leather)
  soft(0,0,.019,.175,.127,.066,.032,leather)
  soft(0,.014,.043,.124,.072,.024,.011,grain)
  const wheel=upholstery()
  // Bake hub emblems once. A single masked quad rotates with the wheel.
  const badge=document.createElement('canvas')
  badge.width=512;badge.height=640
  const ink=badge.getContext('2d')
  for(let i=0;i<=9;i++){
    ink.save();ink.translate(i%2*256+128,Math.floor(i/2)*128+64)
    ink.lineJoin='round';ink.lineWidth=8;ink.fillStyle=ink.strokeStyle='#e2e6e7'
    if(i===5){
      for(let j=0;j<4;j++){ink.beginPath();ink.arc((j-1.5)*43,0,31,0,Math.PI*2);ink.stroke()}
    }else if(i===6){
      ink.fillStyle='#c62e2a';ink.fillRect(-16,-55,32,110);ink.fillStyle='#f4d4a3';ink.fillRect(-1,-54,3,109)
    }else if(i===7){
      ink.beginPath();ink.arc(0,12,54,Math.PI+.06,2*Math.PI-.06);ink.stroke()
      ink.fill(new Path2D('M-55 24L-30 24L0 2L30 24L55 24L0 51Z'))
    }else if(i===3){
      ink.fill(new Path2D('M-62 -31 Q0 -51 62 -31 L53 -19 L14 -24 L0 56 L-14 -24 L-53 -19Z'))
      ink.beginPath();ink.moveTo(-63,-42);ink.quadraticCurveTo(0,-60,63,-42);ink.stroke()
    }else if(i===2){
      for(const s of [-1,1]){
        ink.save();ink.scale(s,1)
        ink.fill(new Path2D('M-99 -36L-52 -22L-16 37L-60 24Z M-43 -16L-4 -7L-4 31Z'))
        ink.restore()
      }
    }else{
      ink.textAlign='center';ink.textBaseline='middle';ink.font='bold 54px Arial'
      ink.fillText(['BAO','TANK','','','Li','','','','AITO','QL'][i],0,1)
    }
    ink.restore()
  }
  const hubMap=new T.CanvasTexture(badge)
  hubMap.colorSpace=T.SRGBColorSpace;hubMap.repeat.set(.5,.2)
  const hub=new T.Mesh(new T.PlaneGeometry(.072,.036),new T.MeshLambertMaterial({map:hubMap,alphaTest:.4}))
  hub.position.set(0,.024,.057);wheel.add(hub)
  part(new T.TorusGeometry(radius,.0193,14,6,.098),0,0,0,0xffbb32,Math.PI/2-.049)
  const stripe=mesh();wheel.add(stripe)
  function draw(gl,a,aspect,reflection,clock,seat){
    const fleet=!!a.model.fleet,ev=!!a.model.ev
    const span=Math.min(1,aspect/.94)
    camera.aspect=aspect;camera.fov=68+Math.max(0,1-aspect)*21;camera.updateProjectionMatrix()
    camera.position.set(.06*span,0,0)
    camera.rotation.y=-.032
    bonnet.visible=pillars.visible=mirror.visible=!fleet
    cab.visible=sideMirror.visible=fleet
    bonnet.material.color.set(a.settings.paints?.[a.settings.model]??a.model.paint)
    const k=Math.min(1,aspect*.94)
    mirror.position.set(Math.min(.417,aspect*.32-.055),.206,-.579)
    mirror.rotation.z=-.029;mirror.scale.set(k,k,1)
    const narrow=aspect<1.53
    const edge=camera.position.x+1.02*Math.tan(.032-Math.atan(aspect*Math.tan(camera.fov*Math.PI/360)))
    sideMirror.position.set(narrow?edge+.08:-.921,-.034,-1.057)
    sideMirror.scale.x=sideGlass.scale.x=narrow?-1:1
    glass.visible=sideGlass.visible=!!reflection
    if(reflection)(fleet?sideGlass:glass).material.map=reflection
    const bore=transition(tunnelDepth(tunnels(a.stage.course),a.m),-12,8)
    const light=(a.weather?.daylight??1)*(1-.87*bore)
    sky.intensity=.55+light*1.08;sun.intensity=.22+light*1.74
    const id=a.settings.model-10,variant=cockpits[id]
    const [tint,trim,scale,w,h,cy,tilt,steering]=variant||[0,0,1,ev?1.09:1,ev?1.16:1,ev?-.263:-.278,-.24,fleet?1.063:1]
    const mark=variant?id:9
    hubMap.offset.set(mark%2*.5,.8-Math.floor(mark/2)*.2)
    round.visible=id===1||id===2
    passenger.visible=id===4;assistant.visible=id===7;lower.visible=id===5
    cluster.visible=instruments.panel.visible=scale>0
    cluster.scale.set(scale,scale,1)
    instruments.panel.scale.set(scale,scale,1)
    instruments.panel.position.y=-.287*scale-.275*(1-scale)
    dash.material.color.set(variant?tint:ev?0xd2eeff:fleet?0xfff0d4:0xf5f7ff)
    fascia.material.color.copy(dash.material.color)
    wheel.material.color.set(variant?tint:0xffffff)
    accent.material.color.set(variant?trim:ev?0x64d9ff:fleet?0xa9c5b4:0xd09554)
    accent.material.emissive.copy(accent.material.color).multiplyScalar(.36*(1-light))
    if(scale)instruments.update(a,light,seat,clock)
    nav.update(a,light,seat,clock)
    const drop=(fleet?.021:0)+(1-span)*.021
    dash.position.y=bonnet.position.y=-drop
    fascia.position.y=round.position.y=passenger.position.y=assistant.position.y=lower.position.y=-drop
    cluster.position.y=-drop-.275*(1-scale)
    consoleUnit.position.set(id===4?.381:.412,cy-drop,id===6||id===7?-.653:-.681)
    consoleUnit.rotation.y=tilt
    consoleUnit.scale.set(w,h,1)
    const rain=a.weather?.rain||0
    for(const arm of arms){
      arm.rotation.x=fleet?.08:.61
      arm.rotation.z=rain?-.65*(1-Math.cos(clock*(4+rain*3))):0
      arm.position.y=-.351-drop
    }
    stripe.visible=!ev&&!fleet&&!variant
    wheel.scale.set(steering,steering*(variant&&id!==1&&id!==2?.932:1),steering)
    wheel.position.set(-.003,-.329-drop,-.567)
    wheel.rotation.order='YXZ'
    wheel.rotation.x=fleet?-.52:-.24
    wheel.rotation.z=-a.steer*5.9
    const auto=gl.autoClear
    gl.autoClear=false;gl.clearDepth();gl.render(scene,camera);gl.autoClear=auto
  }
  draw.dropSecond=()=>{instruments.dropSecond();nav.dropSecond()}
  return draw
}
