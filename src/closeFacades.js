import {Batch,col,vc,vertex} from './geometry.js'
import {canvasMap} from './car.js'
import {distanceFade} from './transition.js'

// One small sheet for the fittings. The base elevations and window lighting
// remain in place at every distance, including when the fittings fade away.
function finishes(c){
  const fill=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  let seed=861
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const ring=(r,line,color)=>{
    c.strokeStyle=color;c.lineWidth=line
    c.beginPath();c.arc(64,64,r,0,Math.PI*2);c.stroke()
  }
  fill(0,0,512,256,'#fafafa')
  for(let i=0;i<8;i++){
    c.save();c.translate(i%4*128,Math.floor(i/4)*128)
    c.beginPath();c.rect(0,0,128,128);c.clip()
    if(i===1){
      for(let j=0;j<124;j++)fill(rand()*42-20,rand()*128,110*rand()+40,rand()*3,'#77462924')
    }else if(i===2){
      for(let j=0;j<5100;j++)fill(rand()*128,rand()*128,rand()*2,rand()*3,'#4139362a')
    }else if(i===3){
      for(let j=0;j<128;j+=8){
        fill(0,j,128,5,'#445259');fill(0,j,128,2,'#2c3336');fill(0,j+5,128,3,'#9da7a4')
      }
    }else if(i===4){
      fill(0,0,128,128,'#d7d8d1')
      ring(27,54,'#33393b')
      for(let n=0;n<5;n++){
        c.save();c.translate(64,64);c.rotate(n*Math.PI*.4)
        c.fillStyle='#566265';c.beginPath();c.moveTo(0,0)
        c.bezierCurveTo(12,-18,8,-40,23,-43)
        c.bezierCurveTo(52,-19,27,-15,0,0);c.fill();c.restore()
      }
      for(let j=7;j<55;j+=6)ring(j,1.8,'#939e9f')
      for(let j=0;j<8;j++){
        c.save();c.translate(64,64);c.rotate(j*Math.PI/4)
        fill(-1.4,-54,2.8,54,'#adb6b4');c.restore()
      }
      ring(6,12,'#939fa0');ring(56,5,'#a8b0ac')
      for(const x of [4,120])for(const y of [4,120])fill(x,y,4,4,'#707b7c')
    }else if(i===5){
      fill(0,0,128,128,'#693322');fill(4,4,120,120,'#edd9ac')
      fill(7,7,114,114,'#893d26')
      c.fillStyle='#fcecc8';c.font='bold 63px Microsoft YaHei, sans-serif'
      c.textAlign='center';c.fillText('营业中',64,86,105)
    }else if(i===6){
      fill(0,0,128,128,'#d8d7cd')
      fill(12,14,104,16,'#33737a')
      for(let j=0;j<7;j++)fill(12,42+j*10,j%3===0?43:81,4,'#67737a')
      fill(93,91,22,15,'#8e5137')
    }
    if(i!==5&&i!==7){
      const gradient=c.createLinearGradient(0,0,0,128)
      gradient.addColorStop(0,'#19171461');gradient.addColorStop(.15,'#33272100')
      gradient.addColorStop(.89,'#33272100');gradient.addColorStop(1,'#30271955')
      fill(0,0,128,128,gradient)
    }
    c.restore()
  }
}

function material(space,ultra){
  const mat=vc(),night=space.paneLight??={value:0}
  mat.map=canvasMap(512,256,finishes)
  mat.onBeforeCompile=shader=>{
    shader.uniforms.fasciaNight=night
    shader.fragmentShader='uniform float fasciaNight;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        if(vMapUv.y<.5 && vMapUv.x>.75) outgoingLight+=diffuseColor.rgb*fasciaNight*1.8;
        #include <opaque_fragment>
      `)
  }
  return distanceFade(mat,ultra?70:52,ultra?105:82)
}

// Local coordinates are measured right, up and out from the bearing wall.
// Thin sections omit the face buried against it. Recesses use their own
// shadow values, even when dynamic shadows are switched off.
function wall(batch,p,s,face,z){
  const point=(x,h,u)=>vertex(p,face-s*u,h,z-s*x)
  const quad=(a,b,c,d,color,tile=0)=>{
    const u=tile%4/4,v=tile<4?.5:0
    batch.quad(a,b,c,d,color,u+.007,v+.014,u+.243,v+.486)
  }
  const plate=(x,y,u,w,h,c,tile=0)=>{
    const l=x-w*.5,r=x+w*.5
    quad(point(l,y,u),point(r,y,u),point(r,y+h,u),point(l,y+h,u),c,tile)
  }
  const block=(x,y,u,w,h,depth,c,tile=0)=>{
    const l=x-w*.5,r=x+w*.5,back=u-depth
    const a=point(l,y,u),b=point(r,y,u),e=point(r,y+h,u),f=point(l,y+h,u)
    const A=point(l,y,back),B=point(r,y,back),E=point(r,y+h,back),F=point(l,y+h,back)
    quad(a,b,e,f,c,tile)
    quad(A,a,f,F,c);quad(b,B,E,e,c)
    quad(f,e,E,F,c);quad(A,B,b,a,c)
  }
  return {point,quad,plate,block}
}

function condenser(w,x,y,palette){
  const {block,plate,point,quad}=w
  const {pale,steel,shadow,white}=palette
  // Open steel rack with sloping braces underneath a louvred casing.
  for(const k of [-1,1]){
    const a=x+.33*k
    block(a,y-.064,.52,.059,.064,.52,steel)
    const v=(u,h)=>point(a,h+y,u)
    quad(v(.014,-.34),v(.47,-.06),v(.375,-.06),v(.014,-.277),steel)
    plate(a,y-.38,.023,.08,.43,shadow)
  }
  block(x,y,.479,1.01,.66,.417,pale)
  plate(x-.157,y+.018,.489,.624,.624,white,4)
  plate(x+.326,y+.062,.491,.224,.48,white,6)
  block(x,y+.653,.502,1.065,.045,.45,pale)
  for(const k of [-1,1]){
    const v=(u,h)=>point(x+k*.516,y+h,u)
    quad(v(.123,.083),v(.421,.083),v(.421,.58),v(.123,.58),white,3)
  }
}

function entrance(w,width,glass,low,high,palette,ultra,seed){
  const {block,plate,point,quad}=w
  const {steel,warm,shadow,white,bronze}=palette
  const metal=seed%3===0?bronze:steel
  const span=width/6
  // The storefront atlas has six panes, with the doors in the centre.
  // The nosing, projecting jambs and underside of the pelmet read in both
  // driving directions. Keep free of existing door handles and the step.
  for(const k of [-2,-1,1,2]){
    const x=k*span
    block(x,low,glass+.102,.068,high-low,.104,metal)
    if(ultra)plate(x-.009,low,glass+.114,.014,high-low,white)
  }
  for(const k of [-1,1]){
    const a=k*span*2
    block(a,low,glass+.11,span*1.97,.105,.12,steel)
    block(a,high-.22,glass+.162,span*1.98,.055,.17,shadow)
    plate(a,high-.219,glass+.174,span*1.3,.037,warm,7)
  }
  block(0,high-.09,glass+.19,width,.114,.2,metal)
  if(ultra?seed%4!==1:seed%2===0){
    const x=span*(seed%3===1?-.57:.57),y=low+.93+(seed%3)*.071
    block(x,y,glass+.06,.38,.2,.05,shadow)
    plate(x,y+.012,glass+.067,.354,.178,white,5)
    for(const k of [-1,1]){
      const v=(a,h)=>point(x+k*a,y+h,glass+.056)
      quad(v(.144,.2),v(.155,.2),v(.007,.43),v(-.007,.43),bronze)
    }
  }
}

function porch(w,d,id,s,colors,ultra,store,timber){
  const {block,plate,point,quad}=w
  const {timber:oak,bronze,shadow,white,stone,pale,steel,warm}=colors
  if(store){
    entrance(w,6,.34,.26,2.34,colors,ultra,id)
    // Slatted produce crates below the shop windows. Both outer corners
    // and the aisle at the front door are kept free for customers.
    for(const k of [-1,1]){
      const x=k*2.3
      for(const h of [.08,.245,.407])block(x,h,1.412,1.42,.136,.073,oak,1)
      for(const a of [-.61,.61])block(x+a,.048,1.45,.088,.51,.07,bronze)
      if(ultra){
        for(let i=0;i<6;i++){
          const u=x+(i-2.5)*.205,t=.64+.018*((i+id)%3)
          const c=col([0xce7639,0xccae45,0x8b9c54,0xa34528][(id+(k>0?2:0)+(i>>2))%4])
          const side=(j,h,r)=>point(u+r*Math.cos(j*1.257),t+h,1.17+r*Math.sin(j*1.257))
          for(let j=0;j<5;j++)
            quad(side(j,-.043,.11),side(j+1,-.043,.11),side(j+1,.065,.057),side(j,.065,.057),c)
          quad(side(0,.065,.057),side(1,.065,.057),side(2,.065,.057),side(3,.065,.057),c)
          quad(side(3,.065,.057),side(4,.065,.057),side(0,.065,.057),side(0,.065,.057),c)
        }
      }
    }
    return
  }
  // Model the timber stiles, recessed kick panels, lock plates and stone
  // nosing around the existing double doors without covering their glass.
  block(0,.144,.902,2.29,.072,.136,stone,2)
  block(0,.22,.183,.066,2.11,.061,oak,1)
  for(const k of [-1,1]){
    const x=k*.48
    block(k*.872,.215,.177,.07,2.11,.052,oak,1)
    block(x,1.086,.177,.772,.082,.051,oak,1)
    for(const h of [.31,.956])block(x,h,.154,.63,.041,.038,oak,1)
    for(const a of [-.293,.293])plate(x+a,.353,.155,.045,.61,bronze,1)
    plate(k*.155,1.017,.141,.143,.203,bronze)
    // Brackets taper into the lintel on both sides of the door.
    for(const a of [-.042,.042]){
      const v=(u,y)=>point(k*1.04+a,y,u)
      quad(v(.084,2.24),v(.61,2.592),v(.44,2.592),v(.084,2.379),oak,1)
    }
    block(k*1.04,2.534,.707,.115,.063,.67,oak,1)
  }
  plate(0,2.425,.331,.358,.126,warm,7)
  const frame=timber?oak:id%3===1?steel:pale
  for(const k of [-1,1]){
    const x=k*d*.32
    // A narrow head and projecting sill leave the textured blinds intact.
    block(x,.937,.325,2.165,.077,.183,stone,2)
    block(x,1.032,.121,.056,1.308,.06,frame)
    block(x,2.008,.132,1.866,.053,.076,frame)
    if(!ultra)continue
    const lip=(a,h,u)=>point(x+a,h,u)
    for(const a of [-.908,.908])
      block(x+a,1.036,.139,.052,1.311,.092,frame)
    if((id+k)%4===0&&!timber){
      // Slightly open upper casement. Its glazed area remains in the
      // original night-light pass, behind the projected frame.
      block(x,2.026,.305,1.78,.052,.049,frame)
      for(const a of [-.86,0,.86])
        quad(lip(a-.025,2.061,.299),lip(a+.025,2.061,.299),
          lip(a+.025,2.339,.103),lip(a-.025,2.339,.103),frame)
    }
  }
  const sign=(id%2?1:-1)*s
  plate(-sign*1.29,1.28,.183,.196,.31,white,6)
  block(-sign*1.29,1.307,.204,.167,.041,.025,shadow)
}

function eaves(w,h,d,colors,ultra,flat,hip,stepped){
  const {point,quad,block}=w
  const {slate,pale,stone}=colors
  const half=d*.5+(flat?.24:hip?.54:stepped?0:.45)
  const edge=flat?.255:.583,y=h+(flat?.142:hip?-.051:-.151)
  // Folded gutter follows the actual overhang, including hipped roofs.
  const lip=(k,depth,dy)=>point(k*half,y+dy,edge+depth)
  const folds=[[0,0],[.047,-.106],[.149,-.106],[.195,0],[.23,.022]]
  for(let i=1;i<folds.length;i++){
    const a=folds[i-1],b=folds[i]
    quad(lip(-1,...a),lip(1,...a),lip(1,...b),lip(-1,...b),i===4?pale:slate)
  }
  for(const k of [-1,1]){
    const x=k*(d*.5-.25)
    block(x,y-.177,edge+.146,.133,.085,edge+.07,slate)
    block(x,y-.108,edge+.136,.122,.086,.086,slate)
    if(!ultra)continue
    for(let t=.58;t<y-.39;t+=1.46)
      block(x,t,.158,.138,.057,.143,stone)
  }
  if(ultra&&!flat){
    // Rounded ceramic tile noses disappear with the close layer.
    const count=Math.floor(half*2/.31)
    for(let j=0;j<count;j++){
      const x=half*((j+.5)*2/count-1)
      const p=(a,z)=>point(x+a,y+(a===0?.123:.063)+(edge-z)*.435,z)
      quad(p(-.084,edge-.36),p(0,edge-.36),p(0,edge+.026),p(-.084,edge+.026),slate)
      quad(p(0,edge-.36),p(.084,edge-.36),p(.084,edge+.026),p(0,edge+.026),pale)
    }
  }
}

// Only PC Fine and Ultra construct this layer. Adjacent properties share
// geometry by chainage and the existing world culler rejects hidden blocks.
export function facadeDetails(scene,space){
  if(space.mobile||!(space.models>=2))return null
  const ultra=space.models>=3,parts=new Map()
  const colors={steel:col(0x48555a),shadow:col(0x2a3539),white:col(0xffffff),
    pale:col(0xd8d7ca),bronze:col(0x987351),warm:col(0xffd496),
    timber:col(0x92634a),slate:col(0x5b6469),stone:col(0xc1b9a8)}
  const get=(m,p,s,x,z=0)=>{
    const key=Math.floor(m/100)
    let part=parts.get(key)
    if(!part)parts.set(key,part=new Batch())
    return wall(part,p,s,x,z)
  }
  return {
    house(m,p,s,face,d,h,id,shop,timber,flat,hip,gable,stepped){
      const w=get(m,p,s,face)
      porch(w,d,id,s,colors,ultra,shop,timber)
      if(!gable)eaves(w,h,d,colors,ultra,flat,hip,stepped)
    },
    shop(m,p,s,face,z,width,glass,low,high,seed){
      entrance(get(m,p,s,face,z),width,glass,low,high,colors,ultra,seed)
    },
    mapped(p,w,d,levels,seed,road){
      // Surveyed North Ring footprints have no station or side. Resolve the
      // nearest elevation once, leaving the other three walls unchanged.
      let best=(ultra?91:67)**2,index=-1
      for(let i=0;i<road.length;i+=9){
        const x=p.x-road[i].x,z=p.z-road[i].z
        const r=x*x+z*z
        if(r<best){index=i;best=r}
      }
      if(index<0)return
      const dx=p.x-road[index].x,dz=p.z-road[index].z
      const x=dx*p.c+dz*p.s,z=dx*p.s-dz*p.c
      const side=Math.abs(x)>Math.abs(z),s=Math.sign(side?x:z)
      if(!s)return
      const pose=side?p:{...p,c:p.s,s:-p.c},span=side?d:w
      this.apartments(index*2,pose,s,-s*(side?w:d)*.5,0,span,Math.round(span/3),0,3.15,levels,seed)
    },
    apartments(m,p,s,face,z,d,columns,bottom,pitch,levels,seed,office=false){
      if(columns<3||levels<2||pitch<=0)return
      const w=get(m,p,s,face,z),span=d/columns
      // Use the original bay grid on the open side, clear of central
      // projecting loggias, corner posts and the street-level canopy.
      const far=Math.min(ultra?5:3,levels)
      for(let j=1;j<far;j++){
        const y=bottom+pitch*j
        const sign=(seed%2===0?-1:1)*s
        const x=sign*(d*.5-span*.5)
        if(office){
          for(let i=0;i<3;i++){
            const t=y+pitch*(.77+i*.08)
            w.block(x,t,.445,span*.83,.059,.47,colors.pale)
          }
        }else{
          // Mount the condenser on the pier between the bays, below the
          // transom. A deep shop canopy already covers the first floor.
          if((seed+j)%3!==0&&y>=5.9&&columns>=4)
            condenser(w,x-sign*span*.5,y+(bottom===0?.43:.83),colors)
          w.block(x,y+pitch*.854,.315,span*.87,.132,.333,colors.stone,2)
        }
      }
    },
    flush(){
      if(!parts.size)return
      const mat=space.facadeFinish??=material(space,ultra)
      for(const part of parts.values()){
        const mesh=part.draw(scene,mat)
        if(mesh)mesh.name='Facade details'
      }
      parts.clear()
    }
  }
}
