// One bootstrap for the pre-updater Mac releases. Their HTML was
// built from LF Git checkouts. Offsets refer to bytes, not JS code units.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {gzipSync,gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
const hash=data=>createHash('sha256').update(data).digest('hex')
const canonical=file=>Buffer.from(fs.readFileSync(file,'utf8').replaceAll('\r\n','\n'))
const pagesIn=data=>data.toString('latin1').matchAll(/[A-Za-z0-9+/=]{4096,}/g)
const inventory='native/mac/legacy.json'
if(process.argv.includes('--inventory')){
  const bases=['v2.4.0','v2.5.0','v2.6.0','v2.6.1'].map(tag=>{
    const data=canonical('.build/bases/'+tag+'/Windows.html'),offsets=new Map()
    for(const m of pagesIn(data))offsets.set(hash(m[0]),m.index)
    return {tag,hash:hash(data),offsets}
  })
  const blobs=[...bases[0].offsets.keys()].filter(key=>bases.every(b=>b.offsets.has(key)))
  const pages=bases.map(b=>({tag:b.tag,hash:b.hash,offsets:blobs.map(h=>b.offsets.get(h))}))
  fs.writeFileSync(inventory,JSON.stringify({blobs,pages},null,1)+'\n')
}
const {blobs,pages}=JSON.parse(fs.readFileSync(inventory)),after=canonical('index.html')
const major=JSON.parse(fs.readFileSync('package.json')).version.split('.')[0]
const pieces=[],word=i=>{const b=Buffer.alloc(4);b.writeInt32BE(i);return b}
let cursor=0
function literal(i){if(i>cursor)pieces.push(word(i-cursor),after.subarray(cursor,i))}
for(const m of pagesIn(after)){
  const k=blobs.indexOf(hash(m[0]))
  if(k===-1)continue
  literal(m.index)
  pieces.push(word(-m[0].length),word(k))
  cursor=m.index+m[0].length
}
literal(after.length)
pieces.push(word(0))
const seed=gzipSync(Buffer.concat(pieces),{level:9})
assert(seed.length<16000000,'Upgrade would exceed the patch budget')
if(process.argv.includes('--test')){
  for(const {tag,hash:sha,offsets} of pages){
    const base=canonical('.build/bases/'+tag+'/Windows.html')
    assert.equal(hash(base),sha)
    const ops=gunzipSync(seed),result=[]
    for(let i=0;i<ops.length;){
      const n=ops.readInt32BE(i);i+=4
      if(!n)break
      if(n>0){result.push(ops.subarray(i,i+n));i+=n}
      else{const p=offsets[ops.readInt32BE(i)];i+=4;result.push(base.subarray(p,p-n))}
    }
    assert(Buffer.concat(result).equals(after))
    console.log('Mac upgrade',tag,seed.length,'bytes OK')
  }
}else{
  const dir=process.argv[2]
  const table=Object.fromEntries(pages.filter(p=>p.tag.startsWith('v'+major+'.')).map(p=>[p.hash,p.offsets]))
  assert(Object.keys(table).length)
  fs.writeFileSync(dir+'/legacy.json',JSON.stringify(table))
  fs.writeFileSync(dir+'/upgrade.gz',seed)
}
