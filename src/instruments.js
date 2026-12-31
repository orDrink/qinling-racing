import * as T from 'three'
import {at,clamp} from './track.js'

// The cluster and navigation screen have separate refresh budgets. Neither
// draws a second map scene or reads pixels back from the WebGL context.
export function display(width,height,w,h,mac=false){
  // Keep the cabin geometry shared, but never overwrite the other driver's
  // canvas between the two draws. Allocate the second screen only on demand.
  const first=screen(width,height,mac)
  const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:first.texture}))
  let second
  return {panel,update(a,light,seat,clock){
    const active=seat?(second??=screen(width,height,mac)):first
    panel.material.map=active.texture
    panel.material.color.setScalar(.45+.55*light)
    active.update(a,seat,clock)
  },dropSecond(){
    panel.material.map=first.texture
    first.reset()
    second?.texture.dispose()
    second=null
  }}
}
function screen(width,height,mac){
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  // Each refresh uploads the entire small, opaque display. Prefer a CPU
  // canvas on Mac so this upload need not wait on another GPU drawing queue.
  const ctx=canvas.getContext('2d',mac?{willReadFrequently:true,alpha:false}:undefined)
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.generateMipmaps=false;texture.minFilter=T.LinearFilter
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin=ctx.lineCap='round'
  function label(txt,x,y,size,color,weight=600){
    ctx.font=weight+' '+size+'px Arial, "Microsoft YaHei", sans-serif'
    ctx.fillStyle=color;ctx.fillText(txt,x,y)
  }
  function stroke(color,width){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
  const road=width===512
  let last,slot,previousGear,owner
  function update(a,seat,clock){
    const ev=a.model.ev,fleet=a.model.fleet
    const gear=a.gear<0?'R':ev?'D':a.gear
    // Split-screen instruments are small. Interleave their canvas uploads
    // at 30 Hz per driver, without delaying a shift or a new race.
    if(a.other){
      const tick=Math.floor(clock*30+seat*.5+1e-6)
      if(owner===a&&slot===tick&&previousGear===gear)return
      slot=tick;previousGear=gear;owner=a
    }else owner=null
    const speed=Math.round(a.speed*3.6)
    const value=ev?Math.round(100*(a.throttle-a.brake)):Math.round(a.rpm/100)
    const key=(road?[a.stage.id,Math.round(a.m/4),Math.round(a.yaw*30),a.settings.model===13?speed:0]:[speed,value,gear]).concat(a.settings.model).join('/')
    if(key===last)return
    last=key;texture.needsUpdate=true
    const accent=ev?'#54e0f0':fleet?'#90debb':'#ffc04c'
    const white='#f6fcff',soft='#a9c1cf'
    const bg=ctx.createLinearGradient(0,0,0,height)
    bg.addColorStop(0,road?'#223c4c':'#142433');bg.addColorStop(1,'#030911')
    ctx.fillStyle=bg;ctx.fillRect(0,0,width,height)
    if(road){
      // A portrait console has the trip strip above the map so text and
      // distance retain their natural proportions on the tall glass.
      const tall=a.settings.model===16||a.settings.model===17
      if(tall){ctx.save();ctx.translate(-86,68);ctx.scale(1,.66)}
      // Heading-up view of the real centreline, in the selected direction.
      for(let i=-8;i<15;i++){
        ctx.beginPath();ctx.moveTo(i*50,0);ctx.lineTo(i*50-146,264);stroke('#98c9ff11',2)
        ctx.beginPath();ctx.moveTo(0,i*50);ctx.lineTo(512,i*50);stroke('#98c9ff11',2)
      }
      const s=Math.sin(a.yaw),c=Math.cos(a.yaw)
      ctx.beginPath()
      for(let i=-170;i<=860;i+=5){
        const p=at(a.m+i*a.stage.dir),x=p.x-a.x,z=p.z-a.z
        ctx.lineTo(342+(x*c+z*s)*.67,163+(z*c-x*s)*.59)
      }
      stroke('#07131e',23);stroke('#bfeaff',14);stroke('#3d9df0',9)
      ctx.beginPath();ctx.moveTo(342,137);ctx.lineTo(363,185);ctx.lineTo(342,176);ctx.lineTo(321,185);ctx.closePath()
      ctx.fillStyle=accent;ctx.fill();stroke('#f4faff',3)
      if(tall){
        ctx.restore()
        ctx.fillStyle='#08141ef2';ctx.fillRect(0,0,512,71)
        ctx.save();ctx.scale(1,.5)
        label((Math.max(0,a.stage.len-a.progress)/1000).toFixed(1)+' km',141,69,52,white)
        label(Math.round(a.road.grade*a.stage.dir*100)+'%   坡度',393,70,33,soft)
        ctx.restore()
        ctx.fillStyle=accent;ctx.fillRect(0,69,clamp(a.progress/a.stage.len,0,1)*512,2)
        return
      }
      ctx.fillStyle='#08141ef2';ctx.fillRect(0,0,186,height)
      label(a.settings.model===13?speed+' km/h':'NAV   /   导航',93,39,a.settings.model===13?36:20,accent)
      label((Math.max(0,a.stage.len-a.progress)/1000).toFixed(1),93,106,51,white,700)
      label('KM   剩余',93,154,21,soft)
      ctx.fillStyle='#92afbc44';ctx.fillRect(22,193,142,3)
      ctx.fillStyle=accent;ctx.fillRect(22,193,clamp(a.progress/a.stage.len,0,1)*142,3)
      label(Math.round(a.road.grade*a.stage.dir*100)+'%   坡度',93,227,22,white)
      return
    }
    const arc=(x,r,t,amount,ink,size)=>{
      ctx.beginPath();ctx.arc(x,122,r,t,t+amount);stroke(ink,size)
    }
    const readout=Math.min(1,speed/(fleet?130:240))
    for(const side of [-1,1]){
      const x=384+side*211,start=2.46,angle=4.5
      const fill=side===-1?readout:clamp(value/(ev?100:fleet?48:78),0,1)
      arc(x,96,start,angle,'#4e677a',3)
      arc(x,84,start,angle,'#233c4c',10)
      arc(x,84,start,angle*fill,side<0?'#8ce6fe':accent,11)
      for(let i=0;i<=32;i++){
        const t=start+angle*i/32,co=Math.cos(t),sn=Math.sin(t),r=i%4?70:61
        ctx.beginPath();ctx.moveTo(x+r*co,122+r*sn);ctx.lineTo(x+75*co,122+75*sn)
        stroke(side>0&&i>26?'#fc724e':i%4?'#8ca9b7':'#ffffff',i%4?1.7:3.3)
      }
      const t=start+angle*fill
      ctx.beginPath();ctx.moveTo(x+53*Math.cos(t),122+53*Math.sin(t));ctx.lineTo(x+96*Math.cos(t),122+96*Math.sin(t))
      stroke(white,4)
      label(side<0?gear:ev?value+'%':(value/10).toFixed(1),x,120,side<0?54:35,side<0?accent:white,700)
      label(side<0?'GEAR':ev?'POWER':'RPM × 1000',x,187,17,soft)
    }
    label(speed,384,107,101,white,700);label('KM/H',384,170,21,soft)
    label(ev?'ELECTRIC':fleet?'DIESEL':'SPORT',384,31,19,accent,700)
  }
  return {texture,update,reset(){owner=null}}
}
