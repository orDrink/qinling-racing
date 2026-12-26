// Run after node build.mjs --test. Compare the same smartphone viewpoints
// with and without social traffic, including both split-screen cameras.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  for(const mode of ['lite&mobile','level=2','level=2&split']){
    const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:2})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error'||/INVALID_OPERATION|feedback loop/i.test(m.text()))errors.push(m.text().slice(-600))})
    await page.goto(pathToFileURL('tools/scene.html').href+'?'+mode)
    const rows=[]
    for(const [stage,m,dir,wet] of [[110,1456,1,0],[110,1522,-1,1],[110,4866,1,1],[4,3150,1,0],[6,2217,1,1],[116,6239,1,0]]){
      const row=await page.evaluate(([stage,m,dir,wet])=>{
        window.shot(m,dir,false,0,stage,1,0,0,wet,wet?2:0)
        const base=window.advance(0,{},.003)
        const {count}=window.startTraffic(3,7.8)
        for(let i=0;i<7;i++)window.advance(2,{},.038)
        const active=window.advance(0,{},.001)
        window.startTraffic(0)
        const off=window.advance(0,{},.001)
        return {stage,dir,count,base:base.calls,active:active.calls,off:off.calls,
          triangles:active.triangles-base.triangles,faces:active.faces}
      },[stage,m,dir,wet])
      assert(row.count>0&&row.count<=48)
      if(mode==='lite&mobile'){
        assert(row.active-row.base<=8)
        assert(row.triangles<15500)
        assert.equal(row.off,row.base)
      }
      if(mode!=='level=2')assert.equal(row.faces,0)
      rows.push(row)
    }
    assert.deepEqual(errors,[])
    console.log(mode)
    console.table(rows)
    await page.close()
  }
}finally{await browser.close()}
