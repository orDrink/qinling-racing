import {applyContact,authority,interval,receivePose,roomGrid,snapshot,validFrame,roadPackets,roadReceiver} from './networkRace.js'
import {sampleTraffic} from './traffic.js'
import {trafficLevels} from './selector.js'
import {difficulties,maxOpponents} from './field.js'
import {Car} from './physics.js'
import {link,makeToken,parseInvite} from './link.js'
import {packaged,listen,send,version} from './platform.js'
import {models,seasons} from './models.js'
import {stages,clamp} from './track.js'
import {format} from './ui.js'

const validName=x=>typeof x==='string'&&x.length>0&&x.length<=12&&!/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(x)
const safeIndex=(n,list)=>Number.isInteger(n)&&!!list[n]
// New peers advertise expanded traffic support. Legacy clients still use
// the original player IDs and the reserved open-bus code 24.
const protocol=10
const legacyCar=[4,4,5,3,1,2,4,4,4]
export function createRooms({$,open,storage,options,choose,start,home}){
  let gen=0,role='',token='',self=-1,players=[],race=false,stage,season,go=0,lag=0,lastTick=0,lastBoard=0,original,timer,ready=false
  const peers=new Map(),breaks=new Set()
  let localCar,grid,server,ack=0,sequence=0,entries=[],remote=[],config=0,count=0,skill=1,lastFrame=0
  let traffic=0,lastTraffic=0,receiveTraffic
  const amount=$('#roomCount'),difficulty=$('#roomSkill'),density=$('#roomTraffic')
  for(let n=0;n<=maxOpponents;n++)amount.add(new Option(n?n+' 辆':'关闭',n))
  difficulties.forEach((s,i)=>difficulty.add(new Option(s,i)))
  trafficLevels.forEach((s,i)=>density.add(new Option(s,i)))
  const message=m=>$('#connection').textContent=m
  const host=()=>role==='host'
  const emit=(op,data)=>send({op,gen,...data})
  const nick=()=>$('#nick').value.trim()
  const me=()=>players.find(p=>p.id===self)
  const label=()=>stage.course.name+' · '+stage.name+' / '+seasons[season]
  const blob=()=>players.map(({id,name,model,ready,paint})=>({id,name,model,ready,paint}))
  const broadcast=o=>{for(const [id,l] of peers)if(players.some(p=>p.id===id))l.push(o)}
  const toHost=o=>peers.values().next().value?.push(o)
  const now=()=>Date.now()+lag
  const phase=()=>race?go?(now()-go)/1000:-3:null
  function page(waiting){
    $('#connect').hidden=waiting;$('#lobby').hidden=!waiting
    $('#host').disabled=$('#join').disabled=!!role||!packaged
    $('#roomSetup').disabled=!!role
    $('#nick').disabled=$('#invite').disabled=!!role
    $('#share').hidden=!host()
    $('#roomField').hidden=!host()
    $('#guestField').hidden=host()
  }
  function show(msg=''){
    open('room');page(false);message(msg)
    $('#roomTrack').textContent='房主选择　'+label()+' · '+models[options.model].name
    $('#nick').value=storage.get('nick')||'车手'+Math.floor(100+Math.random()*900)
    if(!packaged)$('#networkHelp').textContent='开房和加入需要使用 Windows 包或安卓 APK。单文件网页版可离线计时。'
  }
  function stop(){
    if(!role)return
    // A failed join never adopted the host's stage. Reloading the same
    // map here would make the invitation field inert during an immediate retry.
    const joined=self>=0
    localCar=grid=server=receiveTraffic=null;entries=[];remote=[];breaks.clear()
    emit('stop');gen++;role='';race=false;lag=0;token='';self=-1;players=[];ready=false
    clearTimeout(timer)
    peers.forEach(l=>l.close());peers.clear()
    $('#order').hidden=$('#ranking').hidden=true
    $('#retry').hidden=false;$('#return').textContent='返回主菜单'
    $('#invite').value=$('#invitation').textContent=''
    if(original){
      options.season=original.season;options.weather=original.weather;options.hour=original.hour
      if(joined)choose(stages[original.stage])
      original=null
    }
  }
  function lost(reason){
    stop();home();stage=stages[options.stage];season=options.season;show(reason)
  }
  function row(p,state){
    const r=document.createElement('div');r.className='driver'
    for(const [tag,v] of [['strong',(p.bot?'AI · ':'')+p.name+(p.id===self?' · 我':'')],['small',models[p.model].name],['b',state]]){
      const t=document.createElement(tag);t.textContent=v;r.append(t)
    }
    return r
  }
  function lobby(){
    page(true);clearTimeout(timer)
    $('#lobbyTrack').textContent=label()+'　真人 '+players.length+'/4'
    amount.value=count;difficulty.value=skill;difficulty.disabled=!count;density.value=traffic
    $('#guestField').textContent=(count?'AI 对手　'+count+' 辆 · '+difficulties[skill]:'AI 对手　关闭')+
      '　·　道路车流 '+trafficLevels[traffic]
    $('#drivers').replaceChildren(...players.map(p=>row(p,p.id===0?'房主':p.ready?'已准备':'等待中')))
    $('#ready').textContent=host()?'全员发车':ready?'取消准备':'准备'
    $('#ready').disabled=host()&&(players.length<2||players.some(p=>!p.ready))
    $('#leave').textContent=host()?'解散房间':'退出房间'
    message(host()?'只把邀请发给朋友。所有人准备后即可开始。':'等待房主发车，保持游戏在前台。')
    if(host())for(const [id,peer] of peers){
      if(!players.some(p=>p.id===id))continue
      const list=blob()
      if(!peer.expanded)for(const p of list)if(p.model>=10)p.model=legacyCar[p.model-10]
      peer.push({t:'roster',list,count,skill,traffic,config})
    }
  }
  amount.onchange=difficulty.onchange=density.onchange=()=>{
    if(!host()||race)return
    count=+amount.value;skill=+difficulty.value;traffic=+density.value;config++
    storage.save('roomField',{count,skill,traffic})
    for(const p of players)if(p.id!==0)p.ready=false
    lobby()
    message('设置已更新，请等待其他车手重新准备。')
  }
  function connect(asHost){
    if(role||!packaged)return
    if(!validName(nick()))return message('请输入 1 至 12 个字符的车手名。')
    const inv=asHost?null:parseInvite($('#invite').value)
    if(!asHost&&!inv)return message('请粘贴完整的 IPv4 地址和房间密钥。')
    if(!crypto.subtle)return message('当前系统组件不支持加密通信，请升级 WebView。')
    gen++;role=asHost?'host':'join';token=asHost?makeToken():inv.token
    const saved=storage.get('roomField')
    config=0
    count=Number.isInteger(saved?.count)?clamp(saved.count,0,maxOpponents):0
    skill=safeIndex(saved?.skill,difficulties)?saved.skill:1
    // LAN settings belong to the host. A guest's offline setup survives
    // even if they save their graphics or camera during a network race.
    traffic=asHost&&safeIndex(saved?.traffic,trafficLevels)?saved.traffic:0
    storage.save('nick',nick());original={stage:options.stage,season:options.season,weather:options.weather,hour:options.hour}
    page(false);message(asHost?'正在创建房间…':'正在连接房主…')
    timer=setTimeout(()=>lost('连接超时，请检查地址、端口和防火墙。'),11000)
    emit(asHost?'host':'join',{ip:inv?.ip})
  }
  function invitation(){
    $('#invitation').textContent=$('#address').value.trim()+':38107#'+token
    $('#copy').disabled=!parseInvite($('#invitation').textContent)
  }
  function begin(){
    breaks.clear();localCar=server=receiveTraffic=null
    race=true;go=lastTick=lastBoard=lastFrame=lastTraffic=ack=sequence=0
    grid=roomGrid(stage,players,count)
    players=grid.humans
    entries=players.concat(grid.bots)
    remote=entries.filter(p=>p.id!==self)
    for(const p of entries){
      const body=new Car(stage,p.m,p.lateral,{model:p.model})
      receivePose(p,snapshot(body,0,false),performance.now())
    }
    $('#order').replaceChildren()
    $('#order').hidden=false;$('#retry').hidden=true;$('#return').textContent=host()?'解散并返回':'退出房间'
    start()
  }
  function launch(){
    if(!host()||go||players.some(p=>!p.loaded&&!p.left))return
    clearTimeout(timer)
    go=Date.now()+3100
    broadcast({t:'go',at:go})
  }
  function loaded(car){
    localCar=car;me().loaded=true
    if(host()){
      server.prepareTraffic()
      // A connected WebView can fail to load a map without closing its socket.
      timer=setTimeout(()=>{
        if(race&&!go&&host())for(const p of players)if(!p.loaded&&!p.left)emit('drop',{id:p.id})
      },60000)
      launch()
    }
    else toHost({t:'loaded'})
  }
  function prepare(car){
    if(host())server=authority(car,grid,skill,breach,traffic)
    else if(traffic){
      car.traffic={enabled:true,cars:[],time:0}
      receiveTraffic=roadReceiver(car.traffic)
    }
  }
  function breach(key){
    if(!Number.isInteger(key)||!key||Math.abs(key)>stage.course.n||breaks.has(key))return
    breaks.add(key)
    if(host())broadcast({t:'rail',key})
    else if(localCar?.breach===key)toHost({t:'rail',key})
    if(localCar)for(let j=-2;j<=2;j++)if(Math.sign(key+j)===Math.sign(key))localCar.damage.add(key+j)
  }
  function packet(id,o){
    const peer=peers.get(id)
    if(!peer||!o||typeof o!=='object')return
    if(host()){
      let p=players.find(p=>p.id===id)
      if(!p){
        if(race||o.t!=='hello'||players.length>=4||o.v!==version||o.build!==protocol||!validName(o.name)||!safeIndex(o.model,models))return emit('drop',{id})
        peer.expanded=o.expanded===true
        players.push({id,name:o.name,model:o.model,paint:o.paint,ready:false})
        clearTimeout(peer.timeout)
        peer.push({t:'welcome',build:protocol,id,stage:stage.id,season,weather:options.weather,hour:options.hour,v:version});lobby();return
      }
      if(o.t==='ping'&&Number.isFinite(o.at))peer.push({t:'pong',at:o.at,clock:Date.now()})
      if(o.t==='ready'&&!race){p.ready=o.config===config&&o.value===true;lobby()}
      if(o.t==='loaded'&&race){p.loaded=true;launch()}
      if(o.t==='car'&&race&&go)server?.ingest(p,o.f,o.ack,performance.now())
      if(o.t==='rail'&&race&&p.frame&&Math.abs((Math.abs(o.key)-1)*2-stage.from-p.frame[0]*stage.dir)<26)breach(o.key)
    }else{
      if(o.t==='challenge'&&self<0)peer.push({t:'hello',build:protocol,expanded:true,v:version,name:nick(),model:options.model,paint:options.paints?.[options.model]})
      if(o.t==='welcome'&&self<0){
        if(!safeIndex(o.stage,stages)||!safeIndex(o.season,seasons)||!Number.isInteger(o.id)||o.id<=0||o.v!==version||o.build!==protocol)return lost('游戏版本或赛段不匹配。')
        options.weather=[0,1,2,3].includes(o.weather)?o.weather:0
        options.hour=[0,1,2,3].includes(o.hour)?o.hour:0
        self=o.id;stage=stages[o.stage];season=options.season=o.season
        choose(stage);peer.push({t:'ping',at:Date.now()})
      }
      if(o.t==='pong'&&(!race||!go)&&[o.at,o.clock].every(Number.isFinite)&&Date.now()-o.at<3000)lag=o.clock-(o.at+Date.now())/2
      if(o.t==='roster'&&self>0&&!race&&Array.isArray(o.list)&&o.list.length<=4){
        if(!Number.isInteger(o.count)||o.count<0||o.count>maxOpponents||!safeIndex(o.skill,difficulties)||!safeIndex(o.traffic,trafficLevels)||!Number.isSafeInteger(o.config))return
        if(o.list.some(p=>!p||!Number.isInteger(p.id)||p.id<0||!validName(p.name)||!safeIndex(p.model,models)))return
        count=o.count;skill=o.skill;traffic=o.traffic;config=o.config
        players=o.list.map(({id,name,model,ready,paint})=>({id,name,model,ready,paint}))
        ready=!!me()?.ready;lobby()
      }
      if(o.t==='load'&&!race&&me()?.ready&&o.config===config)begin()
      if(o.t==='go'&&race&&!go&&Number.isFinite(o.at)&&Math.abs(o.at-now())<18000)go=o.at
      if(o.t==='cars'&&race&&go&&Array.isArray(o.list)&&o.list.length<=entries.length&&Number.isSafeInteger(o.seq)&&o.seq>sequence){
        sequence=o.seq
        const transit=Number.isFinite(o.at)?clamp(now()-o.at,0,85):0
        const stamp=performance.now()-transit
        for(const pair of o.list){
          if(!Array.isArray(pair)||pair[0]===self)continue
          const p=entries.find(v=>v.id===pair[0])
          if(!p||p.done||!validFrame(pair[1],stage))continue
          receivePose(p,pair[1],Math.max(stamp,p.poseStamp))
        }
        if(localCar&&!me()?.done)ack=applyContact(localCar,o.impact,ack)
      }
      if(o.t==='traffic'&&receiveTraffic&&race&&go&&o.seq===sequence&&Number.isFinite(o.at))
        receiveTraffic(o,performance.now()-clamp(now()-o.at,0,85))
      if(o.t==='rail'&&race)breach(o.key)
      if(o.t==='left'&&race){const p=players.find(p=>p.id===o.id);if(p)p.left=true}
    }
  }
  listen(e=>{
    if(!role||e.gen!==gen)return
    const id=e.id
    if(e.type==='error')return lost(host()?'开房失败。请检查 TCP 38107 是否已占用。':'无法连接，请检查房主地址和网络。')
    if(e.type==='listen'&&host()){
      self=0;players=[{id:0,name:nick(),model:options.model,paint:options.paints?.[options.model],ready:true}]
      const ips=e.addresses||[]
      $('#myIps').replaceChildren(...ips.map(v=>new Option(v,v)))
      $('#address').value=ips.find(x=>/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x))||ips[0]||'127.0.0.1'
      invitation();lobby()
    }
    if(e.type==='connected'){
      if(host()&&(race||players.length>=4)){emit('drop',{id});return}
      const l=link(host(),token,data=>emit('send',{id,data}),o=>packet(id,o),()=>emit('drop',{id}))
      peers.set(id,l)
      if(host())l.timeout=setTimeout(()=>{if(peers.get(id)===l)emit('drop',{id})},6000)
    }
    if(e.type==='data')peers.get(id)?.read(e.data)
    if(e.type==='down'){
      const l=peers.get(id)
      if(l){clearTimeout(l.timeout);l.close();peers.delete(id)}
      if(!host())return lost(self<0?'加入失败，请核对密钥、版本与房间人数。':'与房主的连接已断开。')
      const p=players.find(p=>p.id===id)
      if(!p)return
      if(race){p.left=true;broadcast({t:'left',id});launch()}
      else {players=players.filter(p=>p.id!==id);lobby()}
    }
  })
  function tick(car,elapsed,finished){
    if(!race||!go)return
    const t=performance.now()
    const time=phase(),own=me()
    if(receiveTraffic){
      car.traffic.time=Math.max(0,time)
      sampleTraffic(car.traffic,t)
    }
    if(server&&time>0){
      if(own.revision!==car.recoveries){server.field.protect(car);own.revision=car.recoveries}
      server.step(time-lastFrame,time,t,finished)
      lastFrame=time
    }
    if(t-lastTick<interval&&(!finished||own.done)&&!car.breach)return
    lastTick=t
    const f=snapshot(car,elapsed,finished)
    if(!own.done)receivePose(own,f,t)
    if(host()){
      server.collect(t)
      const list=entries.filter(p=>!p.left).map(p=>[p.id,p.frame])
      const at=Date.now()
      sequence++
      // Ordinary traffic is interpolated at render rate. Keep race poses
      // and the contact/acknowledgement path at the normal 50 ms cadence.
      const road=car.traffic&&(!lastTraffic||time>0&&t-lastTraffic>=100)?roadPackets(car.traffic,sequence,at):null
      let legacy
      if(road)lastTraffic=t
      for(const p of players){
        if(!p.id||p.left)continue
        const peer=peers.get(p.id)
        peer?.push({t:'cars',seq:sequence,at,list,impact:p.impact})
        if(road&&peer){
          if(!peer.expanded)legacy??=road.map(part=>({...part,rows:part.rows.map(row=>{
            const model=legacyCar[(row[1]>>4)-10]
            if(model===undefined)return row
            const copy=row.slice();copy[1]=model*16+(row[1]&15);return copy
          })}))
          for(const part of peer.expanded?road:legacy)peer.push(part)
        }
        p.impact=null
      }
    }
    else toHost({t:'car',f,ack})
    if(car.breach){breach(car.breach);car.breach=0}
    if(t-lastBoard<240&&(!finished||!$('#ranking').hidden))return
    lastBoard=t
    const ordered=entries.slice().sort((a,b)=>Number(b.done)-Number(a.done)||(a.done?a.frame[4]-b.frame[4]:Number(!!a.left)-Number(!!b.left)||(b.frame?.[0]||0)-(a.frame?.[0]||0)))
    const score=p=>p.done?format(p.frame[4]):p.left?'离线':(Math.max(0,p.frame?.[0]||0)/1000).toFixed(2)+' km'
    const board=$('#order'),place=ordered.indexOf(own)
    const start=Math.min(Math.max(0,place-2),Math.max(0,ordered.length-5))
    for(let j=0;j<Math.min(5,ordered.length);j++){
      const p=ordered[start+j],r=board.children[j]||board.appendChild(document.createElement('div'))
      r.className=p===own?'me':p.bot?'bot':''
      const text=(start+j+1)+(p===own&&count?'/'+ordered.length:'')+'  '+(p.bot?'AI · ':'')+p.name+'   '+score(p)
      if(r.textContent!==text)r.textContent=text
    }
    if(finished){
      $('#ranking').hidden=false
      $('#ranking').replaceChildren(...ordered.map(p=>row(p,score(p))))
    }
  }
  $('#friends').onclick=()=>{stage=stages[options.stage];season=options.season;show()}
  $('#host').onclick=()=>connect(true)
  $('#join').onclick=()=>connect(false)
  $('#address').oninput=invitation
  $('#copy').onclick=async()=>{
    const text=$('#invitation').textContent
    try{
      if(window.Qinling)send({op:'copy',data:text})
      else await navigator.clipboard.writeText(text)
      message('邀请已复制。请私发给好友。')
    }catch{message('请选中地址下的整行邀请并复制。')}
  }
  $('#ready').onclick=()=>{
    if(host()){
      if(players.length<2||players.some(p=>!p.ready))return
      broadcast({t:'load',config});begin()
    }else{toHost({t:'ready',value:!ready,config});$('#ready').disabled=true}
  }
  $('#leave').onclick=()=>{stop();home()}
  setInterval(()=>{
    if(host())broadcast({t:'alive'})
    else if(role&&self>0)toHost({t:'ping',at:Date.now()})
  },2200)
  return {tick,stop,phase,prepare,loaded,get waiting(){return race&&!go},get grid(){return me().lateral},
    get spawn(){return me().m},get active(){return race},get opponents(){return remote},get traffic(){return traffic}}
}
