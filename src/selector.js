import {previewLine} from './alignment.js'
import {atlas} from './atlas.js'
import {stages,groups} from './track.js'
import {seasons} from './models.js'
import {skies,times} from './weather.js'
import {$,overview,km} from './ui.js'
import covers from './data/covers.json'
import boundaries from './data/prefecture.json'

// One location per timed pair. Regional coordinates follow the road's own
// projection. Draw course geometry separately so short runs stay legible.
const cards=[
 ['黄沙岭','商州区 · 城北','黄沙岭 · 全程','从黄沙桥连过两座桥，穿过岭顶岔口，一路下坡到二龙山水库。'],
 ['北坡','商州区 · 二龙山','黄沙岭 · 北坡','从垭口直下水库。林间短直道连着收紧的山弯，下坡记得提前制动。'],
 ['老秦岭','商州区 · 黑龙口','老秦岭国道','沿老 312 国道从小商塬穿过黑龙口，在松林和连续发卡弯之间翻上秦岭头。'],
 ['北环路','商州区 · 城区北缘','商州北环路','从丹江西岸驶上高架，穿过山腰街区与西施坡隧道。宽阔的双车道路段适合高速过弯。'],
 ['仙娥湖','商州区 · 二龙山水库','仙娥湖 · 沿湖路','从坝底绕上东岸，沿着库湾和山村之间的窄路驶向黄沙岭脚下。'],
 ['戴云山','商州区 · 黄沙岭南坡','戴云山 · 岔口线','从岭顶石碑下方的岔口前起步，左转接入无标线水泥村道，经松林和光伏场登上松朵峰。'],
 ['麻街岭','商州区 · 麻街镇','麻街岭 · 老国道','从隧道南口附近转上旧国道，绕过山脊再下到麻街镇。注意下坡回头弯。'],
 ['箭杆岭','洛南县 · 高耀镇','箭杆岭 · 铁锁关','沿 G344 翻越陕豫交界的铁锁关。临近山口，溪桥和村屋散落在连续折返弯下。'],
 ['黄沙岭—松朵峰','商州区 · 黄沙桥至松朵峰','黄沙岭 ＋ 戴云山','一段连续计时，两种路面。从黄沙桥上山，抵达黄沙岭石碑前向左转，继续爬升到电视塔。'],
 ['牛背梁','柞水西缘 · 黄花岭'],
 ['木王山','镇安县 · 木王山'],
 ['漫川关','山阳县 · 漫川关镇'],
 ['天竺山','山阳县 · 黄漫路'],
 ['南秦湖','商州区 · 南秦水库'],
 ['罗敷峪','渭南华阴 · 商洛以北'],
 ['文公岭','渭南南部至洛南县'],
 ['熊耳山','商州区 · 金陵寺镇'],
 ['金丝峡','商南县 · 新开岭'],
 ['鸡冠岭','商州区至柞水县'],
 ['蟒岭','商州区 · 北宽坪'],
 ['竹林关','丹凤县至商南县']
]
const origins={jin:[110.554482,33.367925],ji:[109.547557,33.787781],mang:[110.134903,33.838976],dan:[110.50694,33.46297],
  lake:[109.94,33.91],song:[109.94,33.91],qin:[109.686,34.044],ring:[109.938,33.876],xiane:[109.926,33.913],ma:[109.852,33.929],arrow:[110.578,33.94],
  niu:[108.848018,33.777706],mu:[108.670951,33.448057],man:[110.011868,33.26283],tian:[110.071591,33.317406],nan:[109.829812,33.809077],luo:[109.961472,34.485233],wen:[109.995461,34.392634],xiong:[109.786922,33.910166]}
function locate(stage){
  const c=$('#locator').getContext('2d'),{points,key}=stage.course
  c.clearRect(0,0,360,252)
  const xy=(x,y)=>[15+131*(x-108.57),12+150*(34.53-y)]
  for(const [name,coords] of boundaries){
    c.beginPath()
    coords.forEach(([x,y])=>c.lineTo(...xy(x,y)))
    if(name!=='商洛市'){c.fillStyle='#324956';c.fill()}
    c.lineWidth=name==='商洛市'?3:1.6;c.strokeStyle=name==='商洛市'?'#98aebe':'#648090';c.stroke()
  }
  const [lon,lat]=origins[key]
  const geo=p=>xy(lon+p.x/(key==='qin'?92336:92484),lat-p.z/110921)
  const [x,y]=geo(points[ Math.round((stage.from+stage.to)/4) ])
  c.fillStyle='#e1e9ed';c.font='bold 25px Microsoft YaHei';c.fillText('商洛市',141,167)
  c.beginPath();c.arc(x,y,17,0,7);c.fillStyle='#ffcd273e';c.fill()
  c.beginPath();c.arc(x,y,8,0,7);c.fillStyle='#ffcf32';c.fill();c.lineWidth=3;c.strokeStyle='#10161c';c.stroke()
  c.beginPath()
  c.lineCap=c.lineJoin='round'
  for(const p of previewLine(stage))c.lineTo(...geo(p))
  c.strokeStyle='#ffcf32';c.lineWidth=4;c.stroke()
}
const settings=[['season','#localSeason',seasons],['hour','#localHour',times],['weather','#localWeather',skies]]
// Measure ascent on the same two-metre stations used by the driving model.
// Sample the plot in travel order so reversing also swaps climbs and descents.
export function elevation(stage){
  const {course,from,to,dir}=stage,points=course.points
  const heights=[]
  let low=Infinity,high=-Infinity,ascent=0,descent=0
  for(let i=from/2;;i+=dir){
    const h=points[i].y+800
    if(heights.length){
      const delta=h-heights.at(-1)
      if(delta>0)ascent+=delta
      else descent-=delta
    }
    heights.push(h)
    low=Math.min(low,h);high=Math.max(high,h)
    if(i===to/2)break
  }
  return {heights,low,high,ascent,descent}
}
function drawProfile(stage){
  const {heights,low,high,ascent,descent}=elevation(stage)
  const canvas=$('#relief'),ctx=canvas.getContext('2d')
  const {width:w,height:h}=canvas
  $('#startAltitude').textContent='起点 '+Math.round(heights[0])+' m'
  $('#endAltitude').textContent='终点 '+Math.round(heights.at(-1))+' m'
  $('#ascent').textContent='累计爬升 '+Math.round(ascent)+' m · 下降 '+Math.round(descent)+' m'
  ctx.clearRect(0,0,w,h)
  ctx.beginPath()
  for(let j=1;j<4;j++){ctx.moveTo(w*j/4,0);ctx.lineTo(w*j/4,h)}
  ctx.strokeStyle='#ffffff52';ctx.lineWidth=2;ctx.stroke()
  const Y=t=>h-14-(h-28)*(heights[Math.round(t*(heights.length-1))]-low)/Math.max(1,high-low)
  ctx.beginPath()
  for(let j=0;j<=440;j++)ctx.lineTo(9+(w-18)*j/440,Y(j/440))
  ctx.strokeStyle='#ffd04b';ctx.lineWidth=4;ctx.lineJoin='round';ctx.stroke()
  ctx.lineTo(w-9,h);ctx.lineTo(9,h)
  const fill=ctx.createLinearGradient(0,0,0,h)
  fill.addColorStop(0,'#ffbd207d');fill.addColorStop(1,'#ffbd2006')
  ctx.fillStyle=fill;ctx.fill()
  for(const j of [0,1]){
    ctx.beginPath();ctx.arc(j?w-9:9,Y(j),8,0,7)
    ctx.fillStyle=j?'#ffd04b':'#fff';ctx.fill()
  }
  return {heights,high}
}
export const weatherOf=o=>({season:o.season,hour:o.hour,weather:o.weather})
export function selector(options,apply,render){
  let index=0,reverse=false,drag,drafts,legs
  const levels=[2,2,3,1,2,3,2,3,3,3,2,1,2,2,3,3,3,3,2,2,1]
  const map=atlas(cards,origins,levels,render,(i,level)=>{
    map.hide()
    $('#courseDetail').hidden=false
    $('#difficulty').value=level
    show(i)
    $('#backdrop article').scrollTop=0
  })
  $('#mapLevel').innerHTML=$('#difficulty').innerHTML
  function explore(initial=false){
    $('#courseDetail').hidden=true
    map.open(index,$('#difficulty').value,initial)
  }
  $('#backMap').onclick=()=>explore()
  const visible=i=>!+$('#difficulty').value||levels[i]===+$('#difficulty').value
  const selection=()=>stages[groups[index][legs[index]||0]+Number(reverse)]
  const move=dir=>{
    let i=index
    do{i=(i+dir+cards.length)%cards.length}while(!visible(i))
    show(i)
  }
  $('#difficulty').onchange=()=>visible(index)?show(index):show(levels.findIndex((_,i)=>visible(i)))
  $('#leg').onchange=()=>{legs[index]=+$('#leg').value;show(index)}
  const list=$('#routes'),hero=$('.stagePhoto')
  const set=(key,value)=>$(key).textContent=value
  const selected=(el,yes)=>{
    el.classList.toggle('selected',yes)
    el.setAttribute('aria-pressed',String(yes))
  }
  function show(i){
    index=(i+cards.length)%cards.length
    const stage=selection(),course=stage.course
    const [name,region,title,desc]=cards[index]
    const leg=$('#leg')
    leg.replaceChildren(...groups[index].map((id,j)=>new Option(j?'第 '+j+' 段 · '+km(stages[id])+' km':'全程 · '+km(stages[id])+' km',j)))
    leg.disabled=groups[index].length===1
    leg.value=stage.leg
    set('#gradeLabel',['','入门','进阶','挑战'][levels[index]])
    selected($('#inward'),reverse);selected($('#outward'),!reverse)
    const [start,end]=[course.points[stage.from/2],course.points[stage.to/2]]
    const rise=Math.round(end.y-start.y)
    set('#stageIndex',String(levels.slice(0,index+1).filter((_,i)=>visible(i)).length).padStart(2,'0')+' / '+levels.filter((_,i)=>visible(i)).length)
    set('#roadRef',course.ref);set('#regionName',region)
    set('#stageTitle',title??course.title)
    set('#stagePath',stage.route)
    const {heights,high}=drawProfile(stage)
    if(stage.leg||reverse){
      let grade=0
      for(let i=25;i<heights.length;i++){
        const g=(heights[i]-heights[i-25])*2
        if(Math.abs(g)>Math.abs(grade))grade=g
      }
      set('#description',(stage.leg?'第 '+stage.leg+' 段 · '+(reverse?'反向':'正向'):stage.name)+
        '，最高海拔 '+Math.round(high)+' m。最陡的 50 m 为'+(grade<0?'下坡':'上坡')+'，平均坡度约 '+Math.abs(grade).toFixed(1)+'%。')
    }else set('#description',desc??course.note)
    set('#stageKm',km(stage))
    set('#stageRise',(rise<0?'净下降 ':'净爬升 ')+Math.abs(rise)+' m')
    const img=$('#cover')
    if(img.getAttribute('src')!==covers[index]){
      img.src=covers[index];img.alt=name+'实机画面'
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)img.animate([{opacity:.45,transform:'scale(1.035)'},{opacity:1,transform:'scale(1)'}],{duration:240})
    }
    locate(stage)
    const trace=$('#trace')
    overview(trace,stage)
    drafts[index]??=weatherOf(options.byStage[index]??options)
    for(const [key,id] of settings)$(id).value=drafts[index][key]
    for(const [j,b] of [...list.children].entries()){
      b.hidden=!visible(j)
      selected(b,j===index)
    }
    centerThumbnail()
  }
  function centerThumbnail(){
    const item=list.children[index]
    if(item&&list.clientWidth)list.scrollLeft=item.offsetLeft-(list.clientWidth-item.offsetWidth)/2
  }
  new ResizeObserver(centerThumbnail).observe(list)
  for(const [j,[name]] of cards.entries()){
    const b=document.createElement('button')
    b.style.backgroundImage='linear-gradient(0deg,#08121cdc,transparent),url('+covers[j]+')'
    b.textContent=name
    b.onclick=()=>show(j)
    list.appendChild(b)
  }
  for(const [key,id,values] of settings){
    values.forEach((v,i)=>$(id).add(new Option(v,i)))
    $(id).onchange=()=>drafts[index][key]=Number($(id).value)
  }
  $('#stagePrev').onclick=()=>move(-1)
  $('#stageNext').onclick=()=>move(1)
  $('#outward').onclick=()=>{reverse=false;show(index)}
  $('#inward').onclick=()=>{reverse=true;show(index)}
  for(const id of ['#saveStage','#confirmStage'])$(id).onclick=()=>{
    Object.assign(options.byStage,drafts)
    apply(selection(),id==='#confirmStage')
  }
  hero.onpointerdown=e=>{
    if(e.target.closest('button')||!e.isPrimary)return
    drag=[e.clientX,e.clientY];hero.setPointerCapture(e.pointerId)
  }
  hero.onpointerup=e=>{
    if(!drag)return
    const dx=e.clientX-drag[0],dy=e.clientY-drag[1];drag=null
    if(Math.abs(dx)>32&&Math.abs(dx)>Math.abs(dy))move(-Math.sign(dx))
  }
  hero.onpointercancel=()=>drag=null
  return {
    begin(stage){drafts={};legs={[stage.group]:stage.leg};reverse=stage.dir<0;$('#difficulty').value=0;index=stage.group;explore(true)},
    back(){
      if(!$('#atlas').hidden)return map.back()
      explore()
      return true
    },
    end(){map.dispose()},
    key(code){
      if(!$('#atlas').hidden){
        if(code==='Enter')$('#directory').click()
        else if(code==='Equal')$('#zoomIn').click()
        else if(code==='Minus')$('#zoomOut').click()
        else return false
        return true
      }
      if(code==='ArrowLeft'||code==='ArrowRight'){move(code==='ArrowLeft'?-1:1);return true}
      if(code==='Enter'){ $('#confirmStage').click();return true }
      return false
    }
  }
}
