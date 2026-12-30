// Render the production meshes from several angles without loading a stage.
import fs from 'node:fs'
import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import assert from 'node:assert/strict'
const js=(await build({bundle:true,write:false,stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three'
import {makeCar} from './src/car.js'
import {profiles} from './src/coachwork.js'
import {models} from './src/models.js'
const renderer=new T.WebGLRenderer({antialias:true})
renderer.setSize(512,234)
const scene=new T.Scene()
scene.background=new T.Color(0xb2bec6)
const sun=new T.DirectionalLight(0xfff3db,2.44)
sun.position.set(4,8,6)
scene.add(sun,new T.HemisphereLight(0xfff8f2,0x9da6bd,1.52))
const cam=new T.PerspectiveCamera(24,512/234,.09,50)
const sheet=document.querySelector('canvas').getContext('2d')
const angles=[[4,2.18,6.25],[6.95,1.24,-.55],[3.65,1.83,-6.38]]
// Sample the final painted mesh after the bumper bend. A fixed-height
// station used to make short, level SUV bonnets dip over the front axle.
function checkBonnet(car,m){
 const shape=profiles[models.indexOf(m)]
 if(!shape?.hood)return true
 const [sx,,sz]=m.scale
 const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0))
 const skin=car.body.children.filter(o=>o.material===car.paint)
 for(const x of [-.76,-.28,.28,.76]){
   let peak=-Infinity
   for(let j=0;j<=32;j++){
     const z=-2.015+(shape.roof[0][0]+2.005)*j/32
     ray.ray.origin.set(x*sx,3,z*sz)
     const hit=ray.intersectObjects(skin,false)[0]
     if(!hit||hit.point.y<peak-.004)return false
     peak=Math.max(peak,hit.point.y)
   }
 }
 return true
}
function checkScreen(car,m){
 const shape=profiles[models.indexOf(m)]
 if(shape.backHeader!==6)return true
 const glass=car.body.children.find(o=>o.material?.shininess===130)
 if(!glass)return false
 const p=glass.geometry.attributes.position
 const {waist,roof,frontHeader}=shape
 const end=roof[frontHeader],slope=(end[2]-waist)/(end[0]-roof[0][0])
 const rear=new Map()
 let samples=0
 for(let i=0;i<p.count;i++){
   const z=p.getZ(i)
   if(z>0&&Math.abs(p.getX(i))<.0001)rear.set(z,p.getY(i))
   if(z>end[0]+.00001||Math.abs(p.getX(i))>.71)continue
   if((m===models[11]||m===models[12])&&Math.abs(p.getY(i)-waist-(z-roof[0][0])*slope)>.0001)return false
   samples++
 }
 // Between the last two centreline stations there must be one full
 // backlight. Any loft points here would bend the pane into the roof.
 const rows=[...rear].sort((a,b)=>a[0]-b[0])
 return samples>=12&&rows.length>=2&&rows.at(-2)[1]-rows.at(-1)[1]>.35
}
function checkSpare(car,m){
 if(m!==models[11])return true
 const [sx,sy]=m.scale
 const p=car.body.children.find(o=>o.material?.color?.getHex()===0x08090c).geometry.attributes.position
 const radius=profiles[11].radius
 let x=0,y=0
 for(let i=0;i<p.count;i++){
   if(p.getZ(i)<2.14||Math.abs(p.getX(i))>.45||p.getY(i)<.55)continue
   const u=Math.abs(p.getX(i))*sx,v=Math.abs(p.getY(i)-.874)*sy
   if(Math.hypot(u,v)>radius+.001)return false
   x=Math.max(x,u);y=Math.max(y,v)
 }
 return Math.abs(x-radius)<.001&&Math.abs(y-radius)<.001
}
// With mirrored triangles wound consistently, normals on the common
// centreline lie in the YZ plane, including on two-tone painted roofs.
function checkCentreline(car){
 let samples=0
 for(const o of car.body.children){
   if(o.material!==car.paint&&![44,130].includes(o.material?.shininess))continue
   const {position:p,normal:n}=o.geometry.attributes
   for(let i=0;i<p.count;i++){
     if(p.getX(i)!==0||p.getY(i)<.51)continue
     if(Math.abs(n.getX(i))>1e-5)return false
     samples++
   }
 }
 return samples>0
}
function checkGeometry(car,m){
 let valid=true
 car.root.traverse(o=>{
   if(!o.isMesh)return
   const g=o.geometry
   for(const attr of Object.values(g.attributes)){
     if(!attr.array.every(Number.isFinite)||attr.count!==g.attributes.position.count)valid=false
   }
   if(g.index&&!g.index.array.every(v=>v<g.attributes.position.count))valid=false
 })
 const base=Math.abs(car.wheels[0].getWorldPosition(new T.Vector3()).z-car.wheels[1].getWorldPosition(new T.Vector3()).z)
 if(!m.fleet){
   const box=new T.Box3().setFromObject(car.body,true)
   valid&&=Math.abs(box.max.z-box.min.z-m.size[0])<.05&&checkBonnet(car,m)&&checkScreen(car,m)&&checkSpare(car,m)
   valid&&=checkCentreline(car)&&car.wheels.every(w=>w.children.length===1)
 }
 return valid&&Math.abs(base-m.base)<.001
}
window.report=models.map((m,i)=>{
 const car=makeCar(i,2,false,null,2)
 scene.add(car.root)
 const valid=checkGeometry(car,m)
 const mobile=checkGeometry(makeCar(i,2,false,null,0),m)
 const rival=checkGeometry(makeCar(i,2,true),m)
 car.light({daylight:1},{key:'man'},300)
 angles.forEach(([x,y,z],j)=>{
   sun.position.z=z
   const k=m.trailer?2.63:m.fleet?Math.max(m.size[0]/4.5,m.size[2]/1.72):1
   const target=m.trailer?2.85:0
   cam.position.set(x*k,y*k,z*k+target);cam.lookAt(0,m.fleet?m.size[2]*.48:.69,target)
   renderer.render(scene,cam)
   sheet.drawImage(renderer.domElement,512*j,234*i)
 })
 car.animate?.(32,true,false,1)
 const raised=car.stop.visible&&(!car.wing||car.wing.position.y>1)
 car.animate?.(0,false,true,1)
 const reversed=car.reverse.visible&&!car.stop.visible
 scene.remove(car.root)
 return {name:m.name,valid,mobile,rival,raised,reversed,triangles:renderer.info.render.triangles}
})
`}})).outputFiles[0].text
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1536,height:4446}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.setContent('<body style="margin:0"><canvas width="1536" height="4446"></canvas></body>')
 await p.addScriptTag({content:js})
 const tests=await p.evaluate(()=>window.report)
 console.table(tests)
 fs.mkdirSync('.build',{recursive:true})
 await p.screenshot({path:'.build/lineup.jpg',quality:96})
 await p.screenshot({path:'.build/new-cars.jpg',quality:96,clip:{x:0,y:2340,width:1536,height:2106}})
 assert.equal(tests.length,19)
 assert.deepEqual(errors,[])
 assert.ok(tests.every(t=>t.valid&&t.mobile&&t.rival&&t.raised&&t.reversed))
}finally{await browser.close()}
