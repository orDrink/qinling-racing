import {build} from 'esbuild'
import assert from 'node:assert/strict'
const {outputFiles}=await build({stdin:{contents:`
  export {stages,activate,at,offset} from './src/track.js'
  export {motorwayPlans,planMotorway,motorwayMouth} from './src/motorway.js'
  export {Batch} from './src/geometry.js'
`,resolveDir:process.cwd()},bundle:true,loader:{'.bin':'binary'},format:'cjs',write:false})
const mod={exports:{}}
new Function('module',outputFiles[0].text)(mod)
const {stages,activate,at,offset,planMotorway,motorwayPlans,motorwayMouth,Batch}=mod.exports
const close=(a,b)=>assert(Math.hypot(...a.map((v,i)=>v-b[i]))<.001,'detached ramp')
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
for(const lite of [true,false]){
  activate(stages[116].course)
  const plans=motorwayPlans(lite)
  const space={lite,clear(){}}
  planMotorway(space)
  assert.equal(space.motorwayOpen.size,8*73)
  for(const {paths,trunk,cross} of plans){
    assert.equal(paths.length,4)
    if(cross){
      const p=trunk.at(-1),a=cross.line[cross.index],b=cross.line[cross.index+1]
      close(offset(p,0),offset(cross.joint,0))
      assert(Math.abs(distance(a,b)-32)<.01)
      assert(Math.abs(a.c*p.c+a.s*p.s)<.001)
    }
    for(const {m,side,dir,line} of paths){
      const origin=side===1?0:-14
      const edge=u=>offset(at(m),origin+side*u)
      close(offset(line[0],0),edge(9.8))
      let last,peak=0,turn=0
      for(let j=1;j<line.length;j++){
        const a=line[j-1],b=line[j],d=distance(a,b)
        peak=Math.max(peak,Math.abs(a.y-b.y)/d)
        turn=Math.max(turn,Math.acos(Math.min(1,a.s*b.s+a.c*b.c)))
      }
      for(let d=-146;d<0;d+=2){
        const k=m+d*dir+(dir<0?-2:0),arm=space.motorwayOpen.get(k+(side>0))
        assert.equal(arm.m,m)
        const road=new Batch(),marks=new Batch(),rail=new Batch()
        motorwayMouth(arm,k,at(k),at(k+2),road,marks,rail,true,lite,()=>0)
        const v=road.pos
        const a=v.slice(dir>0?3:6,dir>0?6:9),b=v.slice(dir>0?6:3,dir>0?9:6)
        if(last)close(last,a)
        last=b
        for(const batch of [road,marks,rail])assert(batch.pos.every(Number.isFinite))
      }
      close(last,edge(13.05))
      close(offset(line[0],3.25*dir*side),last)
      close(offset(line[0],-3.25*dir*side),edge(6.55))
      close(offset(line.at(-1),0),offset(trunk[0],[3,1,-1,-3][paths.findIndex(p=>p.m===m)]*3.25))
      assert(peak<.081&&turn<.35,'abrupt ramp grade or bend at '+m)
      for(const other of paths)if(other.m!==m){
        for(const p of line)for(const q of other.line)if(distance(p,q)<5.6)
          assert(Math.abs(p.y-q.y)>6.5,'crossing without grade separation at '+m)
      }
    }
  }
  console.log(lite?'compact':'full','8 G4015 ramps, 584 taper sections, G345 tie-in and underpasses OK')
}
