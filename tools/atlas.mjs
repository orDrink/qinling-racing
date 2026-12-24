import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
  fs.mkdirSync('.build',{recursive:true})
  const p=await browser.newPage({viewport:{width:1440,height:900},isMobile:true,hasTouch:true})
  p.setDefaultTimeout(14000)
  const shot=name=>p.screenshot({path:'.build/'+name+'.jpg',quality:93})
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-300))})
  await p.goto(pathToFileURL('index.html').href)
  await p.click('#route')
  await p.waitForSelector('#mapPins button:visible')
  const pins=p.locator('#mapPins button:visible')
  for(const [width,height] of [[1440,900],[1280,720],[760,760],[390,844],[844,390],[320,680],[1920,1080]]){
    await p.setViewportSize({width,height})
    await p.waitForTimeout(370)
    const labels=await pins.evaluateAll(nodes=>nodes.map(n=>{
      const {x,y,width,height}=n.getBoundingClientRect()
      return {n:n.textContent,hit:n.contains(document.elementFromPoint(x+width/2,y+height/2)),x,y,width,height}
    }))
    console.log(width,height,labels.length,'pins')
    await shot('atlas-'+width)
    if(width>700&&height>500)assert.equal(labels.length,21)
    for(const [i,b] of labels.entries()){
      assert(b.hit&&b.x>=0&&b.x+b.width<=width&&b.y>=0&&b.y+b.height<=height,b.n+' unreachable')
      for(const a of labels.slice(0,i))
        assert(a.x>=b.x+b.width||a.x+a.width<=b.x||a.y>=b.y+b.height||a.y+a.height<=b.y,a.n+' overlaps '+b.n)
    }
    if(width===390||width===844){
      await p.tap('#cityGroup');await p.tap('#courseList button:first-child')
      await p.waitForSelector('#courseDetail');await p.tap('#backMap')
    }
  }
  await p.setViewportSize({width:1280,height:720})
  await p.click('#tilt')
  assert.equal(await p.innerText('#tilt'),'3D')
  await p.click('#tilt')
  await p.click('#zoomIn');await p.click('#zoomIn')
  assert(await p.isEnabled('#zoomOut'))
  await p.mouse.move(545,455);await p.mouse.down()
  await p.mouse.move(415,490,{steps:6});await p.mouse.up()
  await p.waitForTimeout(300)
  await shot('atlas-zoom')
  await p.click('#recenter')
  await p.selectOption('#mapLevel','3')
  await p.waitForFunction(()=>[...document.querySelectorAll('#mapPins button')].filter(b=>!b.hidden).length===9)
  await p.selectOption('#mapLevel','0')
  for(let i=0;i<21;i++){
    const el=p.locator('#mapPins button[data-course="'+i+'"]')
    await el.click()
    await p.waitForSelector('#stageTitle')
    assert.equal(await p.locator('#routes button.selected').innerText(),(await el.textContent()).slice(2))
    await p.click('#backMap')
  }
  await p.click('#directory')
  assert.equal(await p.locator('#courseList button:visible').count(),21)
  await p.keyboard.press('Escape')
  await p.click('#mapPins button[data-course="12"]')
  await p.selectOption('#leg','2')
  await p.click('#inward');await p.selectOption('#localSeason','1')
  await p.waitForTimeout(350)
  await shot('atlas-detail')
  await p.click('#backMap')
  await p.click('#mapPins button[data-course="12"]')
  assert.equal(await p.inputValue('#leg'),'2')
  assert.equal(await p.inputValue('#localSeason'),'1')
  await p.click('#confirmStage')
  await p.waitForSelector('#hud')
  await shot('atlas-grid')
  await p.waitForFunction(()=>document.querySelector('#elapsed').textContent>'00:00.200')
  await p.click('#pause');await p.click('#quit')
  await p.click('#route');await p.click('#close')
  await p.waitForSelector('#home');await p.waitForTimeout(400)
  await shot('atlas-exit')
  assert.deepEqual(errors,[])
  console.log('All pins, filtering, zoom, pan, group, section, reverse start and return OK')
}finally{await browser.close()}
