import fs from 'node:fs'
import assert from 'node:assert/strict'
import {sign} from 'node:crypto'
import {packet} from './delta.mjs'
const dir=process.argv[2]
if(dir){
  const key=fs.readFileSync(dir+'/test.key')
  const before=Buffer.from('v1'+'A'.repeat(4412)+'!'),after=Buffer.from('v2'+'A'.repeat(4412)+'?')
  const label='v2.8.0'
  const {createHash}=await import('node:crypto')
  const wire=packet('macOS','v2.7.0',label,before,after,data=>sign('sha256',
    Buffer.from(label+'\n'+createHash('sha256').update(data).digest('hex')+'  content.bin\n'),key))
  for(const [file,bytes] of Object.entries({before,after,wire}))fs.writeFileSync(dir+'/'+file,bytes)
}else{
  const {build}=await import('esbuild')
  const {outputFiles}=await build({entryPoints:['src/updates.js'],bundle:true,write:false,format:'cjs'})
  const module={exports:{}},host={webkit:{messageHandlers:{qinlingUpdate:{}}},qinlingBase:'v2.7.0'}
  new Function('module','window',outputFiles[0].text)(module,host)
  const repo='orDrink/qinling-racing',name='Qinling-macOS-v2.7.0.qpatch'
  const listing=tag=>({tag_name:tag,assets:['Qinling-macOS-Universal.pkg',name].map((file,i)=>({
    name:file,size:i?800000:36000000,digest:'sha256:'+'a'.repeat(64),
    browser_download_url:'https://github.com/'+repo+'/releases/download/'+tag+'/'+file
  }))})
  const select=(tag='v2.8.0')=>module.exports.release(listing(tag),repo,'2.7.0')
  assert(select().delta.url.endsWith(name))
  assert(!select('v3.0.0').delta)
  assert.equal(select('v2.7.0'),null)
  console.log('macOS package selection, same-major update and full fallback OK')
}
