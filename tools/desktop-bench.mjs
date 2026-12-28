// Run after node build.mjs --test. Optionally pass the original scene HTML
// to compare the same fixed simulation steps in the same GPU process.
// This measures the local browser render loop, not display refresh or VSync.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const args=process.argv.slice(2)
const files=args.filter(arg=>arg.endsWith('.html'))
const sources=files.length?[...files,'tools/scene.html']:['tools/scene.html']
const paced=args.includes('--paced')
const native=args.includes('--1440p'),vsync=paced||args.includes('--vsync')
const cameras=args.includes('--pass')?[
  ['City rain',110,1456,1,0],['Pass rain',0,6490,1,0],['Pass snow',0,6490,2,0],
  ['North approach',124,8140,1,0],['Tunnel',124,9600,1,0],
  ['South exit',124,11102,1,0],['Ring junction',6,6720,1,0],['Lake junction',8,7290,1,0]
]:[
  ['City rain',110,1456,1,0],['City rain night',110,4350,1,2],
  ['Huangshaling 6815',0,6815,1,0],['Huangshaling 6490',0,6490,1,0],
  ['Wengongling rain',30,12620,1,0],['Danning rain',116,5750,1,0],
  ['City dry',110,1456,0,0]
].filter((_,i)=>!paced||[0,2,3].includes(i))
// The legacy Ultra preset requests 1.4x at a device scale factor of 1.
const viewport=native?{width:1829,height:1029}:{width:2560,height:1440}
const browser=await chromium.launch({channel:'msedge',headless:true,args:[
  '--enable-gpu','--use-angle=d3d11','--force_high_performance_gpu',
  '--enable-webgl-developer-extensions','--disable-renderer-backgrounding',
  ...vsync?[]:['--disable-frame-rate-limit','--disable-gpu-vsync']
]})
const rows=[],results=[],errors=[]
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length
const quantile=(a,p)=>a.length?+a.slice().sort((x,y)=>x-y)[Math.floor(a.length*p)].toFixed(2):null
try{
  const page=await browser.newPage({viewport})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,700))})
  let adapter
  for(let i=0;i<sources.length;i++){
    const path=sources[i]
    await page.goto(pathToFileURL(path).href+'?level=3')
    const info=await page.evaluate(()=>{
      const gl=document.querySelector('canvas').getContext('webgl2')
      const ext=gl.getExtension('WEBGL_debug_renderer_info')
      return {gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),width:gl.drawingBufferWidth,
        height:gl.drawingBufferHeight,timer:!!gl.getExtension('EXT_disjoint_timer_query_webgl2')}
    })
    console.log(path,info)
    assert.ok(info.gpu&&!/SwiftShader|WARP|Basic Render|llvmpipe/i.test(info.gpu),'Hardware renderer required')
    adapter??=info
    assert.deepEqual(info,adapter)
    for(const [name,...camera] of cameras){
      const r=await page.evaluate(async([stage,m,rain,hour,paced])=>{
        const gl=document.querySelector('canvas').getContext('webgl2')
        const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')
        const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve))
        const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
        window.shot(m,1,false,1,stage,1,1,58,rain,hour,0,0)
        window.startTraffic(2,1.2)
        for(let j=0;j<48;j++){await raf();window.advance(0,{},1/60)}
        sync()
        const gpu=[],frames=[],triangles=[],calls=[],queries=[]
        await raf()
        const start=performance.now()
        let prev=start
        const count=paced?420:240
        for(let j=0;j<count;j++){
          if(timer){
            const q=gl.createQuery()
            queries.push(q)
            gl.beginQuery(timer.TIME_ELAPSED_EXT,q)
          }
          const s=window.advance(paced?2:1,{},1/60)
          if(timer)gl.endQuery(timer.TIME_ELAPSED_EXT)
          calls.push(s.calls);triangles.push(s.triangles)
          await raf()
          const now=performance.now()
          frames.push(now-prev);prev=now
        }
        // Include any GPU backlog in elapsed time. Avoid a synchronous
        // readback inside the measurement loop.
        sync()
        const elapsed=performance.now()-start
        await raf()
        if(timer&&!gl.getParameter(timer.GPU_DISJOINT_EXT))
          for(const q of queries)if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))
            gpu.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6)
        for(const q of queries)gl.deleteQuery(q)
        return {frames,gpu,calls,triangles,elapsed}
      },[...camera,paced])
      assert.equal(errors.length,0,errors.slice(0,2).join('\n'))
      const row={index:i,name,fps:+(r.frames.length*1000/r.elapsed).toFixed(1),
        gpuP50:quantile(r.gpu,.5),gpuP95:quantile(r.gpu,.95),gpuSamples:r.gpu.length,
        calls:Math.round(mean(r.calls)),triangles:Math.round(mean(r.triangles)),
        ...paced&&{frameP95:quantile(r.frames,.95),frameP99:quantile(r.frames,.99),
          over25:r.frames.filter(t=>t>25).length,over50:r.frames.filter(t=>t>50).length}}
      rows.push(row);results.push({path,info,camera,row,...r})
      console.log(JSON.stringify(row))
    }
  }
  const output=args.find(arg=>arg.startsWith('--out='))?.slice(6)
  if(output)fs.writeFileSync(output,JSON.stringify({vsync,paced,viewport,rows,results}))
}finally{await browser.close()}
