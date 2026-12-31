import {profiles,resolutions,graphicsOptions,toneRanges,toneFilter} from './graphics.js'

const toggles={
  shadows:'动态阴影',reflections:'环境反射',lighting:'增强灯光',weather:'雨雪粒子',
  smoke:'轮胎烟雾',spray:'车轮飞溅',marks:'轮胎印迹',motion:'镜头晃动',
  occlusion:'环境光遮蔽',atmosphere:'辉光与光束',wetRoad:'雨天路面倒影'
}
const customized=g=>g.models>=0||g.vegetation>=0||Object.keys(toggles).some(key=>g.effects[key]!==profiles[g.preset].effects[key])
export function graphicsLabel(g){
  return profiles[g.preset].name+(customized(g)?' · 自定义':'')+'  ›'
}

export function graphicsPanel($,options,mobile,measure,apply,close,redraw){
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
  for(const key of ['models','vegetation']){
    const picker=$('#'+key+'Level')
    ;['跟随画质','精简','标准','精细','超清'].forEach((title,i)=>picker.add(new Option(title,i-1)))
    picker.onchange=()=>{draft[key]=Number(picker.value);refresh()}
  }
  const looks=[
    ['原色',100,100,100],['清透',106,106,94],['浓郁',99,113,119],['柔和',105,91,87],['黑白',102,112,0]
  ]
  const sliders=Object.entries(toneRanges).map(([key,[min,max]],i)=>{
    const label=document.createElement('label'),out=document.createElement('output')
    const field=document.createElement('input')
    field.type='range';field.id=key;field.min=min;field.max=max
    field.oninput=()=>{draft[key]=field.valueAsNumber;updateTone()}
    label.append(['亮度','对比度','饱和度'][i],field,out)
    $('#toneSliders').append(label)
    return {field,out,key}
  })
  const swatches=looks.map(([name,...values])=>button($('#looks'),name,()=>{
    sliders.forEach(({key},i)=>draft[key]=values[i])
    updateTone()
  }))
  function updateTone(){
    for(const {field,out,key} of sliders){
      field.value=draft[key];out.value=draft[key]+'%'
    }
    swatches.forEach((b,i)=>b.setAttribute('aria-pressed',sliders.every(({key},j)=>draft[key]===looks[i][j+1])))
    $('#toneImage').style.filter=toneFilter(draft)
  }
  function page(tone){
    $('#qualityTab').setAttribute('aria-pressed',!tone)
    $('#toneTab').setAttribute('aria-pressed',tone)
    $('#graphicsBody').hidden=tone
    $('#toneBody').hidden=!tone
    if(tone){
      updateTone()
      // Copy one fresh frame before the WebGL drawing buffer is cleared.
      // Subsequent edits use the captured pixels without rendering the world.
      redraw()
    }
  }
  $('#qualityTab').onclick=()=>page(false)
  $('#toneTab').onclick=()=>page(true)
  $('#resetTone').onclick=()=>swatches[0].click()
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
    if(mobile&&desktop||!mobile&&key==='wetRoad')continue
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
    $('#modelsLevel').value=draft.models
    $('#vegetationLevel').value=draft.vegetation
    $('#presetState').textContent=customized(draft)?'自定义':'预设'
    updateTone()
    const {width,height,limited}=measure(draft)
    $('#pixelSize').textContent=width+' × '+height
    $('#pixelMode').textContent=limited?'受限':draft.dynamic?'动态上限':'固定'
    const ratio=width*height/(innerWidth*innerHeight*devicePixelRatio**2)
    $('#resolutionHint').textContent=limited?'已按设备像素预算限制分辨率。':
      ratio>1.15?'渲染像素约为原生的 '+ratio.toFixed(1)+' 倍。掉帧时可先改为原生 100%。':
      draft.dynamic?'帧率持续下降时降低分辨率，流畅后逐步恢复。':'仅影响 3D 画面，仪表和按钮保持原尺寸。'
  }
  window.addEventListener('resize',()=>{if(!$('#graphics').hidden&&draft)refresh()})
  $('#recommend').onclick=()=>{draft=graphicsOptions({},mobile);refresh()}
  $('#cancelGraphics').onclick=close
  $('#applyGraphics').onclick=()=>apply(draft)
  return ()=>{
    draft=graphicsOptions(options,mobile)
    page(false)
    $('#graphicsBody').scrollTop=0
    $('#toneBody').scrollTop=0
    refresh()
  }
}

export function captureTone(canvas,image){
  const {width:w,height:h}=canvas
  if(!w||!h)return
  const ratio=Math.min(w/image.width,h/image.height)
  const x=ratio*image.width,y=ratio*image.height
  image.getContext('2d').drawImage(canvas,(w-x)/2,(h-y)/2,x,y,0,0,image.width,image.height)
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
