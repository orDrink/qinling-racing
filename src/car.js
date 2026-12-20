import {profiles,coachwork} from './coachwork.js'
import {fascias} from './fascias.js'
import * as T from 'three'
import {models} from './models.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export function canvasMap(w,h,draw){
  const cv=document.createElement('canvas')
  cv.width=w;cv.height=h
  draw(cv.getContext('2d'),w,h)
  const tex=new T.CanvasTexture(cv)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}
function lacquer(color,strength,shininess){
  const m=new T.MeshPhongMaterial({color,shininess,specular:0x999088,side:T.DoubleSide})
  m.customProgramCacheKey=()=>String(strength)
  m.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 refl=inverseTransformDirection(reflect(-normalize(vViewPosition), normal),viewMatrix);
      float ridge=.12+.062*sin(8.*refl.x+2.*refl.z)+.035*cos(25.*refl.z)+.018*cos(64.*refl.x);
      float fres=pow(1.-max(0.,dot(normalize(vViewPosition),normal)),3.);
      float sky=smoothstep(ridge-.028,ridge+.025,refl.y);
      vec3 panorama=mix(vec3(.046,.033,.024)*(1.+.6*sin(35.*refl.z)),mix(vec3(1.,.93,.78),vec3(.19,.38,.61),refl.y),sky);
      outgoingLight+=panorama*(.18+.63*fres)*${strength.toFixed(2)};
      #include <opaque_fragment>`)
  }
  return m
}
export function makeCar(model=0){
  const spec=models[model]
  const root=new T.Group(), body=new T.Group()
  root.add(body)
  const shape=profiles[model]
  const [sx,sy,sz]=spec.scale
  // Work in a common design space. Keep wheels circular in world space.
  body.scale.set(sx,sy,sz)
  const rear=spec.base/sz/2+shape.shift,front=rear-spec.base/sz
  const axles=[front,rear]
  const radius=shape.radius
  const paint=lacquer(spec.paint,.79,72), glass=lacquer(0x09121c,1.13,130)
  const mat=(color,shininess=9)=>new T.MeshPhongMaterial({color,shininess,side:T.DoubleSide,specular:0x272524})
  const trim=mat(0x14171c),black=mat(0x08090c),grey=mat(0x393f43),alloy=mat(0x9a9fa2,55),tire=mat(0x17191c,3)
  const red=mat(0x750615),lamp=new T.MeshBasicMaterial({color:0xff3120,side:T.DoubleSide}),white=new T.MeshBasicMaterial({color:0xe1f5ff,side:T.DoubleSide})
  const mesh=(g,m,x=0,y=0,z=0,parent=body)=>{
    let obj=new T.Mesh(g,m);obj.position.set(x,y,z);parent.add(obj);return obj
  }
  function box(m,x,y,z,w,h,d,r=0,parent=body){
    return mesh(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),m,x,y,z,parent)
  }
  function cyl(m,x,y,z,r,d,axis='x',parent=body,seg=20){
    const o=mesh(new T.CylinderGeometry(r,r,d,seg),m,x,y,z,parent)
    if(axis==='x')o.rotation.z=Math.PI/2
    if(axis==='z')o.rotation.x=Math.PI/2
    return o
  }
  const strip=(m,rows)=>{
    const a=[]
    for(let i=1;i<rows.length;i++)for(let j=1;j<rows[i].length;j++){
      let p=rows[i-1],q=rows[i]
      a.push(...p[j-1],...q[j-1],...q[j],...q[j],...p[j],...p[j-1])
    }
    let g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.computeVertexNormals()
    return mesh(g,m)
  }
  // A thin stroke following a three dimensional feature line.
  function line(m,points,width,axis=[0,1,0]){
    const d=axis.map(v=>v*width/2)
    return strip(m,points.map(p=>[p.map((v,i)=>v-d[i]),p.map((v,i)=>v+d[i])]))
  }
  const surface={strip,line,box,cyl,mesh,paint,trim,black,glass,grey,alloy,red,lamp,white,model,shape,body,axles,sx,sy,sz,radius}
  const stop=coachwork(surface)
  const {reverse,wing}=fascias(surface,canvasMap)
  function merge(group){
    const mats=new Set(group.children.map(c=>c.material).filter(Boolean))
    for(const m of mats){
      const objs=group.children.filter(c=>c.material===m)
      if(objs.length<2)continue
      const gs=objs.map(c=>{
        c.updateMatrix()
        let g=c.geometry.index?c.geometry.toNonIndexed():c.geometry
        g.deleteAttribute('uv')
        group.remove(c);return g.applyMatrix4(c.matrix)
      })
      mesh(mergeGeometries(gs),m,0,0,0,group)
    }
  }
  merge(body)
  if(wing)merge(wing)
  merge(reverse)
  // Shape the two bumper corners together with their trim. The moving wing
  // and the wheels stay in their own coordinate systems.
  const noseInset=[.58,.74,.31,.69,.46][model],tailInset=[.39,.54,.42,.57,.48][model]
  for(const group of [body,reverse])for(const part of group.children){
    if(!part.isMesh)continue
    part.updateMatrix()
    const g=part.geometry.applyMatrix4(part.matrix)
    part.position.set(0,0,0);part.rotation.set(0,0,0);part.scale.set(1,1,1)
    const p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      const t=Math.max(0,Math.min(1,(Math.abs(z)-1.795)/.34))
      if(!t)continue
      const corner=Math.max(0,Math.abs(x)-.61)
      const inset=z<0?noseInset:tailInset
      const upper=Math.max(0,y-(z<0?.51:.62)),lower=Math.max(0,.369-y)
      const end=t*(upper*inset+lower*.53+corner*corner*.74)
      p.setXYZ(i,x-Math.sign(x)*t*corner*(.138+lower*1.14+upper*.21),y,z-Math.sign(z)*end)
    }
    g.computeVertexNormals()
  }
  const wheels=[],uprights=[]
  const caliper=mat([0xcf2a0f,0xe6a727,0xdc2416,0x225cf1,0xb91b0c][model])
  for(const side of [-1,1])for(const z of axles){
    const pivot=new T.Group(),w=new T.Group()
    root.add(pivot);pivot.add(w)
    pivot.position.set((.971*sx-.112)*side,radius,z*sz)
    // Keep the caliper fixed to the upright as the disc and wheel turn.
    w.scale.set(1,radius/.344,radius/.344)
    wheels.push(w);uprights.push(pivot)
    const ring=(m,x,r,tube)=>mesh(new T.TorusGeometry(r,tube,6,32),m,side*x,0,0,w).rotation.y=Math.PI/2
    cyl(tire,0,0,0,.344,.191,'x',w,32)
    cyl(tire,side*.094,0,0,.326,.034,'x',w,32)
    ring(tire,.094,.324,.019)
    ring(trim,.109,.286,.004)
    cyl(black,side*.111,0,0,.265,.009,'x',w,32)
    cyl(grey,side*.117,0,0,.202,.009,'x',w,28)
    ring(grey,.122,.178,.006)
    ring(model===0?grey:alloy,.129,.248,.012)
    box(caliper,side*.126,.01,z<0?.153:-.153,.018,.154,.061,.009,pivot)
    const n=[6,5,7,5,10][model]
    for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n
      function spoke(m,offset,twist,width,x=.146,r=.149,length=.207){
        const angle=a+offset
        box(m,side*x,Math.cos(angle)*r,Math.sin(angle)*r,.019,length,width,0,w).rotation.x=angle+twist
      }
      if(!model)spoke(grey,0,-.065,.055)
      if(model===1||model===2){
        const f=model===1?.15:.087
        for(const s of [-1,1])spoke(alloy,s*f,s*f*.73,model===1?.028:.018)
        spoke(grey,0,0,.06,.14,.104,.11)
      }
      if(model===3){
        spoke(trim,0,-.23,.13,.142,.161,.167)
        spoke(alloy,.21,-.18,.033)
        spoke(alloy,-.12,.47,.028,.15,.206,.096)
      }
      if(model===4){
        spoke(grey,0,.16,.068,.14,.16,.173)
        spoke(alloy,.105,.16,.029)
      }
    }
    cyl(trim,side*.152,0,0,.073,.017,'x',w)
    for(let j=0;j<5;j++)cyl(alloy,side*.164,.056*Math.sin(j*1.257),.056*Math.cos(j*1.257),.007,.01,'x',w,6)
    cyl(model===0?red:alloy,side*.163,0,0,.036,.014,'x',w)
    merge(w)
  }
  let lift=0,extended=false
  function animate(speed,brake,back,dt){
    lamp.color.set(brake?0xffac86:0xff2d19)
    red.emissive.set(brake?0xf21908:0x470109)
    reverse.visible=back;stop.visible=brake
    if(wing){
      if(speed>25||brake&&speed>17)extended=true
      if(speed<16)extended=false
      lift+=(Number(extended)-lift)*(1-Math.exp(-dt*5))
      wing.position.y=.939+lift*.15
      wing.rotation.x=-.045-lift*(brake?.27:.145)
    }
  }
  root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}})
  const shade=canvasMap(128,256,(ctx,w,h)=>{
    ctx.filter='blur(8px)';ctx.fillStyle='#000';ctx.fillRect(18,22,w-36,h-44)
  })
  const ao=mesh(new T.PlaneGeometry(2.86,5.66),new T.MeshBasicMaterial({map:shade,transparent:true,opacity:.84,depthWrite:false}),0,.035,0,root)
  ao.rotation.x=-Math.PI/2
  // Keep the contact shadow out of the light's shadow map.
  root.traverse(o=>{if(o.material?.transparent)o.castShadow=o.receiveShadow=false})
  return {root,body,wheels,uprights,animate,radius,wing,stop,reverse}
}
