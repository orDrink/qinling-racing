import covers from './data/covers.json'
import {$,km,overview} from './ui.js'

// Continue in a task after the rendering opportunity, not a microtask
// inside the current animation frame.
export const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)))

const phases=[
  [0,'正在读取地图'],[9,'正在准备赛段'],[19,'正在生成山地与河谷'],
  [47,'正在铺设沿途农田'],[64,'正在铺设道路'],[70,'正在布置植被'],
  [85,'正在准备光照'],[94,'正在绘制场景'],[100,'准备就绪']
]
export function loadingScreen(stage){
  const screen=$('#load'),meter=$('.loadMeter i'),step=$('#loadStep'),value=$('#loadValue')
  screen.hidden=false
  $('#loadPhoto').src=covers[stage.group]
  $('#loadRef').textContent=stage.course.ref+'　/　'+stage.name
  $('#loadName').textContent=stage.course.name
  $('#loadRoute').textContent=stage.route
  $('#loadLength').textContent=km(stage)+' KM'
  overview($('#loadTrace'),stage)
  let last=0
  function progress(percent){
    if(percent<=last)return
    last=percent
    let i=0
    while(i+1<phases.length&&phases[i+1][0]<=percent)i++
    step.textContent=phases[i][1]
    value.textContent=percent+'%'
    meter.style.transform='scaleX('+percent/100+')'
  }
  progress(2)
  return progress
}
export function loadError(error){
  console.error(error)
  $('#load').hidden=false
  $('#loadValue').textContent=''
  $('#loadStep').textContent=/WebGL/i.test(error.message)?'无法启动 3D 场景，请检查硬件加速设置。':'赛道加载失败，请重新加载游戏。'
  const button=$('#reload')
  button.hidden=false
  button.onclick=()=>location.reload()
}
