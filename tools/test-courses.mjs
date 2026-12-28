// Smoke-test actual release builds, including in-place map switches between
// old external Android maps and new embedded ones. Run after packing.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  for(const mobile of [true,false]){
    const p=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1120,height:630},isMobile:mobile,hasTouch:mobile})
    const errors=[]
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(-450));console.error(errors.at(-1))}})
    p.setDefaultTimeout(45000)
    await p.route('https://api.github.com/**',r=>r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{tag_name:'v1.0.0'}}))
    if(mobile){
      await p.route('https://racing.qinling.invalid/**',r=>{
        const name=new URL(r.request().url()).pathname.slice(1)
        if(!/^(?:index\.html|[a-z]+\.qmap)$/.test(name))return r.abort()
        return r.fulfill({path:'.build/assets/'+name,contentType:name==='index.html'?'text/html':'application/octet-stream'})
      })
      await p.goto('https://racing.qinling.invalid/index.html')
    }else await p.goto(pathToFileURL('index.html').href)
    for(const [group,caption] of [[21,'商鞅大道'],[22,'塔儿坪'],[23,'将军庙村'],[24,'丹宁高速'],[12,'天竺山'],[0,'黄沙岭']]){
      await p.click('#route')
      await p.click('#directory')
      await p.click('#courseList button[data-course="'+group+'"]')
      await p.waitForSelector('#stageTitle')
      if(group===0){
        const option=p.locator('#leg option').filter({hasText:'翻山＋隧道环线'})
        await p.selectOption('#leg',await option.getAttribute('value'))
        assert.match(await p.innerText('#stageKm'),/12.78/)
        if(mobile)await p.click('#inward')
      }
      const name=await p.innerText('#stageTitle')
      assert(name.includes(caption),name+' / '+caption)
      await p.waitForFunction(()=>document.querySelector('#cover').naturalWidth>0)
      if(group===21){
        assert.equal(await p.inputValue('#traffic'),'0')
        await p.selectOption('#traffic','3')
        await p.selectOption('#opponents','2')
      }
      if(group===22){
        assert.equal(await p.inputValue('#traffic'),'3')
        await p.selectOption('#opponents','0')
      }
      if(group===12)await p.selectOption('#traffic','0')
      if(group===24){await p.selectOption('#leg','3');await p.click('#inward')}
      await p.click('#confirmStage')
      await p.waitForSelector('#cars')
      await p.click('#start')
      await p.waitForSelector('#hud')
      await p.waitForFunction(()=>document.querySelector('#elapsed').textContent>'00:00.100')
      await p.click('#pause')
      await p.click('#quit')
      await p.waitForSelector('#home')
      console.log(mobile?'Android assets':'HTML',group,name)
      assert.deepEqual(errors,[])
    }
    await p.close()
  }
}finally{await browser.close()}
