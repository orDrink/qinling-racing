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
    const ridge=y+h*(.48+.024*(id%7))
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
    if(!curtain&&id%4!==0){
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
      fill(0,0,768,68,fascia)
      for(const y of [6,61])fill(10,y,748,1.5,'#e9c58a')
      for(const x of [108,660]){
        fill(x-76,33,152,2,'#e7bf7c');fill(x-14,20,28,28,color[j])
        c.save();c.translate(x,34);c.rotate(Math.PI/4)
        fill(-8,-8,16,16,'#e9c389');fill(-5,-5,10,10,color[j]);c.restore()
      }
      c.font='bold 50px Microsoft YaHei,sans-serif';c.textAlign='center'
      c.fillStyle='#2f241e';c.fillText(name.split('').join('  '),386,53,382)
      c.fillStyle='#fff1d0';c.fillText(name.split('').join('  '),384,51,382)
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
