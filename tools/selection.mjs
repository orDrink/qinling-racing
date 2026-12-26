// Exercise the packaged UI without installing or fetching a release.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{
   window.Qinling={post(data){
     if(JSON.parse(data).op==='update')window.qinlingReceive(JSON.stringify({type:'progress',message:'正在下载',done:2048,total:4096}))
   }}
 })
 const name='Qinling-Android.apk',tag_name='v5.0.0'
 let requests=0
 await p.route('https://api.github.com/**',r=>++requests===1?r.abort():r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{tag_name,assets:[{name,digest:'sha256:'+'a'.repeat(64),browser_download_url:'https://github.com/orDrink/qinling-racing/releases/download/'+tag_name+'/'+name}]}}))
 await p.goto(pathToFileURL('index.html').href)
 await p.click('#updates');await p.click('#fetchUpdate',{timeout:15000})
 assert.match(await p.innerText('#updateMeter'),/50%/)
 assert.equal(requests,2)
 await p.evaluate(()=>window.qinlingReceive(JSON.stringify({type:'update',message:'已取消更新。'})))
 assert.equal(await p.isVisible('#updateMeter'),false)
 await p.click('#close');await p.click('#route')
 await p.click('#mapPins button[data-course="0"]')
 await p.click('#stagePrev')
 assert.match(await p.textContent('#stageTitle'),/竹林关/)
 await p.click('#routes button:nth-child(14)');await p.selectOption('#leg','1')
 assert.match(await p.textContent('#stageKm'),/6.29/)
 await p.selectOption('#localSeason','1')
 for(const [width,height,label] of [[1440,900,'wide'],[844,390,'landscape'],[390,844,'phone']]){
   await p.setViewportSize({width,height});await p.waitForTimeout(380)
   const box=await p.locator('#stageNext').boundingBox()
   assert(box.x>width*.85)
   console.log(label,await p.locator('article').evaluate(el=>[el.clientWidth,el.scrollWidth,el.clientHeight,el.scrollHeight]))
   await p.screenshot({path:'.build/selection-'+label+'.jpg',quality:94})
 }
 await p.setViewportSize({width:844,height:390})
 // Watch from the click handler so even a cached restart must paint before
 // the countdown. Avoid time thresholds on slower machines.
 async function launch(id){
   const frames=await p.evaluate(async id=>{
     const get=s=>document.querySelector(s)
     get(id).click()
     const values=[]
     while(!get('#load').hidden){
       if(!get('#reload').hidden)throw Error(get('#loadStep').textContent)
       if(!get('#home').inert||!get('#hud').inert)throw Error('Controls active under loading screen')
       values.push(parseInt(get('#loadValue').textContent))
       await new Promise(requestAnimationFrame)
     }
     return values
   },id)
   assert.equal(frames[0],2)
   assert.equal(frames.at(-1),100)
   assert(frames.length>=3&&frames.every((v,i)=>!i||v>=frames[i-1]))
   assert(await p.isVisible('#hud'))
   assert.equal(await p.textContent('#message'),'3')
   assert.equal(await p.textContent('#elapsed'),'00:00.000')
 }
 await p.click('#inward');await launch('#confirmStage')
 assert.match(await p.textContent('#distance'),/6.29/)
 await p.keyboard.press('Escape');await launch('#again')
 await p.keyboard.press('Escape');await p.click('#quit');await launch('#start')
 await p.keyboard.press('Escape');await p.click('#quit');await p.click('#route')
 await p.click('#directory')
 await p.click('#courseList button[data-course="13"]')
 assert.equal(await p.inputValue('#leg'),'1')
 assert.equal(await p.inputValue('#localSeason'),'1')
 assert.deepEqual(errors,[])
 console.log('Update retry, progress, section launch and return OK')
}finally{await browser.close()}
