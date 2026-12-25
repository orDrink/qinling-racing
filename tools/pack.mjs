// Windows host. Build using a local JDK 17+, official Android build tools and WebView2.
import {execFileSync} from 'node:child_process'
import {randomBytes,createHash} from 'node:crypto'
import fs from 'node:fs'
import {makePatches} from './delta.mjs'
import path from 'node:path'
const env=process.env
const output=process.argv.includes('--preview')?'dist/preview':'dist'
env.QINLING_OUTPUT=output
const jdk=env.JAVA_HOME||fs.readdirSync('C:/Program Files/Java').map(n=>'C:/Program Files/Java/'+n).find(p=>fs.existsSync(p+'/bin/keytool.exe'))
const run=(cmd,...args)=>execFileSync(cmd,cmd.endsWith('csc.exe')?args.map(v=>v.startsWith('/')?'/'+v.slice(1).replaceAll('/','\\'):v.replaceAll('/','\\')):args,{stdio:'inherit',windowsHide:true})
const java=(...args)=>run(jdk+'/bin/java.exe','-Dfile.encoding=UTF-8',...args)
const B=env.QINLING_BUILD_TOOLS||'.build/sdk/android-16'
const sdk=env.QINLING_ANDROID_JAR||'.build/sdk/android-36/android.jar'
const win='.build/windows', web='.build/webview'
const compiler=env.WINDIR+'/Microsoft.NET/Framework64/v4.0.30319/csc.exe'
const read=f=>fs.readFileSync(f,'utf8')
const {version}=JSON.parse(read('package.json'))
const [major,minor,patch]=version.split('.').map(Number)
if(!/^\d+\.\d+\.\d+$/.test(version)||major>2000||minor>999||patch>999)throw Error('Invalid release version')
const code=String(major*1000000+minor*1000+patch)
const hashFile=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex')
for(const d of [B,web,sdk])if(!fs.existsSync(d))throw Error('Missing build input '+d+' (see PUBLISH.md)')
for(const dir of ['.private',output,win+'/game','.build/res/drawable-nodpi','.build/classes','.build/assets'])fs.mkdirSync(dir,{recursive:true})
run(process.execPath,'build.mjs')
run('python','tools/pack_assets.py','icon')
// A restored backup may contain the original .private folder itself.
// Never create a second identity next to an existing or partial backup.
const dir=['.private','.private/.private'].find(d=>['release.p12','signing-password.txt'].some(f=>fs.existsSync(d+'/'+f)))||'.private'
const ks=dir+'/release.p12',passwd=dir+'/signing-password.txt'
if(fs.existsSync(ks)!==fs.existsSync(passwd))throw Error('Incomplete signing identity in '+dir)
env.QINLING_KEYSTORE=ks
if(!fs.existsSync(ks)&&!fs.existsSync(passwd)){
  if(fs.readdirSync(dir).length)throw Error('Check the existing signing backup before creating a new identity')
  console.log('Creating a local signing identity under .private. Back up this directory privately.')
  fs.writeFileSync(passwd,randomBytes(32).toString('hex'),{flag:'wx',mode:0o600})
  env.QINLING_KEY_PASS=read(passwd).trim()
  run(jdk+'/bin/keytool.exe','-genkeypair','-alias','qinling','-keystore',ks,'-storetype','PKCS12','-storepass:env','QINLING_KEY_PASS','-keyalg','RSA','-keysize','3072','-validity','12000','-dname','CN=Qinling Racing, O=Qinling Racing')
}
env.QINLING_KEY_PASS=read(passwd).trim()
java('native/Sign.java')
const files=['Qinling.exe','game/index.html','WebView2Loader.dll','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','LICENSE.txt','NOTICE.txt','Readme.txt']
fs.copyFileSync('index.html',win+'/game/index.html')
for(const name of files.slice(2,-1)){
  const sub=name==='WebView2Loader.dll'?'runtimes/win-x64/native/':name.endsWith('.dll')?'lib/net462/':''
  fs.copyFileSync(web+'/'+sub+name,win+'/'+name)
}
fs.writeFileSync(win+'/Readme.txt','\ufeff秦岭竞速 v'+version+'\r\n请解压整个目录，双击 Qinling.exe。需要 Microsoft Edge WebView2 Runtime。\r\n好友房间使用 TCP 38107，邀请请私发。好友需使用相同版本。\r\n更新源请核对游戏里的公开仓库地址。\r\n署名与第三方许可见游戏赛道资料、game/index.html、LICENSE.txt 及 NOTICE.txt。\r\n')
fs.writeFileSync('.build/version.cs','[assembly:System.Reflection.AssemblyVersion("'+version+'.0")]')
run(compiler,'/nologo','/target:winexe','/platform:x64','/optimize+','/codepage:65001','/win32icon:.build/app.ico','/win32manifest:native/win/app.manifest','/out:'+win+'/Qinling.exe','/resource:.build/signer.cer,signer.cer','/r:System.Web.Extensions.dll','/r:System.Net.Http.dll','/r:System.IO.Compression.dll','/r:System.IO.Compression.FileSystem.dll',...files.slice(3,5).map(x=>'/r:'+win+'/'+x),'native/win/Game.cs','native/win/Room.cs','native/win/Updater.cs','native/win/Patch.cs','.build/version.cs')
java('native/Sign.java',win,'v'+version,...files)
run('python','tools/pack_assets.py','win',...files,'release.sig')
run(process.execPath,'build.mjs','--android')
run(B+'/aapt2.exe','compile','--dir','.build/res','-o','.build/res.zip')
run(B+'/aapt2.exe','link','-0','qmap','-I',sdk,'-o','.build/raw.apk','-A','.build/assets','--manifest','native/android/AndroidManifest.xml','--version-code',code,'--version-name',version,'.build/res.zip')
run(jdk+'/bin/javac.exe','-encoding','UTF-8','-source','8','-target','8','-bootclasspath',sdk+path.delimiter+B+'/core-lambda-stubs.jar','-d','.build/classes','native/android/Game.java','native/android/Room.java','native/android/Patch.java')
run(jdk+'/bin/jar.exe','cf','.build/code.jar','-C','.build/classes','.')
java('-cp',B+'/lib/d8.jar','com.android.tools.r8.D8','--release','--min-api','29','--lib',sdk,'--output','.build','.build/code.jar')
run('python','tools/pack_assets.py','dex')
run(B+'/zipalign.exe','-f','4','.build/raw.apk','.build/aligned.apk')
const apk=output+'/Qinling-Android.apk'
java('-jar',B+'/lib/apksigner.jar','sign','--ks',ks,'--ks-pass','env:QINLING_KEY_PASS','--v4-signing-enabled','false','--out',apk,'.build/aligned.apk')
java('-jar',B+'/lib/apksigner.jar','verify','--verbose',apk)
run(B+'/zipalign.exe','-c','4',apk)
run(B+'/aapt.exe','dump','badging',apk)
const patches=makePatches(version,output,java)
fs.writeFileSync(output+'/SHA256SUMS.txt',['Qinling-Windows-x64.zip','Qinling-Android.apk','Qinling-HTML.zip',...patches].map(x=>hashFile(output+'/'+x)+'  '+x+'\n').join(''))
console.log('Built v'+version+' in '+output)

