import * as T from 'three'
import {models} from './models.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export function canvasMap(w,h,draw){
  const cv=document.createElement('canvas')
  cv.width=w;cv.height=h
  draw(cv.getContext('2d'),w,h)
  const tex=new T.CanvasTexture(cv)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}
function lacquer(color,strength,shininess){
  const m=new T.MeshPhongMaterial({color,shininess,specular:0x999088,side:T.DoubleSide})
  m.customProgramCacheKey=()=>String(strength)
  m.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 refl=inverseTransformDirection(reflect(-normalize(vViewPosition), normal),viewMatrix);
      float ridge=.12+.062*sin(8.*refl.x+2.*refl.z)+.035*cos(25.*refl.z)+.018*cos(64.*refl.x);
      float fres=pow(1.-max(0.,dot(normalize(vViewPosition),normal)),3.);
      float sky=smoothstep(ridge-.028,ridge+.025,refl.y);
      vec3 panorama=mix(vec3(.046,.033,.024)*(1.+.6*sin(35.*refl.z)),mix(vec3(1.,.93,.78),vec3(.19,.38,.61),refl.y),sky);
      outgoingLight+=panorama*(.18+.63*fres)*${strength.toFixed(2)};
      #include <opaque_fragment>`)
  }
  return m
}
export function makeCar(model=0){
  const spec=models[model]
  const root=new T.Group(), body=new T.Group()
  root.add(body)
  root.scale.set(...spec.scale)
  const paint=lacquer(spec.paint,.79,72), glass=lacquer(0x09121c,1.13,130)
  const mat=(color,shininess=9)=>new T.MeshPhongMaterial({color,shininess,side:T.DoubleSide,specular:0x272524})
  const trim=mat(0x14171c),black=mat(0x08090c),grey=mat(0x393f43),alloy=mat(0x9a9fa2,55),tire=mat(0x17191c,3)
  const red=mat(0x86030b),lamp=new T.MeshBasicMaterial({color:0xff3120}),white=new T.MeshBasicMaterial({color:0xfff9da}), amber=mat(0xff9612)
  const mesh=(g,m,x=0,y=0,z=0,parent=body)=>{
    let obj=new T.Mesh(g,m);obj.position.set(x,y,z);parent.add(obj);return obj
  }
  function box(m,x,y,z,w,h,d,r=0,parent=body){
    return mesh(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),m,x,y,z,parent)
  }
  function cyl(m,x,y,z,r,d,axis='x',parent=body,seg=20){
    const o=mesh(new T.CylinderGeometry(r,r,d,seg),m,x,y,z,parent)
    if(axis==='x')o.rotation.z=Math.PI/2
    if(axis==='z')o.rotation.x=Math.PI/2
    return o
  }
  const strip=(m,rows)=>{
    const a=[]
    for(let i=1;i<rows.length;i++)for(let j=1;j<rows[i].length;j++){
      let p=rows[i-1],q=rows[i]
      a.push(...p[j-1],...q[j-1],...q[j],...q[j],...p[j],...p[j-1])
    }
    let g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.computeVertexNormals()
    return mesh(g,m)
  }
  // z, half-width, shoulder height, belt width, upper deck height
  const stations=[[-2.24,.78,.54,.69,.66],[-2.14,.89,.63,.80,.735],[-1.76,.957,.734,.84,.79],
    [-1.35,.977,.768,.845,.821],[-.88,.94,.763,.813,.841],[-.46,.914,.767,.795,.845],
    [.36,.93,.78,.807,.865],[.94,.978,.81,.827,.895],[1.40,.994,.826,.839,.918],
    [1.91,.976,.814,.84,.914],[2.16,.938,.788,.821,.886],[2.22,.872,.77,.79,.84]]
  for(const sign of [-1,1]){
    strip(paint,stations.map(([z,w,h,b,t])=>[[0,t+.016,z],[sign*(b-.15),t+.004,z],[sign*b,t,z],[sign*(w-.025),h+.038,z],[sign*w,h,z],[sign*(w-.008),.57,z]]))
    strip(paint,stations.map(([z,w,h,b,t])=>[[sign*(w-.007),.58,z],[sign*(w-.024),.405,z],[sign*(w-.01),.246,z],[sign*(w-.067),.18,z],[0,.18,z]]))
    // A sculpted fastback, separate quarterlights and window frames.
    const cabin=[[-.87,.804,.847,.78,.858],[-.235,.79,.856,.666,1.307],
      [.015,.79,.865,.671,1.36],[.59,.8,.879,.671,1.354],[.77,.81,.887,.691,1.296],[1.565,.842,.916,.774,.934]]
    const panel=([z,b,h,w,y])=>[[0,y+.024,z],[sign*(w-.072),y+.016,z],[sign*w,y,z]]
    strip(glass,cabin.slice(0,2).map(panel))
    strip(paint,cabin.slice(1,5).map(panel))
    strip(glass,cabin.slice(4).map(panel))
    strip(trim,cabin.map(([z,b,h,w,y])=>[[sign*b,h,z],[sign*w,y,z]]))
    strip(glass,[[-.805,.814,.864,.8,.873],[-.20,.801,.872,.686,1.285],
      [.04,.798,.877,.685,1.315],[.56,.805,.891,.685,1.305],[.75,.813,.899,.705,1.244],
      [1.21,.826,.912,.798,.944]].map(([z,b,h,w,y])=>[[sign*b,h,z],[sign*w,y,z]]))
    strip(paint,cabin.map(([z,b,h,w,y])=>[[sign*(w+.008),y+.012,z],[sign*(w-.066),y+.024,z]]))
    strip(paint,[[.60,.683,1.34,.697,1.30],[.78,.702,1.29,.73,1.21],[1.28,.755,1.066,.84,.902],[1.57,.785,.945,.85,.896]].map(([z,w,y,b,h])=>[[sign*w,y,z],[sign*b,h,z]]))
    box(trim,sign*.75,1.098,model?.075:.438,.029,.439,.071).rotation.z=sign*.27
    if(model){
      box(trim,sign*.928,.726,-.168,.014,.033,.16)
      box(trim,sign*.926,.509,.075,.012,.46,.008)
      box(alloy,sign*.829,.88,.098,.024,.022,1.82)
    }
    box(trim,sign*.837,.901,-.515,.177,.045,.053)
    box(paint,sign*.997,.966,-.506,.227,.122,.154,.048)
    box(trim,sign*.997,.958,-.427,.188,.088,.01,.004)
    box(grey,sign*.998,.967,-.420,.156,.067,.005)
    box(trim,sign*.94,.727,.52,.016,.045,.195,.007)
    box(paint,sign*.95,.735,.52,.015,.026,.15)
    box(trim,sign*.946,.174,0,.113,.073,2.18,.023)
    box(paint,sign*.95,.225,0,.063,.073,2.10,.015)
    box(trim,sign*.945,.505,.726,.013,.521,.008).rotation.x=.1
    for(const z of [-1.325,1.285]){
      const arch=Array.from({length:21},(_,i)=>{
        const a=i*Math.PI/20
        return [[.368,1.018],[.391,1.015],[.432,.967]].map(([r,w])=>[sign*w,.346+r*Math.sin(a),z+r*Math.cos(a)])
      })
      strip(paint,arch)
      strip(trim,arch.map(row=>[row[0],[sign*.926,row[0][1],row[0][2]]]))
      cyl(black,sign*.963,.348,z,.365,.076)
    }
  }
  // Rear demister follows the two slopes of the curved glass.
  for(let i=1;i<10;i++){
    const t=i/10
    for(const s of [-1,1])box(grey,s*.318,1.320-t*.362,.774+t*.795,.638,.0027,.003).rotation.z=-s*.012
  }
  if(model===1||model===3){
    const roof=box(glass,0,1.381,.306,1.18,.034,.592,.015)
    roof.rotation.x=.01
  }
  if(model===2||model===4)box(paint,0,.922,1.915,1.59,.08,.48,.04)
  box(paint,0,1.407,.57,.055,.084,.145,.021).rotation.x=.28
  box(trim,0,.168,0,1.83,.094,4.28)
  box(paint,0,.462,2.125,1.916,.467,.276,.095)
  box(paint,0,.79,2.13,1.854,.176,.193,.055)
  if(!model){
    box(trim,0,.654,2.22,1.801,.241,.049,.02)
    box(black,0,.645,2.245,1.727,.196,.022,.01)
  }else{
    box(paint,0,.655,2.228,1.81,.264,.093,.045)
    box(model===2?paint:trim,0,.713,2.273,1.728,.122,.039,.018)
    box(model===2?alloy:lamp,0,.735,2.301,1.67,model===2?.018:.028,.015,.007)
    box(paint,0,.899,2.082,1.765,.065,.226,.03)
    if(model===1||model===2)box(trim,0,.93,2.131,1.771,.047,.169,.022)
    if(model===1)box(lamp,0,.671,2.3,1.48,.022,.01)
    if(model===4)box(alloy,0,.782,2.294,1.68,.017,.017)
  }
  box(paint,0,.522,2.234,1.817,.054,.088,.022)
  box(trim,0,.239,2.177,1.873,.165,.194,.045)
  box(black,0,.211,2.231,1.269,.186,.102,.03)
  for(let i=-3;i<=3;i++)box(trim,i*.15,.177,2.246,.023,.132,.17)
  for(const sign of [-1,1]){
    // Twin ring tail lamps and deep exhaust cans
    if(model===0)for(let j=0;j<2;j++){
      let x=sign*(.716-j*.224)
      cyl(red,x,.657,2.267,.1,.025,'z')
      mesh(new T.TorusGeometry(.072,.012,6,32),lamp,x,.657,2.284)
      cyl(red,x,.657,2.281,.048,.011,'z')
      cyl(j===1?white:trim,x,.657,2.289,.023,.008,'z')
    }
    box(red,sign*.791,.39,2.27,.174,.031,.016,.007)
    if(!model){
      cyl(alloy,sign*.674,.229,2.267,.089,.157,'z')
      cyl(black,sign*.674,.229,2.35,.075,.005,'z')
      box(trim,sign*.635,1.007,1.943,.052,.25,.166).rotation.x=.25
      box(trim,sign*.968,1.119,1.995,.039,.147,.32,.019).rotation.x=.08
    }else if(model===2){
      box(trim,sign*.836,.597,2.266,.143,.442,.067,.033)
      box(lamp,sign*.85,.608,2.309,.043,.412,.026,.012).rotation.z=-sign*.09
      box(lamp,sign*.68,.761,2.308,.34,.046,.019).rotation.z=sign*.14
      box(alloy,sign*.692,.231,2.304,.282,.086,.023,.011)
      box(black,sign*.692,.231,2.317,.225,.058,.016)
    }else if(model===1){
      box(lamp,sign*.788,.702,2.302,.132,.041,.019).rotation.z=sign*.52
    }else{
      for(let j=0;j<(model===3?9:4);j++)
        box(lamp,sign*(.809-j*(model===3?.041:.079)),.698,2.304,model===3?.017:.054,.048+j*.002,.017).rotation.z=sign*.41
    }
    box(white,sign*.59,.596,-2.226,.452,.123,.042,.018)
    box(amber,sign*.82,.55,-2.21,.063,.077,.058)
  }
  if(!model){
    box(trim,0,1.127,1.994,1.958,.056,.259,.022).rotation.x=-.08
    box(paint,0,1.153,2.112,1.922,.024,.031,.01)
  }
  box(trim,0,1.275,.877,.49,.036,.04,.012)
  if(model){
    for(const s of [-1,1]){
      const blade=box(trim,s*.792,.316,2.268,.197,.028,.016)
      blade.rotation.z=s*.27
      box(alloy,s*.17,.502,2.281,.073,.014,.018)
      box(trim,s*.878,.706,2.214,.06,.119,.117,.022)
    }
    const badge=canvasMap(240,56,(c,w,h)=>{
      c.font='bold italic 44px sans-serif';c.textAlign='center';c.fillStyle='#e9edf3'
      c.shadowColor='#091621';c.shadowBlur=5
      c.fillText(['','S U 7','C T 5','海 豹','汉  EV'][model],w/2,43,w-10)
    })
    mesh(new T.PlaneGeometry(.30,.07),new T.MeshBasicMaterial({map:badge,transparent:true}),.573,.555,2.284)
  }
  box(alloy,0,.67,2.271,.09,.049,.019).rotation.z=.785
  box(black,0,.67,2.283,.065,.025,.012).rotation.z=.785
  box(trim,0,.41,2.275,.542,.178,.046,.014)
  const plate=canvasMap(512,160,(ctx,w,h)=>{
    ctx.fillStyle=spec.ev?'#83dca0':'#143c96';ctx.fillRect(0,0,w,h)
    ctx.strokeStyle='#e9edee';ctx.lineWidth=6;ctx.strokeRect(8,8,w-16,h-16)
    ctx.fillStyle=spec.ev?'#142923':'white';ctx.font='bold 98px Microsoft YaHei, sans-serif'
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(['陕H·S0307','陕H·D07007','陕H·CT505','陕H·D07000','陕H·D00605'][model],w/2,85,468)
  })
  mesh(new T.PlaneGeometry(.48,.151),new T.MeshBasicMaterial({map:plate}),0,.41,2.301)
  box(paint,0,.404,-2.135,1.812,.384,.225,.069)
  box(black,0,.322,-2.26,1.194,.195,.048,.021)
  for(let j=0;j<4;j++)box(grey,0,.265+j*.042,-2.286,1.11,.009,.012)
  for(const s of [-1,1]){
    box(trim,s*.723,.336,-2.25,.163,.156,.034,.014)
    box(white,s*.729,.393,-2.273,.107,.016,.009)
    box(trim,s*.587,.589,-2.255,.447,.08,.015,.007)
    for(const u of [.49,.668])cyl(white,s*u,.596,-2.268,.031,.018,'z')
  }
  box(trim,0,.166,-2.183,1.905,.065,.271,.02)
  function merge(group){
    const mats=new Set(group.children.map(c=>c.material))
    for(const m of mats){
      const objs=group.children.filter(c=>c.material===m)
      if(objs.length<2)continue
      const gs=objs.map(c=>{
        c.updateMatrix()
        let g=c.geometry.index?c.geometry.toNonIndexed():c.geometry
        g.deleteAttribute('uv')
        group.remove(c);return g.applyMatrix4(c.matrix)
      })
      mesh(mergeGeometries(gs),m,0,0,0,group)
    }
  }
  merge(body)
  const stop=box(new T.MeshBasicMaterial({color:0xff4838}),0,1.278,.89,.449,.021,.034)
  const reverse=new T.Group();body.add(reverse)
  for(const s of [-1,1])box(white,s*.532,.337,2.287,.145,.035,.012,.005,reverse)
  stop.visible=reverse.visible=false
  const wheels=[]
  for(const side of [-1,1])for(const z of [-1.325,1.285]){
    const w=new T.Group();root.add(w);w.position.set(.914*side,.347,z);wheels.push(w)
    cyl(tire,0,0,0,.344,.229,'x',w,32)
    cyl(trim,side*.119,0,0,.266,.016,'x',w,32)
    cyl(grey,side*.13,0,0,.21,.011,'x',w,32)
    const rim=mesh(new T.TorusGeometry(.249,.014,6,32),alloy,side*.137,0,0,w)
    rim.rotation.y=Math.PI/2
    const count=[10,10,7,10,12][model]
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/count+(model===2?0:i%2?.112:-.112)
      box(alloy,side*.142,.146*Math.cos(a),.146*Math.sin(a),.034,.217,model===2?.041:.022,0,w).rotation.x=a+side*(model===3?.22:0)
    }
    for(let j=0;j<5;j++)cyl(alloy,side*.169,.056*Math.sin(j*1.257),.056*Math.cos(j*1.257),.007,.01,'x',w,6)
    cyl(trim,side*.157,0,0,.073,.017,'x',w);cyl(alloy,side*.168,0,0,.044,.015,'x',w)
    merge(w)
  }
  root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}})
  const shade=canvasMap(128,256,(ctx,w,h)=>{
    ctx.filter='blur(8px)';ctx.fillStyle='#000';ctx.fillRect(18,22,w-36,h-44)
  })
  const ao=mesh(new T.PlaneGeometry(2.86,5.66),new T.MeshBasicMaterial({map:shade,transparent:true,opacity:.84,depthWrite:false}),0,.035,0,root)
  ao.rotation.x=-Math.PI/2
  return {root,body,wheels,lamp,red,stop,reverse}
}
