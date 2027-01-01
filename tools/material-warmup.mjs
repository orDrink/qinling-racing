// Run after node build.mjs --test. A cached GPU program can hide a hitch,
// so count WebGL links and atlas uploads rather than timing the machine.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'

const browser=await chromium.launch({channel:'msedge',headless:true})
try{
  for(const [stage,hour,positions,mobile=false,snow=false] of [
    // Last lamp at 928 m. The trailing light slot switches off at 976 m.
    [0,0,[890,914,942,958,969,982],true],
    [0,0,[910,927,946,960,975,991]],
    [110,2,[4240,4980,5010,5080,5170]],
    [110,0,[3480,3700,3814.8,3816,3850],true,true],
    [18,0,[13040,13090,13120,13170]],
    [8,0,[24,99,103,121.5,123.75,134],true]
  ]){
    const page=await browser.newPage(mobile?{viewport:{width:844,height:390},deviceScaleFactor:3,hasTouch:true}:{viewport:{width:1280,height:720}})
    await page.goto(pathToFileURL('tools/scene.html').href+(mobile?'?mobile&level=1&cover':'?level=3'))
    const result=await page.evaluate(({stage,hour,positions,snow})=>{
      const gl=document.querySelector('canvas').getContext('webgl2')
      const links=[],uploads=[]
      let station
      const atlas=snow?[576,1536]:stage===110?[256,1024]:stage===8?[512,512]:stage===0?[768,1536]:[768,1152]
      for(const name of ['linkProgram','texImage2D','texSubImage2D']){
        const raw=gl[name].bind(gl)
        gl[name]=function(...args){
          if(name==='linkProgram')links.push(station)
          else{
            const img=args.at(-1)
            if(img?.width===atlas[0]&&img.height===atlas[1])uploads.push(station)
          }
          return raw(...args)
        }
      }
      for(station of positions){
        window.shot(station,1,false,stage===8?1.14:1.4,stage,snow?3:1,1,stage===8?54:97.2,snow?2:1,hour)
        window.advance()
      }
      return {links,uploads,error:gl.getError()}
    },{stage,hour,positions,snow})
    await page.close()
    assert.equal(result.error,0)
    assert(result.links.length>0&&result.uploads.length>0,'missing WebGL instrumentation')
    assert.deepEqual(result.uploads.filter(m=>m!==positions[0]),[],'late atlas on stage '+stage)
    assert.deepEqual(result.links.filter(m=>m!==positions[0]),[],'late shader on stage '+stage)
    console.log('Stage',stage,'initial links',result.links.length,'atlas uploads',result.uploads.length,'no late compilation')
  }
}finally{await browser.close()}
