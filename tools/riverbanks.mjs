// Check the rendered water triangles against the entire footprint, not just
// the house centres. Includes the hand-built riverfront and parking pads.
import {build} from 'esbuild'
const js=(await build({stdin:{contents:`
import * as T from 'three'
import {stages,activate} from './src/track.js'
import {villages,clearings} from './src/villages.js'
import {valleys} from './src/highlands.js'
import {localSites} from './src/provinces.js'
import {restArea} from './src/streets.js'
globalThis.waterTest={T,stages,activate,villages,clearings,valleys,localSites,restArea}
`,resolveDir:process.cwd()},bundle:true,platform:'node',loader:{'.bin':'binary'},write:false})).outputFiles[0].text
new Function(js)()
const {T,stages,activate,villages,clearings,valleys,localSites,restArea}=globalThis.waterTest
const ctx=new Proxy({},{get:()=>()=>ctx})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
function overlaps({p,w,d},tri,pad){
  const a=w/2+pad,b=d/2+pad
  const corners=tri.map(([x,z])=>[(x-p.x)*p.c+(z-p.z)*p.s,(x-p.x)*p.s-(z-p.z)*p.c])
  function separate(u,v){
    const span=a*Math.abs(u)+b*Math.abs(v)
    const values=corners.map(([x,z])=>x*u+z*v)
    return Math.min(...values)>span||Math.max(...values)<-span
  }
  return !separate(1,0)&&!separate(0,1)&&!corners.some(([x,z],i)=>{
    const [X,Z]=corners[(i+1)%3]
    return separate(Z-z,x-X)
  })
}
for(const course of new Set(stages.map(s=>s.course))){
  if(!course.streams?.length)continue
  activate(course)
  const scene=new T.Scene(),space=clearings()
  restArea(scene,space)
  villages(scene,2,space)
  valleys(scene,2,space,true)
  localSites(scene,space,2)
  const yards=[...new Set([...space.pads.values()].flat())].map(p=>({p,w:2*p.w,d:2*p.d}))
  const plots=[...yards]
  scene.traverse(o=>{for(const site of o.userData.sites||[])plots.push(site)})
  const mesh=scene.getObjectByName('mapped river').geometry
  const pos=mesh.attributes.position,idx=mesh.index.array
  const {riverUV,color}=mesh.attributes
  if(riverUV?.count!==pos.count||pos.count%12)throw Error('Incomplete stream strip '+course.key)
  // Three quads run along the flow. Duplicated edge vertices must carry
  // identical depths and current coordinates on both sides of each seam.
  for(let i=0;i<pos.count;i+=12)for(const j of [i,i+4]){
    for(const [a,b] of [[j+3,j+4],[j+2,j+5]])for(const attr of [pos,riverUV,color])
      for(let k=0;k<attr.itemSize;k++)if(attr.getComponent(a,k)!==attr.getComponent(b,k))
        throw Error('River seam on '+course.key+' at '+a)
  }
  const clashes=new Set()
  for(let i=0;i<idx.length;i+=3){
    const tri=[0,1,2].map(j=>[pos.getX(idx[i+j]),pos.getZ(idx[i+j])])
    const xs=tri.map(p=>p[0]),zs=tri.map(p=>p[1])
    const lo=Math.min(...xs),hi=Math.max(...xs),near=Math.min(...zs),far=Math.max(...zs)
    for(const site of plots){
      const {p,w,d}=site,r=(w+d)/2+3
      if(p.x<lo-r||p.x>hi+r||p.z<near-r||p.z>far+r)continue
      if(overlaps(site,tri,1))clashes.add(site)
    }
  }
  const ids=[...clashes].map(({p})=>p.m??[Math.round(p.x),Math.round(p.z)])
  console.log(course.key,yards.length,'yards',plots.length-yards.length,'sites',clashes.size,'within 1 m',JSON.stringify(ids))
  if(clashes.size)process.exitCode=1
}
