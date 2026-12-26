import {clamp} from './track.js'
import {format} from './ui.js'
import {guideHint} from './guide.js'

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
export function controllers($,options,action){
  const held=new Map()
  let connected='',pads=[]
  function poll(duo){
    let all=[]
    try{all=Array.from(navigator.getGamepads?.()||[]).filter(p=>p?.connected&&p.mapping==='standard')}catch{}
    const status=all.map(p=>p.index+' '+p.id).join(' / ')
    if(status!==connected){
      connected=status
      if(pads.some(p=>!all.some(q=>p.index===q.index)))action('lost')
      for(const id of held.keys())if(!all.some(p=>p.index===id))held.delete(id)
    }
    pads=all.slice(0,duo?2:1)
    const solo=duo&&pads.length===1&&options.pad2
    const label=pads.length?(pads.length===2?'双手柄':solo?'手柄 → 2P':'手柄 → 1P'):'按手柄任意键连接'
    if($('#padStatus').textContent!==label)$('#padStatus').textContent=label
    for(const [i,pad] of pads.entries()){
      const before=held.get(pad.index)??0
      let mask=0
      for(const key of [0,3,8,9]){
        if(!pad.buttons[key]?.pressed)continue
        mask|=1<<key
        if(!(before&(1<<key)))action(key,solo?1:i)
      }
      held.set(pad.index,mask)
    }
    return solo?[null,pads[0]]:pads
  }
  return poll
}
export const secondKeys={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',ShiftRight:'hand'}
export function raceHUD(node){
  const seats=[1,2].map(n=>{
    const row=document.createElement('div')
    row.innerHTML='<header><b>'+n+'P</b><time></time><span hidden></span><small></small></header><div><strong></strong><span></span><i></i></div><em></em>'
    node.append(row)
    return ['time','small','strong',':scope > div > span','i','em','header span'].map(s=>row.querySelector(s))
  })
  function set(el,value){if(el.textContent!==value)el.textContent=value}
  return (a,i)=>{
    const [time,left,kph,gear,hint,message,rank]=seats[i],{speed,action}=guideHint(a)
    set(time,format(a.time))
    set(left,a.done?'已冲线':Math.max(0,(a.stage.len-a.progress)/1000).toFixed(2)+' km')
    set(kph,String(Math.round(a.speed*3.6)))
    set(gear,'km/h　'+(a.gear<0?'R':a.model.ev?'D':a.gear))
    if(rank.hidden===!!a.position)rank.hidden=!a.position
    set(rank,a.position||'')
    hint.style.color=['#6adcff','#8ff8bb','#ff9788'][action]
    set(hint,a.settings.guide&&!a.done?['加速','保持','减速'][action]+' '+Math.round(speed*3.6):'')
    set(message,a.done?'完赛  '+format(a.time):a.flight?'冲出赛道':a.flashUntil>a.time?'车辆复位  +3 s':'')
  }
}
