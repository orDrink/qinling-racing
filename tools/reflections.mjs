// Run after node build.mjs --test. Check the reflection budget on the
// production renderer, including its two-eye and mirror branches.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  for(const mode of ['level=2','level=2&mobile','lite&mobile','level=2&split']){
    const page=await browser.newPage({viewport:{width:844,height:390}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error'||/feedback loop|INVALID_OPERATION/i.test(m.text()))errors.push(m.text().slice(-650))})
    await page.goto(pathToFileURL('tools/scene.html').href+'?'+mode)
    const stats=await page.evaluate(()=>{
      window.shot(5132,1,false,0,110,1,1,60,1,2)
      const first=window.advance(1,{},.004)
      const next=window.advance(6,{up:true},.061)
      const reuse=window.advance(1,{},.004)
      window.shot(1056,1,false,0,110,1,1,45,0,0)
      const dry=window.advance(1,{},.084)
      let around=dry
      for(let i=0;i<5;i++)around=window.advance(3,{},.084)
      const held=window.advance(1,{},.004)
      window.shot(1666,1,false,0,116,2,8,55,1,2)
      const bore=window.advance(4)
      window.shot(680,1,false,0,114,2,0,45,1,0)
      const earth=window.advance(4)
      return {first,next,reuse,bore,earth,dry,around,held}
    })
    const {first,next,reuse,bore,earth,dry,around,held}=stats
    assert.deepEqual(errors,[])
    const full=mode==='level=2'
    assert.equal(first.reflections,full?1:0,mode)
    assert.equal(next.reflections,full?2:0,mode)
    assert.equal(reuse.reflections,next.reflections)
    assert.equal(reuse.programs,first.programs)
    assert.equal(around.reflections,dry.reflections)
    assert.equal(around.faces-dry.faces,full?5:0)
    assert.equal(held.faces,around.faces)
    assert.equal(bore.reflections,0)
    assert.equal(bore.faces,0)
    assert.equal(earth.reflections,0)
    assert.equal(earth.faces,full?1:0)
    assert(reuse.calls>0&&reuse.triangles>0)
    console.log(mode,'updates',next.reflections,'side views',around.faces-dry.faces,'calls',next.calls,reuse.calls,'triangles',next.triangles,reuse.triangles)
    await page.close()
  }
}finally{await browser.close()}
