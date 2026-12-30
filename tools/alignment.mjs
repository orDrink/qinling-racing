// Geometry regressions against the shipped 2 m surveys, without a GPU.
import {build} from 'esbuild'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const bundle=await build({stdin:{contents:`
  export * from './src/track.js'
  export {roadSteps,previewLine} from './src/alignment.js'
`,resolveDir:process.cwd()},platform:'node',bundle:true,write:false,loader:{'.bin':'binary'}})
const mod={}
new Function('module',bundle.outputFiles[0].text)(mod)
const {courses,stages,activate,at,locate,widthAt,offset,wrap,roadSteps,previewLine,fork,huangsha,climbing}=mod.exports

// v1.2.0 used two seven-tap passes before calculating its headings.
function reference(key,n){
  const file=readFileSync('src/data/'+key+'/road.bin')
  const raw=new Float32Array(file.buffer,file.byteOffset,file.byteLength/4)
  const points=Array.from({length:n},(_,i)=>({x:raw[6*i],z:raw[6*i+1]}))
  for(let pass=0;pass<2;pass++){
    const old=points.slice()
    for(let i=3;i<n-3;i++){
      let x=0,z=0
      for(let j=-3;j<=3;j++){
        const w=[20,15,6,1][Math.abs(j)]/64
        x+=w*old[i+j].x;z+=w*old[i+j].z
      }
      points[i]={x,z}
    }
  }
  if(key==='xiane'){
    // The two surveys have different origins (tools/courses.py, tools/bake.py).
    // Register the last 310 m to the surveyed S307 crossing, independently
    // of the runtime spline. The 24 m run-out inherits the full translation.
    const crossing=reference('lake',huangsha.n)[10440/2],finish=n-1-24/2
    const dx=crossing.x+.014*92484-points[finish].x
    const dz=crossing.z+.003*110921-points[finish].z
    assert.equal(stages[8].to,2*finish)
    for(let i=finish-310/2;i<n;i++){
      const t=Math.min(1,1+(i-finish)*2/310),weight=t*t*(3-2*t)
      points[i].x+=weight*dx;points[i].z+=weight*dz
    }
  }
  return points
}
function roughness(points){
  const turns=[]
  let heading,turn
  for(let i=1;i<points.length;i++){
    const p=points[i-1],q=points[i],h=Math.atan2(q.x-p.x,p.z-q.z),delta=wrap(h-heading)
    if(i>=3)turns.push(Math.abs(delta-turn)*180/Math.PI)
    turn=delta;heading=h
  }
  turns.sort((a,b)=>a-b)
  return turns[Math.floor(.95*turns.length)]
}

for(const course of courses){
  activate(course)
  const {key,n,points}=course,old=reference(key,n)
  const before=roughness(old),after=roughness(points)
  assert.ok(after<=before && (key!=='lake'||after<before*.65),key+' abrupt changes in heading')
  let drift=0,error=0,projection=0
  const counts=[0,0,0,0]
  for(let i=0;i<n;i++){
    const p=points[i]
    if(i&&(key==='man'||key==='tian')){
      assert.ok(Math.abs(p.bank-points[i-1].bank)<(key==='man'?.003:.0052),key+' abrupt crossfall at '+i*2)
    }
    drift=Math.max(drift,Math.hypot(p.x-old[i].x,p.z-old[i].z))
    assert.ok(Math.abs(p.c*p.c+p.s*p.s-1)<1e-10)
    if(i<10||i>=n-11)continue
    const m=2*i,w=widthAt(m),steps=roadSteps(p,points[i+1],w)
    counts[steps-1]++
    for(const side of [-1,1]){
      for(let j=0;j<steps;j++){
        const t=m+2*j/steps
        const edge=s=>offset(at(s),side*(widthAt(s)+.49))
        const a=edge(t),b=edge(t+2/steps),c=edge(t+1/steps)
        error=Math.max(error,Math.hypot((a[0]+b[0])/2-c[0],(a[2]+b[2])/2-c[2]))
      }
      for(const f of [.25,1,1.75]){
        const u=(w-1)*side,[x,,z]=offset(at(m+f),u)
        const match=locate(x,z,m)
        projection=Math.max(projection,Math.abs(match.m-m-f),Math.abs(match.offset-u))
      }
    }
  }
  console.log(key,'p95',before.toFixed(3),'->',after.toFixed(3),'drift',drift.toFixed(3),
    'edge mm',(1000*error).toFixed(2),'location mm',(1000*projection).toFixed(2),'steps',counts.join('/'))
  assert.ok(drift<=1.05 && (key!=='ring'||drift===0),key+' survey displacement')
  assert.ok(error<.012 && projection<.025,key+' mesh or location error')
  for(const s of stages.filter(s=>s.course===course)){
    for(const i of [s.from/2,s.to/2]){
      assert.equal(points[i].x,old[i].x);assert.equal(points[i].z,old[i].z)
    }
    const line=previewLine(s)
    let i=Math.min(s.from,s.to)/2
    assert.equal(line[0],points[i])
    for(const b of line.slice(1)){
      const j=points.indexOf(b,i+1),a=points[i]
      assert.ok(j>i && j-i<=32)
      for(let k=i+1;k<j;k++){
        const t=(k-i)/(j-i)
        assert.ok(Math.hypot(points[k].x-a.x-t*(b.x-a.x),points[k].z-a.z-t*(b.z-a.z))<=1.000001)
      }
      i=j
    }
    assert.equal(i,Math.max(s.from,s.to)/2)
  }
}
for(let i=0;i<fork/2-6;i++){
  assert.equal(huangsha.points[i].x,climbing.points[i].x)
  assert.equal(huangsha.points[i].z,climbing.points[i].z)
}
console.log(courses.length,'alignments and',stages.length,'timed directions OK')
