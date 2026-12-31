import * as T from 'three'
import {col,cube,vertex} from './geometry.js'
import {canvasMap} from './car.js'
import {distanceFade} from './transition.js'
import {surroundingGLSL} from './reflections.js'
import {shadeWall,roofCore,planter} from './buildingDetails.js'
import {shopBadge} from './frontages.js'

// One 3 x 3 sheet for the entire avenue. A cell is an eight-bay, eight-floor
// elevation, including baked reveals, railings, drapes and condenser units.
const random=i=>Math.abs(Math.sin(i*746.88+.245)*3758)%1
const slate=col(0x43505a),clay=col(0x985c43),ochre=col(0xb38056),pearl=col(0xe9e6d8)
const glass=col(0x476680),jade=col(0x366668),stone=col(0xb6b0a7),ice=col(0xe3e6eb)
const trim=[clay,slate,glass,stone,ochre,slate,pearl,clay,stone]
const whites=[0xfffef8,0xf3ebe0,0xf4f5f7,0xfaf2ed,0xf1e6db].map(col)
const tiles=[0x833e30,0xb45938,0x85483c,0x535d67,0x3e4853].map(col)
const baySize=[3.7,3.3,4.5,3.1,3.9,3.4,3.6,3.4,3.1]
// The 2 m spline intervals line up with five courses of running-bond
// pavers. Texture the curb-to-lot section once, including the tactile rib.
export function footway(){
  const map=canvasMap(256,768,c=>{
    const fill=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
    const v=u=>Math.round((5.9-u)/5.67*768)
    fill(0,0,256,768,'#a9a8a3')
    for(let row=0;row<16;row++)for(let j=-1;j<5;j++){
      const x=(j+.5*(row%2))*51.2,y=row*48
      const b=238+Math.floor(random(row*19+j)*15)
      fill(x+1,y+1,50,47,'rgb('+b+','+b+','+(b-3)+')')
      fill(x+1,y+1,49,1,'#ffffff')
    }
    for(const u of [.36,4.81])fill(0,v(u),256,9,'#929394')
    fill(0,v(3.61),256,v(3.26)-v(3.61),'#f5c05b')
    for(let j=0;j<5;j++)for(let k=0;k<4;k++){
      const y=v(3.61)+5+k*10
      fill(j*51+3,y+2,44,4,'#ad8042')
      fill(j*51+3,y,44,3,'#ffe7a9')
    }
  })
  return distanceFade(new T.MeshLambertMaterial({map,side:T.DoubleSide,vertexColors:true}),640,830)
}

// A view-dependent approximation for the sky and distant city reflected
// in the glazing. Use the existing pane mask and lighting from the same
// draw, so reflected highlights follow daylight, fog and changes of view.
function reflection(shader,environment){
  if(environment){
    Object.assign(shader.uniforms,environment)
    shader.fragmentShader=surroundingGLSL+shader.fragmentShader
  }
  return [
    'if(pane>0.){',
    'vec3 ray=normalize(positionWS-cameraPosition);',
    'vec3 reflected=reflect(ray,inverseTransformDirection(normal,viewMatrix));',
    'float profile=sin(dot(reflected.xz,vec2(26.,42.)))+.42*sin(dot(reflected.xz,vec2(-57.,135.)));',
    'float horizon=smoothstep(-.07,.14,reflected.y+.054*profile);',
    'float fresnel=1.-abs(dot(ray,inverseTransformDirection(normal,viewMatrix)));',
    'vec3 haze=mix(vec3(.082,.118,.104),vec3(.36,.51,.67),horizon);',
    'float light=min(1.,.09+outgoingLight.g*4.8);',
    'outgoingLight=mix(outgoingLight,light*haze,pane*(.16+.42*fresnel*fresnel)*(1.-dusk));',
    environment?`if(pane>.01){
      float close=1.-smoothstep(27.,85.,length(positionWS-cameraPosition));
      outgoingLight=surround(outgoingLight,positionWS,reflected,pane*close*(.21+.38*fresnel*fresnel));
    }`:'',
    '}'
  ].join('\n')
}
export function facades(night,lite,environment,mobile=false){
  const size=lite?864:mobile?1152:1728
  const tex=canvasMap(size,size*25/24,c=>{
    c.scale(size/1152,size/1152)
    const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
    // The extra row in this same sheet runs from gutter to ridge. Map a
    // variable number of tile columns to match each actual pitched roof.
    box(0,0,1152,48,'#dad6d0')
    for(let i=0;i<192;i++){
      const x=i*6
      const rib=c.createLinearGradient(x,0,x+6,0)
      rib.addColorStop(0,'#fffefa');rib.addColorStop(.25,'#e7e4dd')
      rib.addColorStop(.75,'#aaa7a5');rib.addColorStop(1,'#f9f7f4')
      box(x,0,6,48,rib)
      for(let k=1;k<13;k++){
        const q=random(i*61+k*93)
        box(x,k*3.65,6,.8,'#452d2248')
        if(q<.3)box(x,k*3.65,6,3.5,'#39271322')
      }
    }
    c.translate(0,48)
    const walls=['#ebe7df','#e8e7df','#788d9b','#eee9e0','#ddd2bc','#525c69','#e4e8e9','#dbc1a9','#ededec']
    for(let t=0;t<9;t++)for(let j=0;j<8;j++)for(let i=0;i<8;i++){
      const x=(t%3*8+i)*48,y=(Math.floor(t/3)*8+j)*48
      const q=random(i+j*17+t*655),room=random(179*i+j*361+t*207)
      const curtain=t===2,metal=t===5,old=t===3||t===8
      const open=t===1&&i%3===1||t===6&&i%4!==0||t===7&&i%4===0
      const w=curtain?48:open?46:[38,29,48,25,32,37,33,30,26][t]
      const h=curtain?41:open?37:[27,28,41,24,34,39,31,31,27][t]
      const left=x+24-w*.5,top=y+(curtain?2:metal?4:old?9:6)
      box(x,y,48,48,walls[t])
      if(!curtain){
        // Cool contact shadow under the floor above, rain streaks and
        // narrow mortar joints in the brick and tiled residential blocks.
        const shadow=c.createLinearGradient(0,y,0,y+12)
        shadow.addColorStop(0,'#33271856');shadow.addColorStop(1,'#62514000')
        box(x,y,48,12,shadow)
        if(old||t===7){
          for(let k=0;k<13;k++)box(x,y+4*k,48,.55,'#7d725238')
          for(let k=0;k<6;k++)box(x+8*k,y,.58,48,'#55412822')
        }else box(x+47,y,1,48,'#5d564634')
        for(let k=0;k<3;k++)box(left+k*w*.34,top+h,1+room*2,1+q*4,'#5a4c3a29')
      }
      if(t===0||t===7||t===4){
        const accent=t===0?'#9e5d46':t===7?'#a56d50':'#9c896b'
        box(x,y+40,48,8,accent)
        if(i%4===0)box(x,y,5,48,accent)
        box(x,y,48,2,'#00000027')
      }
      if(t===8&&i%4===0)box(x,y,7,48,'#596573')
      if(t===1||t===6)box(x,y+42,48,6,t===6?'#5c707a':'#938777')
      if(!curtain&&!metal&&q<.42){
        // Sheltered edges stay pale, exposed joints gather rain streaks.
        const stains=c.createLinearGradient(0,y+40,0,y+48)
        stains.addColorStop(0,'#48362b46');stains.addColorStop(1,'#48362b00')
        for(let j=0;j<4;j++)box(left+room*2+j*1.72,y+40,1.45,8,stains)
      }
      if(!curtain){
        box(left-2,top-2,w+4,h+5,'#00000046')
        box(left-1,top-1,w+2,h+2,metal?'#bbb7b2':'#435358')
        box(left-2,top+h+1,w+4,1.6,'#fffdf0')
        box(left-1,top+h+3,w+4,1.4,'#00000026')
      }
      const pane=c.createLinearGradient(0,top,0,top+h)
      pane.addColorStop(0,curtain?'#416278':'#253b4b')
      pane.addColorStop(.21,['#507488','#819dac','#466172','#97a9ac'][Math.floor(room*4)])
      pane.addColorStop(1,curtain?'#365265':'#223549')
      box(left,top,w,h,pane)
      // Lower sash catches a darker silhouette. Daylit rooms alternate
      // with louvres, shaded interiors, open sashes and pulled drapes.
      const split=top+h*(.38+.19*room)
      box(left,split,w,top+h-split,'#171c2564')
      if(room<.25)for(let j=0;j<4+q*6;j++)box(left+.6,top+2+j*1.66,w-1.2,1.05,'#d7cbbb9e')
      else if(room>.81&&!curtain){
        const sx=left+(q>.5?0:w*.5)
        box(sx,top+1,w*.5-1,h*.66,'#151718b6')
        box(sx+1,top+2,2,h*.61,'#ccc8be90')
      }
      if(q>.62&&!curtain){
        box(left+1,top+2,w*(.14+q*.26),h-2,'#f4dcc892')
        for(let k=2;k<w*.36;k+=3)box(left+k,top+2,1.2,h-2,'#6d4c356c')
        box(left+w-4,top+1,3,h-2,'#ddddca70')
      }
      if(q<.35)box(left,top,w,3+q*26,'#c4c4bda0')
      const frame=metal||t===1?'#b6b8b4':'#253742'
      const panes=w>34?3:2
      for(let j=1;j<panes;j++)box(left+j*w/panes-1,top,1.6,h,frame)
      box(left,top+h*.7,w,1.5,frame)
      box(left,top,w,2,'#191e239e')
      box(left,top,1.3,h,'#181e258c')
      box(left+1,top+1,w-2,.55,'#eeeddf66')
      if(curtain){
        box(x,y,2,48,'#d3d9d6');box(x,y+43,48,4,'#264250')
      }else if(open){
        box(x,y+30,48,13,'#3a566be8');box(x,y+30,48,2,'#bebfbd')
        for(let v=4;v<48;v+=9)box(x+v,y+32,1.4,10,'#223441')
        box(x,y+41,48,4,'#f4f4ec');box(x,y+45,48,3,'#00000052')
        if(q>.52){
          box(x+4,y+27,15,5,'#965c44')
          for(let j=0;j<6;j++)box(x+3+j*2.45,y+22+Math.sin(j*2+room)*2,3,6,j%2?'#677c4a':'#84975a')
        }else if(room>.58){
          // A clothes rail on a few sheltered balconies.
          box(x+5,y+15,36,1,'#ced2cb')
          for(let j=0;j<3;j++){
            const shade=['#ded3bc','#8b493a','#859b9b','#b7a5a2','#57636f'][(j+i+t)%5]
            box(x+8+j*11,y+16,8,8+j*2,shade)
            box(x+8+j*11,y+16,1.6,8+j*2,'#0000003c')
          }
        }
      }else if(old&&q>.48){
        box(x+29,y+32,15,10,'#7e7971');box(x+29,y+31,14,9,'#dadad3')
        box(x+31,y+32,7,7,'#707876');box(x+40,y+33,2,5,'#afaba1')
      }
    }
  })
  const mat=new T.MeshLambertMaterial({map:tex,vertexColors:true,side:T.DoubleSide})
  mat.customProgramCacheKey=()=> 'avenue-walls-'+!!environment
  mat.onBeforeCompile=s=>{
    s.uniforms.dusk=night
    const glazing=lite?'':reflection(s,environment)
    s.vertexShader='varying vec3 blockPosition;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nblockPosition=position;')
    s.fragmentShader='varying vec3 blockPosition;uniform float dusk;\n'+s.fragmentShader
      .replace('#include <map_fragment>','vec3 texel=texture2D(map,vMapUv).rgb; diffuseColor.rgb*=texel;')
      .replace('#include <opaque_fragment>',[
        'float pane=(1.-step(.96,vMapUv.y))*smoothstep(.035,.09,texel.b-texel.r);',
        lite?'':'vec3 positionWS=blockPosition;\n'+glazing,
        'vec3 cell=floor(blockPosition*.009)+vec3(floor(vMapUv*vec2(24.,25.)),0.);',
        'vec3 q=fract(cell*vec3(.1031,.103,.0973));',
        'q+=dot(q,q.yzx+33.33);',
        'float occupied=fract((q.x+q.y)*q.z);',
        'vec3 warmth=mix(vec3(1.08,.63,.24),vec3(.53,.72,.86),step(.84,occupied));',
        'outgoingLight+=dusk*warmth*pane*step(.55,occupied)*(.45+texel.g);',
        '#include <opaque_fragment>'
      ].join('\n'))
  }
  return distanceFade(mat,lite?372:675,lite?523:910)
}

const labels=['丹江书店','商州茶社','秦岭山货','山城饭店','清风客栈','云岭面馆','溪岸咖啡','便利超市',
  '商洛职业技术学院','体育中心','商洛公交','花艺生活','山里人家','西点工坊','家常小炒','橙子果铺',
  '山野骑行','早餐铺','秦岭药房','商州印象','城南文具','小满茶饮','丹江照相馆','手作面包']
const paints=['#144554','#754e3c','#395b48','#993c2e','#2f455e','#af5033','#476667','#31716c']
export function shops(night,lite,environment,mobile=false){
  // Leave the lower quarter of the sign texture for four shop interiors.
  const compact=lite||mobile,scale=compact?.75:1
  const map=canvasMap(768*scale,2048*scale,c=>{
    c.scale(scale,scale)
    const box=(x,y,w,h,fill)=>{c.fillStyle=fill;c.fillRect(x,y,w,h)}
    for(let i=0;i<labels.length;i++){
      const y=i*64,brand=paints[(i*5+Math.floor(i/8))%8]
      const light=(i%5===0&&i!==10)||i===13||i===18||i===23
      box(0,y,768,64,light?'#d6ceba':brand)
      const bevel=c.createLinearGradient(0,y,0,y+64)
      bevel.addColorStop(0,'#000c');bevel.addColorStop(.17,'#ffe0aa18')
      bevel.addColorStop(.84,'#090a1008');bevel.addColorStop(1,'#211811bb')
      box(0,y,768,64,bevel)
      const ink=light?brand:'#ffedcc'
      if(i%3===0||i===8){
        box(3,y+6,762,1.4,'#fbdda68a')
        for(const x of [4,763])box(x,y+7,1.5,52,'#fbdda692')
        box(0,y+60,768,3,'#d4a56c')
      }else{
        box(0,y+58,768,5,light?brand:'#d4a56c')
        if(i%3===1){
          for(const k of [0,1])box(16+k*725,y+1,10,57,light?brand:'#e8d5b8')
        }
      }
      c.textAlign='center';c.font=(i%4?'bold 45px Microsoft YaHei, sans-serif':'bold 45px STSong, serif')
      const title=labels[i].split('').join('  ')
      c.fillStyle='#160f0d8c';c.fillText(title,386,y+49,642)
      c.fillStyle=ink;c.fillText(title,384,y+47,642)
      if(labels[i].length<=5){
        shopBadge(c,labels[i],122,y+31,ink)
        if(i%3===0)shopBadge(c,labels[i],646,y+31,ink)
        else if(i%3===1)for(let j=0;j<5;j++)box(607+j*17,y+19,7,24,ink)
        else box(587,y+30,105,3,ink)
      }
    }
    for(let i=0;i<4;i++){
      const y=1536+128*i
      box(0,y,768,128,['#373832','#363432','#343c45','#433f34'][i])
      for(let j=0;j<7;j++){
        const u=16+j*108
        if(i===0||i===3){
          // Pendant lighting and shadowed seats in cafes and noodle shops.
          box(u,y+18,88,64,i?'#604332':'#63412b')
          for(let k=0;k<7;k++)box(u+5+k*12,y+19,2,51,'#2b201b59')
          box(u+41,y+10,2,23,'#241c14')
          box(u+29,y+30,26,6,'#bb7640')
          box(u+24,y+36,36,4,'#ffcd7d')
          box(u+29,y+40,26,3,'#fff3c1')
          box(u+12,y+69,64,6,'#db9861')
          for(const x of [8,67])box(u+x,y+58,12,37,'#2a1d14')
          for(const x of [23,49])box(u+x,y+63,12,6,'#f5e1bd')
          continue
        }
        box(u,y+19,88,69,'#785a40')
        for(let k=0;k<3;k++){
          box(u,y+38+k*20,88,4,'#ae8a64')
          for(let v=0;v<8;v++){
            const q=random(i*300+j*36+k*9+v)
            box(u+v*10+5,y+38+k*20-q*13,7,12*q,['#ddd7c2','#ad6649','#688175','#bb9959'][Math.floor(q*4)])
          }
        }
        box(u+4,y+12,70,4,'#ffe2aa')
      }
      box(0,y+82,768,35,'#6f563f')
      box(0,y+80,768,5,'#e3b67b')
      const film=c.createLinearGradient(0,y,45,y+128)
      film.addColorStop(0,'#1e364be4');film.addColorStop(.37,'#b5dfec56')
      film.addColorStop(.385,'#4966774a');film.addColorStop(1,'#182934ab')
      box(0,y+1,768,126,film)
      for(let x=0;x<768;x+=96){
        box(x,y+14,96,18,'#d6e4e62a')
        box(x,y,5,128,'#262f36')
        box(x+5,y,2,128,'#98a2a2')
      }
      box(290,y+17,188,111,'#172a368f')
      box(290,y+16,188,5,'#202f38')
      for(const x of [369,399])box(x,y+53,4,29,'#e8dcc1')
      for(const x of [0,35,114,525,670])box(x,y+94,45,28,'#45594b')
    }
  })
  const mat=new T.MeshLambertMaterial({map,side:T.DoubleSide})
  mat.customProgramCacheKey=()=> 'avenue-shops-'+!!environment
  mat.onBeforeCompile=s=>{
    s.uniforms.dusk=night
    const glazing=lite?'':reflection(s,environment)
    s.vertexShader='varying vec3 positionWS;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npositionWS=position;')
    s.fragmentShader='varying vec3 positionWS; uniform float dusk;\n'+s.fragmentShader.replace('#include <opaque_fragment>',[
      lite?'':'float pane=1.-step(.25,vMapUv.y);\n'+glazing,
      'outgoingLight+=diffuseColor.rgb*dusk*(vMapUv.y<.25?2.25:1.37);',
      '#include <opaque_fragment>'
    ].join('\n'))
  }
  return distanceFade(mat,lite?178:330,lite?300:485)
}
export function banner(batch,p,s,u,y,d,length,h,i){
  const v=(k,t)=>vertex(p,u,y+t,d-k*s*length*.5)
  const a=i<24?i:24+(i-24)*2,b=a+(i<24?1:2)
  batch.quad(v(-1,0),v(1,0),v(1,h),v(-1,h),pearl,.004,1-b/32+.001,.996,1-a/32-.001)
}

// Geometry stays in the existing terrain tile batches. Most of the visible
// variation is a different distribution of the same wall and cornice quads.
export function building(g,p,{m,u,w,d,n,seed,type,season,lite,depth,angle},details){
  const s=Math.sign(u),front=-s*w*.5,H=n*3.12+1.1
  const tower=n>10,old=type==='old',campus=type==='college',estate=type==='estate'
  const near=Math.abs(u)<82,close=near&&!lite
  const style=tower?[1,2,4,5,6,7,1,4,6][seed%9]:
    old?[3,8,3,7,8][seed%5]:campus?[0,1,2,0,4][seed%5]:[1,6,7,8][seed%4]
  const office=style===2||style===5
  const tint=whites[(seed>>3)%whites.length],accent=trim[style],cap=season===3?ice:stone
  const retail=(!campus&&Math.abs(angle)<.32&&Math.abs(u)<(s>0?45:64)&&near)||campus&&m===237
  const base=(x,y,z,W,h,D,c)=>cube(g.base,p,x,y,W,h,D,c,z)
  const add=(x,y,z,W,h,D,c)=>cube(g.detail,p,x,y,W,h,D,c,z)
  const panel=(face,span,y,h,rows,t,color)=>{
    const columns=Math.ceil(span/baySize[t])
    const u=t%3/3,v=(2-Math.floor(t/3))*8/25
    for(let i=0;i<columns;i+=8)for(let j=0;j<rows;j+=8){
      const bays=Math.min(8,columns-i),floors=Math.min(8,rows-j)
      // Vary the occupied bays by whole cells. Mirror across adjacent
      // columns rather than repeating identical blinds in every wing.
      const key=(seed+i*17+j*31+Math.round(span*13))>>>0
      const u0=u+((key>>3)%(9-bays))/24,v0=v+((key>>6)%(9-floors))/25
      const first=u0+.001,last=u0+bays/24-.001,mirror=((key>>4)^(i>>3)^(j>>3))&1
      const a=span*(i/columns-.5),b=span*((i+bays)/columns-.5)
      const l=y+j*h/rows,r=y+(j+floors)*h/rows
      g.housing.quad(face(a,l),face(b,l),face(b,r),face(a,r),color,
        mirror?last:first,v0+.001,mirror?first:last,v0+floors/25-.001)
      const sun=h=>1-.34*Math.max(0,1-h/19)
      shadeWall(g.housing,sun(l),sun(r))
    }
  }
  function wing(x,z,width,length,bottom,top,floors,t){
    for(const k of [-1,1]){
      panel((a,h)=>vertex(p,x+k*width*.5,h,z+k*a),length,bottom,top-bottom,floors,t,tint)
      const endStyle=!office&&t===style&&seed%2===0?(tower?4:old?8:1):t
      panel((a,h)=>vertex(p,x-k*a,h,z+k*length*.5),width,bottom,top-bottom,floors,endStyle,tint)
    }
    base(x,top,z,width+.39,.33,length+.39,cap)
  }
  base(0,-depth,0,w+.28,depth+.4,d+.28,slate)
  // Recess residential towers above a low street-facing podium. The height
  // transition happens at a floor boundary, preserving the window spacing.
  const skirt=tower&&near?2:0,join=skirt?7.34:.35
  if(skirt){
    wing(0,0,w,d,.35,join,skirt,office?5:2)
    base(0,join-.41,0,w+.9,.4,d+.9,accent)
  }
  const inset=skirt?(seed%2?1.9:1):0
  const W=w-inset*1.4,D=d-inset*1.65
  const X=s*inset*.25,Z=(seed%2?1:-1)*inset*.49
  const lip=X-s*W/2
  const stagger=tower&&(seed>>4)%3
  const cut=stagger===1?3:stagger===2?5:0
  const eaves=H-cut*3.12
  wing(X,Z,W,D,join,eaves,n-skirt-cut,style)
  if(details&&near&&!campus&&Math.abs(u)-w*.5<43){
    const rows=n-skirt-cut
    details.apartments(m,p,s,lip,Z,D,Math.ceil(D/baySize[style]),join,(eaves-join)/rows,rows,seed,office)
  }
  const setback=cut?(stagger===1?.86:.67):1
  const roofWidth=cut?W*(office?.9:.83):W
  const roofZ=Z+(D-D*setback)*(seed%2?.44:-.44)
  if(cut){
    wing(X,roofZ,roofWidth,D*setback,eaves+.29,H,cut,office?2:style)
    base(X,H-.48,roofZ,roofWidth+.56,.49,D*setback+.56,accent)
  }
  if(tower){
    roofCore(g.base,p,X,H+.33,roofZ,roofWidth,D*setback,seed,office?slate:pearl,accent,lite||!near,true)
    if(!cut)base(X,H-.76,Z,W+.67,.77,D+.74,accent)
    if(!near){
      // The far bank is seen across the river. A projecting end stair or
      // double loggia breaks up the otherwise rectangular silhouettes.
      const half=seed%2?1:2,wide=Math.min(D*.23,7.4)
      for(let i=0;i<half;i++){
        const z=Z+(half===1?(seed%3-1)*.21:(i-.5)*.53)*D
        base(lip-s*.62,join,z,1.4,eaves-join,wide,accent)
        panel((a,h)=>vertex(p,lip-s*1.37,h,z-s*a),wide*.79,join+.23,eaves-join-.52,n-cut,office?2:6,tint)
      }
    }
    if(near){
      // Vertical sunshades and projecting loggias break up wide elevations.
      const hh=eaves-join
      const band=office?pearl:accent
      for(const k of [-1,1]){
        const z=Z+k*(D*.5-.85)
        base(lip,join,z,.84,hh+.05,1.1,band)
        if(close){
          // Recess the end glazing into a full-height stair bay. The
          // projecting sides catch the low sun from either driving view.
          const width=Math.min(4.6,W*.26),depth=office?.36:.75
          const end=Z+k*D*.5
          base(X,join,end,width,hh+.06,depth*2,band)
          panel((a,h)=>vertex(p,X-k*a,h,end+k*(depth+.042)),width*.72,join+.26,hh-.33,n-skirt-cut,2,tint)
          for(const side of [-1,1])add(X+side*width*.44,join,end+k*depth,.22,hh,.46,pearl)
          if(!office){
            // Wrap balcony slabs from the street elevation around both
            // outside corners. Keep the rail inside the property line.
            const span=Math.min(4.9,W*.31),run=Math.min(5.6,D*.24)
            const v=(x,z,h)=>vertex(p,lip-s*x,h,end+k*z)
            const rim=[[.86,-run],[.86,.18],[.18,.86],[-span,.86]]
            const spacing=hh/(n-skirt-cut)
            for(let j=0;j<Math.min(10,n-skirt-cut);j++){
              if(stagger===1&&j%3===2)continue
              const h=join+.38+spacing*j
              for(let i=0;i<3;i++){
                const [x1,z1]=rim[i],[x2,z2]=rim[i+1]
                const edge=(a,b,c)=>g.detail.quad(v(x1,z1,h+a),v(x2,z2,h+a),v(x2,z2,h+b),v(x1,z1,h+b),c)
                const inner=(x,z)=>v(Math.min(x,0),Math.min(z,0),h)
                g.detail.quad(v(x1,z1,h),v(x2,z2,h),inner(x2,z2),inner(x1,z1),slate)
                edge(0,.19,pearl)
                edge(.19,.94,j%3?glass:jade)
                edge(.94,1.03,stone)
              }
            }
          }
        }
      }
      if(office){
        if(close)for(let j=-2;j<=2;j++)
          add(lip-s*.33,join,Z+j*D/6,.72,hh,.22,pearl)
      }else{
        const width=Math.min(7.7,D*.32),h=eaves-join
        const z=Z+(seed%2?.13:-.14)*D
        base(lip-s*.48,join,z,1.04,h,width+.33,accent)
        panel((a,b)=>vertex(p,lip-s*1.08,b,z-a*s),width,join+.3,h-.42,n-skirt-cut,6,tint)
        if(close){
          const dh=hh/(n-skirt-cut)
          for(let j=0;j<Math.min(9,n-skirt-cut);j++){
            const y=join+.31+j*dh
            const a=vertex(p,lip-s*1.49,y,z-width*.5),b=vertex(p,lip-s*1.49,y,z+width*.5)
            g.detail.quad(a,b,vertex(p,lip-s,y,z+width*.5),vertex(p,lip-s,y,z-width*.5),slate)
            g.detail.quad(a,b,vertex(p,lip-s*1.49,y+.22,z+width*.5),vertex(p,lip-s*1.49,y+.22,z-width*.5),pearl)
          }
        }
      }
      if(close&&seed%2)for(let j=4;j<n-cut-1;j+=5)
        base(X,j*3.12+1,Z,W+.83,.28,D+.84,pearl)
    }
  }else if(campus){
    base(front,H-.36,0,1.5,.52,d+.45,accent)
    if(near){
      const z=(seed%2?1:-1)*d*.33
      base(front,.25,z,3.8,H+1,6.1,accent)
      panel((a,h)=>vertex(p,front-s*1.94,h,z+a),4.8,.38,H+.39,n,2,tint)
      if(close)for(const k of [-1,1])base(front-s*2,.38,z+2.6*k,.67,H+.79,.44,pearl)
      if(!retail)base(front-s*1.7,3.51,z,4.3,.36,9.21,pearl)
      if(close){
        if(!retail)for(const k of [-1,1])add(front-s*3.26,0,z+k*4,.37,3.54,.37,stone)
        for(let i=1;i<n;i++)add(front-s*.27,.36+(H-.35)*i/n,0,.83,.23,d+.13,pearl)
      }
    }
  }else{
    const pitched=old?seed%4!==1:(seed>>4)%4!==1
    if(pitched){
      const paint=season===3?ice:tiles[old?3+seed%2:(seed>>3)%5]
      const v=(x,y,z)=>vertex(p,x,H+y,z)
      const ridge=old?1.36+.42*(seed%4):2.04+.35*(seed%4)
      const hip=seed%2?Math.min(3.1,d*.15):0
      for(const k of [-1,1]){
        const x=k*(w*.5+.52),z=d*.5+.46
        const slope=[v(x,.31,z),v(x,.31,-z),v(0,ridge,-z+hip),v(0,ridge,z-hip)]
        if(season===3)g.base.quad(...slope,paint)
        else g.housing.quad(...slope,paint,.002,.962,Math.min(.998,d/46),.998)
        const a=v(0,ridge,k*(z-hip))
        g.base.quad(v(x,.31,k*z),a,v(-x,.31,k*z),v(-x,.31,k*z),hip?paint:tint)
      }
      if(close)base(0,H+ridge-.14,0,.38,.26,d+1.18-hip*2,paint)
    }else{
      roofCore(g.base,p,0,H+.33,0,w,d,seed,stone,slate,lite||!near)
    }
    if(near){
      const z=d*(seed%2?.25:-.25),width=Math.min(5.9,d*.32)
      const bottom=retail?4.42:.39
      if(n>=3&&seed%3!==1){
        base(front-s*.51,bottom,z,1.06,H-bottom,width+.32,accent)
        panel((a,b)=>vertex(p,front-s*1.09,b,z+a),width,bottom+.06,H-bottom-.18,n-(retail?1:0),old?3:6,tint)
      }
      if(close){
        // Casement shades follow the same bay spacing as the end walls.
        // Limit these small projections to the lower, visible storeys.
        const spanStyle=seed%2===0?(old?8:1):style
        const columns=Math.ceil(w/baySize[spanStyle]),pitch=w/columns
        for(const k of [-1,1]){
          const end=k*d/2
          for(let j=0;j<Math.min(n,4);j++){
            const y=.35+(H-.35)*(j+.86)/n
            const depth=seed%2?.38:.57,v=(x,h,z)=>vertex(p,x,h,end+k*z)
            for(let i=0;i<columns;i++){
              const x=pitch*(i+.5)-w/2,a=x-pitch*.39,b=x+pitch*.39
              g.detail.quad(v(a,y,0),v(a,y-.09,depth),v(b,y-.09,depth),v(b,y,0),accent)
              g.detail.quad(v(a,y-.09,depth),v(b,y-.09,depth),v(b,y-.2,depth),v(a,y-.2,depth),pearl)
            }
          }
          if(old)add(front+s*.29,.33,end+k*.15,.14,H-.12,.15,stone)
        }
        if(estate||seed%2===0)for(let j=1;j<n;j++){
          const y=1.08+j*3.12
          add(front-s*.78,y,0,1.76,.19,d+.23,pearl)
          const rail=(t,h)=>vertex(p,front-s*1.676,y+h,z+t*width*.5)
          g.detail.fade(rail(-1,.18),rail(1,.18),rail(1,.92),rail(-1,.92),slate,seed%3?glass:jade)
          for(let i=-3;i<=3;i++){
            const post=(a,t)=>vertex(p,front-s*1.695,y+t,z+i*width/6+a)
            g.detail.quad(post(-.027,.18),post(.027,.18),post(.027,.96),post(-.027,.96),pearl)
          }
          add(front-s*1.63,y+.92,z,.16,.09,width+.12,pearl)
          if((seed+j)%3===1&&season!==3){
            add(front-s*1.61,y+.91,z+.18*width,.37,.25,1.36,clay)
            add(front-s*1.61,y+1.15,z+.18*width,.43,.18,1.51,col(0x5c7949))
          }
        }
        if(old&&pitched&&n>2)for(const k of [-1,1])add(k*w*.34,H+.34,-d*.28,1.34,.72,1.33,stone)
      }
    }
  }
  if(retail){
    const count=campus?1:Math.max(1,Math.ceil(d/(9+seed%5))),span=d/count
    const frame=seed%2?slate:jade
    base(front-s*.28,.32,0,.63,4.1,d+.08,frame)
    base(front-s*.69,2.84,0,1.48,1.57,d+.28,frame)
    base(front-s*.74,4.39,0,1.76,.15,d+.49,pearl)
    for(let i=0;i<count;i++){
      const z=span*(i+.5)-d/2
      const brand=(Math.floor(random(seed)*20)+i*7)%20
      const sign=campus?8:brand<8?brand:brand+4
      banner(g.front,p,s,front-s*1.48,3.02,z,Math.min(17.5,span-.24),1.29,sign)
      if(!campus)details?.shop(m,p,s,front,z,span-.16,.65,.36,2.47,sign)
      const bays=campus?4:1
      const cafe=/茶|饭|面馆|咖啡|小炒|早餐|人家|面包|西点/.test(labels[sign])
      for(let j=0;j<bays;j++)
        banner(g.front,p,s,front-s*.65,.35,z+((j+.5)/bays-.5)*span,span/bays-.16,2.49,24+(cafe?3*(sign%2):1+(sign+j)%2))
      if(!lite){
        const c=sign%3===0?clay:sign%3===1?jade:ochre
        add(front-s*.77,.31,z-span/2,.36,2.54,.34,stone)
        add(front-s*.68,.12,z,2.67,.22,span-.04,stone)
        if(!campus){
          const a=span*.122
          for(const side of [-1,1]){
            add(front-s*.72,.36,z+side*a,.16,2.25,.095,slate)
            add(front-s*.79,1.25,z+side*.14,.07,.46,.056,pearl)
          }
          add(front-s*.72,2.53,z,.17,.1,2*a,slate)
        }
        if(sign%3!==1){
          const v=(k,x,y)=>vertex(p,front-s*x,y,z+k*(span/2-.16))
          const stripes=sign%2&&span<18?13:1
          for(let j=0;j<stripes;j++){
            const a=1-2*j/stripes,b=1-2*(j+1)/stripes
            g.detail.quad(v(a,.78,2.98),v(b,.78,2.98),v(b,2.26,2.52),v(a,2.26,2.52),j%2?pearl:c)
          }
          add(front-s*2.23,2.34,z,.09,.18,span-.27,c)
        }
        if(!campus&&i===0){
          const x=front-s*1.23
          add(x,2.92,z+span*.47,2.39,1.26,.23,c)
          for(const k of [-1,1])add(x,3.02,z+span*.47+k*.12,.87,1.04,.04,pearl)
        }
        if(!campus&&season!==3&&span>5.2&&(sign+i)%3===1){
          planter(g.detail,p,front-s*1.38,.34,z+span*.325,1.18,seed+i)
        }
      }
    }
  }
}
