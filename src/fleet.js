import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Local +Z is aft. Keep the trailer, hubs and illuminated lamps independent,
// then batch all the rigid panels on each frame by material.
export function fleet(spec,canvasMap,finish,fine=false){
  const [length,width,H]=spec.size,F=-length/2,R=-F,W=width/2
  const rig=spec.trailer,van=spec.fleet==='van',coach=spec.fleet==='coach',bus=coach||spec.fleet==='bus'
  const radius=rig?.494:van?.37:coach?.464:.42
  const group=(parent,x=0,y=0,z=0)=>{
    const g=new T.Group()
    g.position.set(x,y,z)
    parent?.add(g)
    return g
  }
  const root=group(),body=group(root),hitch=rig&&group(root,0,0,rig.pin)
  if(hitch)hitch.name='hitch'
  const tail=hitch||body,back=rig?rig.tail:R
  const stop=group(tail),reverse=group(tail),uprights=[],wheels=[],batches=new Map()
  const mat=(color,shininess=18,specular=0x373737)=>new T.MeshPhongMaterial({color,shininess,specular})
  const paint=finish(spec.paint,.61,56),ivory=mat(0xeeeae1),glass=finish(0x0c1e2b,1.08,104)
  const rubber=mat(0x15191e,3,0x090909),steel=mat(0x838b8e),dark=mat(0x303840)
  const red=mat(0xc81d1d),amber=mat(0xffa42a),lamp=mat(0xe1edf0)
  const lit=new T.MeshBasicMaterial({color:0xff3921}),white=new T.MeshBasicMaterial({color:0xfffee5})
  function add(parent,m,geo,x,y,z,rx=0,ry=0,rz=0){
    if(!batches.has(parent))batches.set(parent,new Map())
    const map=batches.get(parent)
    if(!map.has(m))map.set(m,[])
    if(geo.index)geo=geo.toNonIndexed()
    geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
    map.get(m).push(geo)
  }
  function box(m,x,y,z,w,h,l,r=0,parent=body,rx=0){
    add(parent,m,r?new RoundedBoxGeometry(w,h,l,1,r):new T.BoxGeometry(w,h,l),x,y,z,rx)
  }
  const badge=(label,fill,ink,accent=false)=>new T.MeshBasicMaterial({map:canvasMap(512,128,(ctx,w,h)=>{
    ctx.fillStyle=fill;ctx.fillRect(0,0,w,h)
    if(accent){ctx.fillStyle='#cf2822';ctx.fillRect(0,103,w,12)}
    ctx.font='900 83px "Microsoft YaHei",sans-serif'
    ctx.textAlign='center';ctx.fillStyle=ink;ctx.fillText(label,w/2,accent?84:95,483)
  })})
  const label=(m,x,y,z,w,h,angle=0,parent=body)=>add(parent,m,new T.PlaneGeometry(w,h),x,y,z,0,angle)
  const front=-spec.base*spec.front,rear=front+spec.base
  box(dark,0,.52,0,width-.62,.47,length-.38,.065)
  const axles=[front,rear]
  if(rig)axles.push(rig.base-.56,rig.base+.56)
  const title=van?'SF  顺丰速运':rig?'秦 岭 物 流':coach?'商 洛 客 运':'商 州 公 交'
  const branding=badge(title,van?'#f3f3ef':'#faf8ef','#162433',van||rig)
  const destination=bus&&badge(coach?'商洛   ⇄   西安':'1路   商州','#101c20','#ffb831')
  if(destination)destination.userData.luminous=true
  for(const s of [-1,1]){
    for(const [i,z] of axles.entries()){
      const hub=group(i<2?root:hitch,s*(W-.145),radius,z)
      if(i<2)uprights.push(hub)
      const wheel=group(hub)
      wheels.push(wheel)
      function cyl(m,x,r,d,n=18){
        add(wheel,m,new T.CylinderGeometry(r,r,d,n),x*s,0,0,0,0,Math.PI/2)
      }
      if(fine){
        const profile=[[.58,-.145],[.9,-.16],[.982,-.135],[1,-.099],[1,.099],[.982,.135],[.9,.16],[.58,.145]]
        add(wheel,rubber,new T.LatheGeometry(profile.map(([v,x])=>new T.Vector2(v*radius,x)),36),0,0,0,0,0,Math.PI/2)
        add(wheel,steel,new T.TorusGeometry(radius*.61,.013,5,36),s*.167,0,0,0,Math.PI/2)
        for(let j=0;j<10;j++){
          const a=j*Math.PI/5
          add(wheel,rubber,new T.CylinderGeometry(.022,.022,.004,8),s*.172,radius*.538*Math.cos(a),radius*.538*Math.sin(a),0,0,Math.PI/2)
        }
      }else cyl(rubber,0,radius,.32)
      cyl(steel,.154,radius*.62,.033);cyl(dark,.177,radius*.48,.018)
      cyl(steel,.193,radius*.285,.04,10)
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3
        box(steel,s*.192,radius*.38*Math.cos(a),radius*.38*Math.sin(a),.027,.042,.042,0,wheel)
      }
      const mount=i<2?body:hitch
      for(let j=-3;j<=3;j++){
        const a=j*.42
        box(rubber,s*(W-.08),radius+(radius+.045)*Math.cos(a),z+(radius+.045)*Math.sin(a),.21,.078,radius*.5,0,mount,a)
      }
    }
    box(dark,s*(W+.065),2.05,F+.17,.16,.44,.18,.05)
    box(steel,s*W,2.28,F+.17,.39,.066,.07)
    box(lamp,s*(W+.065),2.06,F+.263,.114,.34,.015)
    box(amber,s*(W+.065),2.117,F+.073,.111,.043,.017)
    // Continuous rub rails and reflectors on the passenger side panels.
    if(bus){
      box(dark,s*(W-.014),.537,.06,.049,.077,length-.32,.023)
      box(ivory,s*(W-.026),.616,.06,.031,.021,length-.32)
      box(steel,s*(W-.032),1.48,F+.23,.056,.51,.061,.021)
      for(const z of [front,rear])for(let k=0;k<9;k++){
        const a=(k-4)*.327
        box(steel,s*(W+.012),radius+(radius+.088)*Math.cos(a),z+(radius+.088)*Math.sin(a),.039,.039,radius*.439,0,body,a)
      }
    }
  }
  if(bus){
    const belt=coach?1.68:1.27
    box(paint,0,(H+.52)/2,0,width-.075,H-.52,length-.12,.223)
    box(ivory,0,H-.12,0,width-.02,.20,length-.31,.08)
    box(ivory,0,H+.035,.63,width*.71,.22,2.9,.09)
    for(let i=0;i<9;i++)box(steel,0,H+.15,.12+i*.17,1.12,.015,.041)
    box(glass,0,(H+.94)/2-.12,F+.042,width-.18,H-1.18,.15,.07)
    box(glass,0,H-.82,R-.047,width-.19,1.25,.137,.065)
    label(destination,0,H-.442,F-.041,1.78,.344,Math.PI)
    label(destination,0,H-.536,R+.027,1.23,.282)
    label(branding,0,H-1.72,R-.048,1.35,.28)
    for(let j=0;j<5;j++)box(steel,0,H-.102,F+.83+j*.113,1.22,.033,.048)
    box(ivory,0,H-.24,R-.104,width-.43,.115,.252,.049)
    for(const s of [-1,1]){
      box(dark,s*.43,1.266,F-.042,.732,.033,.024,.01)
      box(rubber,s*.575,1.15,F-.058,.038,.243,.026,.012,body)
      box(amber,s*(W-.255),H-.272,R-.025,.163,.048,.059,.019)
      box(steel,s*.707,1.17,R-.028,.124,.422,.042,.017)
      box(steel,s*(W-.46),.296,R-.18,.113,.144,.16,.033)
    }
    box(dark,0,H-.165,R-.048,1.34,.067,.044)
    box(lit,0,H-.165,R-.021,1.04,.054,.018,0,stop)
    for(const s of [-1,1]){
      const x=s*(W-.184)
      box(rubber,x,1.142,R-.039,.151,.804,.061,.03)
      for(const [y,m] of [[.91,red],[1.14,lamp],[1.388,amber]])box(m,x,y,R-.003,.1,.19,.023)
      box(lit,x,.91,R+.014,.089,.17,.016,0,stop)
    }
    for(let i=0;i<4;i++)box(dark,0,.99+i*.064,R-.04,1.31,.032,.067)
    for(const s of [-1,1]){
      const h=H-.29-belt
      box(glass,s*(W-.033),belt+h*.5,0,.065,h,length-.37,.025)
      box(ivory,s*(W-.027),belt-.242,0,.045,.459,length-.32)
      for(let i=0;i<7;i++)box(dark,s*W,belt+h*.5,F+.22+i*(length-.44)/6,.025,h,.066)
      label(branding,s*(W+.002),belt-.248,-.89,1.58,.33,s*Math.PI/2)
      if(coach)for(let i=-1;i<=1;i++){
        box(dark,s*(W-.035),.79,i*1.02,.03,.66,.99)
        box(paint,s*(W-.021),.79,i*1.02,.03,.625,.966)
        box(steel,s*W,1,i*1.02,.027,.06,.22)
      }
    }
    for(const z of coach?[F+1]:[F+.81,.76]){
      box(dark,W+.003,1.48,z,.052,2.34,1.05)
      for(const s of [-1,1])box(glass,W+.036,1.49,z+s*.248,.035,2.15,.425)
    }
  }else{
    const cab=rig?2.32:1.72,roof=rig?H:2.64
    box(paint,0,(roof+.52)/2,F+cab/2,width-.04,roof-.52,cab,.16)
    box(glass,0,1.965,F+.065,width-.235,1.06,.178,.072,body,.06)
    box(dark,0,1.01,F,1.44,.69,.083,.04)
    for(let i=0;i<4;i++)box(steel,0,.81+.135*i,F-.046,1.32,.049,.022)
    box(paint,0,2.55,F+.041,width-.21,.11,.25,.051)
    for(const side of [-1,1]){
      box(dark,side*.47,1.58,F-.065,.755,.03,.024)
      box(steel,side*.57,1.495,F-.058,.038,.19,.04)
      box(amber,side*.89,roof-.131,F+.018,.125,.057,.065,.018)
      box(dark,side*(W-.024),1.297,F+cab*.44,.035,.037,cab*.66)
      for(let i=0;i<2;i++)box(steel,side*(W-.067),.34+i*.196,F+cab-.39,.18,.052,.649)
    }
    box(steel,0,1.25,F-.064,.336,.075,.023,.009)
    if(!rig)box(paint,0,2.75,F+cab*.65,width-.46,.498,1.024,.221,body,-.25)
    const start=rig?-.94:F+cab+.083,bottom=rig?1.17:.933
    const l=back-start,z=(start+back)/2,h=H-bottom
    box(ivory,0,bottom+h/2,z,width-.028,h,l,.052,tail)
    for(const s of [-1,1]){
      box(glass,s*(W-.028),1.979,F+cab*.43,.063,.982,cab*.73,.03)
      box(dark,s*(W-.021),1.361,F+cab*.74,.055,.084,.212)
      box(steel,s*(W-.044),.437,F+.29,.14,.09,.48)
      if(rig){
        box(steel,s*(W-.32),.69,-.34,.46,.62,1.39,.12)
        for(let j=0;j<28;j++)box(steel,s*(W-.013),bottom+h/2,start+.24+j*(l-.48)/27,.033,h-.18,.026,0,tail)
      }
      label(branding,s*(W+.011),bottom+h*.6,z,l*.7,van?.71:1.08,s*Math.PI/2,tail)
      for(const y of [bottom+.064,H-.07])box(steel,s*(W-.015),y,z,.046,.097,l,0,tail)
      box(dark,s*(W-.13),bottom-.15,z-.569,.075,.092,l*.4,0,tail)
      box(steel,s*W*.51,bottom+h/2,back+.014,.043,h-.105,.048,0,tail)
      for(const y of [bottom+.22,H-.22])
        box(steel,s*W*.87,y,back+.017,.246,.078,.046,0,tail)
      box(dark,s*W*.383,bottom+.423,back+.058,W*.31,.055,.059,0,tail)
      box(steel,s*W*.326,bottom+.424,back+.092,W*.177,.028,.022,0,tail)
      for(const y of [bottom+.15,bottom+.55,H-.17]){
        box(steel,s*W*.51,y,back+.036,.117,.105,.067,0,tail)
        box(dark,s*W*.51,y,back+.073,.054,.021,.019,0,tail)
      }
      box(steel,s*W*.72,.766,back-.15,.12,.451,.13,0,tail)
      for(let i=0;i<4;i++)box(i%2?red:ivory,s*W*.947,bottom+.08+h*.236*(i+.5),back+.025,.055,h*.226,.014,0,tail)
      box(red,s*W*.818,H-.123,back+.029,.22,.065,.024,0,tail)
      box(lit,s*W*.818,H-.123,back+.045,.194,.05,.014,0,stop)
      label(branding,s*W*.499,bottom+h*.626,back+.05,W*.85,.275,0,tail)
    }
    box(dark,0,bottom+h/2,back+.008,.018,h,.017,0,tail)
    box(steel,0,bottom-.044,back-.041,width,.107,.13,0,tail)
  }
  box(paint,0,.525,F+.056,width-.095,.352,.208,.073)
  box(dark,0,.516,back-.069,width-.034,.3,.19,.056,tail)
  for(const s of [-1,1]){
    const x=s*(W-.278)
    box(lamp,x,.622,F-.035,.379,.18,.076,.034)
    box(amber,x+s*.161,.621,F-.076,.066,.14,.014)
    box(red,x,.603,back+.025,.382,.179,.045,.02,tail)
    box(lit,x,.601,back+.055,.354,.15,.025,0,stop)
    box(white,x-s*.267,.587,back+.037,.136,.133,.025,0,reverse)
    for(let i=0;i<6;i++)box(amber,s*W,bus?1.014:rig?1.25:.995,back-.28-i*(rig?1.49:van?.68:(length-.68)/5),.046,.053,.129,0,tail)
    for(let j=0;j<6;j++)box(j%2?red:ivory,s*W*(.072+.146*j),.402,back+.03,W*.141,.058,.033,0,tail)
  }
  label(badge('陕H · '+(rig?'96321':van?'56076':coach?'81858':'01026'),'#ffbd28','#19181a'),0,.543,back+.04,.51,.159,0,tail)
  const shadow=new T.MeshBasicMaterial({map:canvasMap(64,128,(c,w,h)=>{
    const g=c.createRadialGradient(32,64,0,32,64,32)
    g.addColorStop(0,'#080b0dd0');g.addColorStop(.65,'#090b0e88');g.addColorStop(1,'#090b0e00')
    c.translate(0,-64);c.scale(1,2);c.fillStyle=g;c.fillRect(0,0,w,h)
  }),transparent:true,depthWrite:false})
  add(root,shadow,new T.PlaneGeometry(width*1.52,length*1.45),0,.03,0,-Math.PI/2)
  if(rig)add(hitch,shadow,new T.PlaneGeometry(width*1.52,10),0,.03,3.47,-Math.PI/2)
  for(const [parent,parts] of batches)for(const [m,shapes] of parts){
    const mesh=new T.Mesh(mergeGeometries(shapes),m)
    mesh.castShadow=mesh.receiveShadow=!m.isMeshBasicMaterial
    parent.add(mesh)
  }
  stop.visible=reverse.visible=false
  function animate(speed,brake,backward){
    stop.visible=brake;reverse.visible=backward
  }
  return {root,body,paint,wheels,uprights,animate,radius,stop,reverse,hitch}
}
