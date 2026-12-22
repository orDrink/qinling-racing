// Inspect the actual generated triangle buffers without a browser or GPU.
import {build} from 'esbuild'
const code=(await build({stdin:{contents:`
  import * as T from 'three'
  import {world} from './src/world.js'
  import {stages,activate,at,widthAt,offset} from './src/track.js'
  import {villages,clearings} from './src/villages.js'
  import {districts} from './src/districts.js'
  import {vertex} from './src/geometry.js'
  globalThis.urbanTest={districts,vertex}
  globalThis.testWorld=[T,world,stages,activate,at,widthAt,offset,villages,clearings]
`,resolveDir:process.cwd()},bundle:true,loader:{'.bin':'binary'},platform:'node',write:false})).outputFiles[0].text
new Function(code)()
const [T,world,stages,activate,at,widthAt,offset,villages,clearings]=globalThis.testWorld
const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??(()=>ctx)})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
function inspect(stage){
  const {course}=stage
  activate(course)
  const scene=new T.Scene()
  world(scene,{season:2,quality:1},stage)
  scene.updateMatrixWorld(true)
  const grid=new Map(),issues=new Map(),samples=[]
  const cell=n=>Math.floor(n/8),key=(x,z)=>cell(z)*65536+cell(x)
  function hit(tag,m,delta){
    const v=issues.get(tag)??new Map()
    v.set(m,Math.max(v.get(m)||0,delta));issues.set(tag,v)
  }
  // Both directions use the same road. The ring road also mirrors the twin tunnel.
  for(let m=12;m<=course.length-12;m++){
    const p=at(m),hw=widthAt(m)-(course.key==='ring'?.56:.16)
    for(const lane of [-1,-.5,0,.5,1]){
      const [x,y,z]=offset(p,lane*hw),k=key(x,z)
      const sample={x,y,z,m,deck:false}
      samples.push(sample)
      if(!grid.has(k))grid.set(k,[])
      grid.get(k).push(sample)
    }
  }
  const plots=clearings()
  villages(new T.Scene(),2,plots)
  const pads=new Set([...plots.pads.values()].flat())
  for(const p of pads){
    for(const a of [-5,0,5])for(const b of [-5,0,5]){
      const [x,y,z]=offset(p,a)
      const point={x:x+p.s*b,y,z:z-p.c*b,plot:true,m:p.m}
      const k=key(point.x,point.z)
      if(!grid.has(k))grid.set(k,[])
      grid.get(k).push(point)
    }
  }
  if(course.key==='ring'){
    const {districts,vertex}=globalThis.urbanTest
    districts(new T.Scene(),plots,Array.from({length:4},()=>new T.MeshBasicMaterial()),stage.dir,2)
    if(!plots.terraces.length)throw Error('No urban districts')
    let count=0
    const probe=([x,y,z],m)=>{
      const k=key(x,z)
      if(!grid.has(k))grid.set(k,[])
      grid.get(k).push({x,y,z,m,plot:'street'})
      count++
    }
    for(const {p,m} of plots.terraces){
      for(let u=34;u<=174;u+=4)for(let d=-68;d<=68;d+=4)probe(vertex(p,u,0,d),m)
      for(let i=-3;i<=3;i++){
        const A=offset(at(m+2*i),stage.dir===1?4.39:12.55,stage.dir===1?-.043:.018)
        const B=vertex(p,33,.031,1.25*i)
        for(let j=0;j<=20;j++)probe(A.map((v,k)=>v+(B[k]-v)*j/20),m)
      }
    }
    console.log(plots.terraces.length,'districts',count,'street samples')
  }
  const pt=new T.Vector3(),matrix=new T.Matrix4()
  scene.traverse(o=>{
    if(!o.isMesh||o.geometry.type!=='BufferGeometry')return
    if(o.isInstancedMesh){
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,matrix);pt.setFromMatrixPosition(matrix)
        for(const p of grid.get(key(pt.x,pt.z))||[]){
          if(!p.plot&&Math.abs(pt.y-p.y)<2&&(p.x-pt.x)**2+(p.z-pt.z)**2<.36)hit('roots',p.m,1)
        }
      }
      return
    }
    const g=o.geometry,P=g.attributes.position,I=g.index?.array
    const deck=o.material.userData.asphalt
    const tag=o.name||o.material.userData.label||(o.parent===scene?'static-'+P.count:'roadside')
    for(let i=0;i<(I?.length??P.count);i+=3){
      const a=I?I[i]:i,b=I?I[i+1]:i+1,c=I?I[i+2]:i+2
      const ax=P.getX(a),az=P.getZ(a),bx=P.getX(b),bz=P.getZ(b),cx=P.getX(c),cz=P.getZ(c)
      const u=bx-ax,v=bz-az,w=cx-ax,t=cz-az,D=u*t-w*v
      if(Math.abs(D)<1e-7)continue
      const x0=cell(Math.min(ax,bx,cx)),x1=cell(Math.max(ax,bx,cx)),z0=cell(Math.min(az,bz,cz)),z1=cell(Math.max(az,bz,cz))
      for(let j=z0;j<=z1;j++)for(let k=x0;k<=x1;k++){
        const list=grid.get(j*65536+k)
        if(!list)continue
        for(const p of list){
          const x=p.x-ax,z=p.z-az,l=(x*t-z*w)/D,r=(z*u-x*v)/D
          if(l<-.0003||r<-.0003||l+r>1.0003)continue
          const h=P.getY(a)*(1-l-r)+P.getY(b)*l+P.getY(c)*r-p.y
          if(p.plot){
            if(tag==='terrain'&&h>0)hit(p.plot==='street'?'buried street':'buried yard',p.m,h)
            continue
          }
          if(deck&&Math.abs(h)<.06)p.deck=true
          if(h>(tag==='terrain'?-.01:.06)&&h<3.6)hit(tag,p.m,h)
        }
      }
    }
  })
  for(const p of samples)if(!p.deck)hit('missing deck',p.m,1)
  console.log(stage.name,samples.length,'samples',pads.size,'yards',issues.size,'flags')
  for(const [name,list] of issues){
    const m=[...list.keys()].sort((a,b)=>a-b)
    console.log(name,m.length,'stations',m.slice(0,12).join(','),'...',m.at(-1),'peak',Math.max(...list.values()).toFixed(3))
    process.exitCode=1
  }
}
for(const s of stages)if(s.dir>0&&s.id!==2||s.course.key==='ring')inspect(s)
