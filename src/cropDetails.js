import {Batch,col,vc} from './geometry.js'
import {points} from './track.js'
import {canvasMap} from './car.js'
import {visibleRelief} from './mobile.js'
import {distanceFade} from './transition.js'

// A cutout strip of grain, a row of vegetables and a pruned fruit tree.
// The palette is baked once per season. The surface shader supplies the
// distant rows when the individual plants fade out.
function plants(season){
  let seed=3419
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  return canvasMap(768,256,c=>{
    function line(x,y,u,v,w,colour){
      c.strokeStyle=colour;c.lineWidth=w
      c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
    }
    function leaf(x,y,w,h,a,colour){
      c.fillStyle=colour;c.beginPath();c.ellipse(x,y,w,h,a,0,Math.PI*2);c.fill()
    }
    const straw=season===2
    for(let i=0;i<126;i++){
      const x=12+232*random(),y=26+random()*109+47*Math.abs(x-128)/116+14*Math.sin(x*.12)
      const colour=straw?'#af7839':season===1?'#537830':'#6f9634'
      line(x,242,x-5,y,3,colour)
      for(const s of [-1,1]){
        leaf(x+s*5,y+64,3,43,s*.2,random()<.45?colour:straw?'#d1a54c':'#88a745')
        leaf(x+s*4,y+102,3,34,s*.28,straw?'#946538':'#465b21')
      }
      if(season!==0)leaf(x-6,y+8,3,17,-.18,straw?'#eac66e':'#a4b95a')
    }
    for(let i=0;i<7;i++){
      const x=281+i*34,y=190+(random()-.5)*31
      for(let k=0;k<11;k++){
        const lean=(random()-.5)*1.4
        leaf(x+lean*12,y-k*4,5+random()*5,29+random()*17,lean,
          k<4?'#304421':k<8?'#678643':'#97af56')
      }
    }
    line(640,248,641,139,11,'#664636')
    for(let i=0;i<11;i++){
      const x=567+i*14+random()*6,y=52+Math.abs(i-5)*14+random()*30
      line(640,181,x,y,5,'#554137')
      for(let j=0;j<8;j++){
        const xx=x+random()*62-31,yy=y+random()*42-32
        line(x,y+7,xx,yy,2,'#584030')
        if(season===3)continue
        leaf(xx,yy,11+random()*8,9+random()*8,0,season===2?'#776638':'#3b562c')
        for(let k=0;k<11;k++)leaf(xx+random()*32-16,yy+random()*19-14,3+random()*6,3+random()*5,random()*3,
          season===2?k%2?'#9e783c':'#bba04c':k%2?'#577834':'#779244')
        if(season===2||season===0)leaf(xx,yy-4,2.8,3.2,0,straw?'#c85728':'#e7d8c4')
      }
    }
  })
}

export function cropDetails(scene,space,season,pos,uv,attrs,idx,tints,margins){
  if(space.mobile||space.modelLite)return
  const full=space.models>=2,grain=full&&season!==3,rich=space.models>=3
  // Reject distant faces before scanning rows. A second test at the root
  // catches buildings, water margins and neighbouring roads on hairpins.
  const bins=new Set(),step=rich?20:16,cell=(x,z)=>Math.floor(x/step)+Math.floor(z/step)*4096
  for(let i=0;i<points.length;i+=6){
    const p=points[i],key=cell(p.x,p.z)
    for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)bins.add(key+a+b*4096)
  }
  const batch=new Batch(),color=col(0xffffff)
  for(let i=0;i<idx.length;i+=3){
    const a=idx[i],b=idx[i+1],c=idx[i+2],type=attrs[a*3]
    if(!type||type===4||type===1&&!grain||type===2&&season===3)continue
    const A=3*a,B=3*b,C=3*c
    if(!bins.has(cell(pos[A],pos[A+2]))&&!bins.has(cell(pos[B],pos[B+2]))&&!bins.has(cell(pos[C],pos[C+2])))continue
    const u=uv[2*a],v=uv[2*a+1],r=uv[2*b]-u,s=uv[2*b+1]-v,l=uv[2*c]-u,t=uv[2*c+1]-v
    const det=r*t-l*s
    if(Math.abs(det)<1e-5)continue
    const tree=type===3
    const across=tree?1/.24:type===2?2.45:(rich?3:5)/1.91,along=tree?1/.24:type===2?2.1:1.85
    const x0=Math.ceil((u+Math.min(0,r,l))/across-.5),x1=Math.floor((u+Math.max(0,r,l))/across-.5)
    const z0=Math.ceil((v+Math.min(0,s,t))/along-.5),z1=Math.floor((v+Math.max(0,s,t))/along-.5)
    for(let j=x0;j<=x1;j++)for(let k=z0;k<=z1;k++){
      const jitter=tree?0:.34
      const du=(j+.5+jitter*Math.sin(k*3.4+j*1.07))*across-u,dv=(k+.5+jitter*Math.sin(j*1.92+k*1.24))*along-v
      const q=(du*t-dv*l)/det,f=(dv*r-du*s)/det,p=1-q-f
      if(p<0||q<0||f<0)continue
      // Interpolate the final raised terrace, never the unmodified DEM.
      const x=pos[A]*p+pos[B]*q+pos[C]*f,y=pos[A+1]*p+pos[B+1]*q+pos[C+1]*f,z=pos[A+2]*p+pos[B+2]*q+pos[C+2]*f
      if(!tree){
        const gain=attrs[A+2]*p+attrs[B+2]*q+attrs[C+2]*f
        const phase=attrs[A+1]*p+attrs[B+1]*q+attrs[C+1]*f
        if(gain>40&&(phase<89||phase>238))continue
        const width=type===2?7:16
        if(Math.abs((j+.5)*across/width-Math.round((j+.5)*across/width))>.41)continue
      }
      if(space.occupied(x,z)||space.nearLane(x,null,z)||space.nearRiver({x,z,c:1,s:0},tree?1.5:.45,tree?1.5:.45))continue
      const seed=Math.imul(j,1140671485)^Math.imul(k,733093)
      const rand=(Math.imul(seed^(seed>>>16),0x7feb352d)>>>0)/4294967296
      if(!tree&&margins[a]*p+margins[b]*q+margins[c]*f<95)continue
      const standing=type===1&&season===2
      const red=tints[A]*p+tints[B]*q+tints[C]*f,green=tints[A+1]*p+tints[B+1]*q+tints[C+1]*f
      const cut=standing&&red<.49&&red>green*1.12
      // Harvested terraces carry a few ties of straw. Avoid a line of
      // thin, nearly horizontal cutouts on a slope viewed from above.
      if(cut&&rand<.84)continue
      const height=(tree?3.4:type===2?.47:cut?.47:season===0?.43:.56)*(.69+.58*rand)
      const w=(tree?1.65:type===2?.69:cut?.26:.5)*(.74+.5*rand)
      const bx=pos[B]-pos[A],bz=pos[B+2]-pos[A+2],cx=pos[C]-pos[A],cz=pos[C+2]-pos[A+2]
      const area=bx*cz-bz*cx
      if(Math.abs(area)<1e-5)continue
      const angle=tree?rand*3.14:Math.atan2(bz*l-cz*r,bx*l-cx*r)+rand*1.9
      const bottom=y-(tree?.26:.087),top=y+height
      color.setScalar(.59+.5*rand)
      if(standing&&green>red*.94){color.r*=.27;color.g*=.76;color.b*=.45}
      if(!tree)color.multiplyScalar(.86)
      if(type===1&&season===0&&red>.39){color.r*=2.32;color.g*=1.32}
      const crossed=tree||rich&&rand>.35||full&&(type===2||rand>.84)
      for(let side=0;side<(crossed?2:1);side++){
        const a=angle+side*1.571,half=w*(side&&!tree?.79:1),dx=half*Math.cos(a),dz=half*Math.sin(a)
        // Follow the local tread across the strip. A horizontal card would
        // expose roots along its downhill edge even with a correct centre.
        const dy=tree?0:((dx*cz-dz*cx)*(pos[B+1]-pos[A+1])+(dz*bx-dx*bz)*(pos[C+1]-pos[A+1]))/area
        if(Math.abs(dy)>.54*half)continue
        const f=cut?.32:tree?1:.88
        batch.quad([x-dx,bottom-dy,z-dz],[x+dx,bottom+dy,z+dz],[x+dx*f,top+dy*f,z+dz*f],[x-dx*f,top-dy*f,z-dz*f],color,
          (type-1+.018)/3,0,(type-.018)/3,1)
      }
    }
  }
  if(!batch.pos.length)return
  const range=full?124:87
  const mat=distanceFade(vc(),range-37,range)
  mat.map=plants(season);mat.alphaTest=.38
  const mesh=batch.draw(scene,mat)
  mesh.name='crop detail'
  return visibleRelief(mesh.geometry,28,range)
}
