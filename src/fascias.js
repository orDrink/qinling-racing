import * as T from 'three'
import {endZ} from './coachwork.js'

export function fascias({fine,strip,line,box,cyl,mesh,paint,trim,black,grey,alloy,red,lamp,white,model,shape,body},canvasMap){
  const {nose,tail}=shape
  const reverse=new T.Group()
  reverse.visible=false;body.add(reverse)
  let wing
  // Vertical strips on the swept nose and tail, specified from the centre out.
  for(const s of [-1,1]){
    // The lower lip and the rim of the hood change slope. Put vertices at
    // those changes so that tall air intakes follow the painted surface.
    function patch(dir,m,depth,rows){
      const bend=dir<0?.51:.62
      const hinges=[.369,bend].filter(v=>rows.some(r=>r[1]<v)&&rows.some(r=>r[2]>v))
      const band=[]
      for(let i=0;i<rows.length;i++){
        const [x,b,t]=rows[i],a=rows[i-1]??rows[i]
        const steps=Math.max(1,Math.ceil((x-a[0])/(fine?.044:.091)))
        for(let j=1;j<=steps;j++){
          const u=j/steps,w=a[0]+(x-a[0])*u,y=a[1]+(b-a[1])*u,h=a[2]+(t-a[2])*u
          const z=endZ(dir,w)+dir*depth
          band.push([y,...hinges.map(v=>Math.max(y,Math.min(v,h))),h].map(v=>[s*w,v,z]))
        }
      }
      strip(m,band)
    }
    const front=(...args)=>patch(-1,...args),back=(...args)=>patch(1,...args)
    function stroke(dir,m,d,width,xy){
      // Use a mitred joint at direction changes, with a limit on pointed corners.
      const angles=xy.slice(1).map(([x,y],i)=>Math.atan2(y-xy[i][1],x-xy[i][0]))
      strip(m,xy.map(([x,y],i)=>{
        const a=angles[i-1]??angles[0],b=angles[i]??a
        const u=Math.cos(a)+Math.cos(b),v=Math.sin(a)+Math.sin(b)
        const k=width/Math.max(.9,u*u+v*v)
        return [-1,1].map(q=>[s*(x-q*v*k),y+q*u*k,endZ(dir,x-q*v*k)+dir*d])
      }))
    }
    const led=(width,xy)=>stroke(1,lamp,.027,width,xy)
    const drl=(width,xy)=>stroke(-1,white,.028,width,xy)
    const tailBand=(m,d,width,xy)=>stroke(1,m,d,width,xy)
    const xs=[0,.32,.558,.68,.762,.808,.855,.882,.92]
    for(const sign of [-1,1]){
      const h=sign===1?tail:nose
      const lip=sign>0?.052:.057
      strip(paint,xs.map(x=>{
        const offset=x<=.558?.016-.004*x/.558:x<=.808?.012*(.808-x)/.25:
          x<=.882?(.047-lip)*(x-.808)/.074:.047-lip-.047*(x-.882)/.038
        const z=endZ(sign,x)
        return [[s*x,h+offset,z],[s*x,sign<0?.51:.62,z],[s*x,.369,z],[s*x,.215,z],[s*x,.174,z-sign*.039]]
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
        cyl(grey,s*x,.441,endZ(1,x)+.006,.013,.008,'z',body,10)
        cyl(paint,s*x,.441,endZ(1,x)+.012,.009,.006,'z',body,10)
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
      for(const x of [.519,.698]){
        const z=endZ(-1,x)
        cyl(alloy,s*x,.611,z-.025,.057,.019,'z')
        cyl(black,s*x,.611,z-.036,.049,.012,'z')
        cyl(white,s*x,.611,z-.044,.036,.011,'z')
      }
      drl(.017,[[.391,.578],[.52,.548],[.722,.546],[.814,.586]])
      front(black,.014,[[.59,.282,.44],[.749,.296,.483],[.853,.337,.475]])
      for(let i=0;i<3;i++)front(grey,.023,[[.628,.317+i*.044,.33+i*.044],[.781,.343+i*.044,.356+i*.044]])
    }else if(model===1){
      // SU7. The continuous loop turns back on itself under the rear shoulder.
      back(trim,.009,[[0,.647,.769],[.39,.644,.768],[.585,.64,.779],[.757,.647,.806],[.85,.705,.806],[.895,.765,.797]])
      back(red,.014,[[0,.658,.759],[.41,.654,.758],[.588,.649,.769],[.753,.656,.793],[.845,.716,.793],[.88,.765,.788]])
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
      for(const x of [.61,.697])cyl(white,s*x,.599,endZ(-1,x)-.032,.019,.014,'z')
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
      for(let i=0;i<7;i++)for(let j=0;j<=i+2;j++){
        const x=.022+j*.046,y=.421+i*.039
        if(x>.37&&i<4)continue
        front(grey,.022,[[x-.016,y,y+.01],[x,y-.01,y+.003],[x+.016,y,y+.01]])
      }
      front(trim,.016,[[.492,.596,.68],[.682,.591,.712],[.775,.538,.742],[.839,.286,.73],[.884,.354,.701]])
      drl(.023,[[.523,.662],[.719,.683],[.812,.705],[.841,.581],[.845,.347]])
      drl(.013,[[.555,.627],[.72,.64],[.786,.668]])
      front(black,.01,[[0,.211,.274],[.398,.211,.324],[.684,.226,.433],[.785,.26,.414]])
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
      for(const x of [.478,.622])drl(.016,[[x,.584],[x+.04,.553],[x+.096,.562],[x+.134,.615]])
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
      front(white,.021,[[.493,.59,.638],[.645,.554,.651],[.766,.572,.674],[.884,.652,.698]])
      drl(.019,[[.52,.572],[.654,.536],[.783,.57],[.873,.618]])
      front(black,.012,[[0,.226,.319],[.45,.246,.328],[.546,.288,.322]])
      front(trim,.016,[[.612,.269,.382],[.822,.288,.446],[.86,.328,.417]])
      drl(.035,[[.672,.316],[.776,.348]])
      back(red,.016,[[.382,.669,.777],[.54,.625,.806],[.78,.639,.855],[.903,.731,.871]])
      back(white,.022,[[.434,.686,.721],[.64,.68,.726],[.799,.73,.756]])
      led(.042,[[.427,.752],[.66,.783],[.862,.833]])
      led(.02,[[.514,.65],[.749,.665],[.843,.713]])
      tailBand(alloy,.016,.028,[[0,.606],[.32,.612],[.525,.632]])
      if(s>0)cyl(black,.654,.213,2.225,.051,.108,'z',body,12)
    }else{
      // Han. Interlocking light elements and a wide satin trim across the nose.
      back(trim,.01,[[0,.687,.803],[.467,.687,.806],[.66,.651,.823],[.811,.682,.837],[.903,.735,.83]])
      back(red,.016,[[0,.697,.783],[.42,.698,.787],[.644,.665,.8],[.792,.684,.816],[.884,.748,.81]])
      tailBand(alloy,.022,.018,[[0,.804],[.452,.806],[.699,.821],[.846,.831]])
      led(.014,[[0,.759],[.425,.761],[.628,.784],[.806,.798],[.88,.79]])
      led(.012,[[0,.719],[.435,.719],[.568,.709]])
      for(let i=0;i<3;i++){
        const x=.471+i*.099,y=.694+Math.abs(1-i)*.009
        led(.017,[[x,y+.034],[x+.075,y+.085],[x+.137,y+.029],[x+.082,y-.002],[x,y+.034]])
      }
      tailBand(alloy,.016,.021,[[0,.266],[.5,.266],[.747,.306],[.862,.369]])
      tailBand(red,.014,.023,[[.553,.37],[.739,.385],[.849,.42]])
      front(trim,.013,[[.308,.588,.715],[.554,.547,.712],[.698,.569,.726],[.865,.648,.705]])
      front(alloy,.02,[[0,.611,.723],[.321,.636,.71],[.587,.682,.707],[.772,.71,.716]])
      drl(.018,[[.402,.643],[.66,.655],[.859,.688]])
      for(let i=0;i<4;i++){
        const x=.47+i*.061
        front(white,.026,[[x,.589,.616],[x+.04,.596,.622]])
      }
      front(trim,.012,[[0,.214,.409],[.409,.214,.396],[.665,.225,.363],[.851,.288,.481]])
      for(let i=0;i<4;i++)front(grey,.02,[[0,.241+.041*i,.25+.041*i],[.552,.243+i*.035,.252+i*.035]])
      stroke(-1,alloy,.028,.024,[[.458,.222],[.64,.236],[.754,.31],[.85,.484]])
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
  const plateY=[.395,.444,.506,.46,.463,.474][model]
  box(trim,0,plateY,2.256,.526,.162,.028,.012)
  const plate=canvasMap(512,160,(ctx,w,h)=>{
    const ev=model===1||model===3||model===4
    const tint=ctx.createLinearGradient(0,0,0,h)
    tint.addColorStop(0,ev?'#dcf2d9':'#2864b1');tint.addColorStop(1,ev?'#5dc388':'#0c308d')
    ctx.fillStyle=tint;ctx.fillRect(0,0,w,h)
    ctx.strokeStyle=ev?'#284a3d':'#e9edee';ctx.lineWidth=5;ctx.strokeRect(8,8,w-16,h-16)
    ctx.fillStyle=ev?'#142923':'white';ctx.font='bold 98px Microsoft YaHei, PingFang SC, sans-serif'
    ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.fillText(['陕H·S0307','陕H·D07007','陕H·CT505','陕H·D07000','陕H·D00605','陕H·L5818'][model],w/2,85,468)
    for(const x of [30,482])for(const y of [21,139])ctx.fillRect(x-6,y-5,12,10)
  })
  mesh(new T.PlaneGeometry(.477,.142),new T.MeshBasicMaterial({map:plate}),0,plateY,2.273)
  // Draw small raised-looking type once per car. Alpha testing keeps the glass
  // and lettering in the opaque pass and avoids sorting artefacts at distance.
  const label=canvasMap(512,72,(c,w)=>{
    c.font='bold italic 48px Arial, Microsoft YaHei, PingFang SC, sans-serif'
    c.textAlign='center';c.fillStyle='#e5ecf4';c.shadowColor='#0c1a24';c.shadowBlur=4;c.shadowOffsetY=3
    c.fillText(['L I N G S U   G T','X I A O M I','C T 5','B Y D','B Y D','L U X G E N'][model],w/2,52,w-12)
  })
  const badge=mesh(new T.PlaneGeometry(.58,.084),new T.MeshBasicMaterial({map:label,alphaTest:.34}),0,[.628,.837,.782,.663,.657,.718][model],2.28)
  if(model===2)badge.scale.x=.84
  if(model===1||model===3||model===4){
    const type=canvasMap(240,60,c=>{
      c.font='bold italic 44px Arial, Microsoft YaHei, PingFang SC, sans-serif'
      c.textAlign='center';c.fillStyle=model===3?'#242b36':'#f2f5f9'
      c.shadowColor='#132530';c.shadowBlur=4;c.shadowOffsetY=2
      c.fillText(['','SU7','','海 豹','汉 EV'][model],120,46,224)
    })
    const tag=mesh(new T.PlaneGeometry(.275,.065),new T.MeshBasicMaterial({map:type,alphaTest:.3}),.54,.532,endZ(1,.54)+.023)
    tag.rotation.y=.1
  }
  return {reverse,wing}
}
