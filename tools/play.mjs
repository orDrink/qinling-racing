import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {build} from 'esbuild'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--no-first-run']})
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 await page.route('https://api.github.com/**',route=>route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},json:{tag_name:'v1.0.0'}}))
 page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,300));console.log(m.text().slice(0,300))}})
 await page.goto(pathToFileURL('index.html').href)
 const shot=name=>page.screenshot({path:'tools/'+name+'.jpg',quality:93})
 await page.waitForSelector('#home',{timeout:18000})
 await page.evaluate(()=>document.fonts.ready)
 await shot('menu')
 console.log('Home OK')
 const turn=async(x0,x1)=>{
   await page.mouse.move(x0,535)
   await page.mouse.down()
   await page.mouse.move(x1,535,{steps:5})
   await page.mouse.up()
 }
 await turn(1190,710)
 await shot('front')
 await page.mouse.dblclick(990,535)
 await page.click('#garage')
 await shot('cars')
 await page.click('#swatches button:nth-child(4)')
 assert.equal(await page.inputValue('#paint'),'#f8b321')
 await page.click('#factory')
 await page.click('#models button:nth-child(2)')
 await page.click('#season')
 await page.click('#weather');await page.click('#hour')
 await shot('forecast')
 for(let j=0;j<3;j++){await page.click('#weather');await page.click('#hour')}
 await page.click('#seasons button:nth-child(1)')
 await page.click('#reverse')
 assert.match(await page.innerText('#routeText'),/二龙山水库 → 黄沙桥/)
 await page.click('#settings')
 await page.click('#ghost')
 assert.equal(await page.innerText('#ghost b'),'关闭')
 await page.click('#ghost')
 await page.click('#steering')
 assert.match(await page.innerText('#steering'),/均衡/)
 await page.click('#close')
 await page.click('#route')
 await page.click('#outward')
 await shot('select')
 await page.click('#routes button:nth-child(5)')
 assert.equal(await page.innerText('#routeText'),'水库坝底 → 黄沙岭底')
 assert.equal(await page.innerText('#km'),'7.34')
 await shot('xiane-menu')
 await page.click('#info')
 assert.equal(await page.innerText('#width'),'5.4')
 await page.click('#close')
 await page.click('#reverse')
 assert.equal(await page.innerText('#routeText'),'黄沙岭底 → 水库坝底')
 await page.click('#route')
 await page.click('#outward')
 await page.click('#routes button:nth-child(4)')
 await shot('ring')
 await page.click('#season')
 await page.click('#seasons button:nth-child(4)')
 await page.click('#route')
 await page.click('#routes button:nth-child(3)')
 await shot('snow')
 await page.click('#start')
 await page.keyboard.down('ArrowUp')
 await page.waitForFunction(()=>+document.querySelector('#speed').textContent>32)
 console.log('Accelerating',await page.innerText('#speed'))
 assert.equal(await page.innerText('#gear'),'D')
 await page.keyboard.press('l')
 await page.waitForSelector('#advice',{state:'hidden'})
 await page.keyboard.press('l')
 await page.waitForSelector('#advice')
 await shot('racing')
 await page.keyboard.down('ArrowRight')
 await page.keyboard.down('Space')
 await page.waitForTimeout(350)
 await page.keyboard.up('Space')
 await page.keyboard.up('ArrowRight')
 await page.keyboard.press('r')
 await page.keyboard.up('ArrowUp')
 console.log('reset',await page.innerText('#split'))
 await page.keyboard.press('Escape')
 await page.waitForSelector('#paused')
 const time=await page.innerText('#elapsed')
 await page.click('#configure')
 await page.click('#audio')
 await page.click('#camera')
 await page.click('#close')
 assert.equal(time,await page.innerText('#elapsed'))
 await page.click('#resume')
 await page.keyboard.press('Escape')
 await page.click('#quit')
 await page.click('#season')
 await page.click('#seasons button:nth-child(3)')
 await page.click('#route')
 await page.click('#routes button:nth-child(1)')
 await page.setViewportSize({width:390,height:844})
 await page.waitForTimeout(400)
 await shot('mobile')
 console.log('Pause, settings, return OK',errors.length)
 // Use an in-memory test build to fast-forward the fixed-step race logic.
 // No hidden controls or seeded records are included in the shipped game.
 const input=fs.readFileSync('tools/sim.js','utf8')
 const driver=input.slice(input.indexOf('const ahead='),input.indexOf('const old='))
 const script=fs.readFileSync('src/main.js','utf8')+`
 import {wrap} from './track.js'
 window.sampleCoast=()=>{
   choose(stages[0]);start()
   car.reset(10715,0);car.u=23;car.rpm=4950
   announce('');hud(car,518);view.draw(car,.016,false)
   mode='pause';dirty=false
 }
 window.sampleXiane=(id,m,season)=>{
   options.season=season
   choose(stages[id]);start()
   car.reset(m,0);car.u=16.4;car.rpm=4050
   announce('');hud(car,car.progress/18);view.draw(car,.016,false)
   mode='pause';dirty=false
 }
 window.driveToFinish=(id=0)=>{
   choose(stages[id]);start()
   const a=car,s=stage
   for(let i=0;mode!=='results'&&i<120000;i++){
     ${driver}
     keys=control
     step()
   }
   return {elapsed,mode,splits}
 }`
 const {outputFiles}=await build({stdin:{contents:script,resolveDir:process.cwd()+'/src'},bundle:true,write:false,loader:{'.bin':'binary'}})
 await page.setViewportSize({width:1280,height:720})
 const shell=fs.readFileSync('index.html','utf8').split('<script>')[0]
 await page.setContent(shell)
 await page.addScriptTag({content:outputFiles[0].text})
 await page.waitForSelector('#home')
 await page.evaluate(()=>window.sampleCoast())
 await shot('coast')
 for(const [id,m,season,file] of [[8,5750,1,'xiane'],[9,1300,2,'xiane-dam']]){
   await page.evaluate(args=>window.sampleXiane(...args),[id,m,season])
   await shot(file)
   const test=await page.evaluate(i=>window.driveToFinish(i),id)
   assert.equal(test.mode,'results');assert.equal(test.splits.length,3)
   console.log('Lakeshore finish',id,test.elapsed)
 }
 const r=await page.evaluate(()=>window.driveToFinish())
 assert.equal(r.mode,'results');assert.equal(r.splits.length,3)
 const result=await page.innerText('#resultTime')
 await page.reload();await page.waitForSelector('#home')
 assert.equal(await page.innerText('#home .best'),result)
 console.log('Full race and persistence OK',result)
 const saved=await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.includes('v3.pb.')).map(k=>JSON.parse(localStorage[k]).ghost?.length))
 assert.ok(saved.length>=3&&saved.every(n=>n>800))
 await page.click('#start')
 await page.waitForFunction(()=>document.querySelector('#elapsed').textContent>'00:02.000')
 await shot('ghost')
 console.log('PB ghost entries',saved)
 assert.equal(errors.length,0)
}finally{await browser.close()}
