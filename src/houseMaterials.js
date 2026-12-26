import {canvasMap} from './car.js'
import {col,vc} from './geometry.js'

// A single sheet for the houses already grouped by road section. Slot 0 is
// coursed stone, 1 overlapping roof tiles, 2 brick, 3/4 plaster, 5 doors,
// 6–8 windows. Ordinary geometry keeps Batch's default unit-square UVs.
const white=col(0xffffff)
export function finish(batch,slot,a,b,c,d,tint=white){
  // Store occupancy in the integer part of U, constant across the pane.
  // World-space lookup can turn only half of a window on at a grid line.
  const lit=slot>=6&&Math.abs(Math.sin(a[0]*17.1+a[1]*3.7+a[2]*45.4))>.62
  const u=(lit?3:2)+slot%3/3,v=(2-Math.floor(slot/3))/3
  batch.quad(a,b,c,d,tint,u+.004,v+.004,u+1/3-.004,v+1/3-.004)
}

// Each corner in roundedBlock contributes one bevel, or two bevels and
// a top lip in detailed mode. Paint the four existing long wall quads.
export function wallUV(b,shell,slot,lite){
  const u=2+slot%3/3,v=(2-Math.floor(slot/3))/3
  b.completeUV()
  for(let i=0;i<4;i++){
    const k=(shell+4*(lite?1+2*i:4+6*i))*2
    b.uv[k]=b.uv[k+6]=u+.004;b.uv[k+2]=b.uv[k+4]=u+1/3-.004
    b.uv[k+1]=b.uv[k+3]=v+.004;b.uv[k+5]=b.uv[k+7]=v+1/3-.004
  }
}

function paint(ctx,size){
  ctx.scale(size/768,size/768)
  const rect=(x,y,w,h,t)=>{ctx.fillStyle=t;ctx.fillRect(x,y,w,h)}
  const wash=(x,y,X,Y,...colors)=>{
    const g=ctx.createLinearGradient(x,y,X,Y)
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c))
    return g
  }
  let seed=20817
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  for(let tile=0;tile<9;tile++){
    ctx.save()
    ctx.translate(tile%3*256,Math.floor(tile/3)*256)
    ctx.beginPath();ctx.rect(0,0,256,256);ctx.clip()
    if(tile===0||tile===2){
      const stone=tile===0,row=stone?36:9
      rect(0,0,256,256,stone?'#878479':'#c4bfb1')
      for(let y=-1;y<256;y+=row){
        for(let x=-rand()*18;x<256;){
          const w=stone?14+rand()*17:13+rand()*2
          const b=207+Math.floor(rand()*44)
          rect(x+.4,y+.8,w-.8,row-1.5,'rgb('+b+','+(b-3)+','+(b-8)+')')
          rect(x+.4,y+.5,w-.9,stone?2:1,'#fff9e6')
          if(stone)rect(x+.4,y+.5,1.65,row-2,'#6555486e')
          x+=w
        }
      }
    }else if(tile===1){
      rect(0,0,256,256,'#959799')
      for(let i=0;i<29;i++){
        const x=i*9
        rect(x,0,9,256,wash(x,0,x+9,0,'#ffffff','#e7e4da','#aeaca8','#aaa7a1','#faf9ef'))
        for(let y=1;y<=256;y+=16){
          rect(x,y,9,2,'#151b2566');rect(x,y-1,8,1,'#ffffff6f')
          if(rand()<.32)rect(x,y,9,15,'#57433121')
        }
      }
    }else if(tile<5){
      rect(0,0,256,256,'#f8f6ee')
      if(tile===4)for(let j=0;j<26;j++){
        rect(0,j*10,256,1,'#85786355')
        for(let x=0;x<256;x+=16)rect(x,j*10,1,9,'#907d6439')
      }
      for(let j=0;j<75;j++){
        const x=rand()*256,y=rand()*256
        rect(x,y,rand()*9,rand()*23,'#a2937e0a')
      }
    }else if(tile===5){
      rect(0,0,256,256,'#291c18')
      for(const x of [10,131]){
        rect(x,6,115,244,wash(x,0,x+115,0,'#542719','#97472a','#683321'))
        for(const [y,h] of [[19,122],[156,74]]){
          rect(x+10,y,95,h,'#39170f')
          rect(x+14,y+4,88,h-7,y===19?'#476372':'#762f21')
          rect(x+16,y+h-4,87,3,'#bc7146')
        }
        for(let i=0;i<5;i++)rect(x+21+i*18,22,6,114,'#49261e')
        for(const y of [38,107])rect(x+13,y,89,6,'#49261e')
        rect(x+7,7,2,234,'#eda26a65')
      }
    }else{
      const id=tile-6
      rect(0,0,256,256,'#292928')
      rect(5,5,246,246,wash(0,0,0,256,'#162731','#6e92a2','#476376','#20303a','#2f373b'))
      // Distant ridgeline in the upper lights, a curtain set back from
      // the jamb and a softly lit shelf behind the lower glass.
      for(let i=0;i<256;i+=4){
        const y=110+14*Math.sin(i/37+tile)+5*Math.sin(i/11)
        rect(i,y,4,95,'#121d2759')
      }
      rect(7,192,242,8,'#271e1c8f')
      for(let x=17;x<215;x+=17){
        const y=166+rand()*22
        rect(x,y,14,192-y,'#b58a5147')
      }
      if(id===1){
        for(let y=7;y<135;y+=9)rect(6,y,244,6,'#d3cbbcba')
      }else for(const side of [0,1]){
        const w=side?26+id*18:58-id*17,x=side?250-w:6
        for(let i=0;i<w;i+=8)
          rect(x+i,6,8,240,wash(x+i,0,x+i+8,0,'#756c5da6','#f1e7d3c9','#9e897598'))
      }
      const frame=id===2?'#624331':'#d5d4c8'
      const count=id===2?4:2
      for(let i=1;i<count;i++){
        const x=i*256/count
        rect(x-6,3,14,249,'#14181be0');rect(x-5,3,8,249,frame)
      }
      rect(4,61,247,12,'#222626');rect(4,62,247,6,frame)
      rect(0,0,256,30,wash(0,0,0,30,'#070b12cd','#090b1300'))
      rect(0,0,22,256,wash(0,0,22,0,'#080e15a0','#0d111500'))
      if(id===2)for(const y of [127,191])rect(0,y,256,6,frame)
    }
    if(tile<5&&tile!==1){
      rect(0,0,256,42,wash(0,0,0,42,'#3024174a','#70645500'))
      rect(0,185,256,71,wash(0,185,0,256,'#61493300','#4a33275c'))
      for(let i=0;i<1140;i++)rect(rand()*256,rand()*256,rand()*1.5,rand()*3,'#4c38181a')
    }
    ctx.restore()
  }
}

export function houseMaterial(space){
  const mat=vc(),size=space.lite||space.mobile?384:768
  const night=space.paneLight??={value:0}
  mat.map=canvasMap(size,size,paint)
  mat.map.anisotropy=size===384?2:4
  mat.onBeforeCompile=shader=>{
    shader.uniforms.paneLight=night
    shader.fragmentShader='uniform float paneLight;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        float pane=0.;
        if(vMapUv.x>1.5){
          vec3 finishColor=texture2D(map,fract(vMapUv)).rgb;
          diffuseColor.rgb*=finishColor;
          if(vMapUv.y<.333)
            pane=smoothstep(.018,.074,finishColor.b-finishColor.r);
        }
      `)
      .replace('#include <opaque_fragment>',`
        if(pane>0.){
          float warm=step(3.,vMapUv.x);
          float edge=1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
          outgoingLight+=pane*(warm*paneLight*vec3(.86,.46,.17)
            +edge*edge*(1.-paneLight)*vec3(.094,.134,.18));
        }
        #include <opaque_fragment>
      `)
  }
  return mat
}
