import * as T from 'three'
import {current} from './track.js'

// A continuous wheel track with low-frequency ruts, finer aggregate and
// occasional bright stone chips. Shared between both directions and seasons.
export function gravelTexture(cached){
  const gravel=current.key==='taer',base=gravel?[155,142,119]:[166,126,86]
  let state=90315
  const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
  const tx=cached(current.key,512,1024,(ctx,w,h)=>{
    const map=ctx.createImageData(w,h)
    for(let y=0;y<h;y++){
      const a=2*Math.PI*y/h,drift=.009*Math.sin(a)+.012*Math.sin(a*3)
      for(let x=0;x<w;x++){
        const t=x/w,u=Math.abs(t-.5+drift),r=Math.abs(u-.16)
        const wear=Math.exp(-r*r/.0025)
        const patch=5*Math.sin(x*.062+Math.sin(3*a))+4*Math.cos(a*5+x*.023)
        const grain=(rand()-.5)*(gravel?66:38)+(rand()>.965?36:0)
        const f=grain+patch-wear*(gravel?19:28)+6*Math.cos(79*u+2*Math.sin(a*3))
        const j=(y*w+x)*4
        for(let k=0;k<3;k++)map.data[j+k]=base[k]+f
        map.data[j+3]=255
      }
    }
    ctx.putImageData(map,0,0)
    for(let i=0;i<(gravel?6800:3100);i++){
      const x=rand()*w,y=rand()*h,r=.5+rand()**3*3.4
      ctx.fillStyle='#422c1f77';ctx.fillRect(x,y,r,r*.8)
      ctx.fillStyle=rand()<.5?'#eedaba8a':'#8b7e6d99';ctx.fillRect(x-.4,y-.7,r,r*.65)
    }
  })
  tx.wrapS=tx.wrapT=T.RepeatWrapping
  return tx
}
