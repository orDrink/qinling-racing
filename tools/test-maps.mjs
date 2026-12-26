// Bundle without writing the offline page. Exercise the shipping decoder and
// compare the in-memory buffers to the uncompressed course assets.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {packMaps} from './pack_maps.mjs'

const courses=fs.readdirSync('src/data').filter(key=>fs.existsSync('src/data/'+key+'/tri.bin'))
const parts=['fields','land','tri','trees','road']
const imports=courses.flatMap((key,i)=>parts.map(part=>
  "import "+part+i+" from './src/data/"+key+"/"+part+".bin'"))
const rows=courses.map((_,i)=>'['+parts.map(part=>part+i).join(',')+']')
const contents=imports.join('\n')+"\nexport {loadMap} from './src/maps.js'\nexport const maps=["+rows+"]"
const {outputFiles}=await build({stdin:{contents,resolveDir:process.cwd()},plugins:[packMaps(false)],
  bundle:true,loader:{'.bin':'binary'},platform:'node',format:'cjs',write:false})
const module={exports:{}}
new Function('module',outputFiles[0].text)(module)
const {maps,loadMap}=module.exports
let faces=0,anchors=0
for(const [i,key] of courses.entries()){
  await loadMap(key)
  const src=name=>fs.readFileSync('src/data/'+key+'/'+name+'.bin')
  const [fields,land,tri,trees,road]=maps[i]
  for(const [name,b] of Object.entries({land,trees,road}))
    assert.ok(src(name).equals(Buffer.from(b.buffer,b.byteOffset,b.byteLength)),key+' '+name)
  const vertices=land.byteLength/8
  const U=vertices>=65536?Uint32Array:Uint16Array
  const raw=src('tri'),old=new U(raw.buffer,raw.byteOffset,raw.length/U.BYTES_PER_ELEMENT)
  const decoded=new U(tri.buffer,tri.byteOffset,tri.byteLength/U.BYTES_PER_ELEMENT)
  // Pack the three vertex IDs in order, including winding and first corner.
  // Sorting both streams also checks repeated triangles and disconnected parts.
  assert.ok(Number.isSafeInteger(vertices**3))
  const tags=ids=>Float64Array.from({length:ids.length/3},(_,j)=>
    (ids[j*3]*vertices+ids[j*3+1])*vertices+ids[j*3+2])
  const before=tags(old),after=tags(decoded),a=src('fields'),b=Buffer.from(fields)
  assert.equal(a.length,b.length,key)
  for(let j=0;j<a.length;j+=16){
    const m=a.readUInt32LE(j),n=b.readUInt32LE(j)
    assert.ok(m<before.length&&n<after.length,key)
    assert.equal(before[m],after[n],key+' field face')
    assert.ok(a.subarray(j+4,j+16).equals(b.subarray(j+4,j+16)),key+' field weights')
    anchors++
  }
  assert.deepEqual(before.sort(),after.sort(),key+' triangles')
  faces+=before.length
}
console.log(courses.length,'maps,',faces,'faces,',anchors,'field anchors')
