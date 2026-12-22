// Run after node build.mjs --test. Detect new GPU programs at the exact
// entry and exit transitions, after loading the same view just outside.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  for(const lite of [true,false]){
    const page=await browser.newPage({viewport:{width:800,height:450}})
    page.on('pageerror',e=>{console.error(e.message);process.exitCode=1})
    await page.goto(pathToFileURL('tools/scene.html').href+(lite?'?lite':''))
    for(const [id,lo,hi] of [[26,116,222],[26,2662,2766],[6,4500,5028]]){
      for(const dir of [1,-1]){
        const [entry,exit]=dir>0?[lo,hi]:[hi,lo]
        const counts=await page.evaluate(({entry,exit,id,dir})=>{
          const at=m=>{
            window.shot(m,dir,false,0,id,2,0,65)
            return window.advance().programs
          }
          at(entry-20*dir)
          return [entry-2*dir,entry+2*dir,exit-2*dir,exit+2*dir].map(at)
        },{entry,exit,id,dir})
        console.log(lite?'lite':'full',id,dir,entry,counts.join('/'))
        if(!counts[0]||counts[1]>counts[0]||counts[3]>counts[2])process.exitCode=1
      }
    }
    await page.close()
  }
}finally{await browser.close()}
