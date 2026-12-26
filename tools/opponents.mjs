import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs'

fs.mkdirSync('.build/field',{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  for(const touch of [false,true]){
    const p=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1366,height:768},hasTouch:touch})
    p.setDefaultTimeout(40000)
    const errors=[]
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-180))})
    const click=id=>p.click('#'+id)
    const shot=async id=>p.screenshot({path:'.build/field/'+(touch?'touch-':'')+id+'.jpg',quality:93})
    const setup=async()=>{for(const id of ['route','directory','courseList button:first-child'])await click(id)}
    await p.route('https://api.github.com/**',r=>r.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},json:{tag_name:'v1.0.0'}}))
    await p.addInitScript(()=>localStorage.setItem('qinling.v1.options',JSON.stringify({quality:1,sound:false})))
    await p.goto(pathToFileURL('index.html').href)
    await setup()
    assert(await p.isDisabled('#skill'))
    await p.selectOption('#opponents','6')
    await p.selectOption('#skill','2')
    await p.locator('#fieldSetup').scrollIntoViewIfNeeded()
    await p.waitForTimeout(400)
    await shot('setup')
    await click('confirmStage')
    assert(await p.isHidden('#saveStage'))
    if(!touch)await click('duel')
    await click('start')
    await p.waitForSelector('#hud')
    await p.waitForTimeout(580)
    await shot('grid')
    const rank=touch?'#position':'#duoHUD header span'
    await p.waitForFunction(([s,n])=>document.querySelector(s).textContent.includes('/ '+n),[rank,touch?7:8])
    await p.waitForFunction(s=>document.querySelector(s).textContent>'00:00.450',touch?'#elapsed':'#duoHUD time')
    await shot('race')
    if(!touch){
      assert.match(await p.innerText('#duoHUD>div:first-child>div span'),/km\/h/)
      await p.keyboard.down('KeyW');await p.keyboard.down('ArrowUp')
      await p.waitForFunction(()=>Number(document.querySelector('#duoHUD>div:first-child strong').textContent)>10)
      await p.keyboard.up('KeyW');await p.keyboard.up('ArrowUp')
      await p.keyboard.press('Slash')
    }
    await click('pause')
    await click('recover')
    await p.waitForFunction(s=>document.querySelector(s).textContent.includes('+3'),touch?'#split':'#duoHUD em')
    await click('pause');await click('again')
    await p.waitForSelector('#message.big')
    await click('pause');await click('quit')
    await setup()
    assert.equal(await p.inputValue('#opponents'),'6')
    assert.equal(await p.inputValue('#skill'),'2')
    await p.selectOption('#opponents','0')
    await click('confirmStage')
    assert(await p.isVisible('#saveStage'))
    await click('start');await p.waitForSelector('#hud')
    assert(await p.isHidden('#position'))
    assert(await p.isVisible('#timer .pb'))
    assert.deepEqual(errors,[])
    await p.close()
    console.log(touch?'Touch solo':'Desktop split','grid, rank, driving, recovery, retry, preferences and return to time trial OK')
  }
}finally{await browser.close()}
