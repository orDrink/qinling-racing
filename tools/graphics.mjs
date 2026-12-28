import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {profiles,graphicsOptions,renderSize,toneFilter,modelsFor,vegetationFor} from '../src/graphics.js'

for(const [quality,preset] of [1,3,4,5].entries()){
  const g=graphicsOptions({quality},true)
  assert.equal(g.preset,preset)
  assert.equal(profiles[g.preset].tier,quality)
  assert.equal(g.effects.shadows,quality>0)
  assert.equal(g.effects.spray,true)
}
assert.equal(profiles[0].effects.spray,false)
assert.equal(graphicsOptions({graphics:{preset:4,effects:{spray:false}}},false).effects.spray,false)
const phone=graphicsOptions({},true)
const fine=graphicsOptions({},false)
const retina=renderSize(fine,1470,956,2,false,8192,1,true)
assert(retina.width*retina.height<=2500000&&retina.width>1800)
assert.deepEqual(renderSize({...fine,resolution:'native'},1470,956,2,false,8192,1,true),
  {width:2940,height:1912,limited:false})
assert.equal(toneFilter(fine),'none')
const tuned=graphicsOptions({graphics:{...fine,models:1,vegetation:0,contrast:600,saturation:0}},false)
assert.equal(modelsFor({graphics:tuned}),1)
assert.equal(vegetationFor({graphics:tuned}),0)
assert.equal(toneFilter(tuned),'contrast(135%) saturate(0%)')
assert.equal(phone.preset,1)
assert.equal(graphicsOptions({},false).preset,4)
assert.deepEqual(graphicsOptions({graphics:{preset:-1,resolution:'x'}},true),phone)
assert.equal(graphicsOptions({graphics:{...phone,resolution:'p2160'}},true).resolution,'auto')
const fixed={...phone,resolution:'p720',dynamic:false}
assert.deepEqual(renderSize(fixed,844,390,3,true,8192,.8),{width:1558,height:720,limited:false})
assert.deepEqual(renderSize({...fixed,dynamic:true},390,844,3,true,8192,.8),{width:576,height:1246,limited:false})
assert.deepEqual(renderSize({...fixed,resolution:'p2160'},1920,1080,1,false,8192),{width:3840,height:2160,limited:false})
assert.equal(renderSize({...fixed,resolution:'p1440'},320,800,2,true,8192).limited,true)
assert.equal(renderSize(fixed,320,800,2,true,1024).height,1024)

const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
const errors=[]
async function run(mobile){
  const p=await browser.newPage({
    viewport:mobile?{width:390,height:844}:{width:1280,height:720},
    deviceScaleFactor:mobile?2:1,hasTouch:mobile,isMobile:mobile
  })
  p.setDefaultTimeout(30000)
  p.on('pageerror',e=>{console.error(e);errors.push(e.message)})
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-320))})
  await p.route('https://api.github.com/**',route=>route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{tag_name:'v1.0.0'}}))
  const click=id=>mobile?p.tap('#'+id):p.click('#'+id)
  const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('qinling.v1.options')).graphics)
  const size=()=>p.evaluate(()=>{
    const gl=document.querySelector('#screen').getContext('webgl2')
    return [gl.drawingBufferWidth,gl.drawingBufferHeight]
  })
  const ready=()=>p.waitForFunction(()=>document.querySelector('#load').hidden&&!document.querySelector('#backdrop').inert)
  if(mobile&&process.argv.includes('--android-assets')){
    await p.addInitScript(()=>{window.Qinling={post(){}}})
    await p.route('https://racing.qinling.invalid/**',route=>{
      const file=new URL(route.request().url()).pathname.slice(1)
      if(!/^(?:index\.html|[a-z]+\.qmap)$/.test(file))return route.abort()
      return route.fulfill({path:'.build/assets/'+file,contentType:file==='index.html'?'text/html':'application/octet-stream'})
    })
    await p.goto('https://racing.qinling.invalid/index.html')
  }else await p.goto(pathToFileURL('index.html').href)
  await click('settings');await click('quality')
  const original=await read()
  assert.equal(original.preset,mobile?1:4)
  assert.equal(await p.locator('#resolution option').count(),mobile?10:11)
  assert.equal(await p.locator('#presets button').count(),6)
  assert.equal(await p.locator('#effects button').count(),mobile?9:10)
  for(let i=1;i<=6;i++){
    await click('presets button:nth-child('+i+')')
    const fx=profiles[i-1].effects
    const expected=Object.entries(fx).filter(([name])=>mobile?!['occlusion','atmosphere'].includes(name):name!=='wetRoad')
    assert.deepEqual(await p.locator('#effects button').evaluateAll(nodes=>nodes.map(n=>n.ariaChecked==='true')),expected.map(([,v])=>v))
  }
  for(let i=1;i<=(mobile?9:10);i++)await click('effects button:nth-child('+i+')')
  assert.match(await p.innerText('#presetState'),/自定义/)
  await click('cancelGraphics')
  assert.deepEqual(await read(),original)
  await click('quality')
  if(mobile){
    for(const [width,height] of [[320,680],[568,320],[760,760],[844,390]]){
      await p.setViewportSize({width,height})
      await p.waitForFunction(w=>window.innerWidth===w,width)
      const overflow=await p.evaluate(()=>[...document.querySelectorAll('#graphicsBody,#graphics button')].some(n=>n.scrollWidth>n.clientWidth+1))
      assert(!overflow,'Overflow at '+width+'x'+height)
    }
  }
  await click('presets button:first-child')
  await p.selectOption('#modelsLevel','1')
  await p.selectOption('#vegetationLevel','0')
  await p.selectOption('#resolution','p720')
  assert.equal(await p.getAttribute('#dynamic','aria-checked'),'false')
  assert.equal(await p.innerText('#pixelSize'),mobile?'1558 × 720':'1280 × 720')
  await click('effects button:first-child')
  await click('monitor')
  await click('toneTab')
  await p.waitForFunction(()=>document.querySelector('#toneImage').getContext('2d').getImageData(320,180,1,1).data[3]===255)
  await click('looks button:nth-child(3)')
  await p.locator('#contrast').fill('110')
  assert.match(await p.locator('#toneImage').evaluate(e=>e.style.filter),/contrast\(110%\)/)
  assert.equal(await p.locator('#screen').evaluate(e=>e.style.filter),'none')
  await click('applyGraphics')
  await p.waitForTimeout(200);await ready()
  const saved=await read()
  assert.equal(saved.preset,0)
  assert.equal(saved.effects.shadows,true)
  assert.equal(saved.effects.weather,false)
  assert.equal(saved.monitor,true)
  assert.equal(saved.models,1)
  assert.equal(saved.vegetation,0)
  assert.equal(saved.contrast,110)
  assert.equal(saved.saturation,119)
  assert.deepEqual(await size(),mobile?[1558,720]:[1280,720])
  await p.reload()
  await p.waitForSelector('#home')
  await ready()
  assert.deepEqual(await read(),saved)
  assert.equal(await p.locator('#screen').evaluate(e=>e.style.filter),toneFilter(saved))
  assert.deepEqual(await size(),mobile?[1558,720]:[1280,720])
  if(!mobile){
    await click('settings');await click('quality')
    await click('recommend');await p.keyboard.press('Escape')
    assert.deepEqual(await read(),saved)
    await click('quality')
    await click('recommend');await click('applyGraphics')
    assert.deepEqual(await read(),original)
  }else{
    await p.setViewportSize({width:390,height:844})
    await p.waitForFunction(()=>document.querySelector('#screen').height===1558)
    assert.deepEqual(await size(),[720,1558])
    await p.setViewportSize({width:844,height:390})
    for(const id of ['route','directory','courseList button:first-child','confirmStage','start'])await click(id)
    await p.waitForFunction(()=>document.querySelector('#elapsed').textContent!=='00:00.000'&&document.querySelector('#frameMeter').textContent.includes('FPS'))
    assert.match(await p.innerText('#frameMeter'),/1558 × 720/)
    await click('pause')
    const clock=await p.innerText('#elapsed')
    await click('configure');await click('quality')
    await p.selectOption('#resolution','half')
    await click('effects button:first-child')
    await click('applyGraphics');await ready()
    assert.deepEqual(await size(),[844,390])
    assert.equal((await read()).effects.shadows,false)
    await click('quality');await click('presets button:nth-child(3)')
    await click('applyGraphics');await p.waitForTimeout(250);await ready()
    assert.equal(await p.innerText('#elapsed'),clock)
    assert.deepEqual(await size(),[844,390])
    await click('close');await click('resume')
    await p.waitForFunction(t=>document.querySelector('#elapsed').textContent!==t&&document.querySelector('#frameMeter').textContent.includes('844 × 390'),clock)
  }
  await p.close()
  console.log(mobile?'Touch, rotation, pause and resume OK':'Desktop, save, cancel and reset OK')
}
try{
  await run(true);await run(false)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
