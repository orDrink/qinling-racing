import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'

const hash=data=>createHash('sha256').update(data).digest('hex')
function word(n){
  const b=Buffer.alloc(4)
  b.writeInt32BE(n)
  return b
}

// Compare the immutable installed base with the release, not with the
// currently active overlay. Only stable tags supported by the clients
// are candidates. A new major always starts with a full installation.
const releaseTag=/^v(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,2})\.(0|[1-9]\d{0,2})$/
export function eligibleBase(base,tag){
  const a=releaseTag.exec(base),b=releaseTag.exec(tag)
  return !!a&&!!b&&a[1]===b[1]&&
    (Number(a[2])<Number(b[2])||a[2]===b[2]&&Number(a[3])<Number(b[3]))
}

// All platforms share a single release window. An incompatible host or
// missing factory page leaves a gap rather than extending it further back.
export function patchBases(tags,tag){
  const previous=[...new Set(tags)].filter(base=>eligibleBase(base,tag))
  const order=base=>{
    const [,minor,patch]=base.split('.')
    return Number(minor)*1000+Number(patch)
  }
  return previous.sort((a,b)=>order(b)-order(a)).slice(0,5)
}

// Keep stale build outputs out of the upload directory. Never descend into
// archived releases or overwrite an earlier build's displaced files.
export function isolateOldPatches(output,work,patches){
  let cache
  for(const entry of fs.readdirSync(output,{withFileTypes:true})){
    if(!entry.isFile()||patches.includes(entry.name))continue
    const match=/^Qinling-(?:Android|Windows|macOS)-(v[\d.]+)\.qpatch$/.exec(entry.name)
    if(!match||!releaseTag.test(match[1]))continue
    cache??=fs.mkdtempSync(work+'/stale-')
    fs.renameSync(output+'/'+entry.name,cache+'/'+entry.name)
  }
  return cache
}

// Byte offsets, independent of UTF-8 text or JS character boundaries.
// Most of an offline page is embedded base64. Copy unchanged blobs from
// the factory page even if a change earlier in the bundle shifted them.
export function packet(os,base,tag,before,after,sign){
  if(!eligibleBase(base,tag))throw Error('Ineligible patch base '+base+' for '+tag)
  const blobs=data=>data.toString('latin1').matchAll(/[A-Za-z0-9+/=]{4096,}/g)
  const refs=new Map()
  for(const m of blobs(before))refs.set(m[0],m.index)
  const ops=[]
  let cursor=0
  function literal(end){
    if(end>cursor)ops.push(word(end-cursor),after.subarray(cursor,end))
  }
  for(const m of blobs(after)){
    const start=refs.get(m[0])
    if(start===undefined)continue
    literal(m.index)
    ops.push(word(-m[0].length),word(start))
    cursor=m.index+m[0].length
  }
  literal(after.length)
  ops.push(word(0))
  const header=['QR1',os,base,tag,hash(before),hash(after),after.length].join(' ')+'\n'
  const payload=Buffer.concat([Buffer.from(header),gzipSync(Buffer.concat(ops),{level:9})])
  const sig=sign(payload)
  return Buffer.concat([word(sig.length),sig,payload])
}

// Always use the immutable full release as the base, never a previous
// overlay. A client can skip versions or switch back to a full package.
export function makePatches(version,output,java){
  if(output!=='dist')return []
  const tag='v'+version,root='.build/bases',work='.build/delta',patches=[]
  const fingerprint=paths=>hash(paths.sort().map(f=>f+':'+hash(fs.readFileSync(f))).join('\n'))
  const files=(dir,pattern)=>fs.readdirSync(dir).filter(x=>pattern.test(x)).map(x=>dir+'/'+x)
  const common=['.build/signer.cer','tools/pack.mjs']
  const host={
    Windows:fingerprint([...common,...files('native/win',/\.(cs|manifest)$/),...files('.build/windows',/\.dll$/)]),
    Android:fingerprint([...common,...files('native/android',/\.(java|xml)$/),...files('.build/assets',/\.qmap$/)]),
    macOS:fingerprint(['.build/signer.cer',...files('native/mac',/\.(m|h|plist|cer)$/)])
  }
  if(!fs.readFileSync('native/mac/release.cer').equals(fs.readFileSync('.build/signer.cer')))
    throw Error('Mac update certificate differs from release signer')
  fs.mkdirSync(root+'/'+tag,{recursive:true})
  fs.mkdirSync(work,{recursive:true})
  const tags=fs.readdirSync(root,{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>e.name)
  const bases=patchBases(tags,tag)
  console.log('Patch candidates for',tag,bases.join(', ')||'none')
  for(const os of Object.keys(host)){
    const after=os==='macOS'?Buffer.from(fs.readFileSync('index.html','utf8').replaceAll('\r\n','\n')):
      fs.readFileSync(os==='Android'?'.build/assets/index.html':'index.html')
    if(after.length>50000000)throw Error('Exceeds legacy client page size limit')
    fs.writeFileSync(root+'/'+tag+'/'+os+'.html',after)
    for(const base of bases){
      const dir=root+'/'+base,meta=dir+'/host.json'
      if(!fs.existsSync(meta))continue
      if(JSON.parse(fs.readFileSync(meta))[os]!==host[os]||!fs.existsSync(dir+'/'+os+'.html'))continue
      const before=fs.readFileSync(dir+'/'+os+'.html')
      const bytes=packet(os,base,tag,before,after,data=>{
        fs.writeFileSync(work+'/content.bin',data)
        java('native/Sign.java',work,tag,'content.bin')
        return fs.readFileSync(work+'/release.sig')
      })
      const full=os==='Android'?'Qinling-Android.apk':os==='macOS'?'Qinling-HTML.zip':'Qinling-Windows-x64.zip'
      if(bytes.length>=fs.statSync(output+'/'+full).size||bytes.length>16000000)continue
      const name='Qinling-'+os+'-'+base+'.qpatch'
      fs.writeFileSync(output+'/'+name,bytes)
      patches.push(name)
    }
  }
  const cache=isolateOldPatches(output,work,patches)
  if(cache)console.log('Previous patch outputs moved to',cache)
  fs.writeFileSync(root+'/'+tag+'/host.json',JSON.stringify(host))
  return patches
}
