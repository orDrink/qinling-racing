import {raceFrame,proxy,resolvePair,applyImpulse,gridOffset} from './contact.js'
import {link,makeToken,parseInvite} from './link.js'
import {packaged,listen,send,version} from './platform.js'
import {models,seasons} from './models.js'
import {stages,clamp} from './track.js'
import {format} from './ui.js'

const validName=x=>typeof x==='string'&&x.length>0&&x.length<=12&&!/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(x)
const safeIndex=(n,list)=>Number.isInteger(n)&&!!list[n]
const interval=50
export function createRooms({$,open,storage,options,choose,start,home}){
  let gen=0,role='',token='',self=-1,players=[],race=false,stage,season,go=0,lag=0,lastTick=0,lastBoard=0,original,timer,ready=false
  const peers=new Map(),pairs=new Map(),breaks=new Set()
  let localCar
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
  const phase=()=>race?(now()-go)/1000:null
  function page(waiting){
    $('#connect').hidden=waiting;$('#lobby').hidden=!waiting
    $('#host').disabled=$('#join').disabled=!!role||!packaged
    $('#roomSetup').disabled=!!role
    $('#nick').disabled=$('#invite').disabled=!!role
    $('#share').hidden=!host()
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
    localCar=null;pairs.clear();breaks.clear()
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
    for(const [tag,v] of [['strong',p.name+(p.id===self?' · 我':'')],['small',models[p.model].name],['b',state]]){
      const t=document.createElement(tag);t.textContent=v;r.append(t)
    }
    return r
  }
  function lobby(){
    page(true);clearTimeout(timer)
    $('#lobbyTrack').textContent=label()+'　'+players.length+'/4'
    $('#drivers').replaceChildren(...players.map(p=>row(p,p.id===0?'房主':p.ready?'已准备':'等待中')))
    $('#ready').textContent=host()?'全员发车':ready?'取消准备':'准备'
    $('#ready').disabled=host()&&(players.length<2||players.some(p=>!p.ready))
    $('#leave').textContent=host()?'解散房间':'退出房间'
    message(host()?'只把邀请发给朋友。所有人准备后即可开始。':'等待房主发车，保持游戏在前台。')
    if(host())broadcast({t:'roster',list:blob()})
  }
  function connect(asHost){
    if(role||!packaged)return
    if(!validName(nick()))return message('请输入 1 至 12 个字符的车手名。')
    const inv=asHost?null:parseInvite($('#invite').value)
    if(!asHost&&!inv)return message('请粘贴完整的 IPv4 地址和房间密钥。')
    if(!crypto.subtle)return message('当前系统组件不支持加密通信，请升级 WebView。')
    gen++;role=asHost?'host':'join';token=asHost?makeToken():inv.token
    storage.save('nick',nick());original={stage:options.stage,season:options.season,weather:options.weather,hour:options.hour}
    page(false);message(asHost?'正在创建房间…':'正在连接房主…')
    timer=setTimeout(()=>lost('连接超时，请检查地址、端口和防火墙。'),11000)
    emit(asHost?'host':'join',{ip:inv?.ip})
  }
  function invitation(){
    $('#invitation').textContent=$('#address').value.trim()+':38107#'+token
    $('#copy').disabled=!parseInvite($('#invitation').textContent)
  }
  function begin(time){
    pairs.clear();breaks.clear();localCar=null
    race=true;go=time;lastTick=lastBoard=0
    $('#order').hidden=false;$('#retry').hidden=true;$('#return').textContent=host()?'解散并返回':'退出房间'
    start()
  }
  function validFrame(f){
    return Array.isArray(f)&&f.length===17&&f.every(Number.isFinite)&&f[0]>=-6&&f[0]<=stage.len+2&&Math.abs(f[1])<9&&Math.abs(f[2])<=3.15&&Math.abs(f[3])<=140&&f[4]>=0&&f[4]<=86400&&Math.abs(f[7])<160&&Math.abs(f[8])<3&&Math.abs(f[9])<=3.15&&f[10]>=0&&f[10]<4&&Math.abs(f[11])<80&&Math.abs(f[12])<30&&Math.abs(f[13])<2&&Math.abs(f[15])<50&&Math.abs(f[16])<50
  }
  function ingest(p,f){
    if(!p||p.done||!validFrame(f))return
    Object.assign(p,{prev:p.frame,frame:f,stamp:performance.now(),done:f[5]===1&&f[0]>=stage.len-.5})
  }
  function breach(key){
    if(!Number.isInteger(key)||!key||Math.abs(key)>stage.course.n||breaks.has(key))return
    breaks.add(key)
    if(host())broadcast({t:'rail',key})
    else if(localCar?.breach===key)toHost({t:'rail',key})
  }
  function collide(t){
    // Only the host solves each pair. Send world-space impulses once over
    // the ordered room channel, so both clients use the same impact.
    const entries=players.filter(p=>p.frame&&!p.left&&!p.done&&t-p.stamp<350)
    const bodies=entries.map(p=>proxy(stage,p))
    for(let i=0;i<entries.length;i++)for(let j=i+1;j<entries.length;j++){
      const a=entries[i],b=entries[j],key=a.id+'/'+b.id
      const revision=a.frame[14]+'/'+b.frame[14]
      if(pairs.get(key)?.revision!==revision)pairs.set(key,{revision})
      const hit=resolvePair(bodies[i],bodies[j],pairs.get(key))
      if(!hit)continue
      for(const [p,delta] of [[a,hit[0]],[b,hit[1]]]){
        if(p.id===self)applyImpulse(localCar,delta)
        else peers.get(p.id)?.push({t:'impact',delta,revision:p.frame[14]})
      }
    }
  }
  function packet(id,o){
    const peer=peers.get(id)
    if(!peer||!o||typeof o!=='object')return
    if(host()){
      let p=players.find(p=>p.id===id)
      if(!p){
        if(race||o.t!=='hello'||players.length>=4||o.v!==version||o.build!==8||!validName(o.name)||!safeIndex(o.model,models))return emit('drop',{id})
        players.push({id,name:o.name,model:o.model,paint:o.paint,ready:false})
        clearTimeout(peer.timeout)
        peer.push({t:'welcome',build:8,id,stage:stage.id,season,weather:options.weather,hour:options.hour,v:version});lobby();return
      }
      if(o.t==='ping'&&Number.isFinite(o.at))peer.push({t:'pong',at:o.at,clock:Date.now()})
      if(o.t==='ready'&&!race){p.ready=o.value===true;lobby()}
      if(o.t==='car'&&race)ingest(p,o.f)
      if(o.t==='rail'&&race&&p.frame&&Math.abs((Math.abs(o.key)-1)*2-stage.from-p.frame[0]*stage.dir)<26)breach(o.key)
    }else{
      if(o.t==='challenge'&&self<0)peer.push({t:'hello',build:8,v:version,name:nick(),model:options.model,paint:options.paints?.[options.model]})
      if(o.t==='welcome'&&self<0){
        if(!safeIndex(o.stage,stages)||!safeIndex(o.season,seasons)||!Number.isInteger(o.id)||o.id<=0||o.v!==version||o.build!==8)return lost('游戏版本或赛段不匹配。')
        options.weather=[0,1,2,3].includes(o.weather)?o.weather:0
        options.hour=[0,1,2,3].includes(o.hour)?o.hour:0
        self=o.id;stage=stages[o.stage];season=options.season=o.season
        choose(stage);peer.push({t:'ping',at:Date.now()})
      }
      if(o.t==='pong'&&!race&&[o.at,o.clock].every(Number.isFinite)&&Date.now()-o.at<3000)lag=o.clock-(o.at+Date.now())/2
      if(o.t==='roster'&&self>0&&!race&&Array.isArray(o.list)&&o.list.length<=4){
        if(o.list.some(p=>!p||!Number.isInteger(p.id)||!validName(p.name)||!safeIndex(p.model,models)))return
        players=o.list.map(({id,name,model,ready,paint})=>({id,name,model,ready,paint}))
        ready=!!me()?.ready;lobby()
      }
      if(o.t==='go'&&!race&&me()?.ready&&Number.isFinite(o.at)&&Math.abs(o.at-now())<18000)begin(o.at)
      if(o.t==='cars'&&race&&Array.isArray(o.list)&&o.list.length<=4){
        for(const pair of o.list)if(Array.isArray(pair)&&pair[0]!==self)ingest(players.find(p=>p.id===pair[0]),pair[1])
      }
      if(o.t==='impact'&&race&&localCar&&localCar.recoveries===o.revision&&!me()?.done)applyImpulse(localCar,o.delta)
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
      if(race){p.left=true;broadcast({t:'left',id})}
      else {players=players.filter(p=>p.id!==id);lobby()}
    }
  })
  function tick(car,elapsed,finished){
    if(!race)return
    const t=performance.now()
    if(t-lastTick<interval&&(!finished||me()?.done))return
    lastTick=t
    localCar=car
    const f=raceFrame(car,elapsed,finished).map(v=>Math.round(v*1000)/1000)
    ingest(me(),f)
    if(host()){
      if(phase()>0)collide(t)
      broadcast({t:'cars',list:players.filter(p=>p.frame&&!p.left).map(p=>[p.id,p.frame])})
    }
    else toHost({t:'car',f})
    if(car.breach){breach(car.breach);car.breach=0}
    for(const key of breaks)for(let j=-2;j<=2;j++)if(Math.sign(key+j)===Math.sign(key))car.damage.add(key+j)
    if(t-lastBoard<240&&!finished)return
    lastBoard=t
    const ordered=players.slice().sort((a,b)=>Number(b.done)-Number(a.done)||(a.done?a.frame[4]-b.frame[4]:Number(!!a.left)-Number(!!b.left)||(b.frame?.[0]||0)-(a.frame?.[0]||0)))
    const score=p=>p.done?format(p.frame[4]):p.left?'离线':(Math.max(0,p.frame?.[0]||0)/1000).toFixed(2)+' km'
    $('#order').replaceChildren(...ordered.map((p,i)=>{
      const r=document.createElement('div');r.className=p.id===self?'me':''
      r.textContent=(i+1)+'  '+p.name+'   '+score(p);return r
    }))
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
      const at=Date.now()+4000;broadcast({t:'go',at});begin(at)
    }else{ready=!ready;toHost({t:'ready',value:ready});$('#ready').disabled=true}
  }
  $('#leave').onclick=()=>{stop();home()}
  setInterval(()=>{
    if(host())broadcast({t:'alive'})
    else if(role&&self>0)toHost({t:'ping',at:Date.now()})
  },2200)
  return {tick,stop,phase,get grid(){return gridOffset(stage,players.findIndex(p=>p.id===self))},get active(){return race},get opponents(){return race?players.filter(p=>p.id!==self&&p.frame&&!p.left&&!p.done):[]}}
}
