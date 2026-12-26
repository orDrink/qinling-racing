// Run after node build.mjs --test. Count GPU work including shadow passes, not emulator FPS.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:2})
  await page.goto(pathToFileURL('tools/scene.html').href+'?lite&mobile')
  const rows=[]
  // Stage, distance in metres, season, time of day. Keep the original
  // samples stable when adding routes so comparisons stay meaningful.
  const probes=[
    [0,29,2,2],[0,6667,2,0],[2,9680,2,0],[4,14220,3,0],[6,4464,2,0],[8,5740,1,0],
    [10,8280,1,0],[16,5638,2,0],[12,1940,2,0],[14,9480,1,0],[18,8650,2,0],[20,5870,0,0],
    [22,15200,2,0],[24,12250,1,0],[26,1100,2,0],[28,4100,0,0],[30,17580,1,0],[32,1800,2,0],
    [86,1460,2,0],[88,8350,3,0],[90,5250,1,0],[92,11288,1,0],
    // Shangyang Avenue: wet night and day at the same position,
    // the midtown shopfronts and the G242 bridge approach.
    [110,4350,1,2],[110,4350,1,0],[110,2450,1,0],[110,3690,2,0],
    // A farm, a dirt bend, the viaduct, a tunnel entrance and the inner bore.
    [112,123,2,0],[114,688,1,0],[116,5750,1,0],[116,1413,2,0],[116,1666,2,0]
  ]
  for(const [stage,m,season,hour] of probes){
    const row=await page.evaluate(args=>{
      const start=performance.now()
      window.shot(...args)
      const init=Math.round(performance.now()-start)
      const {calls,triangles}=window.advance()
      return {calls,triangles,init}
    },[m,1,false,0,stage,season,0,60,hour?1:0,hour])
    rows.push({stage,m,season,hour,...row})
  }
  console.table(rows)
  for(const k of ['calls','triangles','init'])console.log(k,Math.round(rows.reduce((sum,r)=>sum+r[k],0)/rows.length))
}finally{await browser.close()}
