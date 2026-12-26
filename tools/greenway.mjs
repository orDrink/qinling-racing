// Inspect the actual generated triangle buffers without a browser or GPU.
import {build} from 'esbuild'
const code=(await build({stdin:{contents:`
  import * as T from 'three'
  import {world} from './src/world.js'
  import {stages,activate,widthAt,offset,locate,points} from './src/track.js'
  import {groundSampler} from './src/ground.js'
  globalThis.testWorld=[T,world,stages,activate,widthAt,offset,groundSampler,locate,()=>points]
`,resolveDir:process.cwd()},bundle:true,loader:{'.bin':'binary'},platform:'node',write:false})).outputFiles[0].text
new Function(code)()
const [T,world,stages,activate,widthAt,offset,groundSampler,locate,road]=globalThis.testWorld
const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??(()=>ctx)})
globalThis.document={createElement:()=>({getContext:()=>ctx})}

const stage=stages[90];activate(stage.course)
for(const quality of [0,1]){
  const scene=new T.Scene();world(scene,{season:1,quality,inspectRoot:()=>{}},stage);scene.updateMatrixWorld(true)
  const ground=groundSampler(scene.getObjectByName('terrain').geometry)
  const bed=groundSampler(scene.getObjectByName('riverbank').geometry)
  const bins=new Map(),cell=(x,z)=>Math.floor(x/20)+4096*Math.floor(z/20)
  road().forEach(({x,z},i)=>{
    for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
      const key=cell(x,z)+j+k*4096
      if(!bins.has(key))bins.set(key,[])
      bins.get(key).push(i*2)
    }
  })
  let headroom=Infinity,turn=0
  let tested=0,maxGrade=0,buried=0,wet=0,ceiling=0,errors=[]
  for(const {userData} of scene.children){
    const path=userData.deck
    if(!path)continue
    for(let i=1;i<path.length;i++){
      const p=path[i-1],q=path[i],dist=Math.hypot(p.x-q.x,p.z-q.z)
      turn=Math.max(turn,Math.acos(Math.max(-1,Math.min(1,p.c*q.c+p.s*q.s))))
      maxGrade=Math.max(maxGrade,Math.abs(q.y-p.y)/dist)
      for(const side of [-1.35,-.45,0,.45,1.35]){
        const a=offset(p,side),b=offset(q,side)
        for(let k=0;k<12;k++){
          const [x,y,z]=a.map((v,j)=>v+(b[j]-v)*k/12)
          const h=ground(x,z),r=bed(x,z)
          if(h>y-.04||r>y-.04){if(errors.length<6)errors.push([x,y,z,h,r,p.water,p.ceiling].map(Math.round));if(h>y-.04)buried++;else wet++}
          for(const m of bins.get(cell(x,z))||[]){
            const r=road()[m/2]
            if((r.x-x)**2+(r.z-z)**2>64)continue
            const v=locate(x,z,m)
            if(Math.abs(v.offset)>widthAt(v.m)+.7)continue
            const gap=v.y+v.bank*v.offset-y-2.35
            headroom=Math.min(headroom,gap)
            if(gap<2)ceiling++
            break
          }
          tested++
        }
      }
    }
  }
  const span=scene.getObjectByName('Beikuanping footbridge')
  const pos=span.geometry.attributes.position
  let bridgeGap=Infinity
  for(let i=0;i<pos.count;i+=4){
    if(Math.abs(Math.hypot(pos.getX(i)-pos.getX(i+1),pos.getZ(i)-pos.getZ(i+1))-2.68)>.01)continue
    for(let j=0;j<4;j++){
      const x=pos.getX(i+j),y=pos.getY(i+j),z=pos.getZ(i+j)
      bridgeGap=Math.min(bridgeGap,y-Math.max(ground(x,z)??-Infinity,bed(x,z)??-Infinity))
    }
  }
  console.log({quality,turn,bridgeGap,tested,headroom,maxGrade,buried,wet,ceiling,errors})
  if(turn>.12||bridgeGap<.04||!isFinite(bridgeGap)||buried||wet||ceiling||!isFinite(headroom)||tested<160000||maxGrade>.12)throw Error('Unsafe greenway')
}
