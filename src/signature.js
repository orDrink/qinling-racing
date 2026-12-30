// Dimensions in the same pre-bend frame as the hood and hatch. Draw the
// running-light contour over a recessed, wider smoked glass surround.
export function signature({model:i,s,fine,front,back,stroke,jewel,beam,box,cyl,body,shape,paint,trim,black,grey,alloy,white,lamp,red}){
 const optics=(d,path,w,spread)=>{
   stroke(d,black,.012,spread,path)
   stroke(d,d>0?red:grey,.019,spread*.74,path)
   stroke(d,d>0?lamp:white,.034,w,path)
 }
 const head=(p,w=.016,b=.063)=>optics(-1,p,w,b)
 const rear=(p,w=.018,b=.078)=>optics(1,p,w,b)
 const band=(x,y,w,h,m=trim,z=.018)=>front(m,z,[[x,y,y+h],[x+w,y,y+h]])
 const ring=(x,y,a,b,t=0)=>Array.from({length:fine?33:17},(_,k)=>{
   const u=k*2*Math.PI/(fine?32:16),f=v=>Math.sign(v)*Math.abs(v)**(1-t)
   return [x+a*f(Math.cos(u)),y+b*f(Math.sin(u))]
 })
 const lamps=(x,y,n,step=.06)=>{for(let j=0;j<n;j++)jewel(x+j*step,y,.027,.022)}
 const dark=i===10||i===11
 front(black,.011,[[0,.222,.348],[.464,.224,.349],[.654,.261,.296]])
 for(let j=0;j<(fine?4:2);j++)band(0,.238+j*.024,.491,.008,grey,.019)
 if(dark){
   // Square arches and roof rails, plus the step below each sill.
   box(trim,s*.959,.18,.018,.086,.049,1.77,.014)
   box(alloy,s*.988,.197,.018,.031,.009,1.62)
   box(trim,s*.609,1.434,.518,.051,.037,2.19,.013)
   for(const z of [-.44,1.44])box(trim,s*.609,1.408,z,.068,.065,.157,.014)
   if(i===10)band(0,.516,.841,.255,trim)
   else front(trim,.018,[[0,.481,.795],[.693,.481,.795],[.778,.499,.781],[.823,.547,.733]])
   for(let j=0;j<3;j++)band(0,.545+j*.088,i===11?.507:.459,.021,grey,.026)
   if(i===11){
     // Correct the round reflector for the non-uniform body scale.
     // The white horizontal bar crosses the lens and wraps round its edge.
     const hoop=ring(.639,.635,.132,.098)
     stroke(-1,alloy,.028,.031,hoop)
     stroke(-1,black,.033,.017,hoop)
     stroke(-1,white,.039,.009,hoop)
     for(const y of [.585,.682]){
       band(.591,y-.013,.097,.028,alloy,.034)
       band(.605,y-.009,.069,.018,grey,.038)
     }
     stroke(-1,alloy,.041,.032,[[.507,.635],[.798,.635],[.899,.649]])
     stroke(-1,white,.046,.012,[[.526,.635],[.798,.635],[.896,.649]])
     front(trim,.021,[[0,.218,.467],[.472,.218,.467],[.598,.239,.446],[.887,.279,.46]])
     band(.574,.289,.224,.096,black,.034)
     stroke(-1,grey,.039,.014,ring(.662,.338,.053,.039))
     stroke(-1,alloy,.043,.024,ring(.662,.338,.028,.02))
     rear(ring(.741,.682,.074,.124,.63),.027,.078)
     for(let j=0;j<3;j++)rear([[.72,.624+j*.056],[.762,.624+j*.056]],.014,.024)
     if(s>0){
       // The chassis scales width and height independently. Build the
       // spare, rim and spokes in metres and cancel both scales before
       // batching. A Z-facing cylinder's radial axes are local X and Z.
       const {x:sx,y:sy}=body.scale
       const disc=(mat,z,r,d)=>{
         cyl(mat,0,.874,z,r,d,'z',body,fine?36:20).scale.set(1/sx,1,1/sy)
       }
       disc(black,2.252,shape.radius,.222)
       disc(trim,2.37,.295,.026)
       disc(grey,2.39,.21,.022)
       for(let j=0;j<6;j++){
         const a=j*Math.PI/3
         const slot=box(black,.132*Math.cos(a)/sx,.874+.132*Math.sin(a)/sy,2.406,.103,.072,.018,fine?.016:0)
         slot.geometry.rotateZ(a).scale(1/sx,1/sy,1)
       }
     }
   }else{
     head([[.468,.764],[.803,.764],[.839,.747],[.839,.592],[.789,.572],[.561,.572]],.024,.06)
     head([[.581,.685],[.83,.685]],.018,.041)
     lamps(.564,.624,4)
     rear([[.704,.82],[.822,.82],[.834,.786],[.834,.541],[.717,.541],[.698,.566],[.698,.82]],.022,.055)
     rear([[.708,.683],[.824,.683]],.023,.049)
     if(s>0){
       box(trim,0,.89,2.239,.974,.543,.226,.068)
       box(paint,0,.89,2.344,.9,.464,.058,.028)
       box(black,0,.903,2.377,.302,.07,.01)
       box(alloy,0,.905,2.384,.242,.017,.006)
     }
   }
   if(i===10)box(grey,s*.699,.332,-2.195,.334,.109,.118,.03)
   else box(trim,s*.859,.353,-2.079,.198,.18,.201,.036)
 }else if(i===12){
   head(ring(.632,.536,.145,.096,.16),.017,.065);beam(.633,.532,.051)
   rear(ring(.714,.675,.111,.106,.25),.032,.079)
   back(trim,.017,[[0,.691,.763],[.61,.691,.763]])
   band(.571,.267,.212,.037,alloy)
 }else if(i===13){
   head([[.43,.53],[.518,.555],[.71,.576],[.87,.62]],.015,.076)
   lamps(.581,.548,3)
   rear([[.409,.766],[.633,.787],[.816,.793],[.852,.769],[.842,.717],[.778,.687],[.612,.67]],.019,.066)
   stroke(1,grey,.026,.014,[[.542,.728],[.747,.748]])
   stroke(-1,trim,.017,.018,[[.474,.377],[.687,.391],[.795,.507]])
 }else if(i===15||i===16){
   const h5=i===16
   const edge=h5?[[0,.241],[.371,.264],[.447,.717],[.36,.765],[0,.778]]:[[0,.256],[.399,.256],[.546,.542],[.411,.698],[0,.698]]
   front(black,.011,h5?[[0,.241,.778],[.371,.264,.759],[.447,.717,.718]]:[[0,.256,.698],[.399,.256,.698],[.546,.542,.543]])
   stroke(-1,alloy,.026,.022,edge)
   if(h5){
     for(let j=0;j<9;j++)stroke(-1,alloy,.021,.012,[[.036+j*.039,.261],[.039+j*.044,.751]])
     band(0,.584,.013,.202,red,.034)
     box(red,s*.005,.845,-1.955,.012,.012,.371).rotation.x=-.173
     head([[.453,.719],[.647,.711],[.866,.744]],.017,.061)
     band(.582,.41,.23,.176);lamps(.63,.515,3)
     rear([[0,.813],[.465,.811],[.667,.796],[.884,.856]],.015,.055)
     rear([[.629,.793],[.71,.744],[.851,.712]],.023,.071)
   }else{
     for(let j=0;j<6;j++){
       const y=.307+j*.063,w=.402+.09*(1-Math.abs(.52-y)*4)
       band(0,y,w,.009,grey,.02)
       if(fine)for(let x=.052;x<w-.03;x+=.083)band(x+(j%2)*.023,y+.006,.043,.012,alloy,.022)
     }
     head([[.469,.677],[.778,.699],[.869,.694]],.015,.083)
     lamps(.581,.619,4)
     rear([[.385,.787],[.565,.783],[.776,.807],[.876,.801]],.017,.105)
     for(let j=0;j<6;j++)stroke(1,lamp,.036,.016,[[.489+j*.058,.755],[.523+j*.058,.788]])
     stroke(1,alloy,.023,.014,[[0,.824],[.391,.821],[.821,.848]])
   }
 }else{
   const li=i===14,nio=i===17,h=li?.642:nio?.706:.71
   head(nio?[[.453,h-.024],[.62,h],[.837,h+.009],[.869,h-.006]]:
     [[0,h],[.388,h-.004],[.698,h-.017],[.817,h-.039],[.854,h-.069]],li?.024:.018,li?.051:.063)
   band(.626,.383,.19,.179);lamps(.677,.486,2,.075)
   if(nio)head([[.518,.649],[.767,.663]],.012,.029)
   if(i===18)for(let j=0;j<5;j++)band(0,.334+j*.041,.515,.022,trim)
   const y=li?.834:nio?.801:.817
   rear([[0,y],[.429,y],[.73,y+.012],[.842,y+.004],[.876,y-.026]],nio?.014:.022,.064)
   if(li)stroke(1,trim,.014,.005,[[0,.733],[.48,.734],[.802,.75]])
   if(!li)rear(nio?[[.787,y],[.864,y-.048],[.871,y-.168]]:[[.502,y-.016],[.709,y-.064],[.845,y-.047]],.018,.048)
   if(nio)box(trim,s*.578,1.392,-.339,.1,.047,.162,.022)
 }
 if(s>0&&[10,14,17,18].includes(i))
   box(trim,0,shape.roof[2][2]+.042,shape.roof[2][0]+.079,.183,.065,.191,.026)
 back(red,.017,[[.612,.303,.323],[.82,.318,.339]])
}
