import {clamp} from './track.js'
import {format} from './ui.js'
import {guideHint,guideVisible} from './guide.js'

const primary={KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',Space:'hand'}
const alternate={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',ShiftRight:'hand'}
export function drivingKeys(){
  // A physical key or touch owns just one action until it is released.
  // In solo mode more than one source can hold the same action.
  const held=new Map(),seats=[{},{}]
  function press(source,seat,name){
    if(!name)return false
    if(!held.has(source)){
      held.set(source,{seat,name})
      seats[seat][name]=true
    }
    return true
  }
  return {
    seats,
    down(code,duo){
      if(code==='ShiftRight'&&!duo)return false
      return primary[code]?press(code,0,primary[code]):press(code,duo?1:0,alternate[code])
    },
    touch(id,name){press(id,0,name)},
    release(source){
      const binding=held.get(source)
      if(!binding)return
      held.delete(source)
      for(const other of held.values())if(other.seat===binding.seat&&other.name===binding.name)return
      seats[binding.seat][binding.name]=false
    },
    clear(){held.clear();seats[0]={};seats[1]={}}
  }
}

const pressure=v=>clamp((v-.035)/.965,0,1)
export function controls(pad,keys){
  if(!pad)return keys
  const value=i=>pad.buttons[i]?.value||0
  const x=pad.axes[0]||0
  const axis=Math.sign(x)*clamp((Math.abs(x)-.1)/.9,0,1)
  const digital=Number(!!keys.right)-Number(!!keys.left)
  return {axis:digital||axis,hand:keys.hand||value(2)>.25,
    up:keys.up||pressure(value(7)),down:keys.down||pressure(value(6))}
}
export function controllers($,options,action,read=()=>navigator.getGamepads?.()){
  const held=new Map()
  const pads=[null,null]
  let lastDuo=false,lastSeat
  function poll(duo){
    let all=[]
    try{all=Array.from(read()||[]).filter(p=>p?.connected&&p.mapping==='standard')}catch{}
    // Keep surviving controllers in their seats when an index disappears or
    // a second pad joins. Read fresh Gamepad objects even at unchanged indices.
    let lost=false
    for(let i=0;i<2;i++){
      const old=pads[i]
      if(!old)continue
      pads[i]=all.find(p=>p.index===old.index&&p.id===old.id)||null
      if(!pads[i]){held.delete(old.index);lost=true}
    }
    if(lost)action('lost')
    if(duo!==lastDuo||(duo&&all.length===1&&lastSeat!==options.pad2)){
      pads[0]=pads[1]=null
    }
    lastDuo=duo;lastSeat=options.pad2
    for(const pad of all){
      if(pads.includes(pad))continue
      const i=duo&&(pads[0]||(all.length===1&&options.pad2))?1:0
      if(!pads[i])pads[i]=pad
    }
    const label=pads[1]?(pads[0]?'双手柄':'手柄 → 2P'):pads[0]?'手柄 → 1P':'按手柄任意键连接'
    if($('#padStatus').textContent!==label)$('#padStatus').textContent=label
    // Never let a second button immediately undo a pause or resume.
    let toggled=lost
    for(const [i,pad] of pads.entries()){
      if(!pad)continue
      const before=held.get(pad.index)??0
      let mask=0
      for(const key of [0,3,8,9]){
        if(!pad.buttons[key]?.pressed)continue
        mask|=1<<key
        if(before&(1<<key)||toggled)continue
        if(action(key,i)===true||key===9)toggled=true
      }
      held.set(pad.index,mask)
    }
    for(const id of held.keys())if(id!==pads[0]?.index&&id!==pads[1]?.index)held.delete(id)
    return pads
  }
  return poll
}
export function raceHUD(node){
  const seats=[1,2].map(n=>{
    const row=document.createElement('div')
    row.innerHTML='<header><b>'+n+'P</b><time></time><span hidden></span><small></small></header><div><strong></strong><span></span><i></i></div><em></em>'
    node.append(row)
    return ['time','small','strong',':scope > div > span','i','em','header span'].map(s=>row.querySelector(s))
  })
  function set(el,value){if(el.textContent!==value)el.textContent=value}
  return (a,i)=>{
    const [time,left,kph,gear,hint,message,rank]=seats[i]
    set(time,format(a.time))
    set(left,a.done?'已冲线':Math.max(0,(a.stage.len-a.progress)/1000).toFixed(2)+' km')
    set(kph,String(Math.round(a.speed*3.6)))
    set(gear,'km/h　'+(a.gear<0?'R':a.model.ev?'D':a.gear))
    if(rank.hidden===!!a.position)rank.hidden=!a.position
    set(rank,a.position||'')
    if(guideVisible(a)){
      const {speed,action}=guideHint(a)
      hint.style.color=['#6adcff','#8ff8bb','#ff9788'][action]
      set(hint,['加速','保持','减速'][action]+' '+Math.round(speed*3.6))
    }else set(hint,'')
    set(message,a.done?'完赛  '+format(a.time):a.flight?'冲出赛道':a.flashUntil>a.time?'车辆复位  +3 s':'')
  }
}
