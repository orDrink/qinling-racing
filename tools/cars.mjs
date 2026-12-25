// Render the production meshes from several angles without loading a stage.
import fs from 'node:fs'
import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import assert from 'node:assert/strict'
const js=(await build({bundle:true,write:false,stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three'
import {makeCar} from './src/car.js'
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
window.report=models.map((m,i)=>{
 const car=makeCar(i)
 scene.add(car.root)
 const meshes=[]
 car.root.traverse(o=>{if(o.isMesh) meshes.push(o)})
 const valid=meshes.every(o=>o.geometry.attributes.position.array.every(Number.isFinite))
 const base=Math.abs(car.wheels[0].getWorldPosition(new T.Vector3()).z-car.wheels[1].getWorldPosition(new T.Vector3()).z)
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
 return {name:m.name,valid,axles:Math.abs(base-m.base)<.001,raised,reversed,triangles:renderer.info.render.triangles}
})
`}})).outputFiles[0].text
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1536,height:2340}})
 p.on('pageerror',e=>console.log(e.message))
 await p.setContent('<body style="margin:0"><canvas width="1536" height="2340"></canvas></body>')
 await p.addScriptTag({content:js})
 const tests=await p.evaluate(()=>window.report)
 console.table(tests)
 fs.mkdirSync('.build',{recursive:true})
 await p.screenshot({path:'.build/lineup.jpg',quality:96})
 assert.equal(tests.length,10)
 assert.ok(tests.every(t=>t.valid&&t.axles&&t.raised&&t.reversed))
}finally{await browser.close()}
