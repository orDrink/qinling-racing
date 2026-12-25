// Run after packing on Windows. Use an isolated, throwaway signer.
import {packet} from './delta.mjs'
import {build} from 'esbuild'
import {execFileSync} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {resolve} from 'node:path'
import fs from 'node:fs'
import assert from 'node:assert/strict'

const cwd=fs.mkdtempSync(resolve('.build','test-patch-'))
const env={...process.env,QINLING_KEY_PASS:randomBytes(20).toString('hex'),QINLING_KEYSTORE:resolve(cwd,'test.p12')}
const run=(cmd,...args)=>execFileSync(cmd,args,{cwd,env,windowsHide:true,stdio:'inherit'})
const save=(name,bytes)=>fs.writeFileSync(resolve(cwd,name),bytes)
fs.mkdirSync(resolve(cwd,'.build'))
run('keytool','-genkeypair','-storetype','PKCS12','-keystore',env.QINLING_KEYSTORE,'-storepass:env','QINLING_KEY_PASS',
  '-alias','qinling','-keyalg','RSA','-keysize','2048','-validity','1','-dname','CN=Local Test')
const {outputFiles}=await build({entryPoints:['src/updates.js'],bundle:true,write:false,format:'cjs'})
const module={exports:{}}
new Function('module','window',outputFiles[0].text)(module,{})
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
