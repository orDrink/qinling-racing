import {controllers,controls as mergeControls,raceHUD,secondKeys} from './drivers.js'
import {resolvePair,gridOffset} from './contact.js'
import {trafficFlow} from './traffic.js'
import {difficulties,maxOpponents,startField,standings} from './field.js'
import {selector,weatherOf} from './selector.js'
import {loadMap} from './maps.js'
import {confluence} from './passLoop.js'
import {loadingScreen,paint,loadError} from './loading.js'
import {conditions,skies,times} from './weather.js'
import {encode,decode,sample,referenceClock} from './ghost.js'
import {stages,peak,at,widthAt,clamp,activate,wrap as yawDelta} from './track.js'
import {steering,models,seasons} from './models.js'
import {plan} from './guide.js'
import {cameraNames} from './cockpit.js'
import {graphicsOptions,profiles} from './graphics.js'
import {graphicsPanel,graphicsLabel,frameMeter,captureTone} from './graphicsPanel.js'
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
const options={weather:0,hour:0,ghost:true,paints:{},camera:0,music:1,sound:true,stage:0,model:0,season:2,steering:0,guide:true,opponents:0,skill:1,...storage.get('options')}
if(!Number.isInteger(options.opponents)||options.opponents<0||options.opponents>maxOpponents)options.opponents=0
if(![0,1,2,3].includes(options.traffic))options.traffic=0
if(!Number.isInteger(options.skill)||!difficulties[options.skill])options.skill=1
let field
function setGraphics(config){
  options.graphics=config
  options.quality=profiles[config.preset].tier
}
setGraphics(graphicsOptions(options,mobile))
options.byStage??={}
const baseWeather=weatherOf(options)
for(const {group} of stages)options.byStage[group]??={...baseWeather}
let backToRoom=false
let picker,showGraphics,meter,duo=false,second,pair,pollPads,duoHUD,keys2={},inputs=[{},{}]
const audio=new Sound()
let poster,rooms,tonePending=false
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
  if(poster)poster.weather=conditions(options)
  $('#padSeat b').textContent=options.pad2?'2P':'1P'
  $('#quality b').textContent=graphicsLabel(options.graphics)
  $('#camera b').textContent=cameraNames[options.camera]+'  ›'
  $('#music b').textContent=['关闭','轻柔','标准'][options.music]+'  ›'
  $('#audio b').textContent=options.sound?'开启':'关闭'
  $('#line b').textContent=options.guide?'开启':'关闭'
  $('#steering b').textContent=steering[options.steering].name+'  ›'
  $('#lastRace span').textContent=[models[options.model].name,skies[options.weather],times[options.hour],seasons[options.season]].join('　·　')
  $('#hud').dataset.view=options.camera
  if(duo&&second)second.settings.steering=options.steering
  $('#switchView').title='切换视角 · '+cameraNames[options.camera]+' (C)'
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
  // The two extended rallies have new origins and timing distances.
  const moved=stage.course.key==='lake'&&Math.max(stage.from,stage.to)===confluence
  const revision=moved||stage.course.key==='xiane'?'pass1':stage.course.loose?'v9':'v8'
  const flow=rooms?.active?rooms.traffic:options.traffic
  return revision+(rooms?.active?'.room9.'+rooms.spawn+'.':'.pb.')+stage.id+'.'+options.model+'.'+options.weather+(options.weather===3&&options.season===3?'s':'')+(flow?'.traffic'+flow:'')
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
  dialog.classList.toggle('displaySettings',id==='graphics')
  dialog.classList.toggle('selecting',id==='stagePanel')
  dialog.scrollTop=0
  for(const p of document.querySelectorAll('article>div'))p.hidden=p.id!==id
  $('#close').hidden=id==='results'
  $('#home').inert=$('#hud').inert=!!id||!!loading
  document.activeElement?.blur()
}
function close(){
  if(panel==='stagePanel'){
    if(picker.back())return
    if(backToRoom){open();$('#friends').click();return}
  }
  if(panel==='room'||panel==='results')home()
  else if(panel==='graphics'||panel==='update'&&mode==='pause')open('setup')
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
  mode='home';dirty=true;keys={};keys2={};duo=false;second=null;car=null;field=null
  $('#duoHUD').hidden=true;$('#hud').classList.remove('dual')
  $('#home').hidden=false;$('#hud').hidden=true
  open();best()
}
let lastStage,lastPlan
function soloLane(m){
  const c=stage.course
  if(!options.traffic||c.key==='ring'||c.urban||c.motorway)return 0
  const w=widthAt(m,c)
  return stage.dir*Math.max(0,Math.min(1.86,w*.5,w-models[options.model].size[1]*.5-.18))
}
function setupRace(){
  duo=duo&&!rooms.active
  const count=rooms.active?0:options.opponents
  field=null
  $('#timer .pb').hidden=!!count
  $('#position').hidden=!count
  keys2={}
  car=new Car(stage,rooms.active?rooms.spawn:stage.from,rooms.active?rooms.grid:duo?gridOffset(stage,0):soloLane(stage.from),options)
  car.guide=plan(stage,car.model,car.weather.traction,lastStage===stage?lastPlan:null)
  lastStage=stage;lastPlan=car.guide
  car.frames=[]
  if(rooms.active)rooms.prepare(car)
  $('#duoHUD').hidden=!duo;$('#hud').classList.toggle('dual',duo)
  if(duo){
    second=new Car(stage,stage.from,gridOffset(stage,1),{...options,...options.second})
    second.guide=second.model===car.model?car.guide:plan(stage,second.model,car.weather.traction)
    car.other=second;second.other=car;second.damage=car.damage
    pair={};car.penalty=second.penalty=0
  }else if(!rooms.active&&!count){
    car.ghost=decode(record?.ghost)
    car.reference=referenceClock(car.ghost,stage,record?.time)
    sample(car.frames,car,0)
  }
  if(count){
    car.penalty=0;car.name=duo?'1P':'你'
    if(duo)second.name='2P'
    field=startField(duo?[car,second]:[car],count,options.skill)
    car.bots=field.bots
    showPositions()
  }
  elapsed=0;acc=0;maximum=0;penalty=0;splits=[];notice=0
  $('#split').textContent=''
}
function countIn(){
  meter(0)
  mode='count';open()
  $('#home').hidden=true;$('#hud').hidden=false
  if(rooms.active)rooms.loaded(car)
  countdown=rooms.active?4:3
  if(rooms.active)announce('等待车手加载')
  else{announce(3,true);if(options.sound)audio.beep(600)}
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
    view??=createView($('#screen'),options,mobile,platform==='macOS'||(!mobile&&navigator.platform?.startsWith('Mac')))
    if(race)setupRace()
    const menu=!race&&mode!=='pause'
    const a=menu?poster:car
    if(duo&&second)Object.assign(second.settings,{guide:options.guide,steering:options.steering})
    let last=performance.now()
    for(const pct of view.prepare(a)){
      if(performance.now()-last<14)continue
      progress(pct)
      await paint()
      if(loading!==job)return
      last=performance.now()
    }
    if(race&&!rooms.active&&options.traffic){
      car.traffic=trafficFlow(stage,options.traffic,field?.cars??(duo?[car,second]:[car]),car.streetNetwork)
      if(duo)second.traffic=car.traffic
      if(field)field.traffic=car.traffic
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
  $('#recover').hidden=mode!=='race'||!!car.done
  $('#recover span').textContent=(duo?'1P ':'')+'复位并继续　+3 秒'
  $('#recover2').hidden=!duo||mode!=='race'||!!second?.done
  $('#again').hidden=$('#updateSettings').hidden=rooms.active
  $('#quit span').textContent=rooms.active?'退出房间':'返回主菜单'
  phaseBeforePause=mode;mode='pause';audio.score?.stop();keys={};keys2={};audio.update(car,false);open('paused')
}
function resume(){
  if(mode!=='pause')return
  keys={};acc=ticker=0
  mode=phaseBeforePause;open()
  // Start the local clock on the first displayed frame after compositing
  // the paused panel. Room timing still comes from the host.
  prev=rooms.active?performance.now():null
  meter(0);view.pace(0)
  if(rooms.active&&rooms.phase()>=0){mode='race';announce('')}
}
function announce(s,big=false){
  $('#message').className=big?'big':''
  $('#message').textContent=s
}
function flash(s,seconds=2){
  notice=seconds;$('#split').textContent=s
}
function recover(a){
  const m=clamp(a.m,Math.min(stage.from,stage.to),Math.max(stage.from,stage.to))
  a.reset(m,duo?gridOffset(stage,a===car?0:1):rooms.active?rooms.grid:soloLane(m))
  a.cameraReset=true;a.recoveries++
}
function reset(seat=0){
  if(mode!=='race')return
  if(duo||field){
    const a=seat?second:car
    if(a.done)return
    recover(a);pair={};field?.protect(a);a.time+=3;a.penalty+=3;a.flashUntil=a.time+1.6
    if(!duo)flash('车辆复位  +3.000 s')
    return
  }
  if(!rooms.active)sample(car.frames,car,elapsed+2.99)
  recover(car)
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
  $('#sectors').className=''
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
function updateGrip(a){
  if(options.hour!==3&&options.weather!==3)return
  a.weather=conditions(options,elapsed)
  if(Math.abs(a.weather.traction-a.guide.traction)>.045)a.guide=plan(stage,a.model,a.weather.traction,a.guide)
}
function showPositions(){
  const ordered=standings(field.cars)
  for(const [i,a] of ordered.entries())a.position=(i+1)+' / '+ordered.length
  if(!duo){
    const title='名次　'+car.position
    if($('#position').textContent!==title)$('#position').textContent=title
  }
}
function fieldResults(){
  const order=standings(field.cars),winner=order[0]
  mode='results';keys={};keys2={};$('#hud').hidden=true
  $('#record').textContent=duo?winner.name+' 获胜':'第 '+(order.indexOf(car)+1)+' 名　/　'+order.length
  $('#resultTime').textContent=format(duo?winner.time:car.time)
  $('#summary').textContent=stage.course.name+' · '+stage.name+'　AI '+field.bots.length+' 辆 · '+difficulties[options.skill]
  $('#sectors').className='classification'
  $('#sectors').replaceChildren(...order.map((a,i)=>{
    const row=document.createElement('div')
    if(!a.ai)row.className='player'
    const rank=document.createElement('b'),name=document.createElement('span'),score=document.createElement('small')
    rank.textContent=i+1;name.textContent=a.name+'　'+a.model.name
    score.textContent=a.done?(a.penalty?'含 +'+a.penalty+'s　':'')+format(a.time):'余 '+Math.ceil(stage.len-a.progress)+' m'
    row.append(rank,name,score)
    return row
  }))
  if(options.sound)audio.score?.finish(!winner.ai)
  open('results')
}
function localStep(){
  elapsed+=dt
  for(let i=0;i<(duo?2:1);i++){
    const a=i?second:car
    if(a.done){if(!i&&field)updateGrip(a);continue}
    const prev=a.progress
    updateGrip(a);a.step(inputs[i],dt);a.time=elapsed+a.penalty
    if(a.needsReset)reset(i)
    if(a.progress>=stage.len&&!a.flight){
      a.time-=dt*clamp((a.progress-stage.len)/Math.max(.001,a.progress-prev),0,1)
      a.done=true;a.u=a.v=a.r=a.throttle=0
    }
  }
  if(field)field.step(dt,elapsed)
  else if(!car.done&&!second.done)resolvePair(car,second,pair)
  car.traffic?.step(dt,elapsed)
  if(elapsed>.8&&elapsed<=.8+dt)announce('')
  if(notice>0&&(notice-=dt)<=0)$('#split').textContent=''
  if(!car.done||duo&&!second.done)return
  if(field){
    // Allow an opponent to beat a penalised human on corrected time.
    const cutoff=Math.max(car.time,duo?second.time:0)
    if(field.bots.some(a=>!a.done&&elapsed+a.penalty<cutoff)){
      const label='加时结算　'+Math.ceil(cutoff-elapsed)+' s'
      if($('#message').textContent!==label)announce(label)
      return
    }
    return fieldResults()
  }
  mode='results';keys={};keys2={};$('#hud').hidden=true
  $('#record').textContent=Math.abs(car.time-second.time)<.0005?'双人平局':(car.time<second.time?'1P':'2P')+' 获胜'
  $('#resultTime').textContent=format(Math.min(car.time,second.time))
  $('#summary').textContent=stage.course.name+' · '+stage.name+'　同屏双人'
  $('#sectors').className='twoTimes'
  $('#sectors').replaceChildren(...[car,second].map((a,i)=>{
    const row=document.createElement('div')
    const title=document.createElement('span'),time=document.createElement('b'),note=document.createElement('small')
    title.textContent=(i+1)+'P　'+a.model.name
    time.textContent=format(a.time)
    if(a.penalty)note.textContent='含加时 '+a.penalty+' s'
    row.append(title,time,note)
    return row
  }))
  if(options.sound)audio.score?.finish(false)
  open('results')
}
function step(){
  if(mode==='count'){
    if(rooms.waiting)return
    const last=Math.ceil(countdown);countdown=rooms.active?-rooms.phase():countdown-dt
    if(rooms.active&&countdown>3){countdown=4;return}
    if(Math.ceil(countdown)!==last){
      if(countdown<=0){mode='race';announce('GO',true);if(options.sound)audio.beep(1190,.38)}
      else {announce(Math.ceil(countdown),true);if(options.sound)audio.beep(600)}
    }
    return
  }
  if(mode!=='race')return
  if(duo||field)return localStep()
  const previous=car.progress
  car.step(inputs[0],dt);elapsed=rooms.active?Math.max(0,rooms.phase())+penalty:elapsed+dt
  if(!rooms.active)car.traffic?.step(dt,elapsed-penalty)
  if(car.needsReset)reset()
  car.time=elapsed
  if(!rooms.active)sample(car.frames,car,elapsed)
  updateGrip(car)
  if(elapsed>.8&&$('#message').textContent)announce('')
  maximum=Math.max(maximum,car.speed)
  if(notice>0){notice-=dt;if(notice<=0)$('#split').textContent=''}
  if(splits.length<3&&car.progress>=stage.len*(splits.length+1)/4){
    const prev=record?.splits[splits.length]
    const delta=prev==null?'':(elapsed<=prev?'  −':'  +')+Math.abs(elapsed-prev).toFixed(3)
    splits.push(elapsed)
    flash('分段 '+splits.length+'　'+format(elapsed)+delta,3)
  }
  if(car.progress>=stage.len&&!car.flight){
    elapsed-=dt*(car.progress-stage.len)/Math.max(.001,car.progress-previous)
    finish()
  }
}
function toggleSound(){
  options.sound=!options.sound;if(options.sound)audio.start();else audio.score?.stop()
  preferences();audio.update(car,options.sound&&(mode==='race'||mode==='count'))
}
let cameraTimer
function camera(){
  options.camera=(options.camera+1)%cameraNames.length
  preferences()
  if(panel)return
  clearTimeout(cameraTimer)
  $('#viewName').textContent=cameraNames[options.camera]
  cameraTimer=setTimeout(()=>$('#viewName').textContent='',1450)
}
function camera2(){
  if(!duo||!second)return
  second.settings.camera=(second.settings.camera+1)%cameraNames.length
  $('#viewName').textContent='2P · '+cameraNames[second.settings.camera]
  clearTimeout(cameraTimer);cameraTimer=setTimeout(()=>$('#viewName').textContent='',1450)
  dirty=true
}
function raceSetup(room){
  backToRoom=room
  open('stagePanel')
  picker.begin(stage,room)
}
function line(){options.guide=!options.guide;if(duo&&second)second.settings.guide=options.guide;preferences()}
const actions={again:start,resume,retry:start,quit:home,return:home,close,pause,
  switchView:camera,recover(){resume();reset()},recover2(){resume();reset(1)},
  padSeat(){options.pad2=!options.pad2;preferences()},
  settings:()=>open('setup'),configure:()=>open('setup'),info:()=>open('about'),route:()=>raceSetup(false),
  roomSetup:()=>raceSetup(true),line,
  ghost(){options.ghost=!options.ghost;preferences()},
  steering(){options.steering=(options.steering+1)%steering.length;preferences()},
  flag:showResult,music(){options.music=(options.music+1)%3;preferences()},
  audio:toggleSound,camera,quality(){open('graphics');showGraphics()}}
function bind(){
  duoHUD=raceHUD($('#duoHUD'))
  pollPads=controllers($,options,(button,i)=>{
    if(button==='lost'){pause();return}
    if(panel==='paused'&&(button===0||button===9)){resume();return}
    if(panel||mode==='home')return
    if(button===9)pause()
    if(button===8)reset(i)
    if(button===3)i?camera2():camera()
  })
  meter=frameMeter($('#frameMeter'),$('#screen'))
  showGraphics=graphicsPanel($,options,mobile,config=>view.size(config),config=>{
    setGraphics(config)
    preferences()
    view.resize()
    dirty=true
    close()
  },close,()=>{tonePending=dirty=true})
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
  picker=selector(options,(s,race,two)=>{
    if(loading)return
    duo=two
    open()
    present(s,race,true).then(()=>{if(!race&&!loading)$('#friends').click()})
  },(scene,cam)=>view.drawAtlas(scene,cam),platform==='Windows'||!mobile)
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
  $('#backdrop').onclick=e=>{if(e.target===$('#backdrop')&&panel!=='results')close()}
  const controls={KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Space:'hand'}
  window.addEventListener('keydown',e=>{
    if(!view||e.ctrlKey||e.altKey||e.metaKey)return
    const k=e.code
    if(loading){
      if(loading.race&&duo&&secondKeys[k]){e.preventDefault();keys2[secondKeys[k]]=true;return}
      if(loading.race&&controls[k]){e.preventDefault();keys[controls[k]]=true}
      return
    }
    if(roll&&['Escape','Space','Enter'].includes(k)){e.preventDefault();if(!e.repeat)showResult();return}
    if(k==='Escape'&&!e.repeat){if(panel)close();else pause();return}
    if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return
    if(panel==='stagePanel'&&k==='Enter'&&e.repeat){e.preventDefault();return}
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
    if(duo&&secondKeys[k]){e.preventDefault();keys2[secondKeys[k]]=true;return}
    if(duo&&k==='Backspace'){e.preventDefault();if(!e.repeat)reset(1);return}
    if(duo&&k==='Slash'){if(!e.repeat)camera2();return}
    if(controls[k]){e.preventDefault();keys[controls[k]]=true}
    if(e.repeat)return
    if(k==='KeyR')reset()
    if(k==='KeyC')camera()
    if(k==='KeyP')pause()
  })
  window.addEventListener('keyup',e=>{if(controls[e.code])keys[controls[e.code]]=false;if(secondKeys[e.code])keys2[secondKeys[e.code]]=false})
  for(const b of document.querySelectorAll('[data-key]')){
    b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);b.classList.add('pressed');keys[b.dataset.key]=true}
    b.onpointerup=b.onlostpointercapture=b.onpointercancel=()=>{b.classList.remove('pressed');keys[b.dataset.key]=false}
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
  const pads=pollPads(duo)
  if(mode==='pause'&&!rooms.active&&!dirty){
    requestAnimationFrame(frame)
    return
  }
  const delta=prev===null?0:Math.min(.25,Math.max(0,(now-prev)/1000))
  prev=now
  const active=mode==='count'||mode==='race'
  if(active){
    if(mode==='race'||countdown<1.6)view.pace(delta)
    if(options.graphics.monitor)meter(now)
    inputs[0]=mergeControls(pads[0],keys)
    if(duo)inputs[1]=mergeControls(pads[1],keys2)
    acc+=delta
    while(acc>=dt){step();acc-=dt}
    if(!roll)audio.update(car,options.sound&&mode!=='results')
    if(field)showPositions()
    if(duo){duoHUD(car,0);duoHUD(second,1)}else hud(car,field?car.time:elapsed)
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
    if(tonePending){
      if(panel==='graphics')captureTone($('#screen'),$('#toneImage'))
      tonePending=false
    }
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
