import * as T from 'three'

// Tileable linear reflectance. Bake panel joints, aggregate and runoff once
// rather than evaluating noise in the main, mirror and wet-road passes.
const images=new Map(),maps=new WeakMap()
const sat=x=>Math.min(1,Math.max(0,x))
function bake(n,stone){
  const data=new Uint8Array(n*n*4)
  let seed=317
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const R=stone?23:16,tiles=new Float32Array(R*R*3)
  for(let i=0;i<tiles.length;i++)tiles[i]=rnd()
  const hash=(i,j)=>3*((i+R)%R+R*((j+R)%R))
  const streaks=new Float32Array(n)
  for(let i=0;i<n;i++)streaks[i]=rnd()**3
  for(let y=0,p=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/n,v=y/n,noise=rnd()-.5
    let light,earth
    if(stone){
      // A set of irregular, recessed mortar beds in the inclined face.
      const a=u*R,b=v*R
      let d=8,e=8,m=0,s=0
      for(let i=Math.floor(a)-1;i<=Math.floor(a)+1;i++)for(let j=Math.floor(b)-1;j<=Math.floor(b)+1;j++){
        const k=hash(i,j),X=a-i-.12-.76*tiles[k],Y=b-j-.12-.76*tiles[k+1]
        const r=X*X+Y*Y
        if(r<d){e=d;d=r;m=tiles[k+2];s=.11*Y-.13*X}
        else if(r<e)e=r
      }
      const edge=sat((e-d-.012+noise*.027)*7.5)
      light=.39+edge*(.27+.34*m+s-.09*d)+noise*.23
      earth=(m-.53)*.18
    }else{
      const X=u*4,Y=v*8,i=Math.floor(X),j=Math.floor(Y)
      const a=X-i,b=Y-j
      const joint=Math.min(Math.min(a,1-a)*2,b,1-b)
      const tie=Math.hypot((a<.5?a-.137:a-.863)*2,b-.48)
      const run=(streaks[x]*.52+streaks[(x+1)%n]*.31+streaks[(x+2)%n]*.17)
      light=.86+noise*.13+tiles[hash(i,j)]*.073+.04*Math.cos(u*31.416+Math.sin(v*12.566))
        -.19*run*(.2+b)-.085*b**5-.33*sat(1-joint*n/10)+.09*sat(1-Math.abs(joint*n/8-1.3))
      if(tie<.035)light*=tie<.021?.41:1.09
      if(Math.abs((a<.5?a-.137:a-.863))<.014&&b<.46)light-=b*.21
      if(rnd()<.012)light*=.63
      earth=.017+.025*run
    }
    data[p++]=255*sat(light+earth);data[p++]=255*sat(light)
    data[p++]=255*sat(light-earth*.83);data[p++]=255
  }
  // A constant UV on painted trim, signs and small fittings.
  if(!stone)for(let y=0;y<4;y++)data.fill(255,4*n*y,4*n*y+16)
  return data
}

function texture(scene,small,stone){
  const n=small?256:512,key=n+(stone?1:0)
  let local=maps.get(scene)
  if(!local)maps.set(scene,local=new Map())
  if(!local.has(key)){
    if(!images.has(key))images.set(key,bake(n,stone))
    const map=new T.DataTexture(images.get(key),n,n)
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.generateMipmaps=true
    map.magFilter=T.LinearFilter
    map.minFilter=T.LinearMipmapLinearFilter
    map.anisotropy=small?1:4
    map.needsUpdate=true
    local.set(key,map)
  }
  return local.get(key)
}

// Project each original Batch quad in local metres. Do not split the
// geometry into material groups or change the weather shader.
export function masonry(scene,mesh,space,frame,stone=false,wallsOnly=false){
  if(!mesh)return
  const small=space.mobile||space.lite,tex=texture(scene,small,stone)
  const {position:P,normal:N,color:C}=mesh.geometry.attributes
  const uv=new Float32Array(P.count*2),c=frame?.c??1,s=frame?.s??0
  const white=2/tex.image.width
  for(let i=0;i<P.count;i+=4){
    const a=i*3,x=N.array[a],y=N.array[a+1],z=N.array[a+2]
    const r=C.array[a],g=C.array[a+1],b=C.array[a+2]
    const skip=!stone&&(wallsOnly&&Math.abs(y)>.54||Math.max(r,g,b)-Math.min(r,g,b)>.157||g<.125||
      Math.abs(P.getY(i)-P.getY(i+2))<.42&&Math.abs(y)<.88)
    const across=Math.abs(x*c+z*s)>Math.abs(x*s-z*c)
    for(let j=i;j<i+4;j++){
      if(skip){uv[2*j]=uv[2*j+1]=white;continue}
      const X=P.getX(j)-(frame?.x||0),Z=P.getZ(j)-(frame?.z||0),Y=P.getY(j)-(frame?.y||0)
      const u=X*c+Z*s,d=X*s-Z*c
      if(stone){
        uv[2*j]=d/10
        uv[2*j+1]=Y*.1524
      }else{
        uv[2*j]=(across?d:u)/12
        uv[2*j+1]=(Math.abs(y)>.88?(across?u:d):Y)/12
      }
    }
  }
  mesh.geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
  mesh.material.map=tex
  return mesh
}
