import * as T from 'three'

// A single atlas and draw call for both licence plates, badges and trim
// lettering. Follow the same curvature as the shell before the final warp.
export function identity({mesh,canvasMap,model,sx,sy,frontY,plateY,face}){
  const id=model-10,ev=[1,3,4,10,12,13,14,17,18].includes(model)
  const word=['方 程 豹','T A N K','W U L I N G','T E S L A','L I   A U T O','◯◯◯◯','红　旗','N I O','A I T O'][id]
  const position=[],uv=[],idx=[]
  function decal(dir,x,y,w,h,depth,l,t,r,b,tilt=0){
    const start=position.length/3
    for(let i=0;i<=8;i++)for(let j=0;j<3;j++){
      const u=i/8,v=j/2,a=x+dir*(u-.5)*w,c=y+(.5-v)*h+(a-x)*tilt
      position.push(a,c,face(dir,a,c,depth))
      uv.push((l+(r-l)*u)/512,1-(t+(b-t)*v)/512)
      if(i&&j){
        const k=start+i*3+j
        idx.push(k-4,k-3,k-1,k-1,k-3,k)
      }
    }
  }
  const map=canvasMap(512,512,c=>{
    const gradient=(y,h,colors)=>{
      const g=c.createLinearGradient(0,y,0,y+h)
      colors.forEach((a,i)=>g.addColorStop(i/(colors.length-1),a))
      return g
    }
    const letters=(txt,x,y,size,w,ink)=>{
      c.font='bold '+size+'px Arial, Microsoft YaHei, PingFang SC, sans-serif'
      c.textAlign='center';c.textBaseline='middle'
      c.fillStyle=ink;c.fillText(txt,x,y,w)
    }
    c.fillStyle=gradient(0,160,ev?['#f2fbee','#c6ebcf','#50c188']:['#225bb0','#2149a3','#183283'])
    c.fillRect(0,0,512,160)
    const ink=ev?'#172727':'#fff'
    c.strokeStyle=ink;c.lineWidth=4;c.strokeRect(8,8,496,144)
    const text=['陕H·S0307','陕H·D07007','陕H·CT505','陕H·D07000','陕H·D00605','陕H·L5818'][model]??('陕H·'+(ev?'D0':'Q')+'30'+model)
    const pitch=470/(text.length-.54)
    let x=21
    for(const ch of text){
      const width=ch==='·'?pitch*.46:pitch
      letters(ch,x+width*.5,84,103,width*.95,ink);x+=width
    }
    for(const x of [31,481])for(const y of [21,139]){
      c.fillStyle='#31353a';c.beginPath();c.arc(x,y,6,0,2*Math.PI);c.fill()
      c.fillStyle='#b8c0c6';c.fillRect(x-3,y-4,7,4)
    }
    const chrome=(y,h)=>gradient(y,h,['#485561','#f8feff','#94a8b5','#f5f9fb','#555f6d'])
    c.shadowColor='#060913';c.shadowOffsetY=3;c.shadowBlur=3
    const title=['L I N G S U   G T','X I A O M I','','B U I L D   Y O U R   D R E A M S','B U I L D   Y O U R   D R E A M S','L U X G E N'][model]??word
    letters(title,256,209,58,498,chrome(180,56))
    const shield=(points,fill)=>{
      c.beginPath();points.forEach(([x,y])=>c.lineTo(x,y));c.closePath()
      c.fillStyle=fill;c.fill();c.strokeStyle=chrome(269,122);c.lineWidth=9;c.stroke()
    }
    if(model===2||model===5){
      c.fillStyle=gradient(268,128,['#693519','#ed8719','#f7c172','#b7480b'])
      c.fillRect(6,268,38,128)
      c.fillStyle='#f2af55'
      for(let j=0;j<7;j++)c.fillRect(10,274+j*17,30,3)
    }
    if(id>=0){
      if(model===15){
        c.strokeStyle=chrome(277,105);c.lineWidth=9
        for(let j=-1.5;j<2;j++){c.beginPath();c.arc(256+j*72,330,47,0,Math.PI*2);c.stroke()}
      }else if(model===11){
        shield([[145,271],[367,271],[367,377],[336,395],[176,395],[145,377]],'#1c2126')
        c.fillStyle=chrome(286,94)
        c.fillRect(169,287,174,18);c.fillRect(237,303,38,77)
      }else letters(['豹','T','W','T','Li','','┃','∩','AITO'][id],256,330,110,278,model===16?'#c62922':chrome(279,104))
    }else if(model===2){
      shield([[159,274],[353,274],[338,357],[256,386],[174,357]],'#13171c')
      for(let i=0;i<4;i++)for(let j=-1;j<=1;j++){
        c.fillStyle=['#931729','#b09352','#d1dbe1','#2c536d'][(i+1+j+4)%4]
        c.fillRect(256+52*j-23,286+17*i,46,13)
      }
    }else if(model===5||!model){
      shield([[198,274],[314,274],[301,357],[256,392],[211,357]],'#202632')
      letters(model?'L':'GT',256,328,83,79,chrome(284,90))
    }else if(model===1){
      c.fillStyle='#343c43';c.fillRect(192,268,128,124)
      c.strokeStyle=chrome(272,118);c.lineWidth=8;c.strokeRect(192,268,128,124)
      letters('mi',256,324,83,102,'#dce4eb')
    }else letters(model===4?'汉':'BYD',256,332,116,310,model===4?'#243646':chrome(279,104))
    letters(['','SU7','28T','海 豹','汉 EV','5 SEDAN'][model]??['钛7','300','MINI EV','MODEL 3','i6','A6L','H5','ES8','M7'][id],128,452,57,230,chrome(428,53))
    letters(['','北京小米','CT5','比亚迪','比亚迪','东风裕隆'][model]??['DMO','长城汽车','上汽通用五菱','特斯拉','理想汽车','45 TFSI','一汽红旗','蔚来','问界'][id],384,452,54,234,chrome(428,53))
  })
  const w=(ev?.48:.44)/sx,h=.136/sy
  decal(-1,0,frontY,w,h,.052,0,0,512,160)
  decal(1,0,plateY,w,h,.052,0,0,512,160)
  const logo=(dir,y,d,width,height)=>decal(dir,0,y,width,height,d,60,257,452,402)
  if(model===11)logo(-1,.635,.048,.216,.133)
  else logo(-1,[.573,.619,.605,.604,.664, .624][model]??(model===12?.582:.608),.043,
    [.225,.225,.303,.225,.225,.28][model]??.247,[.092,.062,.092,.092,.079,.104][model]??.084)
  if(id>=0){if(id>1)decal(1,0,model===12?.805:.67,.348,.048,.032,0,170,512,252)}
  else if(model===2)logo(1,.805,.025,.246,.081)
  else decal(1,0,[.666,.792,0,.852,.871,.741][model],[.488,.317,0,.686,.677,.284][model],.051,.025,0,170,512,252)
  if(model){
    const y=[0,.623,.626,.576,.577,.554][model]??.552
    for(const side of [-1,1]){
      const l=side>0?0:256
      decal(1,(model===1?.485:.57)*side,y,model===1?.142:model===2?.15:.199,model===1?.036:.046,.024,l,410,l+256,494)
      if(model===2)decal(-1,.87*side,.634,.014,.086,.032,12,272,38,390,side*.2)
      if(model===5){
        decal(-1,.838*side,.646,.051,.022,.033,12,272,38,390,side*.57)
        decal(1,.789*side,.738,.076,.022,.033,12,272,38,390,side*.34)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals()
  mesh(g,new T.MeshBasicMaterial({map,alphaTest:.36,side:T.DoubleSide}))
}
