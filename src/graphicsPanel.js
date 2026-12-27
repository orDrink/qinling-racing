import {profiles,resolutions,graphicsOptions} from './graphics.js'

const toggles={
  shadows:'动态阴影',reflections:'环境反射',lighting:'增强灯光',weather:'雨雪粒子',
  smoke:'轮胎烟雾',spray:'车轮水雾',marks:'刹车胎印',motion:'镜头晃动',
  occlusion:'环境光遮蔽',atmosphere:'辉光与光束'
}
const customized=g=>Object.keys(toggles).some(key=>g.effects[key]!==profiles[g.preset].effects[key])
export function graphicsLabel(g){
  return profiles[g.preset].name+(customized(g)?' · 自定义':'')+'  ›'
}

export function graphicsPanel($,options,mobile,measure,apply,close){
  const presets=$('#presets'),resolution=$('#resolution'),effects=$('#effects')
  let draft
  // Build once so adjusting a switch never moves focus or the scroll position.
  function button(parent,text,click){
    const b=document.createElement('button')
    b.textContent=text;b.onclick=click;parent.append(b)
    return b
  }
  const choices=profiles.map(({name,effects},preset)=>button(presets,name,()=>{
    draft.preset=preset;draft.effects={...effects};refresh()
  }))
  const switches=[]
  function toggle(b,key,fx=false){
    b.setAttribute('role','switch')
    b.onclick=()=>{
      const target=fx?draft.effects:draft
      target[key]=!target[key];refresh()
    }
    switches.push(()=>b.setAttribute('aria-checked',fx?draft.effects[key]:draft[key]))
  }
  for(const [key,title] of Object.entries(toggles)){
    const desktop=key==='occlusion'||key==='atmosphere'
    if(mobile&&desktop)continue
    const b=button(effects,title)
    if(desktop)b.title='仅在电脑端单屏驾驶时生效'
    toggle(b,key,true)
  }
  toggle($('#dynamic'),'dynamic')
  toggle($('#monitor'),'monitor')
  for(const [value,name] of Object.entries(resolutions)){
    if(!mobile||value!=='p2160')resolution.add(new Option(name,value))
  }
  resolution.onchange=()=>{
    draft.resolution=resolution.value
    draft.dynamic=resolution.value==='auto'
    refresh()
  }
  function refresh(){
    choices.forEach((b,i)=>b.setAttribute('aria-pressed',i===draft.preset))
    for(const update of switches)update()
    resolution.value=draft.resolution
    $('#presetState').textContent=customized(draft)?'自定义特效':'预设特效'
    const {width,height,limited}=measure(draft)
    $('#pixelSize').textContent=width+' × '+height
    $('#pixelMode').textContent=limited?'受限':draft.dynamic?'动态上限':'固定'
    $('#resolutionHint').textContent=limited?'已按设备像素预算限制分辨率。':
      draft.dynamic?'帧率持续下降时降低分辨率，流畅后逐步恢复。':'仅影响 3D 画面，仪表和按钮保持原尺寸。'
  }
  window.addEventListener('resize',()=>{if(!$('#graphics').hidden&&draft)refresh()})
  $('#recommend').onclick=()=>{draft=graphicsOptions({},mobile);refresh()}
  $('#cancelGraphics').onclick=close
  $('#applyGraphics').onclick=()=>apply(draft)
  return ()=>{
    draft=graphicsOptions(options,mobile)
    $('#graphicsBody').scrollTop=0
    refresh()
  }
}

// Count displayed race frames, excluding menu and loading time.
export function frameMeter(node,canvas){
  let start=0,frames=0
  return now=>{
    if(!now){start=frames=0;node.textContent='';return}
    if(!start){start=now;return}
    frames++
    if(now-start<500)return
    node.textContent=Math.round(1000*frames/(now-start))+' FPS  ·  '+canvas.width+' × '+canvas.height
    start=now;frames=0
  }
}
