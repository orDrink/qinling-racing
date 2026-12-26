import {build} from 'esbuild'
import assert from 'node:assert/strict'
const js=await build({stdin:{contents:`
  export {stages,activate,at,offset} from './src/track.js'
  export {slips,flyPose,rampPath,flyWidth} from './src/interchange.js'
  export {kerb} from './src/signals.js'
  export {vertex} from './src/geometry.js'
`,resolveDir:process.cwd()},bundle:true,loader:{'.bin':'binary'},format:'cjs',write:false})
const bundle={exports:{}}
new Function('module',js.outputFiles[0].text)(bundle)
const {stages,activate,at,offset,vertex,slips,flyPose,rampPath,flyWidth,kerb}=bundle.exports
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const close=(a,b)=>assert(Math.hypot(...a.map((x,i)=>x-b[i]))<.002,'deck edge mismatch')
activate(stages[110].course)
for(const lite of [true,false]){
  const roads=slips.map(s=>rampPath(s.entry,{lite,block(){},clear(){}}))
  assert.equal(roads.length,8)
  for(const r of roads){
    const {m,side,dir,branch,dock,out}=r.slip
    const p=at(m),q=flyPose(dock),line=r.positions,head=line[0],end=line.at(-1)
    for(const k of [-1,1]){
      const v=k*dir*side<0?0:head.w*2
      close(offset(head,k*head.w),offset(p,kerb(side)+side*v,-p.bank*side*v))
      close(offset(end,k*end.w),vertex(q,0,0,branch*(flyWidth+end.w)-k*out*end.w))
    }
    let grade=0,turn=0,angle=0,gap=Infinity
    for(let i=1;i<line.length;i++){
      const a=line[i-1],b=line[i],d=dist(a,b)
      grade=Math.max(grade,Math.abs(a.y-b.y)/d)
      turn=Math.max(turn,Math.hypot(a.c-b.c,a.s-b.s)/d)
      if(i===1||i===line.length-1){
        const frame=i===1?head:end
        angle=Math.max(angle,Math.abs(Math.asin(((b.x-a.x)*frame.c+(b.z-a.z)*frame.s)/d)))
      }
      for(const other of roads)if(other!==r&&other.branch===branch&&other.entry.side===side)
        for(const v of other.positions)gap=Math.min(gap,dist(b,v)-v.w-b.w)
    }
    assert(grade<.068,'excessive grade on '+m)
    assert(turn<.112,'pinched bend on '+m)
    assert(angle<.04,'abrupt deck approach on '+m)
    assert(gap>.8,'overlapping slips at '+m)
    console.log(lite?'lite':'full',m,'grade',grade.toFixed(3),'min R',(1/turn).toFixed(2),'end angle',(angle*180/Math.PI).toFixed(1),'gap',gap.toFixed(2))
  }
}
