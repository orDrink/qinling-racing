import {parkingArea} from './turnouts.js'
import {previewLine} from './alignment.js'
import {widthAt,points,fork,climbing,huangsha,onHuangsha,clamp,wrap,n,current} from './track.js'
import {guideHint} from './guide.js'
export const $=s=>document.querySelector(s)
const icons={
 left:'<path stroke-width="3.2" d="m14 5-7 7 7 7"/><path opacity=".55" d="m20 5-7 7 7 7"/>',
 right:'<path stroke-width="3.2" d="m10 5 7 7-7 7"/><path opacity=".55" d="m4 5 7 7-7 7"/>',
 play:'<path fill="currentColor" d="m6 4 13 8-13 8z"/>',
 restart:'<path d="M4 10a8.2 8.2 0 1 1 .8 6M4 4v6h6"/>',
 exit:'<path d="M14 5V3H4v18h10v-2m-4-7h11m-5-5 5 5-5 5"/>',
 hand:'<path d="M6 13 4 6l4-3 9 3 2 7-3 2zm2-8 7 2m-6 8c-8 1 2 4-6 6m12-4c-8 1 1 3-5 5"/>',
 down:'<circle cx="12" cy="12" r="7.2"/><path d="M12 8v5m0 3v.1M4 5a11 11 0 0 0 0 14M20 5a11 11 0 0 1 0 14"/>',
 up:'<path stroke-width="2.6" d="m5 11 7-6 7 6M5 19l7-6 7 6"/>',
 view:'<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>',
 friends:'<circle cx="9" cy="7" r="3.5"/><path d="M2 20v-2a6 5 0 0114 0v2M16 4a3.4 3.4 0 010 6.5m2 3a5 5 0 014 5v1"/>',
 car:'<path d="M3 11l3-6h12l3 6v8h-3v-2H6v2H3v-8zM3 11h18M6 14h2m8 0h2"/>',
 leaf:'<path d="M5 18C-2 6 15 7 20 3c2 10-1 20-12 16m-5 2 12-10"/>',
 swap:'<path d="M3 7h17l-4-4m5 14H4l4 4"/>',
 gear:'<circle cx="12" cy="12" r="3.25"/><path d="M9.4 3.5 10.1 2h3.8l.7 1.5 2.1 1.2 1.7-.14 2.1 3.45-1 1.6v4.6l1 1.6-2.1 3.5-1.7-.15-2.1 1.2-.7 1.64h-3.8l-.7-1.64-2.1-1.2-1.7.15-2.1-3.5 1-1.6V9.6l-1-1.6 2.1-3.45 1.7.15z"/>',
 full:'<path d="M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6"/>',
 restore:'<path d="M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6"/>',
 flag:'<path d="M4 22V3h16v12H4"/><path stroke="none" fill="currentColor" d="M4 3h4v4H4zm8 0h4v4h-4zM8 7h4v4H8zm8 0h4v4h-4zM4 11h4v4H4zm8 0h4v4h-4z"/>',
 speaker:'<path d="M3 9h4l5-5v16l-5-5H3zm13-1a6 6 0 010 8m3-11a10 10 0 010 14"/>',
 mute:'<path d="M3 9h4l5-5v16l-5-5H3zm13 0 6 6m0-6-6 6"/>',
 timer:'<circle cx="12" cy="14" r="8"/><path d="M12 6V2M9 2h6m3 6 2-2m-8 8 3-4"/>',
 peak:'<path d="M1 20 10 4l5 9 3-5 5 12H1m6-10 3 2 2-3m3 4 2 3"/>',
 road:'<path d="m3 21 4-18m14 18L17 3M12 3v3m0 4v3m0 4v4"/>',
 go:'<path fill="currentColor" d="M6 4v16l14-8z"/>',
 route:'<circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M9 6h9a3 3 0 010 6H6a3 3 0 000 6h9"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.5"/>',
 pause:'<path stroke-width="4" d="M8 5v14m8-14v14"/>',
 close:'<path d="m5 5 14 14M5 19 19 5"/>'
}
export function icon(name){
  return '<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85" fill="none" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>'
}
export const km=stage=>(stage.len/1000).toFixed(2)
export function format(t){
  if(t==null)return '--:--.---'
  const ms=Math.floor(t*1000)
  return String(Math.floor(ms/60000)).padStart(2,'0')+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')
}
export function initUI(){
  for(const o of document.querySelectorAll('[data-i]'))o.innerHTML=icon(o.dataset.i)
  const polar=(a,r)=>[115+Math.cos(a)*r,115+Math.sin(a)*r]
  const path=[]
  for(let i=0;i<=80;i++){
    const a=Math.PI*(.75+i*1.5/80)
    path.push(polar(a,101).join(','))
    const m=polar(a,95),b=polar(a,i%10===0?84:91),t=polar(a,73)
    $('#ticks').innerHTML+='<path d="M'+m+' L'+b+'" stroke="'+(i>=68?'#ff5c32':'#ffffffcd')+'" stroke-width="'+(i%10===0?2.8:1.25)+'"/>'+(i%10?'':'<text x="'+t[0]+'" y="'+(t[1]+4)+'">'+i/10+'</text>')
  }
  for(const id of ['#revBack','#rev'])$(id).setAttribute('d','M'+path.join(' L'))
}
export function refreshUI(stage){
  const begin=Math.min(stage.from,stage.to),end=Math.max(stage.from,stage.to)
  const district={jin:'商南',ji:'商柞',mang:'商州',dan:'丹凤',niu:'柞水',mu:'镇安',man:'山阳',tian:'山阳',luo:'华阴',wen:'洛南',arrow:'洛南'}[current.key]??'商州'
  $('h1 em').textContent=district
  $('#region').textContent=current.key==='luo'?'陕西 · 渭南':current.key==='wen'?'渭南 · 商洛':'陕西 · 商洛'
  $('#modeName').textContent=stage.leg?'第 '+stage.leg+' 段':stage.name
  const title=current.circuit?'黄沙岭':current.name
  for(const s of document.querySelectorAll('.brush'))s.toggleAttribute('hidden',s.getAttribute('aria-label')!==title)
  $('.place strong').textContent=current.ref
  $('#screen').setAttribute('aria-label',current.name+'赛道')
  let narrow=Infinity,wide=0
  for(let m=begin;m<=end;m+=2){
    const w=widthAt(m)*2
    narrow=Math.min(narrow,w);wide=Math.max(wide,w)
  }
  $('#width').textContent=narrow.toFixed(2)+(wide-narrow>.01?'–'+wide.toFixed(2):'')
  $('#courseNote').textContent=current.note??{
   lake:'黄沙桥经黄沙岭旧路越岭，在下湾村与仙娥湖沿湖路交会处冲线。',
   hsloop:'从草庙沟出发，经黄沙岭旧路与黄沙岭隧道回到起点。注意两处急转和隧道出入口的光线变化。',
   xiane:'从二龙山水库坝底折返上坡，沿仙娥湖东岸穿过村落，绕过库湾，到黄沙岭旧路口。中段依据影像和地形估绘，路名与等级待核实。库区曾有水源地限行措施。',
   qin:'沿老 312 国道（现 S101）从小商塬往秦岭头，越过黑龙口和连续回头弯，越往高处松林越密。',
   ring:'商州北环路西起丹江西岸，经一号大桥、金凤山一带和西施坡隧道。双向四车道，计时赛使用其中一侧。',
   song:(begin>24?'岔口线从黄沙岭石碑前的分岔附近起计。':'组合线从黄沙桥起计，沿黄沙岭主路爬升。')+'上山方向在岭顶前的岔路左转，进入无标线水泥路，经过光伏场和松林到达松朵峰电视塔。岔口、林下和峰顶线位依据影像与地形估绘。',
   ma:'从麻街岭隧道南口附近转上老 312 国道，越过山脊后沿旧路下行至麻街镇。注意下坡连续回头弯。',
   arrow:'沿原 S307、今 G344 从洛南高耀镇向东，沿山谷爬升，经箭杆岭铁锁关至陕豫交界东坡。'
  }[current.key]
  const c=$('#profile').getContext('2d')
  c.fillStyle='#0c161f';c.fillRect(0,0,900,310)
  c.font='25px Microsoft YaHei';c.fillStyle='#ffca28';c.textAlign='center'
  const profile=points.slice(begin/2,end/2+1).map(p=>p.y)
  if(stage.dir<0)profile.reverse()
  const lo=Math.min(...profile),hi=Math.max(...profile),x=clamp(profile.indexOf(hi)/(profile.length-1)*820+40,150,750)
  c.fillText('最高  '+Math.round(hi+800)+' m',x,41)
  c.beginPath()
  profile.forEach((y,i)=>c.lineTo(40+i/(profile.length-1)*820,245-(y-lo)*175/(hi-lo)))
  c.strokeStyle='#ffca28';c.lineWidth=5;c.stroke()
  c.lineTo(860,257);c.lineTo(40,257);c.fillStyle='#ffca2825';c.fill()
  c.fillStyle='#f1f2f4';c.textAlign='left';c.fillText(stage.route.split(' → ')[0],38,292);c.textAlign='right';c.fillText(stage.route.split(' → ').at(-1),862,292)
  computeBends()
}
export function overview(canvas,stage){
  let ctx=canvas.getContext('2d')
  ctx.resetTransform();ctx.clearRect(0,0,canvas.width,canvas.height)
  ctx.scale(canvas.width/220,canvas.height/156)
  const points=previewLine(stage)
  const angle=stage.course.circuit?1.13:-Math.atan2(points.at(-1).z-points[0].z,points.at(-1).x-points[0].x)
  const coords=points.map(p=>[p.x*Math.cos(angle)-p.z*Math.sin(angle),p.x*Math.sin(angle)+p.z*Math.cos(angle)])
  const xs=coords.map(p=>p[0]),ys=coords.map(p=>p[1])
  const minX=Math.min(...xs),minY=Math.min(...ys),w=Math.max(...xs)-minX,h=Math.max(...ys)-minY
  const scale=Math.min(174/w,113/h)
  ctx.translate(110-(minX+w/2)*scale,78-(minY+h/2)*scale)
  ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=5.2
  ctx.beginPath()
  for(const [x,y] of coords)ctx.lineTo(x*scale,y*scale)
  ctx.strokeStyle='#ffca28';ctx.stroke()
  if(stage.course.circuit){
    const [lo,hi]=stage.course.tunnel[0]
    ctx.beginPath()
    for(let i=lo;i<=hi;i+=10){
      const p=stage.course.points[i/2]
      ctx.lineTo(scale*(p.x*Math.cos(angle)-p.z*Math.sin(angle)),scale*(p.x*Math.sin(angle)+p.z*Math.cos(angle)))
    }
    ctx.strokeStyle='#60d8e9';ctx.stroke()
  }
  const p=stage.dir>0?coords[0]:coords.at(-1)
  ctx.beginPath();ctx.arc(p[0]*scale,p[1]*scale,8,0,7);ctx.fillStyle='#fff';ctx.fill()
  const endPoint=stage.dir>0?coords.at(-1):coords[0]
  finishMarker(ctx,endPoint[0]*scale,endPoint[1]*scale,5)
}
function finishMarker(ctx,x,y,r){
  ctx.fillStyle='#071320';ctx.fillRect(x-2*r-2,y-2*r-2,4*r+4,4*r+4)
  ctx.fillStyle='#fff'
  for(let j=0;j<4;j++)for(let i=j%2;i<4;i+=2)ctx.fillRect(x+(i-2)*r,y+(j-2)*r,r,r)
}
function minimap(a,next){
  let c=$('#map').getContext('2d')
  c.clearRect(0,0,490,440);c.save();c.translate(245,272)
  c.rotate(-a.yaw)
  const i=Math.round(a.m/2),d=a.stage.dir
  const begin=(a.stage.from/2-i)*d,finish=(a.stage.to/2-i)*d
  const scale=1.6-.54*clamp(a.speed/39,0,1)
  const section=(start,end,w,color)=>{
    c.beginPath()
    for(let j=Math.max(begin,start);j<=Math.min(finish,end);j++){
      const p=points[i+d*j]
      if(p)c.lineTo((p.x-a.x)*scale,(p.z-a.z)*scale)
    }
    c.lineJoin='round';c.lineCap='round';c.lineWidth=w;c.strokeStyle=color;c.stroke()
  }
  if(onHuangsha()&&Math.abs(a.m-fork)<390){
    const other=current===climbing?huangsha:climbing
    c.beginPath()
    for(let j=fork/2;j<=fork/2+160;j++){
      const p=other.points[j]
      c.lineTo((p.x-a.x)*scale,(p.z-a.z)*scale)
    }
    c.lineCap='round';c.lineJoin='round'
    c.strokeStyle='#0612219c';c.lineWidth=16;c.stroke()
    c.strokeStyle='#acbbc7';c.lineWidth=7;c.stroke()
  }
  section(-109,235,23,'#0c141b96')
  section(-105,0,11,'#b5c1ccaa')
  section(0,235,11,'#fff')
  if(next){
    const k=(next.m/2-i)*d
    section(Math.max(0,k-7),k+7,14,Math.abs(next.angle)>.9?'#ff854e':'#ffcd38')
  }
  if(finish<235){
    const p=points[a.stage.to/2]
    c.save();c.translate((p.x-a.x)*scale,(p.z-a.z)*scale);c.rotate(a.yaw)
    finishMarker(c,0,0,9);c.restore()
  }
  for(const rival of a.bots||[]){
    if(rival.done||Math.abs(rival.m-a.m)>380)continue
    c.beginPath();c.arc((rival.x-a.x)*scale,(rival.z-a.z)*scale,8,0,2*Math.PI)
    c.fillStyle='#'+rival.paint.toString(16).padStart(6,'0');c.fill()
    c.lineWidth=3;c.strokeStyle='#061523';c.stroke()
  }
  c.restore();c.save();c.translate(245,272)
  c.beginPath();c.moveTo(0,-27);c.lineTo(20,22);c.lineTo(0,12);c.lineTo(-20,22);c.closePath()
  c.lineWidth=5;c.strokeStyle='#161d23';c.stroke();c.fillStyle='#ffcc22';c.fill();c.restore()
}
export function sectorResults(times,record){
  const previous=record?.splits?.length===3?[...record.splits,record.time]:null
  $('#sectors').replaceChildren(...times.map((time,i)=>{
    const dt=time-(times[i-1]??0)
    const box=document.createElement('div')
    const title=document.createElement('span'),value=document.createElement('b'),delta=document.createElement('small')
    title.textContent='区间 '+(i+1)
    value.textContent=format(dt)
    if(previous){
      const diff=dt-(previous[i]-(previous[i-1]??0))
      delta.textContent=(diff>0?'+':'−')+Math.abs(diff).toFixed(3)+' s'
      delta.className=diff>0?'red':'green'
    }
    box.append(title,value,delta)
    return box
  }))
  $('#sectors').classList.toggle('compared',!!previous)
}
const bends=[]
function computeBends(){
bends.length=0
for(let i=9;i<n-9;i++){
  let angle=wrap(points[i+8].yaw-points[i-8].yaw)
  if(Math.abs(angle)>.42){
    let last=bends.at(-1)
    if(last&&last.end>=i-4&&angle*last.angle>0){
      if(Math.abs(last.angle)<Math.abs(angle)){last.angle=angle;last.m=i*2}
      last.end=i
    }else bends.push({angle,m:i*2,end:i})
  }
}
}
const hudElements=new Map()
function label(selector,value){
  let el=hudElements.get(selector)
  if(!el){el=$(selector);hudElements.set(selector,el)}
  if(el.textContent!==String(value))el.textContent=value
}
let lastMapCar,lastMapTime=-1,lastMapStation
export function hud(a,time){
  const progress=clamp(a.progress/a.stage.len,0,1)
  label('#elapsed',format(time))
  $('#progress i').style.transform='scaleX('+progress+')'
  const sector=Math.min(4,Math.floor(progress*4)+1)
  const toGate=Math.ceil(a.stage.len*(sector/4-progress))
  label('#sector','区间 '+sector+' / 4　距'+(sector===4?'终点':'计时点')+' '+(toGate>=1000?(toGate/1000).toFixed(2)+' km':toGate+' m'))
  const gap=$('#delta')
  gap.hidden=!a.reference||time<.5||a.progress<=0
  if(!gap.hidden){
    const diff=time-a.reference(a.progress)
    gap.className=diff<=0?'green':'red'
    label('#delta',(diff<=0?'领先 ':'落后 ')+Math.abs(diff).toFixed(2)+' s')
  }
  label('#distance',(progress*a.stage.len/1000).toFixed(2)+' / '+km(a.stage)+' KM')
  label('#speed',Math.round(3.6*a.speed))
  label('#gear',a.gear<0?'R':a.model.ev?'D':a.gear)
  $('#drift').toggleAttribute('hidden',a.slide<.42)
  $('#rev').style.strokeDasharray=(a.rpm/80)+' 100'
  $('#rev').style.stroke=a.rpm>6600?'#ff5532':'#ffcb28'
  label('#height',Math.round(800+a.road.y))
  const slope=Math.round(a.stage.dir*a.road.grade*100)
  label('#grade',(slope>=0?'+':'')+slope+'%')
  const d=a.stage.dir
  let next=null,dist=Math.min(205,a.stage.len-a.progress)
  for(let bend of bends){
    let ahead=(bend.m-a.m)*d
    if(ahead>2&&ahead<dist){dist=ahead;next=bend}
  }
  const lot=parkingArea(a)
  const wrong=!lot&&Math.cos(a.yaw-a.road.yaw)*d<-.25
  const advice=$('#advice')
  advice.hidden=!!lot||!a.settings.guide||wrong||a.gear<0
  if(!advice.hidden){
    const hint=guideHint(a)
    advice.className=['blue','green','red'][hint.action]
    label('#advice span',['加速','保持','减速'][hint.action])
    label('#advice b',Math.round(hint.speed*3.6))
  }
  const approach=(fork-a.m)*d,turn=onHuangsha()&&approach>0&&approach<100
  $('#cue').hidden=!next&&!wrong&&!turn&&!lot
  if(lot){
    label('#arrow','P')
    label('#turn',a.gear<0?'倒车中':a.speed<.15?'已停稳 · 计时中':lot.kind==='fuel'?'加油站 · 慢行':lot.kind==='service'?'服务区 · 慢行':'停车区 · 慢行')
  }else if(wrong){$('#arrow').textContent='↶';$('#turn').textContent='方向相反'}
  else if(turn){
    const hill=current===climbing
    $('#arrow').textContent=d<0?(hill?'↷':'↰'):(hill?'↶':'↱')
    $('#turn').textContent=(d<0?(a.stage.to===24?'黄沙桥':'黄沙岭岔口'):hill?'戴云山':'二龙山水库')+'  '+Math.ceil(approach)+' m'
  }
  else if(next){
    const sharp=Math.abs(next.angle)>1.84,positive=next.angle*d>0
    $('#arrow').textContent=sharp?(positive?'↷':'↶'):(positive?'↱':'↰')
    $('#turn').textContent=(positive?'右':'左')+(sharp?'发卡弯':Math.abs(next.angle)>.9?'急弯':'弯')+'  '+Math.round(dist)+' m'
  }
  // The canvas upload is independent of the clock and driving controls.
  if(lastMapCar!==a||time-lastMapTime>=1/30||time<lastMapTime||Math.abs(a.m-lastMapStation)>3){
    minimap(a,next)
    lastMapCar=a;lastMapTime=time;lastMapStation=a.m
  }
}
