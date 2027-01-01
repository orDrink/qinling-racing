import * as T from 'three'
import {current} from './track.js'

// Each octave wraps at both edges. The lattice is baked once, not sampled
// per fragment. Integer cell spans let us linearly step across a scanline.
function octave(field,w,h,cols,rows,strength,rnd){
  const grid=new Float32Array(cols*rows)
  for(let i=0;i<grid.length;i++)grid[i]=(rnd()-.5)*2*strength
  const span=w/cols
  for(let y=0;y<h;y++){
    const row=y*rows/h,i=Math.floor(row),t=row-i,v=t*t*(3-2*t)
    const a=i*cols,b=(i+1)%rows*cols
    let k=y*w,p=grid[a]+v*(grid[b]-grid[a])
    for(let j=0;j<cols;j++){
      const next=(j+1)%cols,q=grid[a+next]+v*(grid[b+next]-grid[a+next])
      const step=(q-p)/span
      for(let n=0;n<span;n++)field[k++]+=p+n*step
      p=q
    }
  }
}
function random(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}

// The RGB channels carry sRGB albedo. Alpha stores roughness in the upper
// half of the range to retain colour precision on premultiplied canvases.
// Texture height spans ten road metres, including two 5 m slab joints.
function pavement(cached,kind,compact,lanes){
  const gravel=kind==='gravel',earth=kind==='earth',loose=gravel||earth
  const cement=kind==='cement'
  const w=compact?512:loose||cement?512:1024,h=compact?512:1024
  const key=kind+lanes+'-'+h
  const tx=cached(key,w,h,(ctx,w,h)=>{
    const rnd=random(72371+lanes*37+(earth?63:cement?32:0))
    const img=ctx.createImageData(w,h),rgba=img.data
    const field=new Float32Array(w*h)
    octave(field,w,h,8,8,loose?13:cement?7:5,rnd)
    octave(field,w,h,32,32,loose?9:5,rnd)
    octave(field,w,h,128,128,loose?8:5,rnd)
    const margin=w/16
    const path=new Float32Array(w+margin*2),border=new Float32Array(w)
    for(let x=0;x<path.length;x++){
      const f=(x-margin+.5)/w
      const t=Math.abs(f*lanes-Math.floor(f*lanes)-.5)
      const gap=t-(loose?.153:cement?.177:.229)
      path[x]=Math.exp(-gap*gap/(loose?.0027:cement?.0042:.0068))
      if(x<w)border[x]=Math.pow(Math.abs((x+.5)/w*2-1),loose?5:9)
    }
    let speckle=314159265
    for(let y=0;y<h;y++){
      const angle=2*Math.PI*y/h
      const drift=Math.round((Math.sin(angle)+.56*Math.sin(3*angle+.36))*w*(loose?.014:.004)/lanes)
      const broom=cement?6*(rnd()-.5)+2*Math.sin(angle*139):0
      for(let x=0;x<w;x++){
        const i=y*w+x,k=i*4
        const road=field[i],tread=path[x+margin+drift],edge=border[x]
        // One xorshift word supplies two independent 16-bit variations.
        speckle^=speckle<<13;speckle^=speckle>>>17;speckle^=speckle<<5
        const grain=(speckle&65535)/65536-.5,fleck=(speckle>>>16)/65536
        // Polished wheel tracks are darker and retain less standing water.
        // Chips have an asymmetric bright tail. Dust gathers by the kerb.
        let r,g,b,rough
        if(loose){
          const chip=fleck>.943?29:fleck<.049?-23:0
          const rut=tread*(gravel?17:24)
          const f=road+grain*(gravel?48:29)+chip-rut-11*edge
          r=(gravel?153:163)+f;g=(gravel?142:126)+f;b=(gravel?121:89)+f-6*edge
          rough=231+road*.63+grain*30-30*tread+edge*8
        }else if(cement){
          const paste=166+road+broom+grain*24-9*tread-19*edge
          const f=paste+(fleck<.011?-22:fleck>.982?16:0)
          r=f+5;g=f+3;b=f-3-5*edge
          rough=212+grain*35+road*.83-15*tread
        }else{
          // Keep bright aggregate and a dusty shoulder over a dark binder.
          // This is sRGB albedo. Slabs and the dirt tracks use their own scale.
          // Shoulder dust must not read as a second stripe where two
          // asphalt strips meet. Keep the worn tracks and aggregate.
          const f=80+road*.91+grain*30+(fleck>.982?49:fleck<.026?-20:0)-tread*7+edge*2
          r=f-4+edge*2;g=f-1+edge;b=f+1-edge*2
          rough=208+grain*44+road*1.9-19*tread+edge*15
        }
        rgba[k]=r;rgba[k+1]=g;rgba[k+2]=b;rgba[k+3]=rough
      }
    }
    ctx.putImageData(img,0,0)
    ctx.scale(w/512,h/1024)
    if(loose){
      // Broken stone, with a light edge on the upper face. The compacted
      // tracks have far fewer loose chips than the shoulders.
      for(let i=0;i<(gravel?5500:2350);i++){
        const x=rnd()*512,y=rnd()*1024,r=.54+rnd()**3*3.14
        if(rnd()<path[margin+Math.floor(x*w/512)]*.71)continue
        ctx.fillStyle='#382e254e';ctx.fillRect(x,y,r,r*.79)
        ctx.fillStyle=i%2?'#f4e6ca8a':'#786b60a2';ctx.fillRect(x-.37,y-.52,r*.83,r*.64)
      }
    }else{
      if(cement)for(let y=0;y<1024;y+=512){
        ctx.fillStyle='#504b3f85';ctx.fillRect(0,y,512,1.85)
        ctx.fillStyle='#f9f5e76a';ctx.fillRect(0,y+1.85,512,.96)
        for(let j=0;j<40;j++){
          ctx.fillStyle='#6354414b';ctx.fillRect(rnd()*512,y,1+rnd()*3,1.6+rnd()*2)
        }
      }
      // Small sealed fissures, without a conspicuous repeating full-width crack.
      ctx.strokeStyle=cement?'#4b423246':'#201e1c40'
      for(let i=0;i<53;i++){
        let x=rnd()*512,y=rnd()*1024
        const dx=rnd()*3-1.5,dy=rnd()*5
        ctx.lineWidth=.35+rnd()*.57
        ctx.beginPath();ctx.moveTo(x,y)
        for(let j=0;j<9;j++){
          x+=dx+rnd()*3-1.5;y+=dy+rnd()*2.7-1.35
          ctx.lineTo(x,y)
        }
        ctx.stroke()
      }
    }
  })
  tx.wrapS=tx.wrapT=T.RepeatWrapping
  tx.anisotropy=compact?2:cement?4:8
  return tx
}
export const asphaltTexture=(cache,compact)=>pavement(cache,'asphalt',compact,current.urban?3:2)
export const cementTexture=(cache,compact)=>pavement(cache,'cement',compact,1)
export const gravelTexture=(cache,compact)=>pavement(cache,current.key==='taer'?'gravel':'earth',compact,1)

// A single world-space lookup for the shape of puddles, broken slush edges
// and two slopes. Filter the slopes with distance, just like the aggregate.
export function runoffTexture(){
  const n=256,size=n*n,data=new Uint8ClampedArray(size*4),rnd=random(9528)
  const basin=new Float32Array(size),crust=new Float32Array(size)
  for(const [span,gain] of [[4,.76],[8,.52],[16,.28],[32,.16],[64,.09],[128,.05]])
    octave(basin,n,n,span,span,gain,rnd)
  for(const [span,gain] of [[16,.61],[32,.48],[64,.35],[128,.25]])
    octave(crust,n,n,span,span,gain,rnd)
  for(let i=0;i<size;i++)crust[i]+=(rnd()-.5)*.38
  for(let i=0;i<size;i++){
    const x=i%n,y=i-x
    data[4*i]=128+112*basin[i]
    data[4*i+1]=128+126*crust[i]
    data[4*i+2]=128+137*(crust[y+(x+1)%n]-crust[y+(x+n-1)%n])
    data[4*i+3]=128+137*(crust[(i+n)%size]-crust[(i+size-n)%size])
  }
  const t=new T.DataTexture(new Uint8Array(data.buffer),n,n)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter
  t.generateMipmaps=true;t.needsUpdate=true
  return t
}

// Desktop only. Mipmapped tangent slopes and mineral contrast share the
// same texture as the broad porosity field. No road markings in this map.
export function mineralTexture(){
  const n=256,N=n*n,data=new Uint8Array(N*4),rnd=random(65078)
  const height=new Float32Array(N),pores=new Float32Array(N)
  octave(pores,n,n,8,8,.68,rnd)
  octave(pores,n,n,16,16,.47,rnd)
  octave(pores,n,n,64,64,.21,rnd)
  octave(height,n,n,128,128,.46,rnd)
  for(let i=0;i<N;i++)height[i]+=(rnd()-.5)*.86
  const byte=x=>Math.max(0,Math.min(255,128+116*x))
  for(let i=0;i<N;i++){
    const x=i%n,y=i-x
    data[i*4]=byte(height[y+(x+1)%n]-height[y+(x+n-1)%n])
    data[i*4+1]=byte(height[(i+n)%N]-height[(i+N-n)%N])
    data[i*4+2]=byte(height[i])
    data[i*4+3]=byte(pores[i])
  }
  const t=new T.DataTexture(data,n,n)
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter
  t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.needsUpdate=true
  return t
}

// This block runs in MeshLambertMaterial after diffuse and shadow lighting.
// The phone path reuses the original colour sample and interpolated dampness.
export const pavementGLSL=`
  float rough=clamp(sampledDiffuseColor.a*2.-1.,.1,1.);
  diffuseColor.a=1.;
  vec3 eye=normalize(vViewPosition);
  float fresnel=1.-clamp(dot(eye,normal),0.,1.);
  fresnel*=fresnel;
  fresnel*=fresnel;
  #if defined(LOOSE_SURFACE) || defined(CEMENT_SURFACE)
    float rut=abs(laneUV.x-.5);
    float delta=sampledDiffuseColor.g-.31;
    float track=smoothstep(.025,.147,abs(rut-.162));
  #else
    #ifdef LIT_AVENUE
      const float lanes=3.;
    #else
      const float lanes=2.;
    #endif
    float rut=abs(fract(laneUV.x*lanes)-.5);
    // Centre the grain and snow masks on the linear equivalent of sRGB 79.
    float delta=sampledDiffuseColor.g-.078;
    float track=smoothstep(.03,.19,abs(rut-.23));
  #endif
  float grain=.12+clamp(delta,-.089,.14);
  float noiseWet=clamp(laneUV.w+.38*(.68-rough),0.,1.);
  #ifdef FINE_SURFACE
    vec2 stoneUV=mat2(.83,.55,-.55,.83)*roadPoint.xz;
    vec3 mineral=texture2D(mineralMap,stoneUV*.423).rgb-.5;
    vec4 pores=texture2D(mineralMap,stoneUV*.0193)-.5;
    float distanceM=length(vViewPosition);
    float closeUp=1.-smoothstep(14.,65.,distanceM);
    float aggregate=.12+mineral.z*.215*closeUp;
    float mottled=pores.a;
    noiseWet=clamp(noiseWet+mottled*.96,0.,1.);
    rough=clamp(rough+(.19*mineral.z+.08*mottled)*closeUp,.09,1.);
    #ifdef LOOSE_SURFACE
      outgoingLight*=1.+mottled*.42+mineral.z*.36*closeUp;
    #else
      outgoingLight*=1.+mottled*.21+mineral.z*.33*closeUp;
    #endif
  #endif
  #if defined(ROAD_REPAIRS) && !defined(LOOSE_SURFACE)
    // Sparse asphalt inlays and square slab repairs. One independent site
    // per road lane and 31 m interval. Its phase follows the road station.
    #ifdef CEMENT_SURFACE
      vec2 coord=vec2(laneUV.x,laneUV.y*.32258);
    #else
      vec2 coord=vec2(laneUV.x*lanes,laneUV.y*.32258);
    #endif
    vec2 cell=floor(coord);
    vec3 repair=fract(cell.xyx*vec3(.1031,.103,.0973)+.374);
    repair+=dot(repair,repair.yzx+33.33);
    repair=fract((repair.xxy+repair.yzz)*repair.zyx);
    vec2 metres=vec2(3.54,31.);
    vec2 bounds=(fract(coord)-(.27+repair.yz*.46))*metres;
    float antialias=clamp(max(fwidth(bounds.x),fwidth(bounds.y)),.009,.28);
    vec2 edge=abs(bounds)-vec2(.21+.467*repair.z,.35+repair.y*1.71);
    float scar=max(edge.x,edge.y)+.026*(rough-.58);
    float repairMask=(1.-smoothstep(.095,.16,repair.x))*(1.-smoothstep(32.,79.,length(vViewPosition)));
    float patchArea=(1.-smoothstep(-antialias,antialias,scar))*repairMask;
    float seal=(1.-smoothstep(.004,.022+antialias,abs(scar)))*repairMask*min(1.,.014/antialias);
    #ifdef CEMENT_SURFACE
      outgoingLight*=1.+.109*patchArea-.29*seal;
    #else
      outgoingLight*=1.-.166*patchArea-.245*seal;
    #endif
    rough=clamp(rough+.08*patchArea-.25*seal,.09,1.);
  #endif
  #ifdef LINK_DECK
    // Tyres carry loose aggregate onto the first metres of the sealed
    // road. Vary its reach over the width so the surface change does not
    // look like two flat tiles meeting at a perfectly straight edge.
    vec2 ends=abs(laneUV.y*10.-linkLimits);
    float limit=min(ends.x,ends.y);
    float carry=0.;
    if(limit<5.){
      float fringe=.23*sin(laneUV.x*22.)+.16*sin(laneUV.x*64.)+(rough-.61)*.97;
      float dust=1.-smoothstep(.06,2.63+fringe+.89*(1.-track),limit);
      carry=clamp(dust*(.914+fringe*.32),0.,1.);
      #ifdef CEMENT_SURFACE
        vec3 soil=vec3(.761,.45,.215);
      #else
        vec3 soil=vec3(2.53,2.09,1.47);
      #endif
      outgoingLight*=mix(vec3(1.),soil*clamp(1.+delta*1.4,.81,1.26),carry);
      rough=mix(rough,.87,carry);
    }
  #endif
  float wet=climate.z*laneUV.z*(.37+.63*noiseWet);
  #ifdef LOOSE_SURFACE
    // Rain collects first in deep hollows. The sediment tint encodes the
    // depression already, so this needs no additional map or reflection pass.
    float hollow=smoothstep(.14,.295,.784-vColor.r+delta*.31)*(1.-smoothstep(.40,.5,rut));
    outgoingLight*=mix(vec3(1.),vec3(.73,.675,.664),hollow);
    float pool=climate.z*laneUV.z*hollow;
    outgoingLight*=mix(vec3(1.),vec3(.60,.531,.463),wet);
    outgoingLight+=wet*wet*fresnel*(1.-rough)*vec3(.088,.105,.126)*climate.x;
    vec3 silt=mix(vec3(.078,.057,.038),vec3(.27,.31,.32),fresnel*.78);
    outgoingLight=mix(outgoingLight,silt*(.05+.8*climate.x),pool*.73);
  #else
    // Water fills the pores, reducing diffuse scatter. Specular light is
    // applied separately at the water/air interface in wet.js.
    outgoingLight*=1.-wet*.64;
    #ifdef FINE_SURFACE
      // Small normal perturbation for the direct highlight only. Use the
      // filtered slope, not dFdx of colour, to avoid sparkling on the horizon.
      vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
      nWorld.xz+=mineral.xy*.18*rough*closeUp;
      vec3 ray=reflect(-inverseTransformDirection(eye,viewMatrix),normalize(nWorld));
      float glaze=.043+.265*(1.-rough);
      float glint=pow(max(0.,dot(ray,solarAxis)),mix(52.,16.,rough));
      outgoingLight+=laneUV.z*fresnel*glaze*(.135+.85*wet)*climate.x*
                     (vec3(.12,.17,.21)+glint*vec3(.69,.52,.31)*(1.-.93*climate.z));
    #endif
  #endif
`
