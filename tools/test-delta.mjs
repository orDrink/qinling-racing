// Run after packing on Windows. Use an isolated, throwaway signer.
import {eligibleBase,isolateOldPatches,packet,patchBases} from './delta.mjs'
import {build} from 'esbuild'
import {execFileSync} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {resolve} from 'node:path'
import {tmpdir} from 'node:os'
import fs from 'node:fs'
import assert from 'node:assert/strict'

// Run with --unit before packing. No private key, bases or output needed.
for(const [base,tag,expected] of [
  ['v1.11.0','v2.4.0',false],['v2.0.0','v2.4.0',true],
  ['v2.3.9','v2.4.0',true],['v2.4.0','v2.4.1',true],
  ['v2.9.0','v2.10.0',true],['v2.4.9','v2.4.10',true],
  ['v2.4.0','v2.4.0',false],['v2.5.0','v2.4.0',false],
  ['v2.4.2','v2.4.1',false],['v2.0.0','v20.0.0',false],
  ['v2.0.0-rc.1','v2.4.0',false],['v2.0.0','v2.4.0-beta',false],
  ['v2.01.0','v2.4.0',false],['scratch','v2.4.0',false]
])assert.equal(eligibleBase(base,tag),expected,base+' -> '+tag)
assert.throws(()=>packet('Windows','v1.11.0','v2.4.0',Buffer.alloc(0),Buffer.alloc(0),
  ()=>assert.fail('Cross-major signing attempted')),/Ineligible patch base/)

const history=['v2.9.0','v2.10.2','v2.10.1','v2.10.10','v2.10.3','v2.10.3','v2.10.0',
  'v2.10.11','v2.10.12','v2.10.9-rc.1','scratch','v1.12.1']
assert.deepEqual(patchBases(history,'v2.10.11'),['v2.10.10','v2.10.3','v2.10.2','v2.10.1','v2.10.0'])
assert.deepEqual(patchBases(history,'v2.10.1'),['v2.10.0','v2.9.0'])
assert.deepEqual(patchBases(history,'v3.0.0'),[])

const fixture=fs.mkdtempDisposableSync(resolve(tmpdir(),'qinling-patches-'))
try{
  const out=fixture.path,old='Qinling-Android-v2.9.0.qpatch',current='Qinling-macOS-v2.10.2.qpatch'
  fs.mkdirSync(out+'/v2.10.0')
  for(const name of [old,current,'v2.10.0/'+old,'other.qpatch'])fs.writeFileSync(out+'/'+name,name)
  const cache=isolateOldPatches(out,out,[current])
  assert(!fs.existsSync(out+'/'+old))
  assert.equal(fs.readFileSync(cache+'/'+old,'utf8'),old)
  for(const name of [current,'v2.10.0/'+old,'other.qpatch'])assert.equal(fs.readFileSync(out+'/'+name,'utf8'),name)
  assert.equal(isolateOldPatches(out,out,[current]),undefined)
}finally{fixture.remove()}

const {outputFiles}=await build({entryPoints:['src/updates.js'],bundle:true,write:false,format:'cjs'})
const module={exports:{}}
new Function('module','window',outputFiles[0].text)(module,{})
for(const os of ['Windows','Android','macOS']){
  const mobile=os==='Android',mac=os==='macOS',repo='orDrink/qinling-racing',tag='v2.10.11'
  const file=mac?'Qinling-macOS-Universal.pkg':mobile?'Qinling-Android.apk':'Qinling-Windows-x64.zip'
  const asset=(name,size)=>({name,size,digest:'sha256:'+'a'.repeat(64),browser_download_url:'https://github.com/'+repo+'/releases/download/'+tag+'/'+name})
  const full=asset(file,35000000)
  const data={tag_name:tag,assets:[full,...patchBases(history,tag)
    .map(base=>asset('Qinling-'+os+'-'+base+'.qpatch',2000000))]}
  const select=(base,current='2.10.10')=>module.exports.release(data,repo,current,mobile,base,mac)
  for(const base of patchBases(history,tag))assert.ok(select(base).delta.url.endsWith('-'+base+'.qpatch'))
  // An overlay can be current even when its original installation has aged out.
  data.assets.pop()
  for(const upgrade of [select('v1.12.1','1.12.1'),select('v2.9.0'),select('v2.10.0')]){
    assert.equal(upgrade.url,full.browser_download_url)
    assert.equal(upgrade.delta,undefined)
  }
}
console.log('Five-release patch window, stale output isolation and full fallback on all platforms OK')
if(process.argv.includes('--unit'))process.exit(0)

const cwd=fs.mkdtempSync(resolve('.build','test-patch-'))
const env={...process.env,QINLING_KEY_PASS:randomBytes(20).toString('hex'),QINLING_KEYSTORE:resolve(cwd,'test.p12')}
const run=(cmd,...args)=>execFileSync(cmd,args,{cwd,env,windowsHide:true,stdio:'inherit'})
const save=(name,bytes)=>fs.writeFileSync(resolve(cwd,name),bytes)
fs.mkdirSync(resolve(cwd,'.build'))
run('keytool','-genkeypair','-storetype','PKCS12','-keystore',env.QINLING_KEYSTORE,'-storepass:env','QINLING_KEY_PASS',
  '-alias','qinling','-keyalg','RSA','-keysize','2048','-validity','1','-dname','CN=Local Test')
for(const os of ['Windows','Android']){
  const src=fs.readFileSync(os==='Windows'?'index.html':'.build/assets/index.html')
  const next=Buffer.concat([src.subarray(0,40),Buffer.from('测试'),src.subarray(43)])
  const bytes=packet(os,'v1.3.1','v1.3.3',src,next,payload=>{
    save('content.bin',payload)
    run('java',resolve('native/Sign.java'),'.','v1.3.3','content.bin')
    return fs.readFileSync(resolve(cwd,'release.sig'))
  })
  const name='Qinling-'+os+'-v1.3.1.qpatch'
  const mobile=os==='Android',repo='orDrink/qinling-racing'
  const asset=(name,size)=>({name,size,digest:'sha256:'+'a'.repeat(64),browser_download_url:'https://github.com/'+repo+'/releases/download/v1.3.3/'+name})
  const data={tag_name:'v1.3.3',assets:[asset(mobile?'Qinling-Android.apk':'Qinling-Windows-x64.zip',35000000),asset(name,bytes.length)]}
  const check=base=>module.exports.release(data,repo,'1.3.2',mobile,base)
  assert.ok(check('v1.3.1').delta.url.endsWith(name))
  assert.equal(check('v1.3.0').delta,undefined)
  data.assets[1].browser_download_url='https://example.org/'+name
  assert.equal(check('v1.3.1').delta,undefined)
  console.log(os,bytes.length,'bytes for synthetic edit to',src.length,'bytes')
  save(os+'.html',src)
  save(os+'.next',next)
  save(os+'.qpatch',bytes)
}
run('javac','-d','.',resolve('native/android/Patch.java'),resolve('tools/TestPatch.java'))
run('java','games.qinling.racing.TestPatch')
run(process.env.WINDIR+'/Microsoft.NET/Framework64/v4.0.30319/csc.exe','/nologo','/out:TestPatch.exe',resolve('native/win/Patch.cs'),resolve('tools/TestPatch.cs'))
run(resolve(cwd,'TestPatch.exe'))
for(const f of ['test.p12','Android.html','Android.next','Android.qpatch','Windows.html','Windows.next','Windows.qpatch','content.bin'])
  fs.unlinkSync(resolve(cwd,f))
