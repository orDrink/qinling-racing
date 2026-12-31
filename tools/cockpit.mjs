import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs'

fs.mkdirSync('.build',{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const errors=[]
  for(const [mode,hz] of [['desktop',30],['mobile',24],['mobile-lite',20],['split',15]]){
    const page=await browser.newPage({viewport:{width:1120,height:630}})
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-320))})
    await page.goto(pathToFileURL('tools/scene.html').href+'?'+mode)
    // Count rendered reflections over a prescribed second of game time.
    // This is independent of host GPU throughput and display refresh rate.
    const counts=await page.evaluate(()=>{
      window.shot(540,1,false,0,0,2,0,55,0,0,0,3)
      const base=window.advance(0,{},0).mirrors
      let last=base
      for(let i=0;i<60;i++){
        const next=window.advance(2,{up:true},1/60).mirrors
        if(next[0]>last[0]&&next[1]>last[1])throw new Error('Both mirrors updated during the same step')
        last=next
      }
      return last.map((n,i)=>n-base[i])
    })
    console.log(mode,'mirror refreshes per simulated second',counts)
    assert.deepEqual(counts,[hz,mode==='split'?hz:0])
    if(mode==='desktop'){
      for(let model=0;model<19;model++){
        await page.evaluate(id=>{
          window.shot(1900+320*id,1,false,0,0,2,id,63,id<10?id%2:0,id<10?id%3:0,0,3)
          window.advance(8,{up:true,right:id<10})
        },model)
        if(model>=10||[0,1,7,9].includes(model))await page.screenshot({path:'.build/driver-'+model+'.jpg',quality:95})
      }
    }
    await page.close()
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
