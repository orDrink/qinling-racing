// Software-rendered smoke check for GPU-less Mac builders only.
// The Apple silicon job exercises the native WKWebView directly.
import {execFileSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
const {path,probe}=JSON.parse(execFileSync(process.argv[2],['--verify-resources'],{encoding:'utf8'}))
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  await page.goto(pathToFileURL(path).href)
  await page.waitForFunction('('+probe+')!=="pending"',null,{timeout:90000})
  const result=await page.evaluate(probe)
  if(result!=='ready')throw new Error(result)
  console.log('Native resource verification and Chrome software WebGL smoke test passed',path)
}finally{await browser.close()}
