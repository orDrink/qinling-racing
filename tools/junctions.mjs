import {build} from 'esbuild'
import assert from 'node:assert/strict'
const js=await build({stdin:{contents:`
  export {stages,activate,at,offset} from './src/track.js'
  export {slips,flyPose,rampPath,flyWidth,taper,walkWidths,trafficIslands,approachAt,streetTaper,deckTaper} from './src/interchange.js'
  export {kerb} from './src/signals.js'
  export {vertex,Batch} from './src/geometry.js'
`,resolveDir:process.cwd()},bundle:true,loader:{'.bin':'binary'},format:'cjs',write:false})
const bundle={exports:{}}
new Function('module',js.outputFiles[0].text)(bundle)
const {stages,activate,at,offset,vertex,slips,flyPose,rampPath,flyWidth,kerb}=bundle.exports
const {Batch,taper,walkWidths,trafficIslands,approachAt,streetTaper,deckTaper}=bundle.exports
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const close=(a,b)=>assert(Math.hypot(...a.map((x,i)=>x-b[i]))<.002,'deck edge mismatch')
activate(stages[110].course)
assert.equal(taper(0),taper(8))
assert.equal(taper(52),0)
for(let d=1;d<=52;d++)assert(taper(d-1)>=taper(d)&&taper(d-1)-taper(d)<.15)
for(const lite of [true,false]){
  const roads=slips.map(s=>rampPath(s.entry,{lite,block(){},clear(){}}))
  assert.equal(roads.length,8)
  const widths=walkWidths(roads)
  assert(widths.size>0&&[...widths.values()].every(w=>w>1&&w<6.04),'sidewalk obstructed by a ramp')
  for(const r of roads){
    const {m,side,dir,branch,dock,out}=r.slip
    const p=at(m),q=flyPose(dock),line=r.positions,head=line[0],end=line.at(-1)
    const base=new Batch(),cones=new Batch()
    trafficIslands(base,r)
    for(let h=-13;h<52;h+=2){
      const station=m-dir*h
      assert.equal(approachAt(station,side),r.slip,'competing street tapers')
      streetTaper(base,cones,r.slip,at(station-1),at(station+1),station,lite)
    }
    const deck=u=>({...flyPose(u),u})
    for(let h=-6;h<52;h+=4){
      const u=dock+out*h
      assert(deckTaper(base,deck(u-2),deck(u+2),branch),'missing deck apron')
    }
    assert(cones.pos.length>0&&base.pos.every(Number.isFinite)&&cones.pos.every(Number.isFinite))
    // Measure against the actual oblique deck edge, not just the last
    // ramp pose. A flush end can still overlap the deck one sample back.
    const prev=vertex(flyPose(dock-out*4),0,0,branch*flyWidth)
    const [x,,z]=vertex(q,0,0,branch*flyWidth)
    const dx=x-prev[0],dz=z-prev[2],l=Math.hypot(dx,dz)
    const pen=line.at(-2),[a,,b]=offset(pen,branch*out*pen.w)
    assert((dx*(z-b)-dz*(x-a))*branch*out/l>=-.005,'ramp edge crosses the bridge at '+m)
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
