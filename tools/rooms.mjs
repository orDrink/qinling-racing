import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {spawn,execFileSync} from 'node:child_process'
import {createInterface} from 'node:readline'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const [major,minor]=JSON.parse(fs.readFileSync('package.json','utf8')).version.split('.')
const nextTag='v'+major+'.'+(Number(minor)+1)+'.0'
fs.mkdirSync('.build/test',{recursive:true})
execFileSync('javac',['-d','.build/test','native/android/Room.java','tools/Peer.java'])
execFileSync(process.env.WINDIR+'/Microsoft.NET/Framework64/v4.0.30319/csc.exe',['/nologo','/out:.build\\test\\Peer.exe','native\\win\\Room.cs','tools\\Peer.cs'])
const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const errors=[],processes=[]
const withBots=process.argv.includes('--ai')
async function client(mobile){
 const p=await b.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:720},hasTouch:mobile})
 p.on('pageerror',e=>{errors.push(e);console.error(e.message,e.stack?.slice(0,180))})
 await p.route('https://api.github.com/**',route=>route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},json:{tag_name:nextTag,assets:['Qinling-Android.apk','Qinling-Windows-x64.zip'].map(name=>({name,browser_download_url:'https://github.com/orDrink/qinling-racing/releases/download/'+nextTag+'/'+name,digest:'sha256:'+'a'.repeat(64)}))}}))
 let peer
 await p.exposeBinding('native',(_,text)=>{
    const {op,ip,id,data,gen}=JSON.parse(text)
    if(op==='host'||op==='join'){
      const proc=peer=mobile?spawn('java',['-cp','.build/test','Peer'],{windowsHide:true}):spawn('.build/test/Peer.exe',[],{windowsHide:true})
      processes.push(proc)
      proc.stderr.on('data',d=>console.log(String(d)))
      proc.stdin.on('error',()=>{})
      createInterface({input:proc.stdout}).on('line',line=>{
        const [type,n,...rest]=line.split(' '),data=rest.join(' ')
        p.evaluate(o=>window.onNative(JSON.stringify(o)),{type,id:+n,data,gen,addresses:['127.0.0.1']}).catch(()=>{})
      })
    }
    peer?.stdin.write([op,id||0,data||ip||''].join(' ')+'\n')
 })
 await p.addInitScript(isPhone=>{
   if(isPhone){window.Qinling={post:window.native};window.onNative=s=>window.qinlingReceive(s)}
   else {window.chrome.webview={postMessage:window.native,addEventListener:(_,fn)=>window.onNative=s=>fn({data:s})}}
 },mobile)
 if(mobile&&process.argv.includes('--android-assets')){
   await p.route('https://racing.qinling.invalid/**',route=>{
     const f=new URL(route.request().url()).pathname.slice(1)
     if(!/^(?:index\.html|[a-z]+\.qmap)$/.test(f))return route.abort()
     return route.fulfill({path:'.build/assets/'+f,contentType:f==='index.html'?'text/html':'application/octet-stream'})
   })
   await p.goto('https://racing.qinling.invalid/index.html')
 }else await p.goto(pathToFileURL('index.html').href)
 await p.waitForSelector('#home')
 if(mobile){await p.click('#friends');await p.click('#roomSetup')}
 else await p.click('#route')
 await p.click('#directory')
 await p.click(mobile?'#courseList button[data-course="19"]':'#courseList button[data-course="13"]')
 assert.equal(await p.isHidden('#fieldSetup'),mobile)
 await p.click('#confirmStage')
 if(process.argv.includes('--expanded'))await p.click('#models button:nth-child('+(mobile?19:18)+')')
 else if(mobile)await p.click('#models button:nth-child(8)')
 await p.click('#saveStage')
 await p.waitForSelector('#room')
 await p.fill('#nick',mobile?'安卓车手':'电脑车手')
 return p
}
try{
 const win=await client(false),android=await client(true)
 for(const [a,g] of [[win,android],[android,win]]){
   await a.click('#host')
   await a.waitForSelector('#invitation')
   const invitation=await a.innerText('#invitation')
   assert.match(invitation,/127.0.0.1:38107#.{22}/)
   if(a===win){
     await g.fill('#invite',invitation.replace(/#./,v=>v==='#D'?'#E':'#D'))
     await g.click('#join')
     await g.getByText(/加入失败/).waitFor({timeout:12000})
     console.log('Invalid key rejected')
   }
   await g.fill('#invite',invitation)
   await g.click('#join')
   await g.waitForSelector('#ready',{timeout:16000})
   if(process.argv.includes('--expanded'))for(const p of [a,g]){
     await p.waitForFunction(()=>['蔚来 ES8','问界 M7'].every(v=>document.querySelector('#drivers').textContent.includes(v)))
   }
   if(withBots){
     await a.selectOption('#roomTraffic','3')
     await g.waitForFunction(()=>document.querySelector('#guestField').textContent.includes('密集'))
     await a.selectOption('#roomCount','6')
     await g.waitForFunction(()=>document.querySelector('#guestField').textContent.includes('6 辆'))
     assert(await g.isHidden('#roomField'))
     await g.click('#ready')
     await a.waitForSelector('#ready:enabled')
     await a.selectOption('#roomSkill',a===win?'3':'2')
     await g.waitForFunction(level=>document.querySelector('#guestField').textContent.includes(level)&&document.querySelector('#ready').textContent==='准备',a===win?'专家':'高手')
     assert(await a.isDisabled('#ready'))
   }
   await g.click('#ready')
   await a.waitForSelector('#ready:enabled')
   await a.screenshot({path:'.build/lobby.jpg'})
   await a.click('#ready')
   await g.waitForSelector('#hud')
   assert.match(await g.innerText('#distance'),a===win?/18\.71/:/19\.65/)
   await g.keyboard.down('ArrowUp')
   await g.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>35,null,{timeout:25000})
   await a.waitForFunction(ai=>document.querySelectorAll('#order div').length===(ai?5:2)&&/0\.0[1-9]|0\.[1-9]/.test(document.querySelector('#order').innerText),withBots)
   if(withBots){
     for(const p of [a,g]){
       assert.match(await p.innerText('#order .me'),/\/8/)
       assert.match(await p.innerText('#order'),/AI · /)
     }
     await a.screenshot({path:'.build/lan-grid.jpg'})
   }
   await g.keyboard.up('ArrowUp')
   await a.screenshot({path:a===win?'tools/room-test.jpg':'.build/mobile-race.jpg'})
   console.log(a===win?'Windows host':'Java host',await a.innerText('#order'))
   await a.click('#pause');await a.click('#quit')
   await g.waitForSelector('#room')
   await g.click('#close')
   await a.click('#friends');await g.click('#friends')
 }
 await android.click('#close');await android.click('#updates')
 await android.waitForSelector('#fetchUpdate')
 assert((await android.innerText('#fetchUpdate')).includes(nextTag))
 console.log('Release selection OK')
 assert.equal(errors.length,0)
}finally{for(const p of processes)p.stdin.end('stop 0 -\n');await b.close()}
