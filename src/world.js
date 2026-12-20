import * as T from 'three'
import {clamp,mix,at,points,offset,n,current,length} from './track.js'
import {canvasMap} from './car.js'
import lakeLand from './data/lake/land.bin'
import lakeTri from './data/lake/tri.bin'
import lakeTrees from './data/lake/trees.bin'
import qinLand from './data/qin/land.bin'
import qinTri from './data/qin/tri.bin'
import qinTrees from './data/qin/trees.bin'
import ringLand from './data/ring/land.bin'
import ringTri from './data/ring/tri.bin'
import ringTrees from './data/ring/trees.bin'
import xianeLand from './data/xiane/land.bin'
import xianeTri from './data/xiane/tri.bin'
import xianeTrees from './data/xiane/trees.bin'
import xianeWater from './data/xiane/water.bin'
import xianePool from './data/xiane/pool.bin'
const fields={lake:[lakeLand,lakeTri,lakeTrees],qin:[qinLand,qinTri,qinTrees],ring:[ringLand,ringTri,ringTrees],xiane:[xianeLand,xianeTri,xianeTrees]}
const onBridge=m=>[[365,1045],[2060,2395],[2520,2696],[3385,3554],[4060,4435],[5070,5540],[6700,6985]].some(([lo,hi])=>m>=lo&&m<=hi)
const tunnel=m=>m>=4500&&m<5028
const plants=[
 [0xffd4d1,0xe5a9ac,0xc1ca63,0xbad951,0x9dc653,0x80ad41,0x75a13a,0x648939,0x537237,0x355632,0x254838],
 [0x788d27,0x6d9034,0x96ad35,0x86a535,0x6b8f31,0x548333,0x42722b,0x3e6120,0x39532a,0x254831,0x193c32],
 [0xd34a16,0xbf3611,0xea7713,0xe69718,0xeab52a,0xbc9122,0x858831,0x6b812d,0x485d27,0x344e2e,0x234334],
 [0xb6aeaa,0xc4bcaf,0xd1ccc1,0xbdb6ad,0xb0acaa,0xb1aca3,0x9e978b,0xb6aea9,0x4a695b,0x365242,0x294536]
]
let season,ring,xiane,driving
const col=c=>new T.Color(c)
const tau=2*Math.PI
let seed=83294
export const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
const pick=arr=>arr[Math.floor(rnd()*arr.length)]
const attr=(a,k)=>new T.Float32BufferAttribute(a,k)
export function atmosphere(scene){
  const sun=new T.DirectionalLight([0xffefd4,0xfff6e2,0xffe1b1,0xf4f9ff][season],season===3?1.8:2.44)
  sun.position.set(-37,51,21)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-39,right:39,top:39,bottom:-39,near:.1,far:158})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00024;sun.shadow.normalBias=.028
  scene.add(sun,sun.target,new T.HemisphereLight(0xfff8f2,0x9da6bd,1.52))
  
  scene.fog=new T.FogExp2(season===3?0xc3d3e0:0xacc8dc,[.00061,.00053,.00051,.00082][season])
  scene.background=col(0xaccddd)
  const sky=new T.Mesh(new T.SphereGeometry(6600,48,32),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{time:{value:0}},
    vertexShader:`varying vec3 dir; void main(){
      dir=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec3 dir;uniform float time;
    float hash(vec2 p){
      vec3 p3=fract(vec3(p.xyx)*.1031);
      p3+=dot(p3,p3.yzx+33.33);
      return fract((p3.x+p3.y)*p3.z);
    }
    float noise(vec2 p){
      vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
      return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
    }
    void main(){
      vec3 d=normalize(dir);
      float e=max(0.,d.y);
      vec3 rgb=mix(vec3(.89,.865,.78),vec3(.205,.51,.81),smoothstep(-.05,.31,e));
      rgb=mix(rgb,vec3(.04,.21,.52),smoothstep(.32,.95,e));
      vec2 uv=d.xz*2.3/(.05+e)+time*.0038;
      float f=noise(uv)*.51+noise(uv*2.35)*.24+noise(uv*4.7)*.13+noise(uv*9.3)*.08+noise(uv*18.6)*.04;
      rgb=mix(rgb,vec3(1.,.974,.92),smoothstep(.49,.79,f)*smoothstep(.005,.115,e)*.95);
      float sun=max(dot(d,normalize(vec3(-.82,.365,.465))),0.);
      rgb+=vec3(1.,.735,.41)*(.38*pow(sun,10.)+.82*pow(sun,130.)+2.*pow(sun,2300.));
      gl_FragColor=vec4(rgb,1.);
      #include <colorspace_fragment>
    }`
  }))
  sky.renderOrder=-50;sky.frustumCulled=false;scene.add(sky)
  return {sky,sun}
}

class Batch{
  pos=[];color=[];uv=[]
  quad(a,b,c,d,color,u=0,v=0,u1=1,v1=1){
    for(const p of [a,b,c,a,c,d]){
      this.pos.push(...p);this.color.push(color.r,color.g,color.b)
    }
    this.uv.push(u,v,u1,v,u1,v1,u,v,u1,v1,u,v1)
  }
  draw(scene,material,cast=false){
    const g=new T.BufferGeometry()
    g.setAttribute('position',attr(this.pos,3))
    g.setAttribute('color',attr(this.color,3))
    g.setAttribute('uv',attr(this.uv,2));g.computeVertexNormals()
    const m=new T.Mesh(g,material)
    m.castShadow=cast;m.receiveShadow=true;scene.add(m);return m
  }
}
const vc=()=>new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
const patch=(x,z)=>Math.sin(x*.017+z*.009)+Math.sin(z*.031+x*.021)+Math.sin(x*.046-z*.025)*.58+Math.sin(z*.121+x*.083)*.35
function terrain(scene){
  const [land,tri]=fields[current.key]
  const palette=plants[season].slice(2).map(col)
  const a=new Int16Array(land.buffer,land.byteOffset,land.length/2)
  const g=new T.BufferGeometry(),pos=[],colors=[],uv=[]
  for(let i=0;i<a.length;i+=4){
    const x=a[i]*.25,z=a[i+1]*.25,y=a[i+2]*.05,d=a[i+3]*.1
    pos.push(x,y,z)
    uv.push(x/26,z/26)
    const v=patch(x,z)+rnd()*1.2-.6
    const c=palette[clamp(Math.round(4.4+v*1.4),0,7)].clone()
    c.lerp(col(0x41533e),clamp((d-90)/510,.09,.88)).multiplyScalar(.67+rnd()*.39)
    if(d<15)c.lerp(col(d<6?0x947960:[0x7a8836,0x586436,0x907443,0xd9e2e9][season]),clamp((16-d)*.085,0,1))
    if(season===3)c.lerp(col(0xe4edf4),clamp(.91-d*.00058,.38,.95))
    if(ring&&d<16)c.set(0x747570)
    if(xiane&&y< -36&&y> -42&&d>5)c.lerp(col(0x9d9273),.75)
    colors.push(c.r,c.g,c.b)
  }
  g.setAttribute('position',attr(pos,3));g.setAttribute('color',attr(colors,3))
  const U=a.length/4>=65536?Uint32Array:Uint16Array
  const idx=new U(tri.buffer,tri.byteOffset,tri.byteLength/U.BYTES_PER_ELEMENT)
  g.setIndex(new T.BufferAttribute(idx,1));g.computeVertexNormals()
  g.setAttribute('uv',attr(uv,2))
  const ground=vc()
  let state=1781
  const rand=()=>((state=Math.imul(state,16807)>>>0)/4294967296)
  ground.map=canvasMap(512,512,(c,w,h)=>{
    c.fillStyle='#fff';c.fillRect(0,0,w,h)
    for(let i=0;i<33000;i++){
      c.fillStyle=i%2?'#46341735':'#31312120'
      const r=rand()**5*7+1
      c.fillRect(rand()*w,rand()*h,r,r*.65)
    }
  })
  ground.map.wrapS=ground.map.wrapT=T.RepeatWrapping
  const mesh=new T.Mesh(g,ground);mesh.receiveShadow=true;scene.add(mesh)
  if(current.key==='lake'||xiane){
    const water=new T.ShaderMaterial({
      uniforms:{time:{value:0},deep:{value:col(season===3?0x608b9c:0x217e7c)}},
      vertexShader:`varying vec3 wp;
        void main(){wp=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
      fragmentShader:`uniform float time;
        uniform vec3 deep;
        varying vec3 wp;
        void main(){
          vec3 eye=cameraPosition-wp;
          float d=length(eye),f=clamp(normalize(eye).y,0.,1.);
          vec2 q=wp.xz;
          float ripple=sin(q.x*1.52+sin(q.y*.56+time)+time*.9)+.7*sin(q.y*3.7+q.x*.73-time*.77)+.64*cos(q.x*3.72-q.y*2.6+time);
          float reflection=1.-smoothstep(.05,.41,f+.035*ripple);
          vec3 color=mix(deep,vec3(.38,.63,.78),reflection*.67);
          color+=.019*ripple+.12*smoothstep(1.88,2.33,ripple);
          color=mix(color,vec3(.46,.61,.71),smoothstep(280.,1800.,d));
          gl_FragColor=vec4(color,1.);
          #include <colorspace_fragment>
        }`
    })
    if(xiane){
      water.side=T.DoubleSide
      for(const [src,level] of [[xianeWater,-40.65],[xianePool,-78.6]]){
        const data=new Int16Array(src.buffer,src.byteOffset,src.length/2)
        const verts=[]
        for(let i=0;i<data.length;i+=2)verts.push(data[i]*.25,level,data[i+1]*.25)
        const surface=new T.BufferGeometry()
        surface.setAttribute('position',attr(verts,3))
        scene.add(new T.Mesh(surface,water))
      }
      return water.uniforms.time
    }
    const lake=new T.Mesh(new T.PlaneGeometry(5650,2200),water)
    lake.rotation.x=-Math.PI/2;lake.position.set(-2280,-40.65,-2500);scene.add(lake)
    const reeds=new Batch()
    for(let i=0;i<1050;i++){
      const m=length-38-rand()*543
      const p=at(m)
      if(Math.sin(m*.081)<.12)continue
      const [x,,z]=offset(p,-6.9-(40.65+p.y)/.68-rand()*6)
      const h=.4+rand()*1.17
      reeds.quad([x-.12,-40.92,z],[x+.13,-40.92,z],[x+.08,-40.65+h,z+.04],[x,-40.62+h,z+.05],col([0x8ca244,0x546930,0xb89451,0xbea88a][season]))
    }
    reeds.draw(scene,vc())
    return water.uniforms.time
  }
}
function asphaltTexture(){
  const tx=canvasMap(1024,1024,(c,w,h)=>{
    const img=c.createImageData(w,h)
    for(let x=0;x<w;x++){
      const f=x/w
      const wear=[.132,.36,.64,.868].reduce((t,p)=>t+Math.exp(-((f-p)**2)/.0025),0)
      let value=100-11*wear+1.2*Math.sin(f*124)+2*rnd()+9*Math.pow(Math.abs(f-.5)*2,8)
      for(let y=0;y<h;y++){
        const i=(y*w+x)*4, v=value+(rnd()-.5)*29+(rnd()>.991?rnd()*42:0)
        img.data[i]=v-4;img.data[i+1]=v-2;img.data[i+2]=v;img.data[i+3]=255
      }
    }
    c.putImageData(img,0,0)
    for(let i=0;i<500;i++){
      c.strokeStyle='rgba(37,30,23,.11)';c.lineWidth=rnd()*1.7+.3
      let x=rnd()*w,y=rnd()*h
      c.beginPath();c.moveTo(x,y)
      for(let j=0;j<6;j++){x+=rnd()*6-2;y+=rnd()*6;c.lineTo(x,y)}
      c.stroke()
    }
  })
  tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.anisotropy=8;return tx
}
function cube(batch,p,u,y,w,h,l,c,along=0){
  const pt=(a,b,d)=>{let v=offset(p,u+a,y+b);return [v[0]+p.s*(along+d),v[1],v[2]-p.c*(along+d)]}
  const row=b=>[pt(-w/2,b,-l/2),pt(w/2,b,-l/2),pt(w/2,b,l/2),pt(-w/2,b,l/2)]
  const a=row(0),b=row(h)
  batch.quad(...b,c)
  for(let j=0;j<4;j++){const k=(j+1)%4;batch.quad(a[j],a[k],b[k],b[j],c)}
}
function roads(scene){
  const hw=current.halfWidth,inset=3.6-hw
  const asphalt=new T.MeshLambertMaterial({map:asphaltTexture(),vertexColors:true,side:T.DoubleSide})
  const plain=vc(), white=col(0xfaf5df),yellow=col(0xffb419),zinc=col(0xb7bfc1),steel=col(0x697478),dark=col(0x242b2c)
  const signTex=canvasMap(512,256,(c,w,h)=>{
    c.fillStyle='#ffba0a';c.fillRect(0,0,w,h);c.fillStyle='#151820';c.fillRect(5,5,w-10,h-10)
    c.fillStyle='#ffbd13';c.fillRect(12,12,w-24,h-24);c.fillStyle='#10141b'
    for(let i=0;i<3;i++){
      c.save();c.translate(38+i*154,28);c.beginPath()
      for(let [x,y] of [[0,0],[65,0],[138,100],[65,200],[0,200],[72,100]])c.lineTo(x,y)
      c.fill();c.restore()
    }
  })
  const chevrons=new T.MeshLambertMaterial({map:signTex,side:T.DoubleSide})
  const tiles=[]
  const masonry=vc()
  masonry.map=canvasMap(512,256,(c,w,h)=>{
    c.fillStyle='#837d73';c.fillRect(0,0,w,h)
    for(let y=0;y<h;y+=32)for(let x=(y%64?-32:0);x<w;x+=64){
      let v=189+((x*161+y*3711)>>>2)%61
      c.fillStyle='rgb('+v+','+v+','+v+')';c.fillRect(x+1,y+1,62,30)
      c.fillStyle='#5b503840';c.fillRect(x+1,y+27,62,4)
      c.fillStyle='#fff6';c.fillRect(x+1,y+1,62,2)
    }
  })
  masonry.map.wrapS=masonry.map.wrapT=T.RepeatWrapping
  for(let start=0;start<n-1;start+=80){
    const group=new T.Group();scene.add(group)
    const road=new Batch(),marks=new Batch(),rail=new Batch(),signs=new Batch(),wallFace=new Batch()
    for(let i=start;i<Math.min(start+80,n-1);i++){
      let p=points[i],q=points[i+1]
      function ribbon(layer,l,r,y0,y1,color){
        layer.quad(offset(p,l,y0),offset(p,r,y1),offset(q,r,y1),offset(q,l,y0),color,0,i/5,1,(i+1)/5)
      }
      const bore=ring&&tunnel(i*2),span=ring&&onBridge(i*2)
      ribbon(road,-hw,hw,0,0,xiane?col(0xfff6e7).multiplyScalar(i%8<4?1.48:1.54):col(bore?0xb9bac2:0xe5e7ee))
      if(xiane){
        if(i%2===0)cube(marks,p,0,.004,hw*2,.004,.027,col(0x655f57))
        if(2*i>length-221&&2*i<length-42){
          for(const side of [-1,1]){
            const edge=side*(hw+.64)
            ribbon(rail,edge,edge,-2.35,-.02,col(0x92908a))
            ribbon(rail,edge,edge,-.02,.52,col(0xc6c4b8))
            if(i%2===0)cube(rail,p,edge,-.13,.21,1.02,.26,col(0xdcdacf))
            ribbon(rail,edge,edge,.76,.91,col(0xdbd8ce))
          }
          ribbon(rail,-hw-.64,hw+.64,-2.35,-2.35,steel)
          if(i%13===0)cube(rail,p,0,-15,2.3,13,2.14,col(0x9f9a90))
        }
      }else if(i%6<3||Math.abs(p.bend)>.012)ribbon(marks,-.072,.072,.013,.013,ring?white:yellow)
      if(ring){
        const s=driving,u=-8.53*s
        ribbon(road,u-4.15,u+4.15,0,0,col(0xd9dde3))
        for(let edge of [-3.43,3.3])ribbon(marks,u+edge,u+edge+.13,.02,.02,white)
        if(i%6<3)ribbon(marks,u-.07,u+.07,.02,.02,white)
        ribbon(rail,-12.55*s,-12.55*s,-.2,1.07,zinc)
        ribbon(rail,-4.2*s,-4.2*s,-.14,.99,col(0xb3b1aa))
        if(!bore&&i%2===0)cube(rail,p,-4.21*s,.94,.18,.55,.36,col(0x356345))
        if(span){
          ribbon(rail,-12.57*s,-12.57*s,-1.6,0,steel)
          ribbon(rail,4.38*s,4.38*s,-1.6,0,steel)
          ribbon(rail,-12.57*s,4.38*s,-1.6,-1.6,steel)
          if(i%16===0)for(const x of [0,u]){
            cube(rail,p,x,-68,1.9,65.4,2.32,col(0x9a9690))
            cube(rail,p,x,-3.25,7.55,2.15,3.81,steel)
          }
        }
        if(bore){
          for(const center of [u,0]){
            for(const k of [-1,1]){
              if(center===u&&k===s)continue
              const wall=center+k*4.46
              ribbon(rail,wall,wall,0,4.6,col(0xaaa797))
              ribbon(rail,wall-k*.03,wall-k*.03,1.25,1.84,col(0x186d76))
              ribbon(rail,wall,center+k*2.55,4.6,6.44,col(0x5c6062))
              if(i%4===0)cube(rail,p,center+k*2.26,6.2,.39,.21,4.55,col(0xfffad3).multiplyScalar(3))
              if(!tunnel(2*i-2)||!tunnel(2*i+2)){
                cube(rail,p,center+k*4.5,-.3,.59,7.83,.9,col(0xaba698))
                cube(rail,p,center,6.44,9,1.3,.88,zinc)
              }
            }
            ribbon(rail,center-2.55,center+2.55,6.44,6.44,col(0x3f4650))
          }
        }
      }
      if((ring&&!bore||current.key==='lake'&&i<480)&&i%16===0){
        for(const side of [-1,1]){
          const u=side*(ring&&side!==driving?12.8:4.43)
          cube(rail,p,u,-.45,.126,8.05,.13,steel)
          cube(rail,p,u-side*.87,7.52,1.86,.09,.084,steel)
          cube(rail,p,u-side*1.89,7.42,.96,.133,.32,white)
        }
      }
      for(const side of [-1,1]){
        ribbon(marks,(hw-.3)*side,(hw-(xiane?.21:.168))*side,.014,.014,white)
        ribbon(road,hw*side,(hw+.83)*side,0,-.06,col(0xffe4be))
        if(bore)continue
        ribbon(marks,(hw+.82)*side,(hw+.95)*side,-.054,-.95,col(0x776551))
        const u=(hw+.49)*side
        const wall=!ring&&p.side*side>.265
        if(wall){
          const top=(4.58-inset)*side,back=(5.75-inset)*side,lip=(4.44-inset)*side
          wallFace.quad(offset(p,u,-.16),offset(q,u,-.16),offset(q,top,1.53),offset(p,top,1.53),col(0x948e85),i*.5,0,(i+1)*.5,1)
          ribbon(rail,top,back,1.53,-.5,col(0x887966))
          ribbon(rail,lip,lip,1.45,1.58,col(0xadaba2))
          ribbon(rail,lip,lip+.35*side,1.58,1.58,col(0xb6b2a9))
          ribbon(rail,u,u+side*.025,.13,.22,white)
          for(const [end,neighbor] of [[p,points[i-1]],[q,points[i+1]]]){
            if(!neighbor||neighbor.side*side<=.265)
              rail.quad(offset(end,u,-.16),offset(end,lip,1.58),offset(end,lip+.35*side,1.58),offset(end,back,-.5),col(0x857b67))
          }
        }else{
          ribbon(rail,u,u+side*.025,.46,.76,zinc)
          ribbon(rail,u-.033*side,u-.033*side,.565,.62,steel)
          ribbon(rail,u,u+side*.155,.76,.76,col(0xe3e3de))
          if(i%2===0){
            cube(rail,p,(4.19-inset)*side,-.22,.117,1.03,.116,steel)
            if(i%4===0){
              cube(rail,p,(4.16-inset)*side,.765,.10,.151,.06,white)
              cube(rail,p,(4.16-inset)*side,.794,.087,.078,.064,yellow)
            }
          }
        }
        if(Math.abs(p.bend)>.024&&p.bend*side<0&&i%5===0){
          const post=(4.17-inset)*side
          cube(rail,p,post+.085*side,-.14,.066,2.28,.067,steel)
          const v=(k,y)=>{let f=offset(p,post,y);return [f[0]+p.s*k,f[1],f[2]-p.c*k]}
          signs.quad(v(-.69,1.62),v(.69,1.62),v(.69,2.31),v(-.69,2.31),white)
        }
      }
    }
    if(wallFace.pos.length)wallFace.draw(group,masonry,true)
    road.draw(group,asphalt);marks.draw(group,plain);rail.draw(group,plain,true)
    if(signs.pos.length)signs.draw(group,chevrons,true)
    tiles.push({p:points[Math.min(n-1,start+40)],group})
  }
  tiles.signTex=signTex
  return tiles
}

// Geometry shared by all instances in a vegetation LOD.
function model(parts){
  const v=[],c=[]
  for(const [geom,x,y,z,w,h,d,color,jitter] of parts){
    const g=geom.index?geom.toNonIndexed():geom,a=g.attributes.position
    for(let i=0;i<a.count;i++){
      const X=a.getX(i),Y=a.getY(i),Z=a.getZ(i),k=1+(jitter||0)*Math.sin(X*16+Y*7+Z*37)
      v.push(x+X*w*k,y+Y*h*k,z+Z*d*k)
      const scale=1+Y*.24
      c.push(color.r*scale,color.g*scale,color.b*scale)
    }
  }
  let geo=new T.BufferGeometry();geo.setAttribute('position',attr(v,3));geo.setAttribute('color',attr(c,3))
  geo.computeVertexNormals();return geo
}
function forest(scene){
  const trees=fields[current.key][2],winter=season===3
  const data=new Int16Array(trees.buffer,trees.byteOffset,trees.length/2)
  const trunk=[new T.CylinderGeometry(.014,.031,.64,5),0,.18,0,1,1,1,col(0x574437)]
  let oak=[trunk],pine=[trunk],brush=[]
  for(let i=0;i<8;i++){
    const t=i*2.4,k=i===0?0:.145
    oak.push([new T.IcosahedronGeometry(1,0),Math.cos(t)*k,i===0?.806:.439+i*.044,Math.sin(t)*k,.217,.259,.201,col(i<3?0xfff6e4:0xe8e2cb),.29])
    if(i>0&&i<5){
      const arm=new T.CylinderGeometry(.007,.017,.35,4)
      arm.rotateZ(-.53);arm.rotateY(-t)
      oak.push([arm,.083*Math.cos(t),.363,.083*Math.sin(t),1,1,1,col(0x584233)])
    }
  }
  for(let i=0;i<5;i++)pine.push([new T.ConeGeometry(1,1,8),0,.373+i*.12,0,.24-i*.03,.43-i*.02,.24-i*.03,col(i<2?0xc5c4b0:0xffffff),.17])
  for(let i=0;i<6;i++)brush.push([new T.ConeGeometry(.058,.75,3),Math.cos(i*2.4)*.2,.32,Math.sin(i*2.4)*.2,1,.7+rnd()*.7,1,col(0xfff3c1),.3])
  const far=model([[new T.IcosahedronGeometry(1,0),0,.37,0,.46,.60,.43,col(0xffffff),.16]])
  const shrub=model([[new T.DodecahedronGeometry(1),0,.28,0,.63,.50,.58,col(0xdac996),.27],
    [new T.IcosahedronGeometry(1),.49,.24,.17,.39,.49,.46,col(0xffe3a2),.29],
    [new T.IcosahedronGeometry(1),-.34,.36,-.26,.47,.62,.43,col(0xfbe7b1),.34]])
  const stone=model([[new T.DodecahedronGeometry(1),0,.03,0,.77,.61,.74,col(0xf1ece8),.24]])
  // Visible branching in winter. Use the same trunk positions in every season.
  const dormant=[[new T.CylinderGeometry(.008,.028,.99,5),0,.37,0,1,1,1,col(0x634c3d)]]
  for(let i=0;i<9;i++){
    const a=i*2.4,co=Math.cos(a),si=Math.sin(a),y=.255+i*.048
    const limb=new T.CylinderGeometry(.004,.013,.36,4)
    limb.rotateZ(-.75);limb.rotateY(-a)
    dormant.push([limb,.119*co,y+.13,.119*si,1,1,1,col(0x655749)])
    const fork=new T.CylinderGeometry(.002,.007,.231,3)
    fork.rotateZ(-.19);fork.rotateY(-a)
    dormant.push([fork,.183*co,y+.28,.183*si,1,1,1,col(0x857668)])
  }
  if(winter)for(let i=0;i<5;i++){
    const cap=new T.ConeGeometry(1,1,8)
    pine.push([cap,0,.415+i*.12,0,.21-i*.026,.38-i*.017,.21-i*.026,new T.Color(3,3,3),.135])
  }
  const slender=[trunk]
  for(let j=0;j<4;j++)slender.push([new T.IcosahedronGeometry(1),Math.cos(j*2)*.051,.389+j*.163,Math.sin(j*2)*.046,.141,.265,.153,col(0xfff6df),.21])
  const near=[model(winter?dormant:oak),model(pine),model(brush),shrub,stone,model(winter?dormant:slender)]
  const mat=vc(),sections=new Map(),obj=new T.Object3D()
  if(winter)mat.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\n if(color.r>1.5) vColor.rgb=vec3(.84,.9,.97);')
  }
  const colors=plants[season].map(col)
  const size=108
  for(let i=0;i<data.length;i+=4){
    let x=data[i]*.25,z=data[i+1]*.25,y=data[i+2]*.05,d=data[i+3]*.1
    let X=Math.floor(x/size),Z=Math.floor(z/size),key=X+Z*1000
    if(!sections.has(key))sections.set(key,{x:(X+.5)*size,z:(Z+.5)*size,buckets:[[],[],[],[],[],[]]})
    const tile=sections.get(key)
    const idx=clamp(Math.floor(5.1+patch(x,z)*2.25+(rnd()-.5)*5),0,10)
    const conifer=idx>=8||rnd()<clamp(.07+(y-70)/1420,.035,.48)
    const poplar=!conifer&&y<48&&idx%3===0
    const h=(conifer?6+rnd()*8:poplar?7+rnd()*6:4+rnd()*6)*clamp(.6+d*.005,.77,1.81)
    const shade=season===0&&(y>215||idx<2&&x%5<2)?Math.max(2,idx):idx
    const color=(conifer?colors[8+Math.floor(rnd()*3)]:colors[shade]).clone().multiplyScalar(.72+rnd()*.56)
    tile.buckets[poplar?5:+conifer].push([x,y,z,h,rnd()*tau,color])
    if(d<52){
      const v=Math.abs(Math.sin(x*10+z*2.84))
      if(v<.32)tile.buckets[4].push([x,y,z,1.03+4.25*v,x,col(0x80766b)])
      if(v>.18)tile.buckets[3].push([x+.55,y-.04,z-.73,1.31+1.6*v,z,colors[3+Math.floor(v*6)]])
    }
  }
  for(let j=0;j<n;j++){
    let p=points[j]
    if(ring){
      if(j%7===0&&!onBridge(j*2)&&!tunnel(j*2))for(const side of [-1,1]){
        const [x,y,z]=offset(p,(side===driving?6.6:14.2)*side,-.21)
        const key=Math.floor(x/size)+Math.floor(z/size)*1000
        const tile=sections.get(key)
        if(tile)tile.buckets[5].push([x,y,z,7.6+rnd()*2,j,col([0x9ccc4b,0x6a9337,0xffbf13,0xbdb4a2][season])])
      }
      continue
    }
    if(current.key==='lake'&&j<205||xiane&&j*2>length-220)continue
    for(const side of [-1,1])for(let t=0;t<2;t++){
      const [x,y,z]=offset(p,side*(current.halfWidth+1.23+rnd()*.55),-.29)
      let tile=sections.get(Math.floor(x/size)+Math.floor(z/size)*1000)
      if(tile)tile.buckets[2].push([x+p.s*rnd()*2,y,z-p.c*rnd()*2,.3+rnd()*.85,rnd()*tau,colors[3+Math.floor(rnd()*5)]])
    }
  }
  function inst(geo,list,cast){
    const mesh=new T.InstancedMesh(geo,mat,list.length)
    list.forEach(([x,y,z,h,angle,color],i)=>{
      obj.position.set(x,y,z);obj.rotation.y=angle
      const crown=geo===near[1]||geo===near[0]?1+.211*Math.cos(5*angle):1
      obj.scale.set(h*crown,h,h*crown);obj.updateMatrix()
      mesh.setMatrixAt(i,obj.matrix);mesh.setColorAt(i,color)
    })
    mesh.castShadow=cast;mesh.receiveShadow=cast;scene.add(mesh);mesh.visible=false;return mesh
  }
  for(const t of sections.values()){
    t.lo=inst(far,t.buckets[0].concat(t.buckets[1],t.buckets[5]),false)
    t.hi=[]
    if(t.buckets[2].length||t.buckets[0].length>240||ring&&t.buckets[5].length){
      for(let j=0;j<near.length;j++)if(t.buckets[j].length)t.hi.push(inst(near[j],t.buckets[j],true))
    }
    delete t.buckets
  }
  return sections
}

// Reservoir viewed from the lower switchbacks and then from beside the crest.
function dam(scene){
  const b=new Batch(),concrete=col(0xbab4a6),cap=col(0xe1ddcf),steel=col(0x556364)
  const origin={x:-960,y:-28.3,z:1336,c:Math.cos(.149),s:-Math.sin(.149),bank:0}
  const vertex=(u,h,d)=>[origin.x+u*origin.c-d*origin.s,origin.y+h,origin.z+u*origin.s+d*origin.c]
  // Sloping masonry wings, recessed central overfall, and crest walkway.
  for(const [lo,hi,spill] of [[-76,-30,false],[-30,30,true],[30,76,false]]){
    const profile=spill?[[0,-63.7],[0,-6.7],[6,-6.7],[10,-9],[14,-16],[37,-47],[45,-50],[46,-63.7]]:
      [[0,-63.7],[0,0],[7,0],[7,-12],[38,-63.7]]
    const count=spill?10:6
    for(let j=1;j<profile.length;j++){
      const [z,y]=profile[j-1],[zz,yy]=profile[j]
      for(let i=0;i<count;i++){
        const a=mix(lo,hi,i/count),c=mix(lo,hi,(i+1)/count)
        b.quad(vertex(a,y,z),vertex(c,y,z),vertex(c,yy,zz),vertex(a,yy,zz),
          col(spill?0x918e84:0xb0ab9f).multiplyScalar(.86+(i%3)*.065))
      }
    }
    for(const u of [lo,hi])for(let j=1;j<profile.length;j++){
      const [z,y]=profile[j-1],[zz,yy]=profile[j]
      b.quad(vertex(u,y,z),vertex(u,yy,zz),vertex(u,-63.7,zz),vertex(u,-63.7,z),concrete)
    }
  }
  cube(b,origin,0,-1.2,60,1.2,7,concrete,-3.5)
  for(let j=-30;j<=30;j+=10)cube(b,origin,j,-9,1.3,9,8,concrete,-4)
  for(const d of [0,6.9]){
    cube(b,origin,0,.76,152,.24,.25,cap,-d)
    for(let u=-76;u<=76;u+=4)cube(b,origin,u,0,.25,.8,.25,cap,-d)
  }
  for(let u=-65;u<75;u+=22){
    cube(b,origin,u,0,.13,5,.13,steel,-1)
    cube(b,origin,u,4.86,.3,.16,1.7,cap,-1.66)
  }
  for(const u of [-50,47]){
    cube(b,origin,u,0,6.7,3.7,4.5,cap,-3.56)
    cube(b,origin,u,1.32,5.9,1.65,4.61,col(0x3a575f),-3.56)
    cube(b,origin,u,3.67,7.45,.45,5.42,steel,-3.56)
  }
  b.draw(scene,vc(),true)
}
function homes(scene){
  const buildings=new Batch()
  if(!ring)for(let i=0;i<n;i+=10+Math.floor(rnd()*12)){
    if(current.key==='lake'&&(i<203||i>1380&&i<2610||i>2850&&i<4940))continue
    if(current.key==='qin'&&i>2450)continue
    if(xiane&&!(i>850&&i<1090||i>1250&&i<1780||i>2360&&i<2640||i>3300&&i<3410))continue
    const p=points[i],s=current.key==='lake'&&i>5150?1:rnd()>.5?-1:1
    if(Math.abs(p.side)>(xiane?.32:.18)||Math.abs(p.bend)>.019)continue
    const u=s*(10+rnd()*10),h=rnd()>.49?6:3.3,w=6+rnd()*2,d=6+rnd()*6
    const wall=col(pick([0xf2dfc8,0xe2d8c4,0xd9ccaa,0xb5997e]))
    cube(buildings,p,u,-5,w,h+5,d,wall)
    const roof=col(pick([0x434852,0x363937,0x475962,0x8c5041]))
    for(let k=0;k<6;k++)cube(buildings,p,u,h+k*.25,w*(1-k*.158)+.7,.26,d+.8,roof)
    for(let j=0;j<3;j++)for(let f=0;f<h-1;f+=2.85)
      cube(buildings,p,u-s*w*.5,1+f,.09,1.37,1.17,col(0x465156),(j-1)*2.35)
  }
  buildings.draw(scene,vc(),true)
  if(xiane){dam(scene);return}
  if(current.key==='qin')return
  const facade=canvasMap(128,256,(c,w,h)=>{
    c.fillStyle='#d5d1c3';c.fillRect(0,0,w,h)
    for(let j=0;j<8;j++)for(let k=0;k<4;k++){
      c.fillStyle=pick(['#466071','#436071','#71909e','#8599a1'])
      c.fillRect(k*32+5,j*32+8,21,17)
      c.fillStyle='#969c9e';c.fillRect(k*32+5,j*32+25,22,3)
    }
  })
  const block=new T.BoxGeometry(1,1,1),mat=new T.MeshLambertMaterial({map:facade})
  const towers=[]
  for(let i=5;i<(ring?n:231);i+=ring?23:16){
    if(ring&&(i<438||tunnel(2*i)))continue
    for(let j=0;j<(ring?4:2);j++){
      const p=points[i],side=ring?1:(j?1:-1)
      const dist=ring?75+rnd()*65+j*92:22+rnd()*12
      const [x,y,z]=offset(p,dist*side)
      const size=ring?16+rnd()*17:13+rnd()*9
      const h=ring?28+rnd()*60:15+rnd()*22
      const obj=new T.Object3D()
      obj.position.set(x,ring?-97+h*.5:y+h*.5-5,z)
      obj.rotation.y=-p.yaw;obj.scale.set(size,h,size*.76);obj.updateMatrix()
      towers.push(obj.matrix)
    }
  }
  const city=new T.InstancedMesh(block,mat,towers.length)
  towers.forEach((m,i)=>{city.setMatrixAt(i,m);city.setColorAt(i,col(pick([0xf4eee2,0xd6dedc,0xe3c2a4,0xc4d3e2])))})
  city.castShadow=true;city.receiveShadow=true;scene.add(city)
  if(ring){
    const water=new T.Mesh(new T.PlaneGeometry(84,380),new T.MeshPhongMaterial({color:0x448fa0}))
    water.rotation.set(-Math.PI/2,0,.54);water.position.set(-2360,-78,-1560);scene.add(water)
  }else{
    // Huangsha Bridge railings and transverse expansion joints.
    const bridge=new Batch()
    for(let i=1;i<34;i++){
      const p=points[i]
      for(const s of [-1,1])cube(bridge,p,s*4.12,-.28,.3,1.32,2.13,col(0xb2b8bc))
      if(i%8===0)cube(bridge,p,0,.009,7.2,.009,.135,col(0x3c3f41))
    }
    bridge.draw(scene,vc(),true)
  }
}
function details(scene,tiles){
  const mat=vc(),posts=new Batch()
  const labels=xiane?[[55,1,'仙娥湖','水库坝底'],[188,1,'急弯上坡','减速慢行'],[679,1,'二龙山水库','仙娥湖'],[808,-1,'坝底','连续下坡'],[1800,1,'村庄','减速慢行'],[3450,-1,'村庄','减速慢行'],[4900,1,'连续弯道','减速慢行'],[5310,-1,'连续弯道','减速慢行'],[7130,1,'黄沙岭底','前方路口'],[length-67,-1,'仙娥湖','沿湖路']]:
  ring?[[68,1,'北环路','G312'],[325,1,'丹江','一号大桥'],[4360,1,'西施坡','隧道'],[5170,-1,'西施坡','隧道'],[6830,-1,'北环路','G312']]:
  current.key==='qin'?[[80,1,'小商塬','S101'],[3290,1,'黑龙口','HEILONGKOU'],[11100,1,'上坡急弯','减速慢行'],[15670,1,'连续弯道','减速慢行'],[17530,-1,'秦岭头','S101'],[17170,1,'秦岭头','分水岭'],[12670,-1,'下坡急弯','减速慢行']]:
  [[56,1,'黄沙桥','HUANGSHA'],[1830,1,'黄沙岭','S307'],[3660,1,'连续弯道','减速慢行'],
   [5500,1,'黄沙岭','垭口'],[5730,-1,'黄沙岭','垭口'],[5790,1,'急弯下坡','注意减速'],[6930,-1,'急弯陡坡','注意减速'],
   [8410,1,'岭底','LINGDI'],[9890,-1,'连续弯道','减速慢行'],[10430,1,'二龙山水库','仙娥湖'],[10985,-1,'仙娥湖','二龙山水库']]
  const signs=[]
  for(const [m,d,label,cap] of labels){
    if(ring&&d!==driving)continue
    const p=at(m),hazard=cap.includes('减速')||cap.includes('慢行')
    const tex=canvasMap(512,320,(c,w,h)=>{
      const ink=hazard?'#191d21':'#fff'
      c.fillStyle=hazard?'#ffc222':'#12589b';c.fillRect(0,0,w,h)
      c.lineWidth=8;c.strokeStyle=ink;c.strokeRect(11,11,w-22,h-22)
      c.fillStyle=ink;c.textAlign='center'
      c.font='700 98px Microsoft YaHei';c.fillText(label,256,147,452)
      c.font='600 49px Microsoft YaHei';c.fillText(cap,256,254,443)
      c.fillRect(32,179,448,5)
    })
    const post=(current.halfWidth+1.32)*d
    cube(posts,p,post,-.61,.12,3.65,.12,col(0x858889))
    const g=new T.Group()
    const board=new T.Mesh(new T.BoxGeometry(2,.14+1.11,.09),new T.MeshLambertMaterial({color:0x747a7a}))
    const print=new T.Mesh(new T.PlaneGeometry(2,1.25),new T.MeshBasicMaterial({map:tex}))
    print.position.z=.047;g.add(board,print)
    g.position.set(...offset(p,post,2.59));g.rotation.y=-p.yaw+(d<0?Math.PI:0)
    board.castShadow=true;scene.add(g);signs.push(g)
  }
  for(let i=0;i<n;i+=125){
    const p=points[i]
    if(p.side>.26||ring||xiane&&i*2>length-221)continue
    cube(posts,p,current.halfWidth+1.02,-.4,.23,1.55,.23,col(0xefe8d6))
    cube(posts,p,current.halfWidth+1.02,.91,.24,.12,.24,col(0xba2315))
  }
  for(const p of [points[2],points[n-3]]){
    for(let i=0;i<12;i++){
      const segment=(current.halfWidth+.3)/6,u=(i-5.5)*segment
      cube(posts,p,u,-.08,segment,.71,.4,col(i%2?0xf6f1df:0xcf3325))
      cube(posts,p,u,.63,segment,.22,.27,col(i%2?0xf6f1df:0xcf3325))
    }
  }
  posts.draw(scene,mat,true)
  // Leaf litter is batched with the nearby road, keeping draw distance bounded.
  const leaves=[[0xffe3df,0xf0bfc8,0xfbf0eb],[0x7c9a26,0x678325],[0xc97f21,0xf3a51e,0x9c5620,0x9b3912,0xe66c10,0xa39532],[0xdbe7ee,0xfafeff]][season].map(col)
  for(let i=0;i<tiles.length;i++){
    const layer=new Batch()
    for(let j=0;j<[150,42,550,340][season];j++){
      const p=at(i*160+rnd()*160)
      const lane=(rnd()<.5?-1:1)*(current.halfWidth+.38-Math.pow(rnd(),3)*(season===3?.55:current.halfWidth+.14))
      const [x,y,z]=offset(p,lane,.019),r=.018+rnd()*.046
      const angle=rnd()*tau,s=Math.sin(angle)*r,c=Math.cos(angle)*r
      layer.quad([x-c*.7,y,z-s*.7],[x+s,y+.011,z-c],[x+c*.59,y,z+s*.59],[x-s,y+.004,z+c],pick(leaves))
    }
    layer.draw(tiles[i].group,mat)
  }
  return signs
}
export function world(scene,settings={},stage){
  seed=83294;season=settings.season??2;ring=current.key==='ring';xiane=current.key==='xiane';driving=stage.dir
  const {sun,sky}=atmosphere(scene)
  const clock=terrain(scene),tiles=roads(scene),woods=forest(scene);homes(scene)
  const signs=details(scene,tiles)
  return (car,cam,t,quality)=>{
    sky.position.copy(cam.position);sky.material.uniforms.time.value=t
    if(clock)clock.value=t
    const {x,z}=car,y=car.road.y
    tiles.signTex.repeat.x=car.stage.dir
    tiles.signTex.offset.x=car.stage.dir<0?1:0
    sun.target.position.set(x,y,z);sun.position.set(x-62,y+66,z+32)
    for(const sign of signs)sign.visible=(sign.position.x-x)**2+(sign.position.z-z)**2<430**2
    for(const tile of tiles)tile.group.visible=(tile.p.x-x)**2+(tile.p.z-z)**2<510**2
    for(const tile of woods.values()){
      const dist=(tile.x-x)**2+(tile.z-z)**2
      const high=tile.hi.length&&dist<(quality?171:103)**2
      tile.lo.visible=!high&&dist<(quality?865:526)**2
      for(const m of tile.hi)m.visible=!!high
    }
  }
}
