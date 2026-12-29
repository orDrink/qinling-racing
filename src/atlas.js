import {previewLine} from './alignment.js'
import covers from './data/covers.json'
import {atlasCamera} from './atlasCamera.js'
import {makeRelief} from './relief.js'
import {groups,stages} from './track.js'
import {$,km} from './ui.js'

const limit=(x,a,b)=>Math.min(b,Math.max(a,x))
// Preferred leader directions for the closely spaced Shangzhou routes.
const bearings=[[1,-2.7],[1,-1.4],[-1,-1],[1,1],[-1,-2.7],[-1,1],[-1,-1.4],
  [1,-1],[1,2.4],[-1,-1],[-1,1],[-1,1],[1,-1],[-1,1],[-1,0],[1,.2],
  [-1,-1],[1,1],[1,1],[1,1],[1,-1],[-1,1],[-1,-1],[1,-1],[1,1]]
const city=[0,3,4,5,6,8,21]
const seats=[['镇安',109.148,33.425],['柞水',109.106,33.681],['山阳',109.874,33.532],
  ['洛南',110.143,34.092],['丹凤',110.33,33.696],['商南',110.88,33.528],['商州',109.936,33.865]]

export function atlas(cards,origins,levels,render,select){
  const map=$('#atlas'),canvas=$('#mapInk'),ctx=canvas.getContext('2d'),pins=$('#mapPins')
  const menu=$('#courseList'),directory=$('#courseMenu'),buttons=[],links=[]
  let model,lines,towns,active,hover=-1,zoom=1,pitch=.78,cx=0,cz=1,scale,w,h,frame,dirty,entries=[]
  let bearing=0,orbit=false,clustered=true
  const projection=atlasCamera(),{view}=projection
  const stage=i=>stages[groups[i][0]]
  const matches=i=>i!==1&&(!+$('#mapLevel').value||+$('#mapLevel').value===levels[i])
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
      if(!b)continue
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
    if(i===1)continue // Huangshaling north slope is selected in the stage panel.
    const button=document.createElement('button'),link=document.createElement('button')
    button.type=link.type='button'
    const num=String(i||1).padStart(2,'0')
    button.innerHTML='<span>'+num+'</span>'+name
    button.dataset.course=i
    button.onclick=()=>pick(i)
    link.innerHTML='<span>'+num+'</span>'+name+'<small>'+km(stage(i))+' km</small>'
    link.dataset.course=i
    link.onclick=()=>pick(i)
    for(const el of [button,link]){
      el.onpointerenter=e=>{if(e.pointerType==='mouse')highlight(i)}
      el.onpointerleave=()=>highlight(-1)
      el.onfocus=()=>highlight(i)
      el.onblur=()=>highlight(-1)
    }
    buttons[i]=button;pins.append(button)
    links[i]=link;menu.append(link)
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
    const collapse=combined.length>1&&(clustered=zoom<(compact()?2.68:2.25)+(clustered?.12:-.12))
    const budget=Math.min(indices.length,Math.round((w<500?4:compact()?5:w<1100?7:9)+Math.log2(zoom)*2))
    const margin=compact()?9:20,top=$('#mapHeader').getBoundingClientRect().bottom+5
    const portrait=matchMedia('(max-aspect-ratio:2/3) and (min-height:630px)').matches
    const bottom=(portrait&&zoom<=1?h*.69:h-$('#mapFooter').offsetHeight)-6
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
    if(collapse&&cluster.firstChild?.textContent!==String(combined.length))cluster.innerHTML='<span>'+combined.length+'</span>商州赛道'
    const order=new Set([active,combined[0],22,24,23,9,17,14,11,7,10,19,13,12,20,2,18,15,16,...city,...indices])
    for(const i of order){
      if(!indices.includes(i))continue
      if(collapse&&city.includes(i)&&i!==combined[0])continue
      const group=collapse&&i===combined[0],b=group?cluster:buttons[i]
      // Only projected vertices of the highlighted line can own a race pin.
      const path=lines[i].projected
      const [cx,cy]=view(...lines[i].center)
      const previous=entries.find(r=>r.b===b)
      let x=-1,y=-1,best=Infinity,anchor=0,j=-1
      for(const [u,v] of path){
        j++
        if(u<1||u>w-1||v<top||v>bottom)continue
        const d=zoom>1?(u-w/2)**2+(v-h/2)**2:(u-cx)**2+(v-cy)**2
        if(j===previous?.anchor&&u>margin&&u<w-margin&&v>top+9&&v<bottom-9){
          x=u;y=v;anchor=j;break
        }
        if(d<best){best=d;x=u;y=v;anchor=j}
      }
      if(x<0||x>w||y<0||y>h)continue
      used.add(b);b.hidden=false
      rows.push({b,i,x,y,group,anchor})
    }
    for(const b of [...buttons,cluster])if(b&&!used.has(b))b.hidden=true
    // In a close view, let the road under the camera take priority. A
    // small retention radius prevents two neighbouring pins exchanging
    // places every frame when the user pans along their midpoint.
    if(zoom>1.55){
      for(const r of rows){
        const d=Math.hypot(r.x-w*.5,r.y-(top+bottom)*.5)
        r.priority=d-(entries.some(q=>q.b===r.b)?32:0)-(r.i===active?28:0)
      }
      rows.sort((a,b)=>a.priority-b.priority)
    }
    // Read the final font metrics together before writing any transforms.
    for(const r of rows){r.width=r.b.offsetWidth;r.height=r.b.offsetHeight}
    const sites=model.sites.filter(s=>s.shown).map(s=>{
      const [x,y]=view(...s.p)
      if(!pitch)return [x,y,9]
      const px=s.obj.scale.x*projection.pixels(s.p)
      return [x,y-1.4*px,1.91*px]
    })
    for(const r of rows){
      const {b,i,x,y,width,height}=r
      if(occupied.length>=budget){b.hidden=true;continue}
      const old=entries.find(q=>q.b===b)
      const [side,dy]=r.group?[1,-1]:bearings[i]??[1,0]
      let best
      for(const s of [side,-side])for(let j=0;j<8;j++)for(const k of [0,1]){
        const row=dy+(j%2?-1:1)*Math.ceil(j/2)
        const px=limit(x+s*(width/2+(compact()?11:19)+k*(width*.74)),margin+width/2,w-margin-width/2)
        const py=limit(y+row*(height+5),top+height/2,bottom-height/2)
        const length=Math.hypot(Math.max(0,Math.abs(px-x)-width/2),Math.max(0,Math.abs(py-y)-height/2))
        if(length>(zoom>1.8?(compact()?82:128):(compact()?40:63))||length<7)continue
        let score=length+(s===side?0:13)+j*6+k*12
        if(old)score+=Math.min(96,Math.hypot(px-x-old.px+old.x,py-y-old.py+old.y)*1.72)
        if(sites.some(([a,b,r])=>Math.abs(px-a)<width/2+r&&Math.abs(py-b)<height/2+r))score+=zoom>=2?145:1200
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
      if(!best||best.score>=1000){b.hidden=true;continue}
      if(!old&&b.animate&&!matchMedia('(prefers-reduced-motion:reduce)').matches)
        b.animate([{opacity:.35},{opacity:1}],{duration:128,easing:'ease-out'})
      Object.assign(r,best)
      b.style.transform='translate3d('+(best.px-width/2).toFixed(2)+'px,'+(best.py-height/2).toFixed(2)+'px,0)'
      occupied.push(r)
    }
    // Place landmark captions last. They are never candidates for a race
    // leader and don't displace a route button on a narrow screen.
    entries=occupied
    ctx.font='600 '+(compact()?11:13)+'px "Microsoft YaHei",sans-serif'
    for(const site of model.sites){
      site.label=null
      if(!site.shown||zoom<(compact()?1.95:1.35))continue
      const [x,y]=view(...site.p),width=ctx.measureText(site.name).width+14,height=20
      if(x<0||x>w||y<top||y>bottom)continue
      for(const dy of [17,-17-(pitch?projection.pixels(site.p)*site.obj.scale.x*3:0)]){
        const py=y+dy
        if(x<margin+width/2||x>w-margin-width/2||py<top+11||py>bottom-11)continue
        if(x+width/2>tools.left-5&&py+11>tools.top&&py-11<tools.bottom)continue
        if(occupied.some(q=>Math.abs(x-q.px)<(width+q.width)/2+3&&Math.abs(py-q.py)<(height+q.height)/2+4||
          crosses(q.x,q.y,q.px,q.py,x,py,width,height)))continue
        if(model.sites.some(q=>q.label&&Math.abs(x-q.label.x)<(width+q.label.width)/2+3&&Math.abs(py-q.label.y)<24))continue
        site.label={x,y:py,width}
        break
      }
    }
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
    if(zoom>=1.6)for(const [name,coord] of towns){
      const [x,y]=view(...coord)
      if(y<$('#mapHeader').offsetHeight+12||y>h-$('#mapFooter').offsetHeight||x>w-84||x<25)continue
      if(model.sites.some(s=>s.label&&Math.abs(x-s.label.x)<s.label.width/2+21&&Math.abs(y-s.label.y)<26))continue
      if(entries.some(q=>Math.abs(x-q.px)<q.width/2+21&&Math.abs(y-q.py)<q.height/2+16))continue
      ctx.fillStyle='#e2ede4c9';ctx.strokeStyle='#102127b3';ctx.lineWidth=3
      ctx.strokeText(name,x,y-7);ctx.fillText(name,x,y-7)
      ctx.fillRect(x-2,y-2,4,4)
    }
    const matchesFocus=i=>i===focus
    for(const i of visible().sort((a,b)=>Number(matchesFocus(a))-Number(matchesFocus(b)))){
      const path=lines[i].ink
      const on=matchesFocus(i)
      stroke(path,'#0b2137ed',on?7.2:4.6)
      stroke(path,on?'#f9a826':'#9ee2fa',on?5.1:2.6)
      if(!model.sites.some(s=>s.id===i)&&!entries.some(q=>q.i===i)&&(!city.includes(i)||cluster.hidden)){
        const [x,y]=view(...lines[i].center)
        dot(x,y,4.8,'#071f26');dot(x,y,3,on?'#ffd361':'#aaebfd')
      }
      if(on)stroke(path,'#fff1a3',1.9)
    }
    // Keep an exact anchor even when the raised symbol hides the terrain.
    for(const site of model.sites)if(site.shown){
      const [x,y]=view(...site.p)
      const color=matchesFocus(site.id)?'#ffd25d':'#ffedaf'
      dot(x,y,pitch?4:7,'#0e2434')
      dot(x,y,pitch?2.4:4.8,color)
      if(!pitch)dot(x,y,2,'#0e2434')
      if(site.label){
        const {x,y,width}=site.label
        ctx.fillStyle='#123635e8'
        ctx.fillRect(x-width/2,y-10,width,20)
        ctx.fillStyle='#b9f1cb'
        ctx.fillText(site.name,x,y+4)
      }
    }
    for(const {x,y,b,px,py,i,group} of entries){
      const on=matchesFocus(i)||group&&city.includes(focus)
      b.classList.toggle('chosen',on)
      const color=on?'#ffd25d':'#bceaff'
      const line=new Path2D()
      line.moveTo(x,y);line.lineTo(px,py)
      stroke(line,'#08171899',3);stroke(line,on?color:'#d9efffbd',1.25)
      dot(x,y,on?10:7,on?'#ffcd3444':'#a1dafa38')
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
      const eye=projection.update(w,h,cx,cz,zoom,pitch,bearing)
      scale=eye.scale
      model.draw(render,eye,zoom,matches,projection.pixels)
      for(const line of lines){
        line.ink=new Path2D()
        line.projected=line.path.map(p=>view(...p))
        let start=true
        for(const [x,y] of line.projected){
          if(x===-10000){start=true;continue}
          if(start)line.ink.moveTo(x,y)
          else line.ink.lineTo(x,y)
          start=false
        }
      }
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
    const [u,v]=projection.delta(x,y,zoom)
    const [a,b]=projection.delta(x+dx,y+dy,next)
    cx=limit(cx+u-a,-125,125)
    cz=limit(cz+v-b,-85,85)
    zoom=next
    if(zoom===1&&mult<1){cx=0;cz=1}
    request(true)
  }
  canvas.onpointerdown=e=>{
    if(!directory.hidden){closeList();return}
    if(!pointers.size){moved=false;highlight(-1)}
    pointers.set(e.pointerId,e);canvas.setPointerCapture(e.pointerId)
    if(pointers.size>1)moved=true
  }
  canvas.onpointermove=e=>{
    if(!pointers.has(e.pointerId)){
      if(e.pointerType==='mouse'&&directory.hidden&&lines){
        const landmark=siteAt(e.x,e.y)
        const i=landmark?.id??nearest(e.x,e.y)
        highlight(i??-1)
        canvas.style.cursor=i!=null?'pointer':orbit?'move':'grab'
        if(i!=null)canvas.title=(landmark?landmark.name+'　→　':'')+cards[i][0]+' · '+km(stage(i))+' km'
        else canvas.removeAttribute('title')
      }
      return
    }
    const [x,y,d]=snap()
    if(!moved&&Math.hypot(e.x-x,e.y-y)<4)return
    moved=true;pointers.set(e.pointerId,e)
    const [a,b,r]=snap()
    if(!d&&(orbit||e.buttons===2||e.shiftKey)){
      bearing-=(a-x)*.007
      pitch=limit((pitch||.78)+(b-y)*.004,.18,1.19)
      $('#tilt').textContent='2D'
      request(true)
    }else transform(x,y,d&&r?r/d:1,a-x,b-y)
  }
  canvas.onpointerleave=()=>highlight(-1)
  function siteAt(ax,ay){
    let found,best=Infinity
    for(const site of model?.sites||[]){
      if(!site.shown)continue
      const box=site.label
      if(box&&Math.abs(ax-box.x)<box.width/2&&Math.abs(ay-box.y)<11)return site
      const [x,y]=view(...site.p),k=pitch?projection.pixels(site.p)*site.obj.scale.x:0
      if(x===-10000)continue
      const d=Math.hypot(x-ax,limit(ay,y-k*3.6*Math.sin(pitch),y)-ay)
      if(d<Math.max(10,k*1.55)&&d<best){found=site;best=d}
    }
    return found
  }
  function nearest(ax,ay){
    let best=compact()?19:13,found
    for(const i of visible()){
      let last
      for(const p of lines[i].projected||[]){
        if(p[0]===-10000){last=null;continue}
        const [x,y]=last||p,dx=p[0]-x,dy=p[1]-y
        const t=limit(((ax-x)*dx+(ay-y)*dy)/(dx*dx+dy*dy||1),0,1)
        const d=Math.hypot(ax-x-dx*t,ay-y-dy*t)
        if(d<best){best=d;found=i}
        last=p
      }
    }
    return found
  }
  canvas.onpointerup=e=>{
    if(!pointers.delete(e.pointerId)||moved)return
    const landmark=siteAt(e.x,e.y)
    if(landmark){pick(landmark.id);return}
    const found=nearest(e.x,e.y)
    if(found===undefined)return
    if(city.includes(found)&&!cluster.hidden)showList(city.filter(matches))
    else pick(found)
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
    if(orbit&&!pitch){pitch=.78;$('#tilt').textContent='2D';request(true)}
  }
  $('#tilt').onclick=()=>{setOrbit(false);bearing=0;pitch=pitch?0:.78;$('#tilt').textContent=pitch?'2D':'3D';request(true)}
  $('#recenter').onclick=reset
  function reset(){entries=[];zoom=1;cx=0;cz=1;bearing=0;pitch=.78;setOrbit(false);$('#tilt').textContent='2D';request(true)}
  window.addEventListener('resize',()=>{if(model)request(true)})
  return {
    open(i,level,initial){
      if(!model){
        model=makeRelief()
        lines=cards.map((_,j)=>survey(j))
        towns=seats.map(([n,x,y])=>[n,model.survey(x,y)])
      }
      active=i;$('#mapLevel').value=level
      $('#backdrop').classList.add('exploring')
      map.hidden=false;closeList()
      $('#mapHint').textContent=matchMedia('(pointer:coarse)').matches?'拖动平移　双指缩放　点选赛道或地标':'编号为赛道　绿字为地标　滚轮缩放 · 右键旋转'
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
