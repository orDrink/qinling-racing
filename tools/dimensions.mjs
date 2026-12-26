import {build} from 'esbuild'
const src=(await build({stdin:{contents:`
import * as T from 'three'
import {makeCar} from './src/car.js'
import {models} from './src/models.js'
import {stages,groups} from './src/track.js'
const ctx=new Proxy({},{get:()=>()=>ctx})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
function verify(name,values,expected){
 console.log(name,values.map(n=>n.toFixed(4)).join(' '))
 if(values.length!==expected.length||values.some((x,j)=>!(Math.abs(x-expected[j])<=.015)))
   throw Error(name+' expected '+expected.join(' ')+', measured '+values.join(' '))
}
function fleetDimensions(car,m,base){
 // Measure the rigid shells in world space, excluding the shadow planes,
 // switchable lamp overlays and independently moving wheels.
 function shell(frame){
   const b=new T.Box3()
   for(const o of frame.children)if(o.isMesh&&!o.material.transparent)b.expandByObject(o,true)
   return [b.min.z,b.max.z,b.max.x-b.min.x,b.max.y]
 }
 const [length,width,height]=m.size,half=length/2,rig=m.trailer
 const bus=m.fleet==='bus'||m.fleet==='coach'
 // Front visor/indicators, rear locks/lamps, mirror arms and rooftop AC
 // project beyond the quoted body dimensions. The tractor frame stops
 // 19 cm short of the nominal rear, with cargo on a separate pivot.
 verify(m.name+' front rear width height base',[...shell(car.body),base],
   [-half-(bus?.083:.084),half+(rig?-.19:bus?.0475:.103),width+.39,height+(bus?.1575:0),m.base])
 if(rig){
   // Trailer starts ahead of the pin. Measure both tandem axle pairs
   // relative to it and include the wheel arch flares and door handles.
   const axles=car.wheels.filter(w=>w.parent.parent===car.hitch).map(w=>w.parent.position.z).sort((a,b)=>a-b)
   verify('trailer front rear width height pin axles',[...shell(car.hitch),car.hitch.position.z,...axles],
     [rig.pin-.94,rig.pin+rig.tail+.103,width+.05,height,rig.pin,rig.base-.56,rig.base-.56,rig.base+.56,rig.base+.56])
 }
}
for(const [i,m] of models.entries()){
 const car=makeCar(i),bounds=new T.Box3(),v=new T.Vector3()
 car.root.updateMatrixWorld()
 const base=Math.abs(car.uprights[1].position.z-car.uprights[0].position.z)
 if(m.fleet){fleetDimensions(car,m,base);continue}
 car.body.traverse(o=>{
   if(!o.isMesh)return
   const pos=o.geometry.attributes.position
   for(let j=0;j<pos.count;j++){
     v.fromBufferAttribute(pos,j).applyMatrix4(o.matrixWorld)
     if(v.y<.8||Math.abs(v.x)<.88)bounds.expandByPoint(v)
   }
 })
 if(m.size)verify(m.name+' length width height base',[bounds.max.z-bounds.min.z,bounds.max.x-bounds.min.x,bounds.max.y,base],[...m.size,m.base])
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
