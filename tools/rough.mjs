import assert from 'node:assert/strict'
import {build} from 'esbuild'

const {outputFiles}=await build({stdin:{contents:`
  export {courses} from './src/track.js'
  export {bands,roughHeight,roughStrip} from './src/rough.js'
`,resolveDir:process.cwd()},format:'cjs',bundle:true,loader:{'.bin':'binary'},platform:'node',write:false})
const bundle={exports:{}}
new Function('module',outputFiles[0].text)(bundle)
const {courses,bands,roughHeight,roughStrip}=bundle.exports
for(const course of courses){
  const sample=(m,u)=>roughHeight(course,m,u)
  if(!course.loose){
    assert.equal(sample(course.length/2,-.72),0)
    continue
  }
  const w=course.halfWidth
  let last,peak=0,bottom=0,clips=0,rows=0,slope=0,next=0
  const spots=[]
  for(let i=0;i<course.n-1;i++){
    const {steps,values}=roughStrip(course,i)
    if(last)assert.deepEqual(values.subarray(0,bands+1),last)
    last=values.subarray(steps*(bands+1))
    rows+=steps
    for(let j=0;j<steps;j++){
      const m=i*2+j*2/steps
      for(let k=0;k<=bands;k++){
        const u=w*(2*k/bands-1),v=sample(m,u)
        const t=(bands+1)*j+k
        assert(Math.abs(v-values[t]/1000)<1e-9)
        if(k===0||k===bands||m<=9||m>=course.length-9||
          [course.pavedLink,...course.bridge].some(([a,b])=>m>=a&&m<=b))
          assert.equal(v,0)
        slope=Math.max(slope,Math.abs(values[t]-values[t+bands+1])*steps/2000)
        peak=Math.max(peak,v);bottom=Math.min(bottom,v)
      }
      if(m>next&&Math.min(sample(m,-.82),sample(m,.82))<-.045){
        clips++;next=m+4
        if(spots.length<5)spots.push(m.toFixed(1))
      }
    }
  }
  console.log(course.key,{rows,peak,bottom,clips,slope,spots})
  assert(peak<=.043&&peak>.018&&bottom>=-.106&&bottom<-.06)
  assert(clips>65&&clips<700&&slope<.27)
  assert(rows<course.length*1.6)
}
