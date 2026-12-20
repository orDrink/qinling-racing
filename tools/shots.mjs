import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--no-first-run']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  page.on('console',m=>console.log(m.text().slice(0,700)))
  page.on('pageerror',m=>console.log(m.message.slice(0,700)))
  await page.goto(pathToFileURL('tools/scene.html').href)
  for(const v of process.argv.slice(2)){
    let [d,q=1,menu=1,s=1,...args]=v.split(',').map(Number)
    await page.evaluate(p=>window.shot(...p),[d,q,!!menu,s,...args])
    await page.screenshot({path:'tools/p'+d+'.jpg',quality:91})
  }
}finally{await browser.close()}
