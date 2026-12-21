// Run after node build.mjs --test. Count GPU work including shadow passes, not emulator FPS.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:2})
  await page.goto(pathToFileURL('tools/scene.html').href+'?lite')
  const rows=[]
  for(const [stage,m,season,hour] of [[0,29,2,2],[0,6667,2,0],[2,9680,2,0],[4,14220,3,0],[6,4464,2,0],[8,5740,1,0]]){
    const row=await page.evaluate(args=>{
      window.shot(...args)
      const {calls,triangles}=window.advance()
      return {calls,triangles}
    },[m,1,false,0,stage,season,0,60,hour?1:0,hour])
    rows.push({stage,m,...row})
  }
  console.table(rows)
  for(const k of ['calls','triangles'])console.log(k,Math.round(rows.reduce((sum,r)=>sum+r[k],0)/rows.length))
}finally{await browser.close()}
