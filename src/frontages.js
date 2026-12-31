import * as T from 'three'

// Keep the four-by-eight window grid used by weather.js. Only the glass
// carries a blue tint; the sill, blinds and reveal stay dark after sunset.
function apartments(c,width,style){
  c.scale(width/384,width/384)
  const fill=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  const ramp=(y,h,...colors)=>{
    const g=c.createLinearGradient(0,y,0,y+h)
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
    return g
  }
  const wall=['#e6e1d7','#e8cfba','#9ba6a8','#f4ecdc'][style]
  const trim=['#acaba1','#914e38','#5d6160','#a17e5d'][style]
  const glass=['#78929e','#506976','#adc3c8','#769199','#668697','#97aab2']
  const fabric=['#e9dfcc','#9b8773','#88796f','#ada796','#e6d6c4']
  for(let j=0;j<8;j++)for(let k=0;k<4;k++){
    const id=(j*47+k*37+j*k*7+style*61)%103
    const balcony=style===0&&(k===1||k===2)||style===1&&k===3
    const curtain=style===2
    const x=curtain?2:balcony?6:style===3?20:15
    const y=curtain?5:13,w=96-x*2,h=curtain?79:balcony?72:55
    c.save();c.translate(96*k,96*j)
    fill(0,0,96,96,ramp(0,92,'#ada89f',wall,wall))
    if(!curtain){
      const tiled=style===3||style===0
      for(let v=0;v<96;v+=tiled?9:6){
        fill(0,v,96,1,tiled?'#55463522':'#5f453132')
        for(let u=tiled?2:v%12;u<96;u+=tiled?19:12)fill(u,v,1,tiled?9:6,'#674b3322')
      }
      fill(0,0,96,14,ramp(0,14,'#352e2873','#433e3900'))
    }
    if(style===1){
      fill(0,73,96,23,trim)
      for(let t=0;t<4;t++)fill(0,77+t*5,96,1,'#b76e53')
    }
    if(style===3){
      fill(0,0,10,96,trim);fill(86,0,10,96,'#c1ac90')
      fill(9,0,3,96,'#372e2438');fill(14,0,1,96,'#fff3d9')
      fill(10,80,76,6,'#b79777')
    }
    if(!curtain&&k%2===0){
      fill(0,0,3,96,'#a19c90');fill(3,0,2,96,'#f9f3e5')
    }
    // The shadow well, frame, glazing and apron are separate layers,
    // including the narrow strip of sky caught above the transom.
    fill(x-3,y-3,w+6,h+6,'#f3ebda')
    fill(x-3,y-3,w+5,h+5,'#655e52')
    fill(x,y,w,h,ramp(y,h,'#35454e',glass[id%6],'#314856'))
    // Reflect the valley skyline in each lower sash. The higher strip
    // remains sky coloured above the darker kitchen and stair windows.
    // Upper floors carry a broader strip of sky. Break up adjacent identical
    // silhouettes without changing the night-window mask or atlas dimensions.
    const ridge=y+h*(.64-.035*j+.027*(id%6))
    for(let i=0;i<w;i+=3){
      const top=ridge+Math.sin((i+x+id*6)*.12)*3+Math.sin(i*.29)*1.2
      fill(x+i,top,Math.min(w-i,3),y+h-top,'#13263282')
    }
    fill(x+2,y+h-9,w-4,3,'#bca78955')
    if(id%6===2){
      fill(x+3,y+14,w*.42,h-17,'#111a21ba')
      fill(x+4,y+15,3,h-21,'#e1dfd989')
    }
    fill(x+3,y+3,w-6,8,glass[(id+1)%6])
    const split=Math.round(w*(curtain?.5:balcony?.64:.41))
    if(!curtain&&id%7===0){
      // Drawn blinds and a shadow beneath the rail.
      const drop=Math.min(h-18,16+(id*31)%33)
      fill(x+2,y+15,w-4,drop,ramp(y+15,drop,'#655f53',fabric[id%5]))
      fill(x+2,y+15+drop,w-4,3,'#29272396')
      for(let t=1;t<drop;t+=4)fill(x+2,y+15+t,w-4,1,'#f3ecde7a')
    }else if(!curtain&&id%5===3){
      // Paired drapes leave irregular slits of reflective glass. Keep the
      // warm opaque fabric out of the blue-channel glazing mask.
      const span=(.27+.038*(id%6))*w
      for(const side of [x+1,x+w-span-1]){
        fill(side,y+15,span,h-16,fabric[(id+style)%5])
        for(let t=2;t<span;t+=5)fill(side+t,y+15,2,h-16,'#392d2347')
      }
    }else if(!curtain&&id%4!==0){
      const side=id%3?x+2:x+split+2
      const shade=side===x+2?split-4:w-split-4
      if(id%5===1){
        for(let t=0;t<3+id%7;t++)fill(side,y+15+t*3,shade,2,'#e2cbb5ae')
      }else{
        const span=Math.min(shade,5+id%19)
        fill(side,y+15,span,h-17,id%2?'#cbbaa68c':'#f6eedb99')
        for(let t=2;t<span;t+=5)fill(side+t,y+15,2,h-17,'#3731263b')
      }
    }
    const frame=curtain?'#c0c1ba':balcony?'#494945':'#d1cfc4'
    fill(x+split-2,y,4,h,'#363731');fill(x+split-1,y,2,h,frame)
    fill(x,y+12,w,3,frame);fill(x,y+15,w,1,'#1b211e9a')
    fill(x,y,w,3,'#2525255c')
    fill(x+1,y+2,4,h-2,'#1d252ba3')
    fill(x+1,y+2,w-1,6,ramp(y+2,6,'#161e24a0','#151b1f00'))
    fill(x-4,y+h+3,w+8,7,ramp(y+h+3,7,'#211c168c','#32291d00'))
    fill(x-5,y+h+1,w+10,3,'#faf4e4')
    if(balcony){
      if(id%3===1){
        fill(16,72,19,8,'#9e5036')
        for(let i=0;i<7;i++)fill(13+i*3,63+(i*5)%9,6,7,i%2?'#546135':'#829048')
      }
      if(id%3===2){
        fill(7,49,82,1.4,'#47433d')
        for(let t=0;t<3;t++){
          const u=14+t*23
          fill(u,49,15,10+(id+t*7)%13,['#c7b9ac','#9e5950','#e3ddd3'][(id+t)%3])
          fill(u+1,50,2,11,'#32291f41')
        }
      }
      fill(2,60,92,3,'#46433a')
      for(let i=5;i<94;i+=9)fill(i,63,1.6,19,'#55544c')
      fill(0,81,96,6,'#ccc8bb');fill(0,87,96,7,trim)
    }else if(!curtain&&id%5===0){
      fill(63,72,29,18,'#645c51');fill(61,70,28,16,'#e7e3d7')
      for(let t=0;t<5;t++)fill(64,73+t*2,16,1.4,'#686965')
      fill(82,73,4,2,'#a15235')
    }
    fill(0,93,96,3,trim)
    c.restore()
  }
}

export function apartmentMaterials(cachedMap,lite){
  const width=lite?256:448
  return [0,1,2,3].map(style=>{
    const map=cachedMap('apartments'+style+'-'+width,width,width*2,(c,w)=>apartments(c,w,style))
    map.wrapS=map.wrapT=T.RepeatWrapping
    const mat=new T.MeshLambertMaterial({map,side:T.DoubleSide,vertexColors:true})
    mat.userData.windows=true
    return mat
  })
}

// One atlas serves the hanging shop signs and their corresponding display
// windows. The split UVs leave the projected awning between the two planes.
export function shopfronts(cachedMap,lite){
  const width=lite?512:768
  const names=['秦岭山货','桥头面馆','商山茶舍','山城旅店','果蔬商店','早点铺','修车行','商州小吃']
  return cachedMap('storefronts'+width,width,width*2,(c,w)=>paintShopfronts(c,w,names))
}

// Silhouettes are baked into the fascia sheet so the small signs remain
// legible at an oblique approach, without separate decals or extra draws.
export function shopBadge(c,name,x,y,ink){
  c.save()
  c.translate(x,y)
  c.fillStyle=c.strokeStyle=ink
  c.lineWidth=3.7
  c.lineCap='round'
  const line=(x,y,a,b)=>{
    c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()
  }
  if(/面|吃|饭|炒|早点|早餐|人家/.test(name)){
    c.beginPath();c.arc(0,0,18,0,Math.PI);c.fill()
    line(-19,-1,19,-1)
    for(const t of [-9,0,9]){
      c.beginPath();c.moveTo(t,-7);c.bezierCurveTo(t+4,-13,t-4,-13,t,-19);c.stroke()
    }
  }else if(/茶|果|花|山货|药|菜|饮/.test(name)){
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);c.translate(0,sign===1?3:-5)
      c.beginPath();c.moveTo(0,6);c.quadraticCurveTo(1,-8,19,-12)
      c.quadraticCurveTo(19,5,0,6);c.fill();c.restore()
    }
    line(0,-3,0,17)
  }else if(/车|骑行/.test(name)){
    for(const t of [-12,12]){
      c.beginPath();c.arc(t,6,9,0,Math.PI*2);c.stroke()
    }
    line(-12,6,-3,-10);line(-3,-10,9,-10);line(8,-16,12,6);line(7,-16,13,-16)
  }else{
    for(const s of [-1,1]){
      line(0,-16,s*20,3);line(0,-4,s*17,12)
      line(s*9,5,s*9,16)
    }
    line(-9,16,9,16)
  }
  c.restore()
}

export function paintShopfronts(c,w,names){
    c.scale(w/768,w/768)
    const color=['#295347','#9f3f27','#644837','#304e64','#456339','#9b5231','#2c4652','#932f24']
    const goods=['#c99756','#b85033','#d2c792','#6f875b','#f4e7c7','#9d7249']
    const fill=(x,y,a,b,t)=>{c.fillStyle=t;c.fillRect(x,y,a,b)}
    names.forEach((name,j)=>{
      c.save();c.translate(0,j*192)
      const fascia=c.createLinearGradient(0,0,0,68)
      fascia.addColorStop(0,'#31291f');fascia.addColorStop(.17,color[j])
      fascia.addColorStop(.83,color[j]);fascia.addColorStop(1,'#302a24')
      const light=j===1||j===4||j===6,ink=light?color[j]:'#fff1d0'
      fill(0,0,768,68,light?'#eee3c8':fascia)
      if(j%2===0){
        for(const y of [6,61])fill(10,y,748,1.5,light?ink:'#e9c58a')
        for(const x of [108,660]){
          fill(x-76,33,44,2,ink);fill(x+32,33,44,2,ink)
          shopBadge(c,name,x,34,ink)
        }
      }else{
        fill(0,60,768,7,light?ink:'#ce9b66')
        fill(155,11,2,39,ink)
        shopBadge(c,name,109,32,ink)
        for(let k=0;k<4;k++)fill(627+15*k,15,7,32,ink)
      }
      c.font=j%3===0?'bold 48px STSong,serif':'bold 47px Microsoft YaHei,sans-serif'
      c.textAlign='center'
      c.fillStyle='#201d153d';c.fillText(name.split('').join('  '),386,52,382)
      c.fillStyle=ink;c.fillText(name.split('').join('  '),384,50,382)
      fill(0,68,768,124,'#283339')
      for(let i=0;i<6;i++){
        const x=i*128,entry=i===2||i===3
        fill(x+4,86,120,99,entry?'#1c2629':'#4e4740')
        fill(x+12,78,104,4,'#ffd697')
        if(!entry&&/面|茶|吃|早点|农家|客栈|旅店/.test(name)){
          // Dining rooms and inns get pendant lamps, interior partitions
          // and a row of tables instead of supermarket shelves.
          fill(x+4,89,120,90,'#594031')
          for(let k=0;k<7;k++)fill(x+9+k*17,90,4,65,'#806047')
          fill(x+61,88,3,13,'#312b28')
          fill(x+45,101,35,10,'#c77b42')
          fill(x+49,110,27,4,'#fff0bf')
          for(const t of [17,93]){
            fill(x+t,132,16,39,'#302522')
            fill(x+t+3,136,10,11,'#966041')
          }
          fill(x+59,148,7,25,'#302522')
          fill(x+25,146,79,6,'#c48e5b')
          for(const t of [43,75])fill(x+t,139,11,7,'#d9cdb0')
        }else if(!entry&&/修车|汽车/.test(name)){
          fill(x+4,87,120,85,'#414b4b')
          fill(x+12,97,98,5,'#b4aa90')
          for(let k=0;k<6;k++)fill(x+15+k*15,104,6,12+k*2,'#b8b5a9')
          fill(x+14,135,92,35,'#87291b')
          for(let k=0;k<4;k++)fill(x+18,140+7*k,84,2,'#e0c4a4')
        }else if(!entry){
          for(let shelf=0;shelf<3;shelf++){
            const y=115+26*shelf
            fill(x+5,y,118,4,'#9e8663')
            for(let t=0;t<8;t++){
              const id=(i*37+j*43+shelf*7+t*3)%31,h=8+(id%13)
              fill(x+10+t*13,y-h,11,h,goods[(id+shelf)%6])
              fill(x+10+t*13,y-h*.65,11,h*.28,'#ffefc27a')
            }
          }
        }
        const light=c.createLinearGradient(x,70,x+54,190)
        light.addColorStop(0,'#122328c4');light.addColorStop(.41,'#94bcc863')
        light.addColorStop(.42,'#637f8548');light.addColorStop(1,'#152936bb')
        fill(x+3,68,122,122,light)
        fill(x,68,4,124,'#c6c5bb');fill(x,85,128,3,'#c6c5bb')
        if(entry){
          fill(x+5,129,118,6,color[j]);fill(x+(i===2?106:14),117,5,32,'#ddc29d')
        }else fill(x+4,172,121,20,'#40403b')
      }
      c.restore()
    })
}
