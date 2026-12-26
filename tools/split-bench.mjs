import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'

// Compare identical moving views at fixed resolution. Fence with a one-pixel
// read so that submission time alone isn't mistaken for rendered frame time.
fs.mkdirSync('.build/bench',{recursive:true})
const js=(await build({stdin:{resolveDir:process.cwd()+'/src',contents:`
import {Car} from './physics.js'
import {stages} from './track.js'
import {plan} from './guide.js'
import {startField} from './field.js'
import {createView} from './view.js'
import {graphicsOptions} from './graphics.js'
const settings={season:2,model:0,quality:1,guide:true,graphics:{preset:3,resolution:'native',dynamic:false}}
settings.graphics=graphicsOptions(settings,false)
const canvas=document.querySelector('canvas')
const view=createView(canvas,settings),gl=canvas.getContext('webgl2'),pixel=new Uint8Array(4)
const a=new Car(stages[0],24,0,settings),b=new Car(stages[0],24,0,{...settings,model:1})
a.guide=plan(a.stage,a.model);b.guide=plan(b.stage,b.model);a.other=b;b.other=a
const field=startField([a,b],6,2)
window.sweep=(m,gap,camera,n,count)=>{
  a.settings.camera=b.settings.camera=camera
  a.bots=count?field.bots:null
  let rows=[]
  for(let i=-4;i<n;i++){
    const now=performance.now()
    a.reset(m+i*.38,-1.38);b.reset(m+i*.38+gap,1.38);a.u=b.u=23
    if(count)field.bots.forEach((bot,j)=>{bot.reset(m+i*.38+12+j*7,j%2?-1.3:1.3);bot.u=23})
    view.draw(a,1/60,false)
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
    const {calls,triangles}=view.stats()
    if(i>=0)rows.push({ms:performance.now()-now,calls,triangles})
  }
  if(gl.getError())throw Error('WebGL error')
  return rows
}`},bundle:true,write:false,minify:true,loader:{'.bin':'binary'}})).outputFiles[0].text
const file='.build/bench/test.html'
fs.writeFileSync(file,'<canvas></canvas><script>'+js.replaceAll('</script','<\\/script')+'</script>')
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1120,height:630}})
  page.on('pageerror',e=>console.error(e.message))
  await page.goto(pathToFileURL(file).href)
  console.log(await page.evaluate(()=>{const gl=document.querySelector('canvas').getContext('webgl2');return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}))
  for(const count of [0,6]){
    const all=[]
    for(const args of [[270,3,0],[8900,8,0],[6400,490,0],[3100,4,3]]){
      const rows=await page.evaluate(a=>window.sweep(...a),[...args,18,count])
      all.push(...rows)
      console.log(...args,average(rows))
    }
    console.log('opponents',count,average(all))
  }
}finally{await browser.close()}
function average(rows){
  return Object.fromEntries(['calls','triangles','ms'].map(k=>[k,+(rows.reduce((s,r)=>s+r[k],0)/rows.length).toFixed(2)]))
}
