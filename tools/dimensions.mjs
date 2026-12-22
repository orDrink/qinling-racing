import {build} from 'esbuild'
const src=(await build({stdin:{contents:`
import * as T from 'three'
import {makeCar} from './src/car.js'
import {models} from './src/models.js'
import {stages,groups} from './src/track.js'
const ctx=new Proxy({},{get:()=>()=>ctx})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
for(const [i,m] of models.entries()){
 const car=makeCar(i),bounds=new T.Box3(),v=new T.Vector3()
 car.root.updateMatrixWorld()
 car.body.traverse(o=>{
   if(!o.isMesh)return
   const pos=o.geometry.attributes.position
   for(let j=0;j<pos.count;j++){
     v.fromBufferAttribute(pos,j).applyMatrix4(o.matrixWorld)
     if(v.y<.8||Math.abs(v.x)<.88)bounds.expandByPoint(v)
   }
 })
 const base=Math.abs(car.uprights[1].position.z-car.uprights[0].position.z)
 console.log(i,[bounds.max.z-bounds.min.z,bounds.max.x-bounds.min.x,bounds.max.y,base].map(n=>n.toFixed(4)).join(' '))
 if(m.size&&[bounds.max.z-bounds.min.z,bounds.max.x-bounds.min.x,bounds.max.y,base].some((x,j)=>Math.abs(x-[...m.size,m.base][j])>.015))throw Error(m.name)
}
for(const g of groups)if(g.length>1){
 let m=stages[g[0]].from
 for(const id of g.slice(1)){
   const p=stages[id],r=stages[id+1]
   if(p.from!==m||p.to!==r.from||p.from!==r.to||p.len<3000)throw Error('Invalid section '+id)
   m=p.to
 }
 if(m!==stages[g[0]].to)throw Error('Missing road')
 console.log(stages[g[0]].course.key,g.slice(1).map(id=>stages[id].len))
}
console.log(stages.length,'directions')`,resolveDir:process.cwd()},bundle:true,loader:{'.bin':'binary'},platform:'node',write:false})).outputFiles[0].text
new Function(src)()
