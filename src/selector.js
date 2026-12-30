import {previewLine} from './alignment.js'
import {atlas} from './atlas.js'
import {stages,groups} from './track.js'
import {seasons,models} from './models.js'
import {skies,times} from './weather.js'
import {$,overview,km} from './ui.js'
import {stageCover} from './covers.js'
import {showroom} from './showroom.js'
import {maxOpponents,difficulties} from './field.js'

// One location per timed pair. Regional coordinates follow the road's own
// projection. Draw course geometry separately so short runs stay legible.
const cards=[
 ['黄沙岭','商州区 · 城北','黄沙岭 · 全程','从黄沙桥越过垭口，沿北坡下到仙娥湖沿湖路口。选择环线可经黄沙岭隧道返回草庙沟。'],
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
 ['竹林关','丹凤县至商南县'],
 ['商鞅大道','商州区 · 丹江南岸'],
 ['塔儿坪','柞水县 · 碎石与公路'],
 ['将军庙村','秦岭北麓 · 土路与村道'],
 ['丹宁高速','丹凤县 · 竹林关以西']
]
const origins={shang:[109.9261774,33.8713356],taer:[109.0921124,33.741929],jiang:[109.1394118,34.1612618],danning:[110.3578304,33.4591429],
  jin:[110.554482,33.367925],ji:[109.547557,33.787781],mang:[110.134903,33.838976],dan:[110.50694,33.46297],
  lake:[109.94,33.91],song:[109.94,33.91],qin:[109.686,34.044],ring:[109.938,33.876],xiane:[109.926,33.913],ma:[109.852,33.929],arrow:[110.578,33.94],
  niu:[108.848018,33.777706],mu:[108.670951,33.448057],man:[110.011868,33.26283],tian:[110.071591,33.317406],nan:[109.829812,33.809077],luo:[109.961472,34.485233],wen:[109.995461,34.392634],xiong:[109.786922,33.910166]}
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
export const trafficLevels=['关闭','稀疏','标准','密集']
export function selector(options,apply,render,desktop){
  let first
  const rivals=$('#opponents'),skill=$('#skill'),traffic=$('#traffic')
  for(let i=0;i<=maxOpponents;i++)rivals.add(new Option(i?i+' 辆':'关闭',i))
  difficulties.forEach((s,i)=>skill.add(new Option(s,i)))
  trafficLevels.forEach((s,i)=>traffic.add(new Option(s,i)))
  rivals.onchange=()=>{skill.disabled=!Number(rivals.value)}
  const fieldLabel=()=>roomMode?'':(+rivals.value?'　·　AI '+rivals.value+' 辆 · '+difficulties[skill.value]:'')+
    (+traffic.value?'　·　车流 '+trafficLevels[traffic.value]:'')
  let index,reverse,draft,drafts,leg,level,roomMode
  const garage=showroom(options,render)
  const levels=[2,2,3,1,2,3,2,3,3,3,2,1,2,2,3,3,3,3,2,2,1,1,2,3,1]
  // The original north-slope pair keeps its record, ghost and LAN IDs.
  const sections=groups.map((g,i)=>i===0?[...g,groups[1][0],stages.find(s=>s.course.circuit).id]:g)
  const selection=()=>stages[sections[index][leg]+Number(reverse)]
  const caption=s=>s.course.circuit?'翻山＋隧道环线':s.group===1?'北坡':s.leg?'第 '+s.leg+' 段':'全程'
  const map=atlas(cards,origins,levels,render,(i,filter)=>{
    level=filter
    if(index!==i){leg=0;reverse=false}
    index=i
    draft=drafts[i]??=weatherOf(options.byStage[selection().group]??options)
    map.hide()
    settingsStep()
  })
  const set=(key,value)=>$(key).textContent=value
  const selected=(el,yes)=>{
    el.classList.toggle('selected',yes)
    el.setAttribute('aria-pressed',String(yes))
  }
  function step(cars){
    $('#courseDetail').hidden=cars
    $('#cars').hidden=!cars
    $('#backdrop article').scrollTop=0
    $('#close').ariaLabel='返回上一步'
    document.activeElement?.blur()
  }
  function explore(initial=false){
    $('#courseDetail').hidden=$('#cars').hidden=true
    $('#close').ariaLabel='关闭地图'
    map.open(index,level,initial)
  }
  function settingsStep(){
    garage.hide()
    step(false)
    show()
  }
  $('#backMap').onclick=()=>explore()
  function backSeat(){
    if(!first)return settingsStep()
    garage.begin(first);first=null;$('#confirmStage').click()
  }
  $('#backSetup').onclick=backSeat
  $('#leg').onchange=()=>{leg=+$('#leg').value;show()}
  function show(){
    const stage=selection(),course=stage.course
    const [name,region,title,desc]=cards[stage.group]
    const picker=$('#leg')
    picker.replaceChildren(...sections[index].map((id,j)=>new Option(caption(stages[id])+' · '+km(stages[id])+' km',j)))
    picker.disabled=sections[index].length===1
    picker.value=leg
    set('#gradeLabel',['','入门','进阶','挑战'][levels[index]])
    selected($('#inward'),reverse);selected($('#outward'),!reverse)
    const [start,end]=[course.points[stage.from/2],course.points[stage.to/2]]
    const rise=Math.round(end.y-start.y)
    set('#roadRef',course.ref);set('#regionName',region)
    set('#stageTitle',course.circuit?'黄沙岭 · 翻山穿隧环线':stage.leg&&index===0?name+' · '+caption(stage):title??course.title)
    set('#stagePath',stage.route)
    const {heights,high}=drawProfile(stage)
    if(course.circuit){
      const km=((course.tunnel[0][1]-course.tunnel[0][0])/1000).toFixed(2)
      set('#description','草庙沟一圈，'+(reverse?'先穿过 '+km+' 公里隧道，再由北坡翻过垭口。':'先翻越垭口，经下湾村转入 '+km+' 公里隧道返回。'))
    }else if(stage.leg||reverse){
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
    const photo=stageCover(stage)
    if(img.getAttribute('src')!==photo){
      img.src=photo;img.alt=name+'实机画面'
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)img.animate([{opacity:.45,transform:'scale(1.035)'},{opacity:1,transform:'scale(1)'}],{duration:240})
    }
    const trace=$('#trace')
    overview(trace,stage)
    for(const [key,id] of settings)
      $(id).querySelectorAll('button').forEach((b,j)=>selected(b,draft[key]===j))
  }
  for(const [key,id,values] of settings)values.forEach((name,j)=>{
    const b=document.createElement('button')
    b.textContent=name
    b.onclick=()=>{
      draft[key]=j
      $(id).querySelectorAll('button').forEach((btn,k)=>selected(btn,j===k))
    }
    $(id).append(b)
  })
  $('#outward').onclick=()=>{reverse=false;show()}
  $('#inward').onclick=()=>{reverse=true;show()}
  $('#confirmStage').onclick=()=>{
    const s=selection()
    step(true)
    set('#recap strong',cards[index][0]+' · '+caption(s)+' · '+(reverse?'反向':'正向')+'　'+km(s)+' km')
    set('#recap small',[skies[draft.weather],times[draft.hour],seasons[draft.season]].join('　·　')+fieldLabel())
    $('#saveStage').hidden=!!fieldLabel()
    $('#saveStage').textContent=roomMode?'返回房间':'好友房间'
    $('#saveStage').classList.toggle('primary',roomMode)
    $('#start').hidden=roomMode
    $('#duel').hidden=roomMode||!desktop
    $('#start span').textContent='开始比赛'
    $('#cars .stepBar b').textContent='03　选车'
    $('#backSetup').textContent='‹　比赛设置'
    garage.show(draft.season)
  }
  $('#duel').onclick=()=>{
    first=garage.choice()
    garage.begin(options.second||{model:first.model===1?0:1,paints:{}})
    garage.show(draft.season)
    $('#duel').hidden=$('#saveStage').hidden=true
    $('#start span').textContent='双人发车'
    $('#cars .stepBar b').textContent='03　2P 选车'
    $('#backSetup').textContent='‹　1P 选车'
    set('#recap strong','1P  '+models[first.model].name+'　·　请选择 2P 车辆')
    set('#recap small','1P  WASD / 空格　　2P  方向键 / 右 Shift'+(fieldLabel()||'　　支持双手柄'))
  }
  function commit(race){
    options.byStage[index]={...draft}
    if(!index)options.byStage[1]={...draft}
    if(race){options.opponents=+rivals.value;options.skill=+skill.value;options.traffic=+traffic.value}
    if(first)Object.assign(options,first,{second:garage.choice()})
    else garage.commit()
    apply(selection(),race,!!first)
  }
  $('#start').onclick=()=>commit(true)
  $('#saveStage').onclick=()=>commit(false)
  return {
    begin(stage,room=false){
      index=stage.group===1?0:stage.group
      leg=sections[index].indexOf(stage.id-(stage.dir<0?1:0));reverse=stage.dir<0;level=0;roomMode=room;drafts={}
      $('#fieldSetup').hidden=roomMode
      rivals.value=options.opponents;skill.value=options.skill;rivals.onchange()
      traffic.value=options.traffic??0
      first=null;garage.begin()
      explore(true)
    },
    back(){
      if(!$('#atlas').hidden)return map.back()
      if(!$('#cars').hidden)backSeat()
      else explore()
      return true
    },
    end(){map.dispose();garage.hide();$('#close').ariaLabel='关闭'},
    key(code){
      if(!$('#atlas').hidden){
        if(code==='Enter')$('#directory').click()
        else if(code==='Equal')$('#zoomIn').click()
        else if(code==='Minus')$('#zoomOut').click()
        else return false
        return true
      }
      if(!$('#cars').hidden&&['ArrowLeft','ArrowRight'].includes(code)){
        garage.next(code==='ArrowLeft'?-1:1)
        return true
      }
      if(code!=='Enter')return false
      $(!$('#cars').hidden?(roomMode?'#saveStage':'#start'):'#confirmStage').click()
      return true
    }
  }
}
