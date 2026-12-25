import {selector,weatherOf} from './selector.js'
import {loadMap} from './maps.js'
import {loadingScreen,paint,loadError} from './loading.js'
import {conditions,skies,times} from './weather.js'
import {encode,decode,sample,referenceClock} from './ghost.js'
import {stages,peak,at,clamp,activate,wrap as yawDelta} from './track.js'
import {steering,models,seasons} from './models.js'
import {plan} from './guide.js'
import {createView} from './view.js'
import {Car} from './physics.js'
import {Sound} from './sound.js'
import {createRooms} from './rooms.js'
import {initUpdates} from './updates.js'
import {platform,listen} from './platform.js'
import {$,km,format,icon,hud,initUI,refreshUI,sectorResults} from './ui.js'

const storage={
  get(key){try{return JSON.parse(localStorage.getItem('qinling.v1.'+key))}catch{return null}},
  save(key,v){try{localStorage.setItem('qinling.v1.'+key,JSON.stringify(v))}catch{}}
}
const mobile=platform==='Android'||matchMedia('(pointer:coarse)').matches
const grades=mobile?['流畅','高画质']:['流畅','高画质','精细','超清']
const options={weather:0,hour:0,ghost:true,paints:{},quality:mobile?0:2,camera:0,music:1,sound:true,stage:0,model:0,season:2,steering:0,guide:true,...storage.get('options')}
options.quality=Math.min(grades.length-1,options.quality)
options.byStage??={}
const baseWeather=weatherOf(options)
for(const {group} of stages)options.byStage[group]??={...baseWeather}
function saveClimate(){options.byStage[stage.group]=weatherOf(options);preferences();best()}
let picker
const audio=new Sound()
let poster,rooms
let showAngle=0,showTime=0,locationIndex=0
function nextBackdrop(){
  const {from,to,course}=stage
  const m=from+(to-from)*[.18,.75,.44,.9][locationIndex++%4]
  poster=new Car(stage,m,stage.dir*Math.min(1.35,course.halfWidth-1.35),options)
  $('#screen').animate([{opacity:.55},{opacity:1}],{duration:700})
  dirty=true
}
let stage,record,mode='home',view,car,panel='',countdown=0,elapsed=0,penalty=0,maximum=0
let splits=[],phaseBeforePause,keys={},acc=0,notice=0,ticker=0,dirty=true
const dt=1/120
function preferences(){
  storage.save('options',options)
  $('#ghost b').textContent=options.ghost?'开启':'关闭'
  $('#weather').textContent='天气 · '+skies[options.weather]+'  ›'
  $('#hour').textContent='时段 · '+times[options.hour]+'  ›'
  $('#paint').value='#'+(options.paints[options.model]??models[options.model].paint).toString(16).padStart(6,'0')
  ;[...document.querySelectorAll('#models i')].forEach((icon,i)=>icon.style.color='#'+(options.paints[i]??models[i].paint).toString(16).padStart(6,'0'))
  if(poster)poster.weather=conditions(options)
  $('#quality b').textContent=grades[options.quality]
  $('#camera b').textContent=options.camera?'近距离':'标准'
  $('#music b').textContent=['关闭','轻柔','标准'][options.music]+'  ›'
  $('#audio b').textContent=options.sound?'开启':'关闭'
  $('#line b').textContent=options.guide?'开启':'关闭'
  $('#steering b').textContent=steering[options.steering].name+'  ›'
  $('#garage span').textContent=models[options.model].name
  $('#season span').textContent=[seasons[options.season],times[options.hour],skies[options.weather]].join(' · ')
  $('#reverse span').textContent=stage.dir>0?'正向':'反向'
  for(const id of ['models','seasons']){
    for(const [i,b] of [...$('#'+id).children].entries())b.classList.toggle('selected',i===(id==='models'?options.model:options.season))
  }
  for(const o of document.querySelectorAll('.sound')){
    o.innerHTML=icon(options.sound?'speaker':'mute')
    o.title=options.sound?'关闭声音 (M)':'开启声音 (M)'
    o.ariaLabel=o.title
  }
  dirty=true
}
function best(){
  record=storage.get(recordKey())
  document.querySelectorAll('.best').forEach(o=>o.textContent=format(record?.time))
}
function recordKey(){
  const revision='v7'
  return revision+(rooms?.active?'.room.':'.pb.')+stage.id+'.'+options.model+'.'+options.weather+(options.weather===3&&options.season===3?'s':'')
}
let loading
function choose(s,local=true){
  if(local)Object.assign(options,options.byStage[s.group]??baseWeather)
  stage=s;options.stage=s.id;showTime=0
  activate(s.course)
  const sceneAt=s.course.photo
  const within=sceneAt>=Math.min(s.from,s.to)&&sceneAt<=Math.max(s.from,s.to)
  poster=new Car(s,within?sceneAt:s.from+(s.to-s.from)*.43,s.course.key==='xiane'?-.91:s.dir*Math.min(1.42,s.course.halfWidth-1.4),options)
  refreshUI(stage)
  $('#routeText').textContent=s.route
  $('#km').textContent=km(s)
  $('#elevation').textContent=Math.round((s.leg?Math.max(...s.course.points.slice(Math.min(s.from,s.to)/2,Math.max(s.from,s.to)/2+1).map(p=>p.y)):at(peak).y)+800)
  $('#routename').textContent=s.course.name+' · '+s.name
  document.title=s.course.name+' · 秦岭竞速'
  best();preferences()
}
function open(id=''){
  if(panel==='stagePanel'&&id!==panel){picker.end();dirty=true}
  panel=id;$('#backdrop').hidden=!id
  const dialog=$('#backdrop article')
  dialog.classList.toggle('selecting',id==='stagePanel')
  dialog.scrollTop=0
  for(const p of document.querySelectorAll('article>div'))p.hidden=p.id!==id
  $('#close').hidden=id==='results'
  $('#home').inert=$('#hud').inert=!!id||!!loading
  document.activeElement?.blur()
}
function close(){
  if(panel==='stagePanel'&&picker.back())return
  if(panel==='room'||panel==='results')home()
  else if(panel==='update'&&mode==='pause')open('setup')
  else if(panel==='paused')resume()
  else if(mode==='pause')open('paused')
  else open()
}
let roll=null
function clearFlag(){
  roll=null;$('#flag').hidden=true
  audio.score?.stop()
}
function home(){
  clearFlag()
  rooms?.stop()
  $('#updateSettings').hidden=false
  mode='home';dirty=true;keys={}
  $('#home').hidden=false;$('#hud').hidden=true
  open();best()
}
let lastStage,lastPlan
function setupRace(){
  car=new Car(stage,stage.from,0,options)
  car.guide=plan(stage,car.model,car.weather.traction,lastStage===stage?lastPlan:null)
  lastStage=stage;lastPlan=car.guide
  car.frames=[]
  if(!rooms.active){
    car.ghost=decode(record?.ghost)
    car.reference=referenceClock(car.ghost,stage,record?.time)
    sample(car.frames,car,0)
  }
  elapsed=0;acc=0;maximum=0;penalty=0;splits=[];notice=0
  $('#split').textContent=''
}
function countIn(){
  mode='count';open()
  $('#home').hidden=true;$('#hud').hidden=false
  countdown=rooms.active?Math.max(dt,-rooms.phase()):3
  announce(Math.ceil(countdown),true)
  if(options.sound)audio.beep(600)
  hud(car,0)
  prev=performance.now()
}
// All entry points use the same paint barrier. No simulation time elapses
// during map decoding, geometry construction or the first GPU upload.
async function present(s,race=false,local=false){
  const job=loading={race}
  const progress=loadingScreen(s)
  keys={}
  if(race){
    clearFlag()
    open()
  }
  $('#home').inert=$('#hud').inert=$('#backdrop').inert=true
  try{
    await paint()
    if(loading!==job)return
    if(race&&options.sound)audio.start()
    const pending=loadMap(s.course.key)
    if(pending)await pending
    if(loading!==job)return
    if(local||stage!==s||!poster)choose(s,local)
    else {poster.weather=conditions(options);best()}
    progress(9)
    view??=createView($('#screen'),options)
    if(race)setupRace()
    const menu=!race&&mode!=='pause'
    const a=menu?poster:car
    let last=performance.now()
    for(const pct of view.prepare(a)){
      if(performance.now()-last<14)continue
      progress(pct)
      await paint()
      if(loading!==job)return
      last=performance.now()
    }
    progress(94)
    await paint()
    if(loading!==job)return
    await view.draw(a,0,menu,rooms.opponents,showAngle,true)
    if(loading!==job)return
    progress(100)
    await paint()
    if(loading!==job)return
    if(race)$('#home').hidden=$('#hud').hidden=true
    const overlay=$('#load')
    if(!document.hidden&&overlay.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const reveal=overlay.animate([{opacity:1},{opacity:0}],{duration:180,easing:'ease-out',fill:'forwards'})
      await reveal.finished.catch(()=>{})
      reveal.cancel()
      if(loading!==job)return
    }
    loading=null;dirty=false;acc=0;ticker=0;prev=performance.now()
    $('#backdrop').inert=false
    $('#home').inert=$('#hud').inert=!!panel
    if(race)countIn()
    $('#load').hidden=true
    if(document.hidden)pause()
  }catch(error){
    if(loading===job)loadError(error)
  }
}
function start(){if(!loading)return present(stage,true)}
function pause(){
  if(mode!=='race'&&mode!=='count')return
  $('#pausedTitle').textContent=rooms.active?'联机中 · 计时继续':'比赛暂停'
  $('#recover').hidden=mode!=='race'
  $('#again').hidden=$('#updateSettings').hidden=rooms.active
  $('#quit').textContent=rooms.active?'退出房间':'返回主菜单'
  phaseBeforePause=mode;mode='pause';audio.score?.stop();keys={};audio.update(car,false);open('paused')
}
function resume(){
  if(mode!=='pause')return
  keys={};acc=ticker=0
  mode=phaseBeforePause;open()
  // Start the local clock on the first displayed frame after compositing
  // the paused panel. Room timing still comes from the host.
  prev=rooms.active?performance.now():null
  view.pace(0)
  if(rooms.active&&rooms.phase()>=0){mode='race';announce('')}
}
function announce(s,big=false){
  $('#message').className=big?'big':''
  $('#message').textContent=s
}
function flash(s,seconds=2){
  notice=seconds;$('#split').textContent=s
}
function reset(){
  if(mode!=='race')return
  if(!rooms.active)sample(car.frames,car,elapsed+2.99)
  car.reset(clamp(car.m,Math.min(stage.from,stage.to),Math.max(stage.from,stage.to)))
  car.cameraReset=true
  penalty+=3;elapsed+=3;flash('车辆复位  +3.000 s')
}
function finish(){
  mode='results';keys={}
  let pb=!record||elapsed<record.time
  if(pb){
    const key=recordKey(),entry={time:elapsed,splits}
    if(!rooms.active)entry.ghost=encode(car.frames)
    storage.save(key,entry)
    if(storage.get(key)?.time!==elapsed){
      storage.save(key,{time:elapsed,splits})
    }
  }
  $('#record').textContent=pb?(storage.get(recordKey())?.time===elapsed?'新的个人最佳':'个人最佳未保存 · 空间不足'):'个人最佳  '+format(record.time)
  $('#resultTime').textContent=format(elapsed)
  $('#summary').textContent=stage.course.name+' · '+stage.name+'　'+km(stage)+' km　最高 '+Math.round(maximum*3.6)+' km/h'+(penalty?'　已加时 '+penalty+' 秒':'')
  sectorResults([...splits,elapsed],record)
  // Save and notify the room on the finish tick. Only the camera car coasts.
  $('#hud').hidden=true
  $('#flag small').textContent=stage.course.name+'   /   '+km(stage)+' KM'
  $('#flag b').textContent=format(elapsed)
  $('#flag strong').textContent=pb&&storage.get(recordKey())?.time===elapsed?'新的个人最佳':'赛段完成'
  $('#flag').hidden=false
  if(options.sound)audio.score?.finish(pb)
  roll={age:0,preview:Object.assign(Object.create(Car.prototype),car,{guide:null,ghost:null})}
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)showResult()
}
function showResult(){
  if(!roll)return
  roll=null;$('#flag').hidden=true
  audio.update(car,false)
  open('results')
}
function coast(delta){
  roll.age+=delta
  const a=roll.preview,t=Math.min(1,roll.age/2.35),fade=(1-t)**2
  const d=Math.min(11,car.speed*.71)*(1-fade)
  const p=at(car.m+d*stage.dir)
  a.offset=car.offset*(.55+.45*fade)
  a.m=car.m+d*stage.dir;a.road=p
  a.x=p.x+p.c*a.offset;a.z=p.z+p.s*a.offset
  const target=p.yaw+(stage.dir<0?Math.PI:0)
  a.yaw=target+yawDelta(car.yaw-target)*fade
  a.u=car.u*fade;a.v=car.v*fade;a.wheelSpin=car.wheelSpin+d/.327
  a.throttle=a.hit=a.slide=a.hand=0;a.brake=.42;a.steer=car.steer*fade
  a.rpm=880+(car.rpm-880)*fade;a.ax=-2*fade;a.ay=0
  a.coast=1-fade
  audio.update(a,options.sound&&t<.75&&!document.hidden)
  if(t>=1)showResult()
  return a
}
function step(){
  if(mode==='count'){
    const last=Math.ceil(countdown);countdown=rooms.active?-rooms.phase():countdown-dt
    if(Math.ceil(countdown)!==last){
      if(countdown<=0){mode='race';announce('GO',true);if(options.sound)audio.beep(1190,.38)}
      else {announce(Math.ceil(countdown),true);if(options.sound)audio.beep(600)}
    }
    return
  }
  if(mode!=='race')return
  const previous=car.progress
  car.step(keys,dt);elapsed=rooms.active?Math.max(0,rooms.phase())+penalty:elapsed+dt
  car.time=elapsed
  if(!rooms.active)sample(car.frames,car,elapsed)
  if(options.hour===3||options.weather===3){
    car.weather=conditions(options,elapsed)
    if(Math.abs(car.weather.traction-car.guide.traction)>.045)car.guide=plan(stage,car.model,car.weather.traction,car.guide)
  }
  if(elapsed>.8&&$('#message').textContent)announce('')
  maximum=Math.max(maximum,car.speed)
  if(notice>0){notice-=dt;if(notice<=0)$('#split').textContent=''}
  if(splits.length<3&&car.progress>=stage.len*(splits.length+1)/4){
    const prev=record?.splits[splits.length]
    const delta=prev==null?'':(elapsed<=prev?'  −':'  +')+Math.abs(elapsed-prev).toFixed(3)
    splits.push(elapsed)
    flash('分段 '+splits.length+'　'+format(elapsed)+delta,3)
  }
  if(car.progress>=stage.len){
    elapsed-=dt*(car.progress-stage.len)/Math.max(.001,car.progress-previous)
    finish()
  }
}
function toggleSound(){
  options.sound=!options.sound;if(options.sound)audio.start();else audio.score?.stop()
  preferences();audio.update(car,options.sound&&(mode==='race'||mode==='count'))
}
function camera(){options.camera=1-options.camera;preferences()}
function line(){options.guide=!options.guide;preferences()}
const actions={start,again:start,resume,retry:start,quit:home,return:home,close,pause,
  switchView:camera,recover(){resume();reset()},
  settings:()=>open('setup'),configure:()=>open('setup'),info:()=>open('about'),route:()=>{open('stagePanel');picker.begin(stage)},
  reverse:()=>choose(stages[stage.id^1]),
  weather(){options.weather=(options.weather+1)%4;saveClimate()},
  hour(){options.hour=(options.hour+1)%4;saveClimate()},
  ghost(){options.ghost=!options.ghost;preferences()},
  factory(){delete options.paints[options.model];preferences()},
  garage:()=>open('cars'),season:()=>open('climate'),line,
  steering(){options.steering=(options.steering+1)%steering.length;preferences()},
  flag:showResult,music(){options.music=(options.music+1)%3;preferences()},
  audio:toggleSound,camera,quality(){options.quality=(options.quality+1)%grades.length;preferences();view.resize()}}
function bind(){
  const showroom=$('#home')
  let drag
  showroom.onpointerdown=e=>{
    if(mode!=='home'||panel||!e.isPrimary||e.button!==0||e.target!==showroom)return
    drag={x:e.clientX,start:showAngle,id:e.pointerId}
    showroom.setPointerCapture(e.pointerId)
    showroom.classList.add('turning')
  }
  showroom.onpointermove=e=>{
    if(!drag||e.pointerId!==drag.id||panel||mode!=='home')return
    showAngle=drag.start+2*Math.PI*(e.clientX-drag.x)/Math.max(360,innerWidth*.67)
    dirty=true
  }
  showroom.onlostpointercapture=showroom.onpointercancel=e=>{
    if(e.pointerId!==drag?.id)return
    drag=null;showroom.classList.remove('turning')
  }
  showroom.ondblclick=e=>{if(e.target===showroom){showAngle=0;dirty=true}}
  picker=selector(options,(s,race)=>{
    if(loading)return
    open()
    present(s,race,true)
  },(scene,cam)=>view.drawAtlas(scene,cam))
  rooms=createRooms({$,open,storage,options,choose:s=>present(s),start,home})
  initUpdates({$,open,storage})
  listen(e=>{if(!loading&&e.type==='back'){if(panel)close();else if(roll)showResult();else if(mode==='home')window.Qinling?.post('{"op":"exit"}');else pause()}})
  for(const [id,f] of Object.entries(actions))$('#'+id).onclick=f
  for(const o of document.querySelectorAll('.sound'))o.onclick=toggleSound
  const full=$('.full')
  full.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{full.title='请按 F11 切换全屏'}}
  document.addEventListener('fullscreenchange',()=>{
    full.innerHTML=icon(document.fullscreenElement?'restore':'full');dirty=true
  })
  const paint=value=>{options.paints[options.model]=parseInt(value.slice(1),16);preferences()}
  $('#paint').oninput=e=>paint(e.target.value)
  for(const value of ['#efefeb','#282d35','#c52b1f','#f8b321','#2265c7','#57cec8','#a26bd9']){
    const b=document.createElement('button')
    b.style.backgroundColor=value;b.ariaLabel='车漆 '+value;b.onclick=()=>paint(value)
    $('#swatches').append(b)
  }
  for(const [i,m] of models.entries()){
    const b=document.createElement('button')
    b.innerHTML='<i style="color:#'+m.paint.toString(16).padStart(6,'0')+'">'+icon('car')+'</i><div>'+m.name+'<small>'+m.detail+'</small></div><b>'+m.mass+' KG</b>'
    b.onclick=()=>{options.model=i;choose(stage);open()}
    $('#models').appendChild(b)
  }
  for(const [i,name] of seasons.entries()){
    const b=document.createElement('button')
    b.innerHTML='<i></i><div>'+name+'<small>'+['嫩绿新叶与河谷花树','浓荫阔叶与山地松林','金黄栎叶与常绿松柏','落叶枝干与积雪松冠'][i]+'</small></div>'
    b.onclick=()=>{options.season=i;saveClimate();open()}
    $('#seasons').appendChild(b)
  }
  $('#backdrop').onclick=e=>{if(e.target===$('#backdrop')&&panel!=='results')close()}
  const controls={KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Space:'hand'}
  window.addEventListener('keydown',e=>{
    if(!view||e.ctrlKey||e.altKey||e.metaKey)return
    const k=e.code
    if(loading){
      if(loading.race&&controls[k]){e.preventDefault();keys[controls[k]]=true}
      return
    }
    if(roll&&['Escape','Space','Enter'].includes(k)){e.preventDefault();if(!e.repeat)showResult();return}
    if(k==='Escape'&&!e.repeat){if(panel)close();else pause();return}
    if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return
    if(panel==='stagePanel'&&!(k==='Enter'&&e.target.closest?.('button'))&&picker.key(k)){e.preventDefault();return}
    if(k==='KeyM'&&!e.repeat){toggleSound();return}
    if(k==='KeyL'&&!e.repeat){line();return}
    if(document.activeElement?.tagName==='BUTTON'&&e.key==='Enter')return
    if(panel){
      if(!e.repeat&&k==='Enter'){if(panel==='paused')resume();else if(panel==='results'&&!rooms.active)start()}
      return
    }
    if(mode==='home'){
      if(!e.repeat&&(k==='Enter'||k==='Space'||controls[k]==='up')){
        e.preventDefault();actions.route()
      }
      return
    }
    if(controls[k]){e.preventDefault();keys[controls[k]]=true}
    if(e.repeat)return
    if(k==='KeyR')reset()
    if(k==='KeyC')camera()
    if(k==='KeyP')pause()
  })
  window.addEventListener('keyup',e=>{if(controls[e.code])keys[controls[e.code]]=false})
  for(const b of document.querySelectorAll('[data-key]')){
    b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys[b.dataset.key]=true}
    b.onpointerup=b.onlostpointercapture=b.onpointercancel=()=>{keys[b.dataset.key]=false}
  }
  window.addEventListener('blur',pause)
  document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();audio.score?.stop();audio.update(car,false)}})
  window.addEventListener('resize',()=>dirty=true)
}
let prev=performance.now()
function frame(now){
  if(loading||panel==='stagePanel'){requestAnimationFrame(frame);return}
  if(dirty&&(mode==='home'||mode==='pause')&&!view.ready(stage)){
    present(stage)
    requestAnimationFrame(frame);return
  }
  if(mode==='pause'&&!rooms.active&&!dirty){
    requestAnimationFrame(frame)
    return
  }
  const delta=prev===null?0:Math.min(.25,Math.max(0,(now-prev)/1000))
  prev=now
  const active=mode==='count'||mode==='race'
  if(active){
    if(mode==='race')view.pace(delta)
    acc+=delta
    while(acc>=dt){step();acc-=dt}
    if(!roll)audio.update(car,options.sound&&mode!=='results')
    hud(car,elapsed)
  }
  if(rooms.active){
    if(mode==='pause')elapsed=Math.max(0,rooms.phase())+penalty
    rooms.tick(car,elapsed,mode==='results')
  }
  if(mode==='race')audio.score?.play(options.sound&&!document.hidden?[0,.205,.36][options.music]:0)
  const preview=roll&&coast(delta)
  if(mode==='home'&&!panel&&!document.hidden&&!$('#home').classList.contains('turning')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    showTime+=delta
    if(showTime>=16){showTime=0;nextBackdrop()}
  }
  ticker+=delta
  if(preview||active||dirty||mode==='home'&&!panel&&!document.hidden&&ticker>.12){
    view.draw(mode==='home'?poster:preview||car,Math.min(.08,ticker),mode==='home',rooms.opponents,showAngle);dirty=false;ticker=0
  }
  requestAnimationFrame(frame)
}
async function init(){
  try{
    initUI();bind()
    await present(stages[options.stage]||stages[0],false,true)
    if(loading)return
    home();requestAnimationFrame(frame)
  }catch(e){
    loadError(e)
  }
}
requestAnimationFrame(()=>requestAnimationFrame(init))
