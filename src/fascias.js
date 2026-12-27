import * as T from 'three'
import {endZ} from './coachwork.js'
import {identity} from './fasciaDetails.js'

export function fascias({fine,strip,line,box,cyl,mesh,paint,trim,black,grey,alloy,red,lamp,white,model,shape,body,sx,sy},canvasMap){
  const {nose,tail}=shape
  const frontY=[.359,.39,.426,.386,.386,.412][model]
  const plateY=[.395,.422,.514,.454,.458,.48][model]
  // The bumper rolls into a recessed number plate surround and a raised
  // shoulder above it. Both the inlays and the shell follow this section.
  const stations=[.174,.215,.296,.369,.51,.62]
  const noseFold=[-.033,.014,-.012,-.006,.016,0]
  const tailFold=[-.037,-.009,.003,.014,-.011,.005]
  function face(dir,x,y,d=0){
    const points=dir<0?noseFold:tailFold
    const z=endZ(dir,x)
    const falloff=Math.min(1,Math.max(0,(.92-Math.abs(x))/.12))
    let k=0
    while(k<stations.length-1&&y>stations[k+1])k++
    const hi=stations[k+1]??(dir<0?nose:tail)
    const t=Math.min(1,Math.max(0,(y-stations[k])/(hi-stations[k])))
    // Keep the mounting recess within the original bumper envelope. Fade
    // it out before the shoulder, the side return and the lower splitter.
    const h=dir<0?nose:tail
    const tuck=Math.max(0,Math.min(1,(y-.174)/.122,(h-y)/(h-.605)))*Math.max(0,1-(x/.74)**2)
    return z+dir*(d+falloff*(points[k]*(1-t)+(points[k+1]??0)*t)-.049*tuck)
  }
  const reverse=new T.Group()
  reverse.visible=false;body.add(reverse)
  let wing
  // Vertical strips on the swept nose and tail, specified from the centre out.
  for(const s of [-1,1]){
    // The lower lip and the rim of the hood change slope. Put vertices at
    // those changes so that tall air intakes follow the painted surface.
    function patch(dir,m,depth,rows){
      const hinges=stations.filter(v=>rows.some(r=>r[1]<v)&&rows.some(r=>r[2]>v))
      const band=[]
      for(let i=0;i<rows.length;i++){
        const [x,b,t]=rows[i],a=rows[i-1]??rows[i]
        const steps=Math.max(1,Math.ceil((x-a[0])/(fine?.044:.091)))
        for(let j=1;j<=steps;j++){
          const u=j/steps,w=a[0]+(x-a[0])*u,y=a[1]+(b-a[1])*u,h=a[2]+(t-a[2])*u
          band.push([y,...hinges.map(v=>Math.max(y,Math.min(v,h))),h].map(v=>[s*w,v,face(dir,w,v,depth)]))
        }
      }
      strip(m,band)
    }
    const front=(...args)=>patch(-1,...args),back=(...args)=>patch(1,...args)
    function stroke(dir,m,d,width,xy){
      // Use a mitred joint at direction changes, with a limit on pointed corners.
      const angles=xy.slice(1).map(([x,y],i)=>Math.atan2(y-xy[i][1],x-xy[i][0]))
      const joints=xy.map(([x,y],i)=>{
        const a=angles[i-1]??angles[0],b=angles[i]??a
        const u=Math.cos(a)+Math.cos(b),v=Math.sin(a)+Math.sin(b)
        const k=width/Math.max(.9,u*u+v*v)
        return [-1,1].map(q=>[x-q*v*k,y+q*u*k])
      })
      const rows=[]
      for(let i=0;i<joints.length;i++){
        const p=joints[i-1]??joints[i],r=joints[i]
        const n=Math.ceil(Math.max(1,Math.abs(r[0][0]-p[0][0])/.085,Math.abs(r[0][1]-p[0][1])/.057))
        for(let j=1;j<=n;j++)rows.push(r.map(([x,y],q)=>{
          const u=p[q][0]+(x-p[q][0])*j/n,v=p[q][1]+(y-p[q][1])*j/n
          return [s*u,v,face(dir,u,v,d)]
        }))
      }
      strip(m,rows)
    }
    const led=(width,xy)=>stroke(1,lamp,.029,width,xy)
    const drl=(width,xy)=>stroke(-1,white,.032,width,xy)
    const tailBand=(m,d,width,xy)=>stroke(1,m,d,width,xy)
    const edge=(m,width,xy,d=.026)=>stroke(-1,m,d,width,xy)
    // Stepped chrome reflector, dark baffle and a recessed projector.
    function beam(x,y,r){
      const z=face(-1,x,y)
      const rim=(m,size,off)=>{
        const o=cyl(m,s*x,y,z-off,r*size,.007,'z',body,fine?20:10)
        o.rotation.order='YXZ'
        o.rotation.y=-s*.4*(x/.92)**3
        o.rotation.x=Math.PI/2
      }
      rim(alloy,1,.024)
      rim(black,.82,.031)
      if(fine)rim(grey,.67,.038)
      rim(white,.51,.045)
    }
    const xs=[0,.32,.558,.68,.762,.808,.855,.882,.92]
    for(const sign of [-1,1]){
      const h=sign===1?tail:nose
      const lip=sign>0?.052:.057
      strip(paint,xs.map(x=>{
        const offset=x<=.558?.016-.004*x/.558:x<=.808?.012*(.808-x)/.25:
          x<=.882?(.047-lip)*(x-.808)/.074:.047-lip-.047*(x-.882)/.038
        return [[s*x,h+offset,endZ(sign,x)],...stations.map(y=>[s*x,y,face(sign,x,y)]).reverse()]
      }))
    }
    // Chin and diffuser shapes follow the plan view, including the corners.
    front(trim,.008,xs.map(x=>[x,.157,.213+(x>.7?.032:0)]))
    back(trim,.007,xs.map(x=>[x,.152,.272+(model===3?.068:0)+.064*x*x]))
    // Recess behind the number plate and the shut line below the boot lid.
    if(model){
      const seam=model===1?.608:model===2?.585:.627
      tailBand(grey,.008,.006,[[0,seam-.016],[.426,seam-.016],[.576,seam+.009],[.708,.662]])
      back(paint,.009,[[0,.32,.335],[.307,.32,.335],[.402,.351,.357]])
      for(const x of [.389,.616]){
        cyl(grey,s*x,.441,face(1,x,.441,.006),.013,.008,'z',body,10)
        cyl(paint,s*x,.441,face(1,x,.441,.012),.009,.006,'z',body,10)
      }
    }
    // Bevelled pockets and small overhead plate lamps, split at the centre.
    const half=(model===1||model===3||model===4?.241:.221)/sx
    for(const dir of [-1,1]){
      const y=dir<0?frontY:plateY
      const h=.071/sy
      const pocket=[[0,y-h-.014,y+h+.012],[half+.004,y-h-.014,y+h+.012],[half+.016,y-h-.003,y+h+.004]]
      patch(dir,trim,.041,pocket)
      stroke(dir,grey,.036,.014,[[0,y+h+.013],[half+.022,y+h+.013],[half+.038,y-h-.015]])
      if(dir>0){
        back(black,.026,[[.08,y+h+.019,y+h+.038],[.164,y+h+.019,y+h+.038]])
        back(alloy,.034,[[.092,y+h+.021,y+h+.029],[.153,y+h+.021,y+h+.029]])
      }
    }
    for(const x of [.14,.31,.475]){
      if(model===4&&x<.3)continue
      const fin=box(black,s*x,.211,2.224,.017,model===3?.166:.114,.133,.006)
      fin.rotation.x=-.19;fin.rotation.y=s*x*.4
    }
    const lip=(m,y,a,b)=>strip(m,xs.map(x=>[[s*x,y-.022,endZ(1,x)-a],[s*x,y,endZ(1,x)+b]]))
    if(!model){
      // Lightweight coupe with paired circular lamps, wing endplates and deep exhausts.
      back(trim,.007,[[0,.523,.785],[.47,.523,.797],[.727,.53,.806],[.84,.55,.801],[.91,.623,.752]])
      for(const x of [.466,.704]){
        const z=endZ(1,x)+.028
        cyl(black,s*x,.664,z,.111,.049,'z')
        cyl(red,s*x,.664,z+.024,.096,.009,'z')
        mesh(new T.TorusGeometry(.074,.013,fine?9:6,fine?48:28),lamp,s*x,.664,z+.035)
        cyl(trim,s*x,.664,z+.035,.044,.016,'z')
        if(fine){
          mesh(new T.TorusGeometry(.094,.003,4,44),grey,s*x,.664,z+.034)
          mesh(new T.TorusGeometry(.051,.003,4,40),red,s*x,.664,z+.044)
          for(let j=0;j<20;j++){
            const a=Math.PI*j/10
            cyl(red,s*x+.074*Math.cos(a),.664+.074*Math.sin(a),z+.048,.004,.003,'z',body,5)
          }
        }
        if(x<.5)cyl(white,s*x,.664,z+.044,.033,.009,'z',reverse)
      }
      cyl(alloy,s*.692,.237,2.219,.086,.176,'z')
      cyl(black,s*.692,.237,2.309,.071,.008,'z')
      if(fine){
        mesh(new T.TorusGeometry(.079,.006,6,40),alloy,s*.692,.237,2.311)
        mesh(new T.TorusGeometry(.062,.003,4,34),grey,s*.692,.237,2.314)
        for(const y of [.173,.205,.237])box(grey,s*.321,y,2.258,.38,.006,.033)
      }
      box(trim,s*.604,1,1.916,.045,.263,.148).rotation.x=.33
      box(trim,s*.957,1.123,1.99,.03,.142,.329,.012).rotation.x=.12
      front(black,.013,[[0,.253,.489],[.422,.253,.482],[.52,.269,.316]])
      for(let i=0;i<5;i++)front(grey,.019,[[0,.28+i*.038,.29+i*.038],[.469-i*.019,.28+i*.038,.29+i*.038]])
      front(trim,.015,[[.335,.586,.639],[.517,.547,.681],[.72,.538,.682],[.874,.61,.654]])
      for(const x of [.519,.698])beam(x,.611,.055)
      edge(grey,.013,[[.335,.639],[.517,.681],[.72,.682],[.874,.654]])
      for(let i=0;i<5;i++)edge(trim,.012,[[.066+i*.073,.26],[.098+i*.073,.47]])
      drl(.017,[[.391,.578],[.52,.548],[.722,.546],[.814,.586]])
      front(black,.014,[[.59,.282,.44],[.749,.296,.483],[.853,.337,.475]])
      for(let i=0;i<3;i++)front(grey,.023,[[.628,.317+i*.044,.33+i*.044],[.781,.343+i*.044,.356+i*.044]])
    }else if(model===1){
      // SU7. The continuous loop turns back on itself under the rear shoulder.
      back(trim,.009,[[0,.647,.769],[.39,.644,.768],[.585,.64,.779],[.757,.647,.806],[.85,.705,.806],[.895,.765,.797]])
      back(red,.014,[[0,.658,.759],[.41,.654,.758],[.588,.649,.769],[.753,.656,.793],[.845,.716,.793],[.88,.765,.788]])
      back(trim,.021,[[0,.687,.73],[.41,.684,.73],[.58,.683,.74],[.72,.704,.764],[.816,.765,.77]])
      led(.021,[[0,.744],[.36,.74],[.583,.753],[.765,.782],[.846,.778],[.809,.735],[.733,.688],[.607,.669],[.372,.675],[0,.676]])
      for(let j=0;j<5;j++){
        const x=.639+j*.026
        led(.011,[[x,.694+.005*j],[x+.027,.732+.006*j]])
      }
      back(black,.014,[[.657,.252,.344],[.766,.298,.403],[.844,.312,.541],[.9,.38,.566]])
      tailBand(red,.019,.022,[[.694,.305],[.803,.384],[.856,.486]])
      front(black,.014,[[0,.223,.405],[.397,.223,.393],[.521,.249,.361],[.593,.293,.307]])
      front(grey,.019,[[0,.3,.317],[.434,.299,.313],[.552,.295,.306]])
      front(trim,.014,[[.636,.259,.369],[.795,.28,.465],[.865,.322,.51],[.893,.4,.49]])
      front(trim,.014,[[.369,.544,.572],[.529,.518,.61],[.707,.518,.67],[.795,.55,.672],[.85,.594,.646]])
      drl(.018,[[.408,.554],[.571,.539],[.71,.538],[.789,.562],[.828,.616],[.787,.652],[.717,.65],[.57,.605],[.408,.554]])
      drl(.015,[[.543,.579],[.71,.581],[.811,.613]])
      for(const x of [.616,.7])beam(x,.616,.025)
      edge(grey,.019,[[.676,.284],[.761,.327],[.837,.428],[.871,.49]])
      for(let i=0;i<3;i++)edge(black,.028,[[.05,.249+i*.039],[.407,.253+i*.039],[.522,.289+i*.021]])
      edge(alloy,.009,[[.312,.229],[.481,.248],[.58,.288]])
      tailBand(grey,.017,.014,[[.11,.255],[.52,.259],[.648,.299],[.782,.366]])
    }else if(model===2){
      // CT5. Faceted trunk, upright light blades and a shield-shaped grille.
      lip(trim,tail+.022,.137,.012)
      back(trim,.014,[[.434,.78,.827],[.595,.752,.845],[.752,.734,.877],[.84,.408,.871],[.895,.449,.796]])
      back(red,.019,[[.451,.797,.813],[.729,.772,.861],[.797,.709,.864],[.84,.46,.858],[.88,.52,.797]])
      led(.032,[[.491,.806],[.711,.835],[.814,.849],[.849,.738],[.845,.532],[.839,.463]])
      led(.019,[[.582,.786],[.752,.801],[.783,.751],[.809,.602]])
      tailBand(alloy,.014,.014,[[0,.703],[.36,.704],[.616,.731]])
      back(alloy,.018,[[.514,.19,.279],[.746,.19,.291],[.831,.248,.296]])
      back(black,.024,[[.548,.207,.263],[.738,.207,.274],[.792,.249,.274]])
      back(red,.017,[[.612,.348,.373],[.775,.366,.384]])
      front(alloy,.009,[[0,.318,.726],[.357,.411,.717],[.466,.483,.702],[.503,.651,.679]])
      front(black,.016,[[0,.346,.701],[.337,.427,.696],[.448,.496,.677],[.478,.649,.664]])
      for(let i=0;i<7;i++)for(let j=0;j<9;j++){
        const x=.022+j*.049+(i%2)*.018,y=.421+i*.041
        if(x>Math.min(.435,.243+.058*i))continue
        front(i%2?grey:trim,.022,[[x-.019,y,y+.01],[x,y-.009,y+.005],[x+.019,y,y+.01]])
      }
      edge(alloy,.013,[[0,.709],[.334,.711],[.47,.686]])
      edge(grey,.024,[[.487,.677],[.681,.712],[.768,.748],[.861,.73]])
      front(trim,.016,[[.492,.596,.68],[.682,.591,.712],[.775,.538,.742],[.839,.286,.73],[.884,.354,.701]])
      drl(.019,[[.516,.663],[.719,.691],[.812,.716],[.83,.622]])
      drl(.03,[[.837,.564],[.845,.411],[.846,.321]])
      for(const x of [.582,.665,.746])beam(x,.638+(x-.58)*.12,.028)
      edge(alloy,.009,[[.511,.593],[.689,.586],[.791,.548]])
      front(black,.01,[[0,.211,.274],[.398,.211,.324],[.684,.226,.433],[.785,.26,.414]])
      for(let i=0;i<3;i++)edge(grey,.011,[[.531,.258+i*.038],[.757,.286+i*.047]])
      tailBand(grey,.025,.012,[[.519,.79],[.717,.803],[.798,.787],[.829,.637]])
      tailBand(alloy,.02,.012,[[.536,.274],[.74,.291],[.83,.298]])
    }else if(model===3){
      lip(paint,tail+.028,.194,.019)
      // Seal. A narrow spine fans out into banks of individual light drops.
      back(trim,.009,[[0,.705,.773],[.41,.696,.785],[.531,.646,.811],[.68,.626,.831],[.812,.671,.837],[.91,.776,.826]])
      back(red,.016,[[0,.72,.767],[.406,.713,.772],[.592,.644,.809],[.754,.665,.821],[.829,.725,.821],[.892,.787,.808]])
      led(.019,[[0,.754],[.377,.749],[.527,.766],[.667,.802],[.831,.808],[.889,.8]])
      for(let i=0;i<10;i++){
        const x=.445+i*.039,y=.732+i*.0057,h=.022+.056*Math.sin(i*.335)
        back(lamp,.026,[[x-.018,y-h,y-h],[x-.003,y-h,y+h*.012],[x+.011,y-h*.31,y-.008]])
        if(i>1&&i<9)led(.008,[[x-.01,y-h-.023],[x+.002,y-h-.013]])
      }
      back(black,.014,[[.611,.284,.358],[.737,.322,.462],[.816,.355,.587],[.895,.447,.567]])
      tailBand(red,.024,.026,[[.745,.4],[.815,.529],[.877,.544]])
      front(black,.012,[[0,.223,.342],[.393,.223,.365],[.545,.235,.409],[.586,.292,.379]])
      front(trim,.015,[[.35,.572,.583],[.54,.524,.621],[.686,.519,.67],[.839,.607,.65],[.882,.638,.648]])
      edge(grey,.018,[[.392,.592],[.53,.612],[.697,.663],[.826,.65]])
      for(const x of [.478,.622]){
        drl(.016,[[x,.584],[x+.04,.553],[x+.096,.562],[x+.134,.615]])
        beam(x+.075,x<.6?.584:.6,.024)
      }
      for(let i=0;i<3;i++)edge(grey,.009,[[0,.247+i*.032],[.427,.248+i*.032],[.53,.281+i*.032]])
      edge(grey,.013,[[.578,.241],[.676,.251],[.859,.359]])
      tailBand(grey,.019,.015,[[0,.329],[.524,.328],[.633,.35],[.779,.48]])
      front(black,.01,[[.574,.237,.304],[.699,.26,.446],[.838,.275,.488],[.9,.398,.455]])
      for(let i=0;i<3;i++)drl(.012,[[.65+i*.032,.298+i*.046],[.799,.352+i*.04],[.868,.361+i*.04]])
    }else if(model===5){
      // Five-speed sedan. Taper the chrome grille into swept headlamps.
      front(black,.012,[[0,.387,.7],[.21,.397,.696],[.37,.44,.682],[.485,.62,.67]])
      for(let i=0;i<4;i++){
        const y=.431+i*.069
        stroke(-1,alloy,.023,.019,[[0,y],[.184+i*.02,y+.003],[.304+i*.04,y+.025]])
      }
      stroke(-1,alloy,.029,.033,[[0,.39],[.28,.403],[.37,.44],[.487,.673],[0,.703]])
      front(trim,.014,[[.462,.578,.667],[.62,.526,.675],[.77,.546,.69],[.91,.647,.713]])
      front(grey,.021,[[.493,.59,.638],[.645,.554,.651],[.766,.572,.674],[.884,.652,.698]])
      front(alloy,.024,[[0,.572,.688],[.16,.611,.687],[.35,.643,.681],[.506,.649,.668],[.705,.672,.689]])
      edge(grey,.014,[[0,.577],[.218,.616],[.436,.641]],.03)
      beam(.61,.61,.046);beam(.742,.621,.053)
      edge(alloy,.012,[[.61,.269],[.822,.288],[.86,.328],[.86,.417],[.822,.446],[.612,.382],[.61,.269]])
      beam(.746,.369,.042)
      drl(.019,[[.52,.572],[.654,.536],[.783,.57],[.873,.618]])
      front(black,.012,[[0,.226,.319],[.45,.246,.328],[.546,.288,.322]])
      front(trim,.016,[[.612,.269,.382],[.822,.288,.446],[.86,.328,.417]])
      drl(.011,[[.638,.293],[.773,.312],[.823,.334]])
      back(red,.016,[[.382,.669,.777],[.54,.625,.806],[.78,.639,.855],[.903,.731,.871]])
      back(alloy,.022,[[.434,.686,.721],[.64,.68,.726],[.799,.73,.756]])
      for(let j=0;j<5;j++)tailBand(red,.027,.007,[[.508+j*.052,.683],[.534+j*.052,.724]])
      tailBand(alloy,.022,.014,[[0,.641],[.389,.64],[.594,.656],[.79,.697]])
      tailBand(red,.025,.023,[[.654,.353],[.816,.386]])
      led(.042,[[.427,.752],[.66,.783],[.862,.833]])
      led(.02,[[.514,.65],[.749,.665],[.843,.713]])
      tailBand(alloy,.016,.028,[[0,.606],[.32,.612],[.525,.632]])
      if(s>0)cyl(black,.654,.213,2.225,.051,.108,'z',body,12)
    }else{
      // First generation Han. Horizontal trim runs through both lamps.
      back(trim,.01,[[0,.687,.803],[.467,.687,.806],[.66,.651,.823],[.811,.682,.837],[.903,.735,.83]])
      back(red,.016,[[0,.697,.783],[.42,.698,.787],[.644,.665,.8],[.792,.684,.816],[.884,.748,.81]])
      tailBand(alloy,.022,.018,[[0,.804],[.452,.806],[.699,.821],[.846,.831]])
      led(.014,[[0,.759],[.425,.761],[.628,.784],[.806,.798],[.88,.79]])
      led(.012,[[0,.719],[.435,.719],[.568,.709]])
      for(let i=0;i<4;i++){
        const x=.485+i*.073,y=.678+.008*i
        led(.017,[[x,y+.054],[x+.032,y],[x+.063,y+.012]])
      }
      tailBand(alloy,.024,.019,[[0,.741],[.451,.743],[.616,.756],[.817,.771]])
      tailBand(trim,.024,.011,[[0,.79],[.462,.798],[.679,.81],[.833,.82]])
      tailBand(alloy,.016,.021,[[0,.266],[.5,.266],[.747,.306],[.862,.369]])
      tailBand(red,.014,.023,[[.553,.37],[.739,.385],[.849,.42]])
      front(trim,.013,[[.308,.588,.715],[.554,.547,.712],[.698,.569,.726],[.865,.648,.705]])
      front(alloy,.02,[[0,.611,.723],[.321,.636,.71],[.587,.682,.707],[.772,.71,.716]])
      drl(.018,[[.402,.643],[.66,.655],[.859,.688]])
      for(let i=0;i<4;i++){
        const x=.47+i*.061
        front(alloy,.023,[[x,.579,.623],[x+.047,.589,.63]])
        front(white,.029,[[x+.006,.594,.616],[x+.041,.598,.622]])
      }
      front(trim,.012,[[0,.214,.409],[.409,.214,.396],[.665,.225,.363],[.851,.288,.481]])
      for(let i=0;i<4;i++)front(grey,.02,[[0,.241+.041*i,.25+.041*i],[.552,.243+i*.035,.252+i*.035]])
      stroke(-1,alloy,.028,.024,[[.458,.222],[.64,.236],[.754,.31],[.85,.484]])
      edge(grey,.014,[[0,.62],[.324,.657],[.601,.689],[.765,.712]],.03)
      for(let i=0;i<4;i++)edge(grey,.019,[[.615+i*.037,.264+i*.019],[.667+i*.038,.372+i*.024]])
    }
    if(model){
      const x=model===2?.651:.515
      box(white,s*x,model===2?.68:.345,endZ(1,x)+.02,.112,.024,.016,.005,reverse).rotation.y=s*.19
    }
  }
  if(!model){
    box(trim,0,1.128,1.994,1.946,.056,.259,.021).rotation.x=-.08
    box(paint,0,1.153,2.112,1.922,.024,.031,.01)
  }
  if(model===1){
    wing=new T.Group();body.add(wing);wing.position.set(0,.939,1.922)
    box(paint,0,0,0,1.602,.043,.237,.021,wing)
    box(trim,0,-.016,.105,1.579,.023,.041,.011,wing)
    for(const s of [-1,1])box(trim,s*.544,-.086,0,.035,.168,.085,0,wing)
  }
  identity({mesh,canvasMap,model,sx,sy,frontY,plateY,face})
  return {reverse,wing}
}
