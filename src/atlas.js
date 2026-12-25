import {previewLine} from './alignment.js'
import covers from './data/covers.json'
import {makeRelief} from './relief.js'
import {groups,stages} from './track.js'
import {$,km} from './ui.js'

const limit=(x,a,b)=>Math.min(b,Math.max(a,x))
// Preferred leader directions for the closely spaced Shangzhou routes.
const bearings=[[1,-2.7],[1,-1.4],[-1,-1],[1,1],[-1,-2.7],[-1,1],[-1,-1.4],
  [1,-1],[1,2.4],[-1,-1],[-1,1],[-1,1],[1,-1],[-1,1],[-1,0],[1,.2],
  [-1,-1],[1,1],[1,1],[1,1],[1,-1]]
const city=[0,1,3,4,5,6,8]
const seats=[['镇安',109.148,33.425],['柞水',109.106,33.681],['山阳',109.874,33.532],
  ['洛南',110.143,34.092],['丹凤',110.33,33.696],['商南',110.88,33.528],['商州',109.936,33.865]]

export function atlas(cards,origins,levels,render,select){
  const map=$('#atlas'),canvas=$('#mapInk'),ctx=canvas.getContext('2d'),pins=$('#mapPins')
  const menu=$('#courseList'),directory=$('#courseMenu'),buttons=[],links=[]
  let model,lines,towns,active,hover=-1,zoom=1,pitch=.68,cx=0,cz=0,scale,w,h,frame,dirty,entries=[]
  let bearing=0,orbit=false
  const lift=()=>pitch?4.6:0
  const view=(x,y,z)=>{
    const u=x-cx,v=z-cz,s=Math.sin(bearing),c=Math.cos(bearing)
    return [w*.5+(u*c-v*s)*scale,h*.5+((u*s+v*c)*Math.cos(pitch)-y*lift()*Math.sin(pitch))*scale]
  }
  const stage=i=>stages[groups[i][0]]
  const matches=i=>!+$('#mapLevel').value||+$('#mapLevel').value===levels[i]
  const visible=()=>cards.map((_,i)=>i).filter(matches)
  const compact=()=>w<700||h<490
  function survey(i){
    const {course,from,to}=stage(i),[lon,lat]=origins[course.key]
    const project=p=>model.survey(lon+p.x/(course.key==='qin'?92336:92484),lat-p.z/110921)
    return {path:previewLine(stage(i)).map(project),center:project(course.points[Math.round((from+to)/4)])}
  }
  function request(terrain=false){
    dirty||=terrain
    if(!frame)frame=requestAnimationFrame(paint)
  }
  function highlight(i){
    if(hover===i)return
    hover=i;request()
  }
  function showList(subset){
    const indices=subset||visible()
    $('#listTitle').textContent=subset?'商州 · 相邻赛道':'赛道目录'
    for(const [i,b] of links.entries()){
      b.hidden=!indices.includes(i)
      b.classList.toggle('chosen',active===i)
    }
    directory.hidden=false
    menu.scrollTop=0
  }
  const closeList=()=>{directory.hidden=true;highlight(-1)}
  function pick(i){
    closeList()
    active=i
    select(i,+$('#mapLevel').value)
  }
  for(const [i,[name]] of cards.entries()){
    const button=document.createElement('button'),link=document.createElement('button')
    button.type=link.type='button'
    const num=String(i+1).padStart(2,'0')
    button.innerHTML='<span>'+num+'</span>'+name
    button.dataset.course=i
    button.onclick=()=>pick(i)
    link.innerHTML='<span>'+num+'</span>'+name+'<small>'+km(stage(i))+' km</small>'
    link.onclick=()=>pick(i)
    for(const el of [button,link]){
      el.onpointerenter=e=>{if(e.pointerType==='mouse')highlight(i)}
      el.onpointerleave=()=>highlight(-1)
      el.onfocus=()=>highlight(i)
      el.onblur=()=>highlight(-1)
    }
    buttons.push(button);pins.append(button)
    links.push(link);menu.append(link)
  }
  const cluster=document.createElement('button')
  cluster.id='cityGroup';pins.append(cluster)
  cluster.onclick=()=>showList(city.filter(matches))
  $('#directory').onclick=()=>directory.hidden?showList():closeList()
  $('#hideList').onclick=closeList
  $('#mapLevel').onchange=()=>{closeList();reset()}
  // Test a leader against a label's padded bounds in screen space.
  function crosses(ax,ay,bx,by,x,y,width,height){
    const vx=bx-ax,vy=by-ay,dx=(ax+bx)*.5-x,dy=(ay+by)*.5-y
    return Math.abs(dx)*2<width+Math.abs(vx)&&Math.abs(dy)*2<height+Math.abs(vy)&&
      Math.abs(dx*vy-dy*vx)*2<width*Math.abs(vy)+height*Math.abs(vx)
  }
  function layout(){
    const indices=visible(),combined=city.filter(matches)
    const collapse=combined.length>1&&(compact()&&zoom<2.15||w<500&&zoom<3.3)
    const margin=compact()?9:20,top=$('#mapHeader').getBoundingClientRect().bottom+5
    const portrait=matchMedia('(max-aspect-ratio:2/3) and (min-height:630px)').matches
    const bottom=(portrait&&zoom<=1?h*.755:h-$('#mapFooter').offsetHeight)-6
    const occupied=[],rows=[]
    const tools=$('#mapTools').getBoundingClientRect()
    const used=new Set()
    $('#mapCount').textContent=indices.length+' 条赛道'
    const preview=indices.includes(active)?active:indices[0]
    const card=$('#featuredRoute')
    card.hidden=zoom>1
    if(card.dataset.index!==String(preview)){
      card.dataset.index=preview
      const [name,region]=cards[preview]
      card.querySelector('img').src=covers[preview]
      card.querySelector('strong').textContent=name+'　'+km(stage(preview))+' km'
      card.querySelector('small').textContent=region
      card.onclick=()=>pick(preview)
    }
    if(collapse)cluster.innerHTML='<span>'+combined.length+'</span>商州赛道'
    const order=[...city,2,16,13,19,17,20,11,12,14,15,7,9,10,18]
    for(const i of order){
      if(!indices.includes(i))continue
      if(collapse&&city.includes(i)&&i!==combined[0])continue
      const group=collapse&&i===combined[0],b=group?cluster:buttons[i]
      let [x,y]=view(...lines[i].center)
      if(zoom>1)for(const p of lines[i].path){
        const [u,v]=view(...p)
        if((u-w/2)**2+(v-h/2)**2<(x-w/2)**2+(y-h/2)**2){x=u;y=v}
      }
      if(x<0||x>w||y<0||y>h)continue
      used.add(b);b.hidden=false
      rows.push({b,i,x,y,group})
    }
    for(const b of [...buttons,cluster])if(!used.has(b))b.hidden=true
    // Read the final font metrics together before writing any transforms.
    for(const r of rows){r.width=r.b.offsetWidth;r.height=r.b.offsetHeight}
    for(const r of rows){
      const {b,i,x,y,width,height}=r
      const [side,dy]=r.group?[1,-1.5]:bearings[i]
      let best
      for(const s of [side,-side])for(let j=0;j<12;j++)for(const k of [0,1,2]){
        const row=dy+(j%2?-1:1)*Math.ceil(j/2)
        const px=limit(x+s*(width/2+(compact()?11:19)+k*(width*.74)),margin+width/2,w-margin-width/2)
        const py=limit(y+row*(height+5),top+height/2,bottom-height/2)
        let score=Math.hypot(px-x,py-y)*.42+(s===side?0:35)+j*8+k*15
        if(px+width/2>tools.left-5&&py+height/2>tools.top-5&&py-height/2<tools.bottom+5)score+=10000
        for(const q of occupied){
          if(crosses(x,y,px,py,q.px,q.py,q.width+3,q.height+3))score+=210
          if(crosses(q.x,q.y,q.px,q.py,px,py,width+3,height+3))score+=210
          if(Math.abs(px-q.px)<(width+q.width)/2+5&&Math.abs(py-q.py)<(height+q.height)/2+4)score+=10000
        }
        for(const q of rows)if(Math.abs(px-q.x)<width/2+6&&Math.abs(py-q.y)<height/2+5)score+=300
        if(!best||score<best.score)best={px,py,score}
      }
      // A small viewport can run out of room. The full directory stays available.
      if(best.score>=10000){b.hidden=true;continue}
      Object.assign(r,best)
      b.style.transform='translate('+Math.round(best.px-width/2)+'px,'+Math.round(best.py-height/2)+'px)'
      occupied.push(r)
    }
    entries=occupied
  }
  function drawInk(){
    ctx.clearRect(0,0,w,h)
    const focus=hover<0?active:hover
    const stroke=(path,color,width)=>{
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(path)
    }
    const dot=(x,y,r,color)=>{
      ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
    }
    ctx.font='600 '+(compact()?11:13)+'px "Microsoft YaHei",sans-serif'
    ctx.textAlign='center';ctx.lineJoin=ctx.lineCap='round'
    for(const [name,coord] of towns){
      const [x,y]=view(...coord)
      if(entries.some(q=>Math.abs(x-q.px)<q.width/2+21&&Math.abs(y-q.py)<q.height/2+16))continue
      ctx.fillStyle='#e2ede4c9';ctx.strokeStyle='#102127b3';ctx.lineWidth=3
      ctx.strokeText(name,x,y-7);ctx.fillText(name,x,y-7)
      ctx.fillRect(x-2,y-2,4,4)
    }
    const matchesFocus=i=>i===focus
    for(const i of visible().sort((a,b)=>Number(matchesFocus(a))-Number(matchesFocus(b)))){
      const path=new Path2D()
      for(const p of lines[i].path)path.lineTo(...view(...p))
      const on=matchesFocus(i)
      stroke(path,'#0d191eaa',on?8:5.6)
      stroke(path,on?'#f9a826':'#55f1d2',on?5.6:3.2)
      if(on)stroke(path,'#fff1a3',1.9)
    }
    for(const {x,y,b,px,py,i,group} of entries){
      const on=matchesFocus(i)||group&&city.includes(focus)
      b.classList.toggle('chosen',on)
      const color=on?'#ffd25d':'#98fbe1'
      const line=new Path2D()
      line.moveTo(x,y);line.lineTo(px,py)
      stroke(line,'#08171899',3);stroke(line,on?color:'#d5fff2b8',1.25)
      dot(x,y,on?10:7,on?'#ffcd3444':'#84ffdf28')
      dot(x,y,on?6:4.7,'#0a242b');dot(x,y,on?4:3,color)
    }
  }
  function paint(){
    frame=0
    if(!model||map.hidden)return
    const redraw=dirty||w!==innerWidth||h!==innerHeight
    if(redraw){
      dirty=false;w=innerWidth;h=innerHeight
      const ratio=Math.min(2,devicePixelRatio)
      if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
        canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)
        ctx.setTransform(ratio,0,0,ratio,0,0)
      }
      scale=zoom*Math.min(w/231,(h-(h<500?73:118))/(166*Math.cos(pitch)))
      model.draw(render,w,h,cx,cz,scale,pitch,lift(),bearing)
      $('#recenter i').style.transform='rotate('+bearing+'rad)'
      const km=[1,2,5,10,20,50].find(v=>v*scale>=42)||50
      $('#mapScale').style.width=km*scale+'px';$('#mapScale').textContent=km+' km'
      $('#zoomOut').disabled=zoom<=1;$('#zoomIn').disabled=zoom>=8
    }
    if(redraw)layout()
    drawInk()
  }
  const pointers=new Map()
  let moved=false
  const snap=()=>{
    const [a,b]=pointers.values()
    return b?[(a.x+b.x)/2,(a.y+b.y)/2,Math.hypot(a.x-b.x,a.y-b.y)]:[a.x,a.y,0]
  }
  function transform(x,y,mult,dx=0,dy=0){
    const next=limit(zoom*mult,1,8)
    const shift=1-zoom/next
    const u=((x-w/2)*shift-dx)/scale,v=((y-h/2)*shift-dy)/(scale*Math.cos(pitch))
    cx=limit(cx+u*Math.cos(bearing)+v*Math.sin(bearing),-125,125)
    cz=limit(cz-u*Math.sin(bearing)+v*Math.cos(bearing),-85,85)
    zoom=next
    if(zoom===1&&mult<1){cx=0;cz=-4}
    request(true)
  }
  canvas.onpointerdown=e=>{
    if(!directory.hidden){closeList();return}
    if(!pointers.size)moved=false
    pointers.set(e.pointerId,e);canvas.setPointerCapture(e.pointerId)
    if(pointers.size>1)moved=true
  }
  canvas.onpointermove=e=>{
    if(!pointers.has(e.pointerId))return
    const [x,y,d]=snap()
    if(!moved&&Math.hypot(e.x-x,e.y-y)<4)return
    moved=true;pointers.set(e.pointerId,e)
    const [a,b,r]=snap()
    if(!d&&(orbit||e.buttons===2||e.shiftKey)){
      bearing-=(a-x)*.007
      pitch=limit((pitch||.68)+(b-y)*.004,.18,1.19)
      $('#tilt').textContent='2D'
      request(true)
    }else transform(x,y,d&&r?r/d:1,a-x,b-y)
  }
  canvas.onpointerup=e=>{
    if(!pointers.delete(e.pointerId)||moved)return
    let best=14,found
    for(const i of visible())for(const p of lines[i].path){
      const [x,y]=view(...p),d=Math.hypot(e.x-x,e.y-y)
      if(d<best){best=d;found=i}
    }
    if(found===undefined&&pitch)for(const {id,p,obj} of model.sites){
      const [x,y]=view(...p)
      if(matches(id)&&Math.hypot(x-e.x,y-e.y-1.65*scale*obj.scale.x)<24){found=id;break}
    }
    if(found!==undefined)pick(found)
  }
  canvas.onlostpointercapture=canvas.onpointercancel=e=>pointers.delete(e.pointerId)
  canvas.onwheel=e=>{e.preventDefault();transform(e.x,e.y,Math.exp(-e.deltaY*.0015))}
  $('#zoomIn').onclick=()=>transform(w/2,h/2,1.45)
  $('#zoomOut').onclick=()=>transform(w/2,h/2,1/1.45)
  canvas.oncontextmenu=e=>e.preventDefault()
  const setOrbit=value=>{
    orbit=value
    $('#orbit').setAttribute('aria-pressed',String(value))
    canvas.style.cursor=orbit?'move':'grab'
  }
  $('#orbit').onclick=()=>{
    setOrbit(!orbit)
    if(orbit&&!pitch){pitch=.68;$('#tilt').textContent='2D';request(true)}
  }
  $('#tilt').onclick=()=>{setOrbit(false);bearing=0;pitch=pitch?0:.68;$('#tilt').textContent=pitch?'2D':'3D';request(true)}
  $('#recenter').onclick=reset
  function reset(){zoom=1;cx=0;cz=-4;bearing=0;pitch=.68;setOrbit(false);$('#tilt').textContent='2D';request(true)}
  window.addEventListener('resize',()=>{if(model)request(true)})
  return {
    open(i,level,initial){
      if(!model){
        model=makeRelief(stage,origins)
        lines=cards.map((_,j)=>survey(j))
        towns=seats.map(([n,x,y])=>[n,model.survey(x,y)])
      }
      active=i;$('#mapLevel').value=level
      $('#backdrop').classList.add('exploring')
      map.hidden=false;closeList()
      if(initial)reset()
      else request(true)
    },
    back(){if(directory.hidden)return false;closeList();return true},
    hide(){
      map.hidden=true;pointers.clear()
      $('#backdrop').classList.remove('exploring')
    },
    dispose(){
      this.hide();cancelAnimationFrame(frame);frame=0
      model?.dispose();model=lines=towns=null
      canvas.width=canvas.height=1
    }
  }
}
