import * as T from 'three'
import {makeCar,canvasMap} from './car.js'
import {models} from './models.js'
import {$,icon} from './ui.js'

// Reuse the game renderer while the simulation is stopped. Only repaint
// when the driver changes the car, its paint, the angle or the viewport.
export function showroom(options,render){
  const screen=$('#showCar'),ctx=screen.getContext('2d')
  let scene,camera,rig,car,model,paints,season,frame,drag,angle
  const color=()=>paints[model]??models[model].paint
  const hex=v=>'#'+v.toString(16).padStart(6,'0')
  function draw(){
    frame=0
    if(!scene||!screen.clientWidth||!screen.clientHeight)return
    const w=screen.clientWidth,h=screen.clientHeight
    const ratio=Math.min(2,devicePixelRatio)
    screen.width=Math.round(w*ratio);screen.height=Math.round(h*ratio)
    const spec=models[model],length=spec.trailer?11.8:spec.size[0]
    const radius=Math.hypot(length,spec.size[1])*.5
    car.paint.color.set(color())
    rig.rotation.y=angle
    camera.aspect=w/h
    // Fit a full rotation at a constant zoom. Account for the camera pitch
    // so neither a tall coach nor the end of a trailer is cropped.
    const height=spec.size[2]*.55+radius*.24
    const tangent=Math.tan(camera.fov*Math.PI/360)
    const distance=Math.max(radius*1.11/Math.sin(Math.atan(camera.aspect*tangent)),
      height*1.04/tangent+radius*.63)
    const mid=spec.size[2]*.45
    camera.position.set(0,mid+distance*.24,distance)
    camera.lookAt(0,mid,0)
    camera.updateProjectionMatrix()
    render(scene,camera)
    ctx.drawImage($('#screen'),0,0,screen.width,screen.height)
  }
  function request(){if(scene&&!frame)frame=requestAnimationFrame(draw)}
  new ResizeObserver(request).observe(screen)
  function hide(){
    cancelAnimationFrame(frame);frame=0;drag=null
    const used=new Set()
    scene?.traverse(o=>{
      for(const v of [o.geometry,o.material,o.material?.map])if(v&&!used.has(v)){v.dispose();used.add(v)}
    })
    scene=car=rig=null
  }
  function paint(value){
    if(value==null)delete paints[model]
    else paints[model]=value
    const spec=models[model],name=spec.swatches.find(([,c])=>c===color())?.[0]??'自定义车漆'
    $('#modelDetail').textContent=spec.detail+'　/　'+spec.mass+' kg　/　'+name
    $('#paint').value=hex(color())
    $('#models .selected i').style.color=hex(color())
    for(const b of $('#swatches').children)b.setAttribute('aria-pressed',b.dataset.color===hex(color()))
    request()
  }
  function select(i){
    hide()
    model=i
    const spec=models[i]
    $('#modelName').textContent=spec.name
    const swatches=$('#swatches')
    swatches.replaceChildren()
    for(const [name,value] of spec.swatches){
      const b=document.createElement('button')
      b.style.backgroundColor=b.dataset.color=hex(value)
      b.title=b.ariaLabel=name
      b.onclick=()=>paint(value)
      swatches.append(b)
    }
    for(const [j,b] of [...$('#models').children].entries()){
      b.classList.toggle('selected',j===i);b.setAttribute('aria-pressed',j===i)
      b.querySelector('i').style.color=hex(paints[j]??models[j].paint)
    }
    const chosen=$('#models .selected')
    $('#models').scrollTop=chosen.offsetTop-($('#models').clientHeight-chosen.offsetHeight)/2
    scene=new T.Scene()
    scene.background=new T.Color(0x182938)
    camera=new T.PerspectiveCamera(32,1,.12,150)
    const key=new T.DirectionalLight(0xfff4da,2.3),rim=new T.DirectionalLight(0x9ad9ff,2.7)
    key.position.set(-6,7,5);rim.position.set(3,5,-4)
    scene.add(new T.HemisphereLight(0xf3faff,0x677584,1.65),key,rim)
    rig=new T.Group()
    // Only one vehicle is visible here. Follow the selected detail budget.
    car=makeCar(i,season,false,null,options.graphics?.preset>=4?2:1)
    car.root.position.z=spec.trailer?-2.83:0
    rig.add(car.root);scene.add(rig)
    const shade=canvasMap(128,128,c=>{
      const g=c.createRadialGradient(64,64,12,64,64,64)
      g.addColorStop(0,'#000e');g.addColorStop(.66,'#0008');g.addColorStop(1,'#0000')
      c.fillStyle=g;c.fillRect(0,0,128,128)
    })
    const shadow=new T.Mesh(new T.PlaneGeometry(spec.size[1]*1.65,(spec.trailer?11.8:spec.size[0])*1.4),new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}))
    shadow.rotation.x=-Math.PI/2;shadow.position.y=-.03
    rig.add(shadow)
    paint(paints[model])
  }
  $('#paint').oninput=e=>paint(parseInt(e.target.value.slice(1),16))
  $('#factory').onclick=()=>paint(null)
  models.forEach((m,i)=>{
    const b=document.createElement('button')
    // Leave full trim names in the selected car's heading and accessible label.
    const brief=m.detail.replace(/^(\d{4}) · .+ · /,'$1 · ')
    b.title=m.name+'　'+m.detail
    b.setAttribute('aria-label',b.title)
    b.innerHTML='<i>'+icon('car')+'</i><div>'+m.name+'<small>'+brief+'</small></div>'
    b.onclick=()=>select(i)
    $('#models').append(b)
  })
  screen.onpointerdown=e=>{
    if(!e.isPrimary)return
    drag=[e.clientX,angle];screen.setPointerCapture(e.pointerId)
  }
  screen.onpointermove=e=>{
    if(!drag||!e.isPrimary)return
    angle=drag[1]+(e.clientX-drag[0])*6/screen.clientWidth
    request()
  }
  screen.onlostpointercapture=()=>drag=null
  screen.ondblclick=()=>{angle=2.2;request()}
  return {
    begin(saved=options){model=saved.model;paints={...saved.paints};angle=2.2},
    choice(){return {model,paints}},
    show(s){season=s;select(model)},
    hide,next:d=>select((model+d+models.length)%models.length),
    commit(){Object.assign(options,{model,paints})}
  }
}
