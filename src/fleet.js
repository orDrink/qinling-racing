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
  // Loft a rectangular perimeter about the longitudinal centreline.
  // Each station specifies height, front setback, rear setback and taper.
  // The same equation projects the glass and lamp inserts onto the bow.
  const curve=bus?.106:rig?.062:.05
  const bow=x=>curve*(x/W)**2
  // Across long windows, face-area-weighted normals give each triangle
  // a different reflection. Use both tangents of the panel instead.
  function panelNormals(g,rows,closed=false){
    const v=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),n=rows[0].length
    for(let i=0;i<rows.length;i++)for(let j=0;j<n;j++){
      const left=j?j-1:closed?n-2:0,right=j+1<n?j+1:closed?1:n-1
      a.fromArray(rows[i][right]).sub(v.fromArray(rows[i][left]))
      b.fromArray(rows[Math.min(i+1,rows.length-1)][j]).sub(v.fromArray(rows[Math.max(i-1,0)][j]))
      v.crossVectors(b.normalize(),a.normalize()).normalize()
      if(v.dot(a.fromBufferAttribute(g.attributes.normal,i*n+j))<0)v.negate()
      g.attributes.normal.setXYZ(i*n+j,v.x,v.y,v.z)
    }
  }
  function surface(m,rows,outward,parent=body,slope){
    const n=rows[0].length,g=new T.PlaneGeometry(1,1,n-1,rows.length-1)
    let j=0
    for(const row of rows)for(const p of row)g.attributes.position.setXYZ(j++,...p)
    g.computeVertexNormals()
    if(new T.Vector3().fromBufferAttribute(g.attributes.normal,Math.floor(n/2)).dot(new T.Vector3(...outward))<0){
      const a=g.index.array
      for(let i=0;i<a.length;i+=3)[a[i],a[i+1]]=[a[i+1],a[i]]
      g.computeVertexNormals()
    }
    if(slope!=null){
      // The raked glass is cut to fit the rounded seal. Its slope must
      // stay constant even where the outermost corners are clipped.
      const v=new T.Vector3()
      for(let i=0;i<j;i++){
        v.set(2*curve*g.attributes.position.getX(i)/(W*W),slope,outward[2]).normalize()
        g.attributes.normal.setXYZ(i,v.x,v.y,v.z)
      }
    }else if(n>2)panelNormals(g,rows)
    add(parent,m,g,0,0,0)
  }
  function shell(m,rows,end=R){
    const steps=fine?12:8,round=bus?.155:.112
    const frame=rows.map(([y,f,b=0,t=.01])=>{
      const points=[],w=W-t,a=F+f,d=end-b
      for(const sign of [-1,1]){
        const z=sign>0?d:a
        for(let j=0;j<=steps;j++){
          const x=sign*(w-round)*(1-2*j/steps)
          points.push([x,y,z-sign*bow(x)])
        }
        const k=z-sign*(bow(w-round)+round)
        for(let j=1;j<=4;j++){
          const angle=j*Math.PI/8
          points.push([-sign*(w-round+round*Math.sin(angle)),y,k+sign*round*Math.cos(angle)])
        }
        const next=(sign>0?a:d)+sign*(bow(w-round)+round)
        for(let j=4;j>0;j--){
          const angle=j*Math.PI/8
          points.push([-sign*(w-round+round*Math.sin(angle)),y,next-sign*round*Math.cos(angle)])
        }
      }
      return [...points,points[0]]
    })
    const g=new T.PlaneGeometry(1,1,frame[0].length-1,frame.length-1)
    let idx=0
    for(const row of frame)for(const p of row)g.attributes.position.setXYZ(idx++,...p)
    g.computeVertexNormals()
    panelNormals(g,frame,true)
    add(body,m,g,0,0,0)
    // Tessellate the slightly crowned roof and close the undercut.
    for(const j of [0,frame.length-1]){
      const rim=frame[j],center=[0,rows[j][0]+(j?.024:0),(F+rows[j][1]+end-(rows[j][2]||0))*.5]
      const cap=new T.BufferGeometry(),p=[],uv=[]
      for(let i=0;i<rim.length-1;i++){
        p.push(...center,...rim[j?i+1:i],...rim[j?i:i+1]);uv.push(0,0,1,0,1,1)
      }
      cap.setAttribute('position',new T.Float32BufferAttribute(p,3))
      cap.setAttribute('uv',new T.Float32BufferAttribute(uv,2));cap.computeVertexNormals()
      add(body,m,cap,0,0,0)
    }
  }
  // Horizontal rows run along the shallow arc across the front or back.
  function face(m,rows,s=-1,parent=body,n=fine?12:6){
    const z=s<0?F:R
    const first=rows[0],last=rows[rows.length-1]
    const slope=m===glass?(first[3]-last[3])/(last[0]-first[0]):null
    surface(m,rows.map(([y,l,r,d=0])=>Array.from({length:n+1},(_,i)=>{
      const x=l+(r-l)*i/n
      return [x,y,z+s*(d-bow(x))]
    })),[0,0,s],parent,slope)
  }
  const centre=(m,rows,s=-1,parent=body)=>face(m,rows.map(([y,w,d])=>[y,-w,w,d]),s,parent)
  function side(m,s,x,rows,parent=body){
    surface(m,rows.map(([z,lo,hi])=>[[s*x,lo,z],[s*x,hi,z]]),[s,0,0],parent)
  }
  function rod(m,p,q,w=.022,h=w,parent=body){
    const a=new T.Vector3(...p),b=new T.Vector3(...q)
    const v=b.clone().sub(a),g=new T.BoxGeometry(w,h,v.length())
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),v.normalize()))
    a.lerp(b,.5)
    add(parent,m,g,a.x,a.y,a.z)
  }
  function disc(m,x,y,z,r,parent=body,n=fine?20:10){
    add(parent,m,new T.CylinderGeometry(r,r,.018,n),x,y,z,Math.PI/2)
  }
  // Cut the wheel openings out of the lower side skin instead of
  // intersecting a solid box with the tyre. Follow the suspension centres.
  function sill(s,start,end,lo,hi,x,positions){
    let z0=start
    for(const z of positions){
      const a=radius+.081
      if(z-a>z0)side(paint,s,x,[[z0,lo,hi],[z-a,lo,hi]])
      const points=[],edge=[],segments=fine?22:12
      for(let i=0;i<=segments;i++){
        const angle=Math.PI*i/segments,c=Math.cos(angle),v=Math.sin(angle)
        const y=radius+a*v,p=z-a*c
        points.push([p,Math.max(y,lo),hi])
        edge.push([[s*(x+.013),y,p],[s*(x+.013),radius+(a-.047)*v,z-(a-.047)*c]])
      }
      side(paint,s,x,points)
      surface(dark,edge,[s,0,0])
      z0=z+a
    }
    if(end>z0)side(paint,s,x,[[z0,lo,hi],[end,lo,hi]])
  }
  const front=-spec.base*spec.front,rear=front+spec.base
  box(dark,0,.55,0,width-.73,.48,length-.36,.056)
  const axles=[front,rear]
  if(rig)axles.push(rig.base-.56,rig.base+.56)
  const title=rig?'秦 岭 物 流':coach?'商 州 快 巴':'商 洛 公 交'
  const branding=van?new T.MeshBasicMaterial({alphaTest:.5,map:canvasMap(256,256,c=>{
    c.fillStyle='white';c.beginPath();c.arc(128,128,122,0,Math.PI*2);c.fill()
    c.fillStyle='#202227';c.beginPath();c.arc(128,128,98,0,Math.PI*2);c.fill()
    c.fillStyle='white';c.font='bold italic 123px Arial';c.textAlign='center';c.fillText('SF',119,169,162)
    c.fillStyle='#e0272f';c.beginPath();c.arc(193,128,9,0,Math.PI*2);c.fill()
  })}):badge(title,rig?'#f6f5f0':'#faf8ef','#162433',rig)
  const destination=bus&&badge(coach?'商州   ⇄   西安':'1路   东龙山','#101c20','#ffb831')
  if(destination)destination.userData.luminous=true
  const plate=badge('陕H · '+(rig?'96321':van?'56076':coach?'81858':'01026'),van?'#1057a5':bus?'#9bce81':'#ffbd28',van?'#ffffff':'#19181a')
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
      if(!bus&&i>0){
        const y=radius*2+.051
        box(rubber,s*(W-.189),y,z,.407,.056,2*radius+.059,0,mount)
        if(i===1)box(dark,s*(W-.387),y-.112,z,.112,.227,.46,0,mount)
      }
      if(i>0||fine)box(rubber,s*(W-.156),.38,z+radius+.064,.305,.45,.038,0,mount)
    }
    // Outboard mirror stalks and separate wide-angle lower glass.
    const my=rig?2.275:van?1.735:coach?2.47:2.17,mz=F-(bus?.31:.018),mx=(W+(bus?.212:.139))*s
    const h=van?.37:rig?.69:.574
    if(bus){
      rod(rubber,[s*(W-.084),my+.31,F+.246],[mx,my+.36,mz],.056,.055)
      rod(rubber,[mx,my+.36,mz],[mx,my+.18,mz],.045)
    }else{
      for(const i of [-1,1])rod(rubber,[s*(W-.04),my+i*h*.51,F+.264],[mx,my+i*h*.33,mz],.037)
    }
    box(coach||rig?paint:rubber,mx,my,mz,van?.143:.20,h,.152,.055)
    box(steel,mx,my+.029,mz+.078,van?.126:.166,h-.098,.014)
    if(fine)box(rubber,mx,my-h*.21,mz+.09,.175,.014,.016)
    if(rig)box(amber,mx,my-.197,mz-.077,.145,.032,.024)
    if(rig&&fine)box(steel,mx+s*.092,my,mz,.02,h-.082,.081,.01)
    if(fine&&s<0)disc(steel,mx,my+h*.52,mz,.068)
  }
  // Parallel wipers lie against the lower seal, with the blades offset
  // from the arms. The two cab roofs have different windscreen rakes.
  const wy=rig?2.012:van?1.49:coach?1.35:1.147
  for(const s of [-1,1]){
    const y=wy+s*.017
    rod(rubber,[s*.53,y-.045,F-.048],[s*.53-.22,y+.085,F-.041],.024)
    rod(rubber,[s*.48-.38,y+.104,F-.043],[s*.48+.34,y+.083,F-.043],.023)
    if(fine)disc(steel,s*.53,y-.045,F-.056,.027)
  }
  if(bus){
    const belt=coach?1.713:1.192,roof=H-.156
    const split=radius*2+.173
    shell(paint,[[split,0,.015],[belt,.006,.016],[roof-.25,coach?.218:.127,.096,.014],
      [roof-.09,coach?.288:.172,.152,.045],[roof,coach?.44:.26,.263,.125]])
    // Low floor, engine cover and open wheel wells.
    box(dark,0,.692,0,width-.74,.727,length-.348)
    for(const [a,b] of [[F,front-radius-.072],[front+radius+.072,rear-radius-.072],[rear+radius+.072,R]]){
      box(paint,0,(split+.292)*.5,(a+b)/2,width-.035,split-.288,b-a,.126)
    }
    box(ivory,0,roof+.059,.66,width*.68,.19,2.68,.065)
    for(let i=0;i<(fine?15:7);i++)box(steel,0,roof+.157,.24+i*(fine?.102:.206),1.08,.015,.047)
    if(fine){
      for(const z of [F+1.31,R-1])box(steel,0,roof+.039,z,.74,.054,.627,.024)
      for(let i=0;i<2;i++)add(body,dark,new T.CylinderGeometry(.317,.317,.016,24),0,roof+.164,.26+i*.99,0)
    }
    // Panoramic windscreen, painted A-pillars and arched front mask.
    const inset=coach?.222:.127,top=roof-.21
    centre(rubber,[[wy-.11,W-.177,.027],[wy+.041,W-.098,.031],
      [top-.064,W-.109,.029-inset],[top+.082,W-.19,-inset+.016]])
    centre(glass,[[wy+.021,W-.173,.045],[wy+.11,W-.134,.047],
      [top-.049,W-.146,.044-inset],[top+.034,W-.198,.042-inset]])
    label(destination,0,top-.18,F+inset-.085,coach?1.28:1.77,.263,Math.PI)
    centre(rubber,[[.435,.553,.041],[.492,.743,.042],[wy-.085,W-.159,.037]])
    centre(steel,[[.568,.507,.06],[.619,.595,.06],[.707,.724,.056]])
    centre(dark,[[.618,.515,.066],[.711,.66,.061]])
    disc(steel,0,.793,F-.069,.092);disc(rubber,0,.793,F-.081,.068)
    if(fine)disc(steel,0,.793,F-.094,.045)
    label(plate,0,.405,F-.021,.48,.145,Math.PI)
    for(const s of [-1,1]){
      const cx=s*(W-.25)
      face(rubber,[[.482,s*.55,s*(W-.185),.048],[.56,s*.594,s*(W-.096),.054],
        [wy-.133,s*(W-.31),s*(W-.099),.051]],-1,body,3)
      // Swept headlight surrounds follow the same bowed front panel as
      // the glass. A straight chord here disappears into the fascia.
      let prev
      const steps=fine?9:4
      for(let k=0;k<=steps;k++){
        const t=k/steps
        const x=s*(.57+(W-.88)*(1-(1-t)**1.69))
        const next=[x,.51+(wy-.642)*t,F+bow(x)-.062]
        if(prev)rod(steel,prev,next,.027,.021)
        prev=next
      }
      for(let i=0;i<3;i++){
        const x=cx-s*(.166-.098*i),y=.591+.134*i,z=F+bow(x)-.067
        disc(steel,x,y,z,.071);disc(i===2?amber:lamp,x,y,z-.012,.052)
      }
      disc(steel,s*(W-.233),.411,F-.01,.057)
      disc(lamp,s*(W-.233),.411,F-.022,.043)
    }
    const rearGlass=coach?H-1.404:H-1.168
    centre(rubber,[[rearGlass-.12,W-.353,.012],[rearGlass+.03,W-.131,.016],
      [roof-.19,W-.116,-.069],[roof-.07,W-.237,-.113]],1)
    centre(glass,[[rearGlass-.075,W-.344,.028],[rearGlass+.041,W-.163,.03],
      [roof-.206,W-.159,-.056],[roof-.12,W-.235,-.087]],1)
    label(destination,0,H-.504,R-.012,1.17,.234)
    box(rubber,0,roof-.068,R-.103,1.06,.058,.058)
    box(lit,0,roof-.068,R-.069,.88,.038,.024,0,stop)
    label(branding,0,rearGlass-.266,R+.016,.962,.18)
    // Hinged service hatch. E8 has three banks of louvers and round
    // lamps, the longer coach has side intakes and wraparound lights.
    const hatch=rearGlass-.414
    box(rubber,0,.801,R+.015,.543,.198,.029)
    box(steel,0,.919,R+.035,.557,.034,.06)
    if(fine)for(const s of [-1,1]){
      box(lamp,.175*s,.899,R+.051,.073,.012,.021)
      box(steel,s*.749,hatch-.024,R+.011,.141,.053,.025)
      box(rubber,s*.749,hatch-.024,R+.028,.086,.016,.013)
    }
    box(dark,0,.646,R+.006,1.875,.016,.013)
    centre(dark,[[hatch,.938,.014],[hatch+.013,.938,.015]],1)
    for(const s of [-1,1]){
      const x=s*(W-.112)
      box(dark,s*.936,(hatch+split)/2,R-.042,.018,hatch-split,.015)
      box(dark,s*.936,(split+.65)/2,R+.005,.018,split-.65,.015)
      if(coach){
        face(rubber,[[.609,s*.92,s*1.04,.035],[1.048,s*.991,s*1.168,.042],
          [1.448,s*.991,s*1.163,.039],[1.665,s*1.109,s*1.142,.026]],1,body,3)
        for(let i=0;i<4;i++){
          const y=.77+.177*i,xx=s*(.996+i*.029)
          box([red,lamp,red,amber][i],xx,y,R-.027,.119,.145,.097,.025)
          if(i===0||i===2)box(lit,xx,y,R+.027,.107,.138,.019,0,stop)
          if(i===1)box(white,xx,y,R+.028,.105,.134,.02,0,reverse)
          if(fine){
            const tint=[red,steel,red,amber][i]
            for(const dy of [-.035,.035])box(tint,xx,y+dy,R+.023,.099,.007,.006)
            box(steel,xx-s*.068,y,R+.02,.01,.14,.008)
          }
        }
        for(let i=0;i<6;i++)box(dark,s*(.581+i*.018),.947+i*.077,R+.002,.334,.041,.021)
        box(steel,s*.373,1.105,R+.012,.126,.036,.041)
      }else{
        for(let i=0;i<3;i++){
          const y=.836+.204*i
          const tint=[lamp,red,amber][i]
          disc(rubber,x,y,R+.012,.088)
          if(fine)disc(steel,x,y,R+.023,.075)
          disc(tint,x,y,R+.035,.067)
          if(fine){
            disc(dark,x,y,R+.045,.042)
            disc(tint,x,y,R+.055,.032)
          }
          if(i===1)disc(lit,x,y,R+.067,.06,stop)
          if(i===0)disc(white,x,y,R+.067,.061,reverse)
        }
      }
      disc(red,x*.82,.416,R+.017,.049)
      box(red,x*.88,H-.418,R-.117,.094,.043,.066,0,body)
      for(let i=0;i<6;i++)box(amber,s*W,.59,R-.29-i*(length-.68)/5,.043,.047,.093)
    }
    if(!coach)for(let i=-1;i<=1;i++)for(let j=0;j<6;j++){
      box(dark,i*.485,1.106+j*.065,R+.01,.406,.034,.027)
      if(fine)box(steel,i*.485,1.123+j*.065,R+.026,.408,.012,.011)
    }
    label(plate,0,.803,R+.035,.486,.152)
    for(const s of [-1,1]){
      sill(s,F+.154,R-.154,.315,split,W-.011,[front,rear])
      const y=roof-.156,last=R-.201
      const glassShape=[[F+.259,wy+.12,y-.068],[F+.494,wy+.006,y]]
      if(coach)glassShape.push([F+.929,wy+.093,y],[F+1.655,belt,y],
        [last-.535,belt,y],[last-.224,belt+.126,y],[last,belt+.761,y-.056])
      else glassShape.push([F+.907,belt,y],[last-.148,belt,y],[last,belt+.115,y-.038])
      side(rubber,s,W+.001,glassShape)
      side(glass,s,W+.008,glassShape.map(([z,a,b])=>[z,a+.049,b-.047]))
      const posts=coach?[1.544,2.932,4.316,5.71,7.14,8.549]:[1.383,2.454,3.69,4.88,6.066,7.024]
      for(const station of posts){
        const z=F+station
        box(rubber,s*(W+.019),(y+belt)/2,z,.022,y-belt,.064)
        if(coach&&fine)for(const dz of [-1,1])
          side(dark,s,W+.016,[[z+dz*.02,belt+.062,y-.061],[z+dz*.106,belt+.327,y-.095]])
      }
      if(!coach){
        box(dark,s*(W+.019),y-.321,0,.017,.033,length-.545)
        // Keep the white belt clear of the wheel arches and behind the doors.
        box(ivory,s*(W+.003),belt-.073,0,.014,.112,length-.68)
        box(dark,s*(W+.004),belt-.153,0,.014,.027,length-.685)
        side(ivory,s,W+.014,[[-1.71,.765,.9],[-1.36,.715,.994],
          [-.19,.715,.994],[.335,.899,.994],[.651,.976,.994]])
        if(fine)for(let i=0;i<3;i++)side(ivory,s,W+.019,[[2.81+i*.185,.874,1],[2.91+i*.185,.874,1]])
      }
      if(coach){
        for(let i=0;i<3;i++){
          const z=-1.46+i*1.123
          box(dark,s*(W-.004),.772,z,.024,.706,1.123)
          box(paint,s*(W+.004),.772,z,.022,.682,1.104)
          box(steel,s*(W+.021),.998,z,.021,.066,.236)
        }
        for(let i=0;i<(fine?23:11);i++)box(dark,s*(W+.001),.91,R-.485-i*(fine?.049:.1),.032,.52,fine?.018:.031)
        const sweep=[[-2.13,.51],[-1.59,.726],[-.7,1.295],[0,1.59],[.695,1.632],[1.516,1.375],[2.343,1.204],[3.16,1.177],[3.922,1.423]]
        for(const k of [0,1])side(k?ivory:dark,s,W+.022,sweep.map(([z,a])=>[z,a-.152*k,a-.152*k+(k?.035:.065)]))
      }
      const doorZ=coach?[F+.857]:[F+.829,.76]
      if(s>0)for(const z of doorZ){
        const dh=y-.371
        box(rubber,W+.035,.322+dh/2,z,.062,dh,1.027)
        for(const k of [-1,1]){
          box(glass,W+.071,.397+dh/2,z+k*.239,.024,dh-.221,.421)
          box(steel,W+.091,.474,z+k*.239,.014,.028,.427)
          if(fine)box(amber,W+.09,.546,z+k*.239,.013,.023,.401)
        }
        box(dark,W+.08,1.338,z,.025,.058,.997)
      }
      label(branding,s*(W+.031),coach?1.352:.862,coach?-1.535:-.951,1.436,.29,s*Math.PI/2)
    }
  }else{
    const cab=rig?2.38:1.716,roof=rig?H-.095:2.335,top=rig?2.877:2.253
    const rake=rig?.136:.221,split=radius*2+.142
    shell(paint,[[split,0,0],[wy-.119,.004,0],[top,rake,.053,.038],
      [roof,rig?.335:.303,.066,.113]],F+cab)
    box(dark,0,(split+.31)/2,F+cab/2,width-.69,split-.31,cab-.292)
    box(rig?dark:paint,0,(split+.314)/2,F+.248,width-.047,split-.31,.495,.105)
    for(const s of [-1,1]){
      sill(s,F+.184,F+cab-.086,.362,split,W-.008,[front])
      for(let j=0;j<2;j++)box(steel,s*(W-.054),.34+j*.16,F+.481,.148,.037,.351)
      const sideWindow=[[F+rake+.101,wy+.035,top-.046],[F+rake+.301,wy+.027,top-.009],
        [F+.721,wy+.252,top-.007],[F+cab*(rig?.66:.865),wy+.278,top-.053]]
      side(rubber,s,W-.003,sideWindow)
      side(glass,s,W+.005,sideWindow.map(([z,l,h])=>[z,l+.042,h-.034]))
      const hinge=F+cab*(rig?.69:.887)
      box(dark,s*(W-.004),(split+top)/2,hinge,.021,top-split,.021)
      box(rubber,s*W,wy-.118,hinge-.164,.032,.087,.227)
      box(steel,s*(W+.011),wy-.107,hinge-.164,.022,.026,.159)
      if(van){
        label(branding,s*(W+.016),1.204,F+.896,.306,.306,s*Math.PI/2)
        box(steel,s*W,.947,F+.751,.012,.02,1.173)
      }else{
        for(let j=0;j<3;j++)box(dark,s*W,1.465+j*.057,F+cab-.257,.024,.031,.294)
        box(steel,s*(W-.268),.687,-.09,.419,.565,1.076,.102)
        for(let j=0;j<3;j++)box(dark,s*(W-.262),.682,-.461+j*.362,.443,.572,.042,.01)
        box(paint,s*(W-.029),2.427,F+cab-.067,.125,2.118,.358,.051)
      }
    }
    centre(rubber,[[wy-.072,W-.176,.021],[wy+.077,W-.082,.022],[top-.036,W-.107,.025-rake],[top+.027,W-.159,.022-rake]])
    centre(glass,[[wy+.049,W-.145,.044],[wy+.162,W-.126,.044],[top-.013,W-.144,.045-rake]])
    if(rig){
      // High-roof tractor: sun visor, inclined shoulder returns, grille
      // surround and a separately mounted lower bumper.
      box(paint,0,roof-.121,F+cab-.046,width-.08,.38,.312,.072)
      box(rubber,0,top+.108,F+.045,width-.25,.145,.316,.055)
      centre(dark,[[1.053,.695,.028],[1.888,W-.186,.029],[wy+.014,W-.155,.039]])
      centre(steel,[[1.168,.752,.046],[1.223,.879,.046],[1.607,.965,.046]])
      centre(rubber,[[1.212,.745,.059],[1.265,.841,.059],[1.587,.932,.059]])
      for(let j=0;j<5;j++){
        const w=.817+j*.021
        centre(dark,[[1.266+j*.064,w,.071],[1.28+j*.064,w,.071]])
      }
      if(fine)for(let j=-12;j<=12;j++)box(dark,j*.064,1.391,F+bow(j*.064)-.073,.011,.338,.009)
      disc(steel,0,1.463,F-.102,.181);disc(rubber,0,1.463,F-.115,.146)
      rod(steel,[.052,1.59,F-.137],[-.036,1.45,F-.137],.042,.046)
      rod(steel,[.033,1.475,F-.137],[-.054,1.339,F-.137],.042,.046)
      box(rubber,0,.96,F-.012,1.371,.113,.071)
      box(rubber,0,.475,F-.026,1.13,.146,.058)
      label(badge('陕 汽 德 龙','#b62b24','#f8f7ef'),0,3.233,F+.151,1.381,.223,Math.PI)
      label(plate,0,.771,F-.02,.49,.148,Math.PI)
    }else{
      // Air deflector rises behind the windscreen, clear of the taller box.
      shell(paint,[[roof-.016,.307,.075,.114],[roof+.177,.582,.088,.156],
        [H-.295,.99,.112,.191],[H-.187,1.222,.128,.207]],F+cab)
      centre(rubber,[[.727,.54,.032],[1.028,.66,.032]])
      for(let j=0;j<2;j++)box(dark,0,.791+j*.108,F-.047,1.118,.038,.022)
      label(branding,0,1.196,F-.033,.28,.28,Math.PI)
      box(steel,0,.642,F-.008,width-.29,.061,.071)
      label(plate,0,.491,F-.035,.433,.142,Math.PI)
    }
    for(const s of [-1,1]){
      const x=s*(W-.289)
      if(rig){
        face(rubber,[[.508,s*.688,s*1.086,.044],[.778,s*.745,s*1.11,.044]],-1,body,4)
        face(steel,[[.539,s*.733,s*1.068,.063],[.743,s*.766,s*1.075,.063]],-1,body,4)
        for(const k of [-1,1]){
          const a=x+s*k*.085,depth=F+bow(a)-.078
          disc(rubber,a,.651,depth,.08)
          disc(steel,a,.651,depth-.011,.062)
          disc(k===1?lamp:dark,a,.651,depth-.024,.051)
        }
        rod(lamp,[s*.784,.555,F-.055],[s*1.056,.562,F-.037],.014,.019)
      }else{
        face(steel,[[.722,s*.622,s*.971,.059],[.954,s*.629,s*.968,.058],[1.116,s*.925,s*.965,.058]],-1,body,4)
        face(lamp,[[.764,s*.657,s*.936,.068],[.955,s*.694,s*.941,.068],[1.075,s*.918,s*.936,.068]],-1,body,4)
        box(dark,s*.783,.909,F-.065,.022,.271,.022)
        box(dark,s*.868,.907,F-.066,.184,.027,.016)
      }
      box(amber,x+s*.137,rig?.56:.948,F-.033,.072,.055,.033)
      box(lamp,x*.817,.443,F-.02,.166,.079,.032)
      box(amber,s*(W-.207),top+.079,F+.237,.094,.043,.059)
    }
    const start=rig?-.94:F+cab+.083,bottom=rig?1.17:.956
    const l=back-start,z=(start+back)/2,h=H-bottom
    const panels=rig?ivory:paint
    box(panels,0,bottom+h/2,z,width-.028,h,l,.041,tail)
    if(rig)box(dark,0,bottom-.13,z,1.71,.22,l-.25,0,tail)
    const wording=van&&badge('顺 丰 速 运','#22262a','#f4f6f7')
    for(const s of [-1,1]){
      if(rig){
        for(let j=0;j<(fine?36:22);j++)box(steel,s*(W-.014),bottom+h/2,start+.201+j*(l-.402)/(fine?35:21),.029,h-.122,.02,0,tail)
        label(branding,s*(W+.014),bottom+h*.593,z,l*.52,.967,s*Math.PI/2,tail)
      }else{
        label(branding,s*W,bottom+h*.605,z+.577,1.427,1.427,s*Math.PI/2,tail)
        label(wording,s*W,bottom+.651,z-1.091,1.043,.207,s*Math.PI/2,tail)
      }
      for(const x of [start+.039,back-.039])box(steel,s*(W-.014),bottom+h*.5,x,.051,h,.066,0,tail)
      for(const y of [bottom+.05,H-.044])box(rig?steel:dark,s*(W-.015),y,z,.048,.09,l,0,tail)
      box(red,s*W,bottom+.39,z,.02,.073,l-.06,0,tail)
      const n=rig?24:16
      for(let j=0;j<n;j++)box(j%2?red:ivory,s*W,bottom+.18,start+(j+.5)*l/n,.017,.058,l/n*.918,0,tail)
      // Keep the trailer side guards clear of the tractor's driven axle
      // throughout articulation, and stop before the tandem mudguards.
      const railA=start+l*(rig?.348:.15),railB=start+l*(rig?.65:.574)
      for(const y of [.423,.618])box(dark,s*(W-.116),y,(railA+railB)*.5,.069,.073,railB-railA,0,tail)
      for(const p of [railA+.151,railB-.151])box(dark,s*(W-.165),(bottom+.402)/2,p,.069,bottom-.392,.07,0,tail)
      box(steel,s*W*.988,bottom+h*.5,back+.017,.049,h,.052,0,tail)
      // Double rear doors, with recessed seals and corner gussets.
      const door=s*(W*.476)
      box(rubber,s*W*.89,bottom+h*.5,back+.021,.021,h-.1,.014,0,tail)
      for(const y of [bottom+.079,H-.05]){
        box(dark,door,y,back+.022,W*.857,.024,.017,0,tail)
        if(fine)for(const t of [.12,.802]){
          box(steel,s*W*t,y,back+.036,.129,.055,.018,0,tail)
          disc(dark,s*W*t,y,back+.052,.014,tail,7)
        }
      }
      const bar=s*W*.452
      box(steel,bar,bottom+h/2,back+.053,.039,h-.103,.052,0,tail)
      for(const y of [bottom+.198,bottom+h*.528,H-.212]){
        box(steel,s*W*.829,y,back+.038,W*.205,.052,.052,0,tail)
        box(dark,s*W*.953,y,back+.061,.027,.113,.05,0,tail)
      }
      for(const y of [bottom+.15,bottom+.562,H-.166]){
        box(steel,bar,y,back+.059,.118,.088,.061,0,tail)
        box(dark,bar,y,back+.096,.068,.018,.017,0,tail)
      }
      box(dark,bar*.73,bottom+.468,back+.074,.332,.081,.048,0,tail)
      box(steel,bar*.748,bottom+.469,back+.098,.225,.032,.022,0,tail)
      for(let i=0;i<6;i++)box(i%2?red:ivory,s*W*.921,bottom+h*(i+.5)/6,back+.025,.053,h*.154,.016,0,tail)
      box(red,s*W*.782,H-.091,back+.033,.202,.066,.026,0,tail)
      box(lit,s*W*.782,H-.091,back+.051,.19,.054,.014,0,stop)
      if(van){
        label(branding,s*W*.447,bottom+h*.697,back+.096,.582,.582,0,tail)
        label(wording,s*W*.447,bottom+h*.489,back+.098,.721,.15,0,tail)
      }else label(branding,s*W*.489,bottom+h*.616,back+.099,W*.816,.258,0,tail)
      for(let i=0;i<5;i++)box(amber,s*W,bottom+.051,start+.18+i*(l-.36)/4,.043,.049,.105,0,tail)
      box(dark,s*W*.658,(bottom+.356)*.5,back-.148,.102,bottom-.251,.146,0,tail)
      box(rubber,s*W*.669,.674,back-.061,.594,.243,.177,.024,tail)
      for(const k of [-1,0,1]){
        const x=s*(W*.669+k*.176)
        const tint=[lamp,red,amber][k+1]
        box(tint,x,.679,back+.038,.159,.142,.027,fine?.012:0,tail)
        if(fine)for(const dy of [-.045,0,.045])
          box(k<0?steel:dark,x,.679+dy,back+.052,.137,.006,.004,0,tail)
        if(k<1)box(k===0?lit:white,x,.679,back+.056,.151,.125,.012,0,k===0?stop:reverse)
      }
    }
    box(dark,0,bottom+h/2,back+.01,.021,h,.02,0,tail)
    box(steel,0,bottom-.034,back-.04,width,.095,.13,0,tail)
    box(dark,0,.406,back-.079,width-.072,.107,.16,0,tail)
    for(let j=0;j<12;j++)box(j%2?red:ivory,(j-5.5)*width*.079,.415,back+.018,width*.075,.063,.017,0,tail)
    box(rubber,0,.698,back-.006,.553,.195,.052,0,tail)
    box(steel,0,.804,back+.016,.552,.032,.098,0,tail)
    label(plate,0,.698,back+.023,.486,.153,0,tail)
  }
  const shadow=new T.MeshBasicMaterial({map:canvasMap(64,128,(c,w,h)=>{
    const g=c.createRadialGradient(32,64,0,32,64,32)
    g.addColorStop(0,'#080b0dd0');g.addColorStop(.65,'#090b0e88');g.addColorStop(1,'#090b0e00')
    c.translate(0,-64);c.scale(1,2);c.fillStyle=g;c.fillRect(0,0,w,h)
  }),transparent:true,depthWrite:false})
  add(root,shadow,new T.PlaneGeometry(width*1.52,length*1.45),0,.03,0,-Math.PI/2)
  if(rig)add(hitch,shadow,new T.PlaneGeometry(width*1.52,10),0,.03,3.47,-Math.PI/2)
  for(const [parent,parts] of batches)for(const [m,shapes] of parts){
    const mesh=new T.Mesh(mergeGeometries(shapes),m)
    mesh.castShadow=m===paint||m===rubber||m===glass||m===ivory
    mesh.receiveShadow=!m.isMeshBasicMaterial
    parent.add(mesh)
  }
  stop.visible=reverse.visible=false
  function animate(speed,brake,backward){
    stop.visible=brake;reverse.visible=backward
  }
  return {root,body,paint,wheels,uprights,animate,radius,stop,reverse,hitch}
}
