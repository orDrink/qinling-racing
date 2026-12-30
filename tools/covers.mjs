// npm run covers — capture the same game renderer used during a race.
// Entries are keyed by the permanent outward stage ID. Store the circuit
// after the ordinary route groups so all existing group indexes stay valid.
import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import fs from 'node:fs'
import assert from 'node:assert/strict'

const meta=await build({entryPoints:['src/track.js'],platform:'node',bundle:true,write:false,loader:{'.bin':'binary'}})
const mod={exports:{}}
new Function('module',meta.outputFiles[0].text)(mod)
const {stages,groups}=mod.exports
// stage, station in metres, season, car, traffic density, hour, direction
const poses=[
  [0,6667,2,1],[2,8290,1,14],[4,14220,3,4],[6,3290,1,15,2],
  [8,5750,1,3],[10,8930,0,12],[12,2220,2,2],[14,9400,1,16],
  [16,4170,2,5],[18,13200,1,0],[20,5820,3,18],[22,15110,1,13,1,1],
  [24,22650,0,4],[26,790,1,17],[28,9230,1,3],[30,12480,2,1],
  [32,4370,0,11],[86,6860,1,13],[88,8270,2,16],[90,12250,1,14],
  [92,4930,0,2],[110,4370,1,1,2],[112,9000,1,11],[114,1350,2,10],
  [116,5750,1,15,2],[124,8177,1,0]
]
assert.deepEqual(poses.map(p=>p[0]),[...groups.map(g=>g[0]),stages.find(s=>s.course.circuit).id])
const file='src/data/covers.json',out=JSON.parse(fs.readFileSync(file,'utf8'))
const only=process.argv.slice(2).map(Number)
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
  const p=await browser.newPage({viewport:{width:1366,height:768}})
  let error
  p.on('pageerror',e=>{error=e})
  for(const [slot,pose] of poses.entries()){
    const [id,m]=pose,s=stages[id]
    assert(m>=s.from&&m<=s.to)
    if(only.length&&!only.includes(id))continue
    // Recreate periodically to release terrain caches during a full shoot.
    if(!p.url().startsWith('file:')||slot%6===0)await p.goto(new URL('scene.html?level=3&cover&group='+slot,import.meta.url).href)
    const offset=s.course.halfWidth<3?.96:1.66
    const [uri,jpg]=await p.evaluate(([lateral,stage,x,season,car,density,hour=0,dir=1])=>{
      shot(x,dir,false,dir*lateral,stage,season,car,0,0,hour)
      if(density)startTraffic(density,1.5)
      for(let k=0;k<7;k++)advance(0,{},.085)
      const c=document.createElement('canvas')
      c.width=768;c.height=432
      const ctx=c.getContext('2d')
      ctx.imageSmoothingQuality='high'
      ctx.drawImage(document.querySelector('canvas'),0,0,c.width,c.height)
      let uri
      for(let q=85;q>=58;q-=3){
        uri=c.toDataURL('image/webp',q/100)
        if(uri.length<=68000)break
      }
      return [uri,c.toDataURL('image/jpeg',.94)]
    },[offset,...pose])
    if(error)throw error
    assert(uri.startsWith('data:image/webp;base64,')&&uri.length>8500,'Invalid frame '+id)
    out[slot]=uri
    fs.mkdirSync('.build/covers',{recursive:true})
    fs.writeFileSync('.build/covers/'+id+'.jpg',Buffer.from(jpg.split(',')[1],'base64'))
    console.log(slot,s.course.name,m,uri.length)
  }
  assert.equal(new Set(out).size,poses.length)
  assert.equal(out.length,poses.length)
  fs.writeFileSync(file,JSON.stringify(out)+'\n')
}finally{await browser.close()}
