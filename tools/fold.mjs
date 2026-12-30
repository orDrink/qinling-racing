// Check both sides of the near-square breakpoint without reloading the race.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
const sizes=[[760,760],[820,730],[730,820],[390,844],[844,390],[1024,768],[320,680],[720,664]]
try{
 const p=await browser.newPage({viewport:{width:760,height:760},hasTouch:true,isMobile:true})
 p.on('pageerror',e=>{console.error(e);process.exitCode=1})
 p.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(-350));process.exitCode=1}})
 fs.mkdirSync('.build',{recursive:true})
 await p.goto(pathToFileURL('index.html').href)
 const tap=id=>p.locator(id).tap({timeout:20000})
 const shot=id=>p.screenshot({path:'.build/fold-'+id+'.jpg',quality:89})
 await tap('#route')
 for(let i=17;i<=20;i++){
   if(i>17)await tap('#backMap')
   await tap('#directory')
   await tap('#courseList button:nth-child('+i+')')
   await p.waitForFunction(()=>document.querySelector('.stagePhoto img')?.naturalWidth>0)
   console.log(i,await p.textContent('#stageTitle'))
 }
 await tap('#backMap')
 await tap('#directory')
 await tap('#courseList button[data-course="19"]')
 await shot('select')
 await tap('#confirmStage')
 await tap('#models button:nth-child(6)')
 for(const [width,height] of sizes){
   await p.setViewportSize({width,height})
   await p.waitForTimeout(120)
   if(width>=720&&width<844)await shot('cars-'+width)
   const box=await p.locator('#start').boundingBox()
   const room=await p.locator('#saveStage').boundingBox()
   const fits=await p.locator('#models').evaluate(list=>{
     const range=document.createRange()
     return list.scrollWidth===list.clientWidth&&[...list.children].every(button=>{
       const box=button.getBoundingClientRect()
       range.selectNodeContents(button.querySelector('div'))
       return [...range.getClientRects()].every(r=>r.left>=box.left-1&&r.right<=box.right+1&&r.top>=box.top-1&&r.bottom<=box.bottom+1)
     })
   })
   assert.ok(fits,'car selection text outside card at '+width)
   assert.ok(Math.abs(box.width-room.width)<1,'unequal start buttons at '+width)
   assert.ok(box.y+box.height<=height&&box.x>=0,'start outside display at '+width)
 }
 await tap('#start')
 await p.waitForSelector('#hud')
 await p.waitForFunction(()=>document.querySelector('#elapsed').textContent>'00:00.200')
 let last
 for(const [width,height] of sizes){
   await p.setViewportSize({width,height})
   await p.waitForTimeout(150)
   const pad=await p.locator('#mobile button').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()))
   console.log(width,height,pad.map(r=>Math.round(r.width)))
   assert.equal(pad.length,5)
   for(const [i,r] of pad.entries()){
     assert.ok(r.width>=44&&r.x>=0&&r.right<=width&&r.bottom<=height)
     assert.ok(Math.abs(r.height-pad[0].width)<.1&&Math.abs(r.width-r.height)<.1)
     if(i)assert.ok(pad[i-1].right<r.left)
   }
   if(width===820)last=pad[0].width
   if(width===730)assert.ok(Math.abs(last-pad[0].width)<1)
   for(const id of ['#radar','#gauge']){
     const box=await p.locator(id).boundingBox()
     assert.ok(box.y+box.height<pad[0].top)
   }
   const gauge=await p.locator('#gear,#speed,#unit,#drift').evaluateAll(nodes=>{
     const speed=nodes[1],text=speed.textContent
     speed.textContent='188'
     const rects=nodes.slice(0,3).map(n=>n.getBoundingClientRect().toJSON())
     speed.textContent=text
     return rects
   })
   assert(gauge[0].bottom<gauge[1].top&&gauge[1].bottom<gauge[2].top,'overlapping gauge at '+width+' '+JSON.stringify(gauge))
   await shot('race-'+width)
 }
 await tap('#pause')
 const buttons=await p.locator('#paused button:visible').evaluateAll(list=>list.map(b=>b.offsetWidth))
 assert.equal(new Set(buttons).size,1,'unequal pause buttons')
 await tap('#resume')
 await p.keyboard.down('ArrowUp')
 await p.waitForFunction(()=>+document.querySelector('#speed').textContent>15)
 await p.keyboard.up('ArrowUp')
 console.log('Touch resume and acceleration OK')
}finally{await browser.close()}
