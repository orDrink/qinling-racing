import * as T from 'three'

// A tileable, linear data map shared by the water and terrain shaders.
// Work is bounded at startup. The mip chain filters all four fields as
// they recede, including the small stones visible through shallow water.
let shared
function makeTile(){
  const n=256,data=new Uint8Array(4*n*n)
  let seed=5713
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const lattice=Float32Array.from({length:n*n},random)
  const grain=(x,y,period)=>{
    const i=x|0,j=y|0,mask=period-1,u=x-i,v=y-j
    const a=u*u*(3-2*u),b=v*v*(3-2*v),p=(j&mask)*n,q=((j+1)&mask)*n
    const l=i&mask,r=(i+1)&mask
    return (1-b)*((1-a)*lattice[p+l]+a*lattice[p+r])+b*((1-a)*lattice[q+l]+a*lattice[q+r])
  }
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++){
    const u=i/n,v=j/n
    const fine=grain(u*64,v*64,64),medium=grain(u*16,v*16,16)
    data[k++]=255*(.49*grain(u*4,v*4,4)+.22*grain(u*8,v*8,8)+.16*medium+.09*fine+.04*random())
    // Rounded gravel with a dark rim between neighbouring stones.
    const x=i/8,y=j/8
    let a=4,b=4,shade=0
    for(let r=(y|0)-1;r<=(y|0)+1;r++)for(let c=(x|0)-1;c<=(x|0)+1;c++){
      const idx=((r&31)<<8)+(c&31)
      const dx=x-c-.14-.72*lattice[idx],dy=y-r-.14-.72*lattice[idx+32]
      const d=dx*dx+dy*dy
      if(d<a){b=a;a=d;shade=lattice[idx+64]}
      else b=Math.min(b,d)
    }
    data[k++]=255*(.13+.57*Math.min(1,(b-a)*9)*(.38+shade*.62)+.22*fine+.08*random())
    data[k++]=255*(.47*medium+.31*grain(u*32,v*32,32)+.17*fine+.05*random())
    data[k++]=255*(.39*random()+.37*fine+.24*grain(u*128,v*128,128))
  }
  return data
}
export function natureMap(){
  if(shared)return shared.clone()
  const texture=new T.DataTexture(makeTile(),256,256,T.RGBAFormat)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.generateMipmaps=true
  texture.needsUpdate=true
  shared=texture
  return texture.clone()
}
