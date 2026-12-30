import * as T from 'three'
import {models} from './models.js'
import {profiles,bonnetHeight} from './coachwork.js'
import {suArc} from './fascias.js'
import {Batch} from './geometry.js'

const paint=1,glass=2,head=3,tail=4,stop=5,amber=6,label=7,sign=8,door=9
const black=0x161b21,steel=0xa6afb7,white=0xe7ecea,trim=0x35404a
const shades=[black,white,0x192e3b,0xfcffe7,0xb61a21,0x82131e,0xe59832,white,white,0x203338]
// Resolve paint once per variant, never in the per-frame traffic loop.
const tints=models.map(m=>Array.from({length:16},(_,i)=>new T.Color(m.swatches[i%m.swatches.length][1])))
export const trafficColor=(index,variant)=>tints[index][variant&15]

// A single atlas for all liveries, destination displays and plates.
export function trafficAtlas(lite){
  const canvas=document.createElement('canvas')
  canvas.width=lite?512:1024;canvas.height=lite?256:512
  const c=canvas.getContext('2d')
  if(lite)c.scale(.5,.5)
  const plates=[['D52088','D28160','D50289','D33158'],['32769','69877','85213','70996'],['80519','32618','68391','92167']]
  const rows=['SF   顺丰速运','商 洛 公 交','商 州 快 巴','1 路  东龙山','商州  ⇄  西安','','','']
  const paper=['#272a30','#f1f4ed','#f1f4ed','#0d151b','#0d151b','#80cc84','#185098','#e7a741']
  c.textAlign='center';c.textBaseline='middle'
  rows.forEach((text,i)=>{
    const x=i%2*512,y=(i>>1)*128
    c.fillStyle=paper[i];c.fillRect(x,y,512,128)
    c.fillStyle=['#f1f1ee','#16557e','#264c72','#ffb83c','#ffb83c','#16281d','#fff','#21222a'][i]
    c.font='bold 84px "Microsoft YaHei",sans-serif'
    if(i<5)c.fillText(text,x+256,y+64,461)
    else{
      c.font='bold 43px "Microsoft YaHei",sans-serif'
      plates[i-5].forEach((id,j)=>c.fillText('陕H·'+id,x+128+j%2*256,y+32+(j>>1)*64,231))
    }
    if(!i){
      c.strokeStyle='#f1f1ee';c.lineWidth=6
      c.beginPath();c.arc(77,61,55,0,Math.PI*2);c.stroke()
      c.fillStyle='#da2725';c.fillRect(148,108,338,7)
    }
  })
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  return texture
}

// Build one shared mesh per model and detail tier. Coordinates are vehicle
// local with the origin between bumpers and -Z forward, as in car.js.
export function trafficModel(index,lod){
  const spec=models[index],shape=profiles[index],van=index===6,coach=index===9
  const L=spec.size[0]*.5,W=spec.size[1]*.5,H=spec.size[2]
  const r=shape?.radius??(van?.37:coach?.464:.42)
  const front=shape?shape.shift*spec.scale[2]-spec.base*.5:-spec.front*spec.base
  const rear=front+spec.base,near=lod===2
  const batch=new Batch(),tags=[],c=new T.Color(),crowns=[]
  function q(a,b,d,e,part=0,col=shades[part],u=0,v=0){
    batch.quad(a,b,d,e,c.setHex(col))
    tags.push(part,u,v)
  }
  function end(s,x1,x2,y1,y2,z,part=0,col,tile){
    const p=(x,y)=>[s*x,y,s*z]
    q(p(x1,y1),p(x2,y1),p(x2,y2),p(x1,y2),part,col,tile)
  }
  function side(s,x,z1,z2,y1,y2,part,col,tile,v){
    const a=s>0?z2:z1,b=s>0?z1:z2
    q([s*x,y1,a],[s*x,y1,b],[s*x,y2,b],[s*x,y2,a],part,col,tile,v)
  }
  function plate(s,y){
    if(lod)end(s,-.224,.224,y,y+.114,L-.002,label,white,spec.fleet==='bus'||spec.ev?5:spec.fleet?7:6)
  }
  const both=[-1,1]
  function sedan(){
    const {roof,nose,tail:deck,waist,pillar}=shape
    const sy=spec.scale[1],sz=spec.scale[2]
    const peak=Math.max(...roof.map(t=>t[2]))
    const rails=roof.map(([z,w,h],i)=>[z*sz,w*W/.98,h?h*(H-.035)/peak:(i?deck:waist)*sy])
    if(!lod)rails[3][2]=H
    const a=rails[0],b=rails[7]
    if(index===11)rails[1][2]=a[2]+(rails[2][2]-a[2])*(rails[1][0]-a[0])/(rails[2][0]-a[0])
    const hood=(z,w,h)=>[z,w,(shape.hood?bonnetHeight(shape,z/sz):h)*sy]
    const rows=[[-L+.052,.85,nose*sy],hood(-L+.288,.975,nose+.05),
      hood(front,1,waist-.025),[a[0],.976,a[2]],[0,.966,(a[2]+b[2])*.5],
      [b[0],1,b[2]],[L-.28,.987,b[2]],[L-.052,.88,b[2]-.022]]
    const tailGuide=index===1?suArc(false):null
    for(const s of both){
      for(let i=0;i<rows.length-1;i++){
        const row=([z,w,h])=>[[s*W*w*.944,.155,z],[s*W*w,.51,z],[s*W*w*.957,h-.055,z],
          [s*(i>=3&&i<5?a[1]+(b[1]-a[1])*(z-a[0])/(b[0]-a[0]):W*w*.827),h,z],[0,h+(lod?.019:0),z]]
        const A=row(rows[i]),B=row(rows[i+1])
        // Match inner edges of the hood and trunk to the windscreen.
        if(i===2){
          B[3][0]=s*a[1]
          if(index===11)B[4][1]=a[2]
        }
        if(i===5)A[3][0]=s*b[1]
        const stem=i<4?front:rear
        const levels=lod?[0,1,2,3]:[0,3]
        if(i<3||i>=5)levels.push(4)
        for(let j=1;j<levels.length;j++){
          const low=levels[j-1],high=levels[j]
          if(high===4&&lod)crowns.push(batch.pos.length/3+2)
          q(A[low],B[low],B[high],A[high],paint,white,r,stem)
        }
      }
      const edge=([z,w,h])=>[s*w,h,z]
      const base=z=>[s*(a[1]+(b[1]-a[1])*(z-a[0])/(b[0]-a[0])),a[2]+(b[2]-a[2])*(z-a[0])/(b[0]-a[0]),z]
      const {frontHeader=2,backHeader=5}=shape
      const stations=lod?[0,1,2,3,4,5,6,7]:[0,frontHeader,3,backHeader,7]
      for(let j=0;j+1<stations.length;j++){
        const i=stations[j],A=rails[i],B=rails[stations[j+1]]
        const p=edge(A),t=edge(B),v=base(A[0]),u=base(B[0])
        const band=(pt,lo,f)=>pt.map((k,j)=>k+(lo[j]-k)*f)
        const f=i===0||i===5?.19:.104
        const m=band(p,v,f),n=band(t,u,f)
        if(lod){
          q(p,t,n,m,index===14?0:paint)
          q(m,n,u,v,i===6&&index!==14?paint:glass)
        }else q(p,t,u,v,glass)
        const mid=k=>[0,k[2]+(index===11&&k[0]<=rails[2][0]?0:k[2]===a[2]||k[2]===b[2]?.019:.035),k[0]]
        const finish=i<frontHeader||i>=backHeader||index===1||index===3||shape.panorama?glass:index===12?0:paint
        const roofTint=finish===0?white:undefined
        if(lod){
          crowns.push(batch.pos.length/3+2)
          q(p,t,mid(B),mid(A),finish,roofTint)
        }else if(s>0)q(p,t,[-B[1],B[2],B[0]],[-A[1],A[2],A[0]],finish,roofTint)
      }
      if(lod){
        const z=pillar*sz,k=rails.findIndex(e=>e[0]>z),p=rails[k-1],t=rails[k]
        const upper=dz=>{
          const f=(z+dz-p[0])/(t[0]-p[0])
          return [s*(p[1]+(t[1]-p[1])*f+.014),p[2]+(t[2]-p[2])*f-.016,z+dz]
        }
        q(base(z-.058),base(z+.058),upper(.04),upper(-.04),0)
        if(near){
          // Rocker trim, mirror cap and stalk.
          side(s,W*.945,front+r+.036,rear-r-.036,.167,.217,0,trim)
          const x=W*.992
          q([s*.698,a[2]+.06,a[0]+.091],[s*x,a[2]+.06,a[0]+.091],
            [s*x,a[2]+.06,a[0]+.26],[s*.698,a[2]+.06,a[0]+.26])
          q([s*.728,a[2]+.134,a[0]+.091],[s*x,a[2]+.134,a[0]+.091],
            [s*x,a[2]+.134,a[0]+.26],[s*.728,a[2]+.134,a[0]+.26],paint)
          side(s,x,a[0]+.091,a[0]+.26,a[2]+.06,a[2]+.134,paint)
          for(const h of both)end(h,s*.77,s*x,a[2]+.06,a[2]+.134,h*(a[0]+(h>0?.259:.092)),h>0?glass:paint)
          for(const dz of index===0?[0]:[0,.78])side(s,W*.936,z+dz-.176,z+dz-.04,a[2]-.13,a[2]-.106,0,steel)
        }
      }
    }
    q([-W*.8,.155,-L+.052],[W*.8,.155,-L+.052],[W*.8,.155,L-.052],[-W*.8,.155,L-.052])
    for(const s of both){
      const [z,w,h]=rows[s<0?0:7],x=w*W
      for(const t of both){
        const p=t*x
        q([0,.155,z],[p*.944,.155,z],[p,.51,z],[0,.51,z],paint)
        if(lod){
          // Close the curved shoulder with the same breakpoints as the hood.
          q([0,.51,z],[p,.51,z],[p*.957,h-.055,z],[p*.827,h,z],paint)
          q([0,.51,z],[p*.827,h,z],[0,h+.019,z],[0,.51,z],paint)
        }else q([0,.51,z],[p,.51,z],[p*.827,h,z],[0,h,z],paint)
        const height=s>0?h-.139:h-.174
        const lamp=s<0?head:tail
        const lit=(a,b,y1,y2,l=lamp,d=.028)=>end(s,t*a*x,t*b*x,y1,y2,L-d,l)
        if(index>=10){
          const boxy=index===10||index===11, round=index===12||index===11&&s<0
          if(round){
            const point=(k,r)=>[t*x*.714+Math.cos(k*Math.PI/4)*r,height+Math.sin(k*Math.PI/4)*r,s*(L-.022)]
            for(let k=0;k<8;k+=near?1:2){
              const u=k+(near?1:2)
              q(point(k,.139),point(u,.139),point(u,.087),point(k,.087),lamp)
            }
          }else if(boxy&&s>0){
            lit(.74,.89,height-.155,height+.121)
            if(lod)lit(.772,.866,height-.121,height+.083,0,.017)
          }else{
            const bar=[14,18].includes(index)||s>0&&(index===16||index===17)
            lit(bar?0:.49,.935,height+.024,height+.071)
            if(index===13&&s>0){lit(.846,.925,height-.048,height+.038);lit(.653,.88,height-.058,height-.028)}
            if(s<0&&[10,14,16,17,18].includes(index))lit(.672,.867,height-.104,height-.054)
            if(s>0&&index===17)lit(.88,.936,height-.132,height+.034)
          }
        }else if(index===0&&s>0){
          for(const n of [.51,.78]){
            const circle=k=>[t*x*n+Math.cos(k*Math.PI/4)*.096,height+Math.sin(k*Math.PI/4)*.096,L-.027]
            for(let k=1;k<7;k+=2)q(circle(0),circle(k),circle(k+1),circle(k+2),tail)
          }
        }else if(tailGuide&&s>0){
          // Keep the short return arms open at every distance. The
          // perpendicular offset preserves thickness around the bend.
          const last=tailGuide.length-1
          const samples=near?[0,3,6,8,9,10,11,12,13,15,17,last]:lod?[0,6,9,11,13,16,last]:[0,8,11,14,last]
          const trace=(i,k)=>{
            const [u,v]=tailGuide[i]
            const p=tailGuide[Math.max(0,i-1)],b=tailGuide[Math.min(last,i+1)]
            const dx=b[0]-p[0],dy=i?b[1]-p[1]:0
            const a=k/Math.hypot(dx,dy)
            return [t*x*(u-dy*a)*1.052,h-(.894-v-dx*a)*sy,L-.022]
          }
          const width=near?.011:lod?.015:.021
          for(let j=1;j<samples.length;j++){
            const a=samples[j-1],b=samples[j]
            q(trace(a,-width),trace(b,-width),trace(b,width),trace(a,width),tail,0xe32a18)
          }
          if(lod){
            lit(0,.563,h-.227,h-.175,0,.036)
            lit(.56,.89,h-.205,h-.079,0,.036)
          }
        }else{
          const inner=index===2?.46:index===4?.38:.52
          const p=(a,y)=>[t*x*a,y,z+s*.024]
          q(p(inner,height-.043),p(.938,height),p(.923,height+.094),p(inner,height+.023),lamp)
          if(lod&&index===2)lit(.877,.94,height-.223,height+.042)
          if(s>0&&spec.ev)lit(0,.62,height-.022,height+.022)
          if(index===3&&lod)for(let j=0;j<3;j++)lit(.61+j*.105,.658+j*.105,height-.126+j*.019,height-.071+j*.019)
        }
        if(lod&&!(s>0&&tailGuide))lit(.816,.927,height+.015,height+.061,amber,.014)
      }
      plate(s,s<0?.266:.409)
      if(lod)end(s,-x*.77,x*.77,.17,.25,L-.044)
      if(near){
        // Small shield on the grille, rear corner reflectors and diffuser.
        const y=s<0?h-.173:h-.243
        q([0,y-.046,z+s*.04],[-.058,y+.035,z+s*.04],[.058,y+.035,z+s*.04],[0,y-.046,z+s*.04],0,steel)
        if(s>0)for(const t of both){
          end(s,t*x*.746,t*x*.92,.272,.302,L-.036,0,0x9a2929)
          if(!spec.ev){
            end(s,t*.496,t*.684,.188,.226,L-.033,0,steel)
            end(s,t*.51,t*.667,.197,.217,L-.026,0)
          }
        }
      }
      if(s<0){
        const grille=index===2?.435:index===5?.398:.34
        if(!spec.ev){
          q([-grille*.7,.394,z-.017],[grille*.7,.394,z-.017],[grille,h-.088,z-.017],[-grille,h-.088,z-.017])
          if(lod)for(let j=0;j<(index===5?4:1);j++)
            end(s,-grille*.907,grille*.907,h-.12-j*.044,h-.096-j*.044,L-.021,0,steel)
        }else end(s,-.53,.53,.23,.382,L-.026)
        if(index===4)end(s,-.49,.49,h-.126,h-.084,L-.013,0,steel)
      }else{
        if(lod)end(s,-.155,.155,h-.046,h-.018,L-.023,stop)
        if(index===10)end(1,-.504,.504,h-.343,h+.305,L,0,trim)
        if(index===11){
          const spare=k=>[Math.sin(k*Math.PI/6)*r,.874*sy+Math.cos(k*Math.PI/6)*r,L]
          for(let k=1;k<=9;k+=2)q(spare(0),spare(k),spare(k+1),spare(k+2),0,black)
          if(lod)end(1,-.138,.138,.874*sy-.138,.874*sy+.138,L+.004,0,steel)
        }
        if(index===0&&lod){
          for(const t of both)side(t,.55,L-.31,L-.235,h,h+.165,0)
          q([-.846,h+.165,L-.36],[.846,h+.165,L-.36],[.846,h+.191,L-.136],[-.846,h+.191,L-.136],0)
        }
      }
    }
  }

  function commercial(){
    const F=-L,R=L,B=van?1.42:coach?1.68:1.27
    const cabEnd=van?F+1.711:R-.047,roof=van?2.645:H-.175
    const u=W-.044,v=u-.146
    function shell(z1,z2,x,low,high,cut,part,col){
      const loop=(y,d)=>[[-x+cut,y,z1+d],[x-cut,y,z1+d],[x-d,y,z1+cut],[x-d,y,z2-cut],
        [x-cut,y,z2-d],[-x+cut,y,z2-d],[-x+d,y,z2-cut],[-x+d,y,z1+cut]]
      const base=loop(low,0),top=loop(high-.087,0),cap=loop(high,.075)
      for(let i=0;i<8;i++){
        const j=(i+1)%8
        if(i===2||i===6){
          const s=i===2?1:-1
          side(s,x,z1+cut,Math.min(z2-cut,0),low,high-.087,part,col,r,front)
          if(z2>cut)side(s,x,Math.max(z1+cut,0),z2-cut,low,high-.087,part,col,r,rear)
        }else q(base[i],base[j],top[j],top[i],part,col)
        q(top[i],top[j],cap[j],cap[i],0,white)
      }
      for(let i=1;i<7;i+=2){
        q(cap[0],cap[i],cap[i+1],cap[i+2],0,white)
        q(base[0],base[i],base[i+1],base[i+2],0)
      }
    }
    shell(F+.046,cabEnd,u,van?.462:.282,roof,.146,paint)
    if(van){
      const cargo=F+1.803
      shell(cargo,R-.043,W-.025,.939,H,.084,0,0x272a30)
      // Cab fairing and chassis beneath the insulated cargo body.
      q([-.825,roof,F+.496],[.825,roof,F+.496],[.866,H-.087,cargo],[ -.866,H-.087,cargo],paint)
      for(const s of both){
        q([s*.825,roof,F+.496],[s*.866,H-.087,cargo],[s*.873,roof,cargo],[s*.825,roof,F+.496],paint)
        side(s,W-.214,cabEnd,R-.26,.455,.946,0,trim,r,rear)
        side(s,W-.011,cargo+.086,R-.129,1.006,1.076,0,0xcf292c)
        side(s,W-.013,cargo+.086,R-.129,H-.173,H-.116,0,steel)
        side(s,W-.008,cargo+.874,R-.828,1.686,2.312,label,white,0)
        if(lod)for(let j=0;j<5;j++)side(s,W-.004,cargo+.179+j*.792,cargo+.448+j*.792,1.01,1.069,0,white)
        end(1,s*.02,s*(W-.133),1.012,H-.156,R-.025,0,0xd5dcdb)
        end(1,s*.059,s*(W-.157),1.057,H-.203,R-.016,0,0x2a2c31)
        end(1,s*.227,s*.26,1.027,H-.188,R-.009,0,steel)
        if(lod){
          const x=s>0?.297:-.857
          end(1,x,x+.56,2.106,2.254,R-.006,label,white,0)
          end(1,s*.065,s*.897,1.081,1.134,R-.012,0,0xbb2b2b)
        }
        if(near){
          for(const y of [1.318,2.645])end(1,s*.767,s*.946,y,y+.065,R-.006,0,steel)
          for(const y of [1.16,1.603,2.72])end(1,s*.192,s*.292,y,y+.044,R-.003,0,0x63727e)
          end(1,s*.259,s*.499,1.444,1.481,R-.006,0,steel)
        }
      }
      end(1,-.914,.914,.438,.94,R-.038)
      end(1,-.906,.906,.389,.489,R-.004,0,steel)
      end(-1,-.6,.6,.832,1.206,L-.025)
      if(lod)for(let j=0;j<3;j++)end(-1,-.574,.574,.901+.112*j,.919+.112*j,L-.021,0,steel)
    }else{
      // Low-profile HVAC pod on the roof.
      const m=.71,A=-.931,C=2.162
      q([-m,H,A],[m,H,A],[m,H,C],[-m,H,C],0,white)
      for(const s of both){
        side(s,m,A,C,roof,H,0,0xc2cbc9)
        end(s,-m,m,roof,H,s<0?-A:C,0,white)
        if(lod)side(s,m+.005,A+.172,C-.147,roof+.04,H-.043,0,trim)
        end(s,-v,v,.859,B-.022,L-.036,0,white)
        end(s,-v,v,roof-.368,roof-.114,L-.028)
        end(s,-.575,.575,roof-.363,roof-.116,L-.013,sign,white,coach?4:3)
        if(s>0){
          end(1,-v,v,B,roof-.365,L-.026,glass)
          end(1,-.347,.347,B-.073,B-.028,L-.008,stop)
          if(near)for(let i=0;i<4;i++)end(1,-.644,.644,.92+i*.072,.951+i*.072,L-.018,0,trim)
        }
      }
    }
    const upper=van?roof-.147:roof-.367
    end(-1,-v,v,van?B:1.109,upper,L-.035,glass)
    if(lod){
      end(-1,-.019,.019,van?B:1.109,upper,L-.023)
      const sill=van?B:1.109
      end(-1,-v,v,sill,sill+.088,L-.02)
      end(-1,-v,v,upper-.074,upper,L-.024)
      if(near){
        for(const s of both){
          // Paired wipers and dash reflections visible through the windscreen.
          const wiper=(x,h)=>[s*x,sill+h,L*-1+.011]
          q(wiper(.056,.063),wiper(v*.85,.184),wiper(v*.85,.202),wiper(.056,.081))
          end(-1,s*.192,s*.734,sill+.122,sill+.29,L-.029,0,0x263841)
          end(-1,s*.263,s*.588,sill+.292,sill+.455,L-.029,0,0x263841)
          end(-1,s*.261,s*.662,.708,.734,L-.018,0,steel)
        }
        if(!van){
          end(-1,-.43,.43,.701,.773,L-.027,0,trim)
          end(-1,-.443,.443,.717,.73,L-.019,0,steel)
          end(-1,-.095,.095,.888,.933,L-.017,0,steel)
        }
      }
    }
    for(const s of both){
      const l=F+.197,h=cabEnd-.153
      side(s,u+.008,l,h,B,upper,glass)
      if(!van){
        side(s,u+.012,l,h,upper,roof-.103,0)
        side(s,u+.01,l,h,B-.422,B-.004,0,0xeff2ed)
        side(s,u+.015,l,0,B-.532,B-.462,0,coach?0x315c83:0x21557e,r,front)
        side(s,u+.015,0,h,B-.532,B-.462,0,coach?0x315c83:0x21557e,r,rear)
        const center=s>0?(coach?0:-1.111):0,w=coach?.955:.716
        side(s,u+.024,center-w,center+w,B-.397,B-.021,label,white,coach?2:1)
        const n=coach?8:6
        for(let i=1;i<n;i++){
          const k=l+(h-l)*i/n
          side(s,u+.014,k-.037,k+.037,B,upper,0)
          if(near&&coach)side(s,u+.016,k-.01,k+.01,.336,B-.548,0,trim,r,k<0?front:rear)
        }
        if(lod){
          side(s,u+.019,l,h,upper-.28,upper-.245,0)
          side(s,u+.018,l,0,.31,.394,0,trim,r,front)
          side(s,u+.018,0,h,.31,.394,0,trim,r,rear)
          for(let j=0;j<4;j++){
            const z=l+.18+(h-l-.431)*j/3
            side(s,u+.022,z,z+.089,.503,.559,0,0xe89829)
          }
        }
        if(near)for(let j=0;j<n;j++){
          const z=l+(h-l)*(j+.5)/n
          side(s,u+.009,z-.239,z+.238,B+.034,B+.197,0,0x25353f)
          side(s,u+.009,z-.169,z+.155,B+.198,B+.279,0,0x25353f)
        }
        if(s===1)for(const z of coach?[F+.811]:[F+.811,.733]){
          const a=z-.558,b=z+.558
          // Fixed recess, steps and a pair of inward retracting glass leaves.
          side(1,W-.019,a,b,.309,upper+.012,0,black)
          for(let j=0;j<(near?3:1);j++)side(1,W-.017,a+.043,b-.043,.343+j*.137,.387+j*.137,0,steel)
          for(const t of both)side(1,W-.006,z+t*.022,z+t*.489,.357,upper-.056,door,0x1a2830,t,z)
        }
      }else if(lod){
        side(s,u+.012,F+1.117,F+1.177,B,upper,0)
        side(s,u+.014,F+1.201,F+1.406,B-.175,B-.119,0)
      }
      const x=v-.037
      end(-1,s*(x-.351),s*x,.715,.843,L-.025,head)
      end(-1,s*(x-.097),s*x,.858,.909,L-.018,amber)
      end(1,s*(x-.223),s*x,.604,van?.758:.871,L-.027,tail)
      end(1,s*(x-.223),s*x,van?.768:.877,van?.826:.943,L-.013,amber)
      if(lod){
        end(-1,s*(x-.201),s*x,.496,.555,L-.015,head)
        end(1,s*(x-.216),s*x,.526,.581,L-.014,0,white)
        end(1,s*(x-.18),s*x,(van?H:roof)-.191,(van?H:roof)-.127,L-.021,tail)
      }
      if(near)for(const t of both)end(t,s*(W-.153),s*W,1.651,2.058,t*(F+(t>0?.238:.165)),t>0?glass:0)
    }
    plate(-1,.522);plate(1,.622)
  }

  function wheel(s,z){
    const n=near?12:lod?8:6
    const point=(i,d,x)=>{
      const a=i*Math.PI*2/n
      return [s*(W-x),r-r*d*Math.cos(a),z+r*d*Math.sin(a)]
    }
    function disk(size,x,part,color){
      for(let i=1;i<n-1;i+=2)
        q(point(0,size,x),point(i,size,x),point(i+1,size,x),point(i+2,size,x),part,color,r,z)
    }
    disk(1,.016,-1,black)
    if(lod)disk(.629,.011,-2,steel)
    else q(point(.75,.66,.01),point(2.25,.66,.01),point(3.75,.66,.01),point(5.25,.66,.01),-2,steel,r,z)
    if(lod){
      if(near)disk(.183,.004,-2,trim)
      for(let i=0;i<n;i++){
        if(!near&&i>n/4&&i<n*.75-1)continue
        q(point(i,1,.016),point(i+1,1,.016),point(i+1,1,.232),point(i,1,.232),-1,black,r,z)
      }
      if(z<0&&near)disk(1,.234,-1,black)
      const count=near?6:4
      for(let i=0;i<count;i++){
        const a=i*n/count,b=a+n/count*.623
        q(point(a,.248,.006),point(a,.512,.006),point(b,.512,.006),point(b,.248,.006),-2,trim,r,z)
      }
    }
  }
  if(shape)sedan()
  else commercial()
  for(const s of both){wheel(s,front);wheel(s,rear)}
  const material=new T.MeshBasicMaterial()
  const g=batch.draw(new T.Group(),material).geometry
  material.dispose()
  // Batch keeps quads flat. Only blend the two inner corners of each
  // mirrored deck or screen, leaving the pillar and header edges sharp.
  // Its two sides have opposite winding, so keep each normal's YZ sign.
  const n=g.attributes.normal
  for(const start of crowns)for(let i=start;i<start+2;i++){
    const y=n.getY(i),z=n.getZ(i),len=Math.hypot(y,z)
    if(len)n.setXYZ(i,0,y/len,z/len)
  }
  return {attributes:g.attributes,tags,count:g.attributes.position.count}
}
