import * as T from 'three'

// A shared cutout atlas, baked once per session. Each near spray has its
// own stems, lit leaf tips and shaded undergrowth. Far trees use the same
// shapes at a different scale, so their outlines survive the LOD blend.
const tau=2*Math.PI
function foliage(c,w){
  const side=w/4
  let state=6743
  const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  const ink=v=>'rgb('+v+' '+v+' '+v+')'
  const stroke=(x,y,u,v,r)=>{
    c.lineWidth=r;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
  }
  function leaf(x,y,r,a){
    c.beginPath();c.ellipse(x,y,r,r*.51,a,0,tau);c.fill()
  }
  for(let k=0;k<8;k++){
    c.save();c.translate(k%4*side,Math.floor(k/4)*side);c.scale(side/256,side/256)
    c.beginPath();c.rect(7,7,242,242);c.clip()
    if(k===7){c.fillStyle='#fff';c.fillRect(0,0,256,256)}
    else if(k===3){
      for(let i=0;i<38;i++){
        const x=95+random()*66,y=25+random()*165,d=2*random()-1
        c.fillStyle=ink(121+Math.floor(random()*133))
        c.beginPath();c.moveTo(x-3,239);c.quadraticCurveTo(x,147,x+86*d,y)
        c.quadraticCurveTo(x+6,147,x+3,239);c.fill()
      }
    }else if(k===6){
      // Fine twigs for the last fork of each leafless branch.
      c.strokeStyle='#faf9f4';c.lineCap='round'
      function split(x,y,a,length,r){
        const u=x+Math.sin(a)*length,v=y-Math.cos(a)*length
        stroke(x,y,u,v,r)
        if(length<15)return
        split(u,v,a+random()*.63-.17,length*.71,r*.68)
        split(u,v,a-random()*.7-.07,length*.72,r*.72)
        if(random()>.7)split(u,v,a+.83,length*.55,r*.71)
      }
      split(128,239,-.08,69,8.5)
    }else if(k===2||k===5){
      c.strokeStyle='#bebeb8';stroke(128,238,129,20,k===2?4:7)
      const layers=k===2?14:28
      for(let j=0;j<layers;j++){
        const t=j/layers,y=206-184*t
        for(const s of [-1,1]){
          const radius=(.74+random()*.29)*106*(k===2?Math.sin((t+.16)*2.47):1-.92*t)
          const light=105+Math.floor(random()*60+t*56)
          for(let n=0;n<34;n++){
            const f=random(),x=128+s*radius*f,h=y+f*(24-16*t)-random()*11
            c.fillStyle=ink(Math.min(255,light+Math.floor(random()*62)))
            leaf(x,h,k===2?5+random()*10:4+random()*6,s*(random()-.28))
          }
        }
      }
    }else{
      const far=k===4
      const count=far?71:34
      const bunch=[]
      for(let i=0;i<count;i++){
        const a=i*2.4,r=(90+9*Math.sin(i*2.795))*Math.sqrt(i/count)
        bunch.push([126+Math.sin(a)*r,125+Math.cos(a)*r*.91,.7+random()*.42])
      }
      bunch.sort((a,b)=>b[1]-a[1])
      for(const [x,y,size] of bunch){
        const shade=103+(1-y/256)*60+random()*39
        const width=(far?21:26)*size
        c.fillStyle=ink(Math.floor(shade*.81))
        leaf(x,y,width*.89,random()*.8)
        for(let j=0;j<(far?30:42);j++){
          const a=random()*tau,d=width*Math.sqrt(random()),h=d*Math.cos(a)
          const brightness=Math.min(255,Math.floor(shade-1.31*h+random()*66))
          c.fillStyle=ink(brightness)
          leaf(x+Math.sin(a)*d,y+h,(far?3:4)+random()*(far?4:6),a+.7)
        }
      }
    }
    c.restore()
  }
}

// Geometry is normalised to tree height. Trunk and crown occupy a single
// indexed stream. UVs in the white square leave the bark tint untouched.
function tree(type,tier,winter,far=false){
  const lite=tier===0,rich=tier>=2
  const xyz=[],rgb=[],uv=[],normals=[],indices=[]
  function point(x,y,z,nx,ny,nz,u,v,tile,tint){
    xyz.push(x,y,z)
    const mag=Math.hypot(nx,ny,nz)||1
    normals.push(nx/mag,ny/mag,nz/mag)
    rgb.push(...tint)
    uv.push((tile%4+.023+u*.954)/4,1-(Math.floor(tile/4)+.023+(1-v)*.954)/2)
  }
  const bark=s=>[.19*s,.132*s,2+.083*s]
  function limb(a,b,r,t,n=3){
    const dir=b.clone().sub(a).normalize()
    const side=new T.Vector3(-dir.y,dir.x,0).normalize()
    const cross=new T.Vector3().crossVectors(side,dir)
    const start=xyz.length/3
    for(let i=0;i<n;i++){
      const v=side.clone().multiplyScalar(Math.sin(tau*i/n)).addScaledVector(cross,Math.cos(tau*i/n))
      for(const [p,size] of [[a,r],[b,t]]){
        const q=p.clone().addScaledVector(v,size)
        point(q.x,q.y,q.z,v.x,v.y,v.z,.5,.5,7,bark(.61+.5*q.y))
      }
      const k=start+i*2,j=start+(i+1)%n*2
      indices.push(k,k+1,j,j,k+1,j+1)
    }
  }
  function spray(p,w,h,angle,tilt,tile,tone=1){
    const sx=Math.sin(angle),cx=Math.cos(angle),slope=Math.sin(tilt),rise=Math.cos(tilt)
    const k=xyz.length/3
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
      const a=(u-.5)*w,b=(v-.5)*h
      const x=p.x+a*cx-b*sx*slope,z=p.z+a*sx+b*cx*slope,y=p.y+b*rise
      const light=tone*(v?1.49:.76)
      const color=tile===6?bark(.94):[light,light,light*(v?.87:1)]
      point(x,y,z,x+.24*a*cx,(far?.86:.275)+v*.22,z+.24*a*sx,u,v,tile,color)
    }
    indices.push(k,k+1,k+2,k,k+2,k+3)
  }
  const V=(x,y,z)=>new T.Vector3(x,y,z)
  const root=V(0,-.095,0),top=V(.012,.79,-.021)
  if(type===2||type===3){
    const shrub=type===3
    for(let j=0;j<(shrub?lite?4:7:lite?2:4);j++){
      const a=j*2.4,r=shrub?.24:.067
      spray(V(r*Math.sin(a),shrub?.31:.27,r*Math.cos(a)),shrub?1.13:.43,shrub?.96:.76,a,.22*Math.cos(j*7),shrub?j%2:3)
    }
  }else if(far){
    const pine=type===1
    if(!pine)limb(root,V(0,.59,0),.022,.009)
    const count=lite?2:3
    for(let i=0;i<count;i++){
      const angle=i*Math.PI/count
      const bare=winter&&!pine
      spray(V(0,pine?.51:.655,0),pine?.58:bare?.73:.72,pine?1.22:.825,angle,.18*Math.sin(i*3.8),pine?5:bare?6:4)
    }
  }else if(type===1){
    limb(root,V(0,.956,0),.025,.004,lite?4:6)
    const layers=lite?6:rich?14:10
    for(let j=0;j<layers;j++){
      const f=j/layers,a=j*2.4,r=.126*(1-f)
      const p=V(r*Math.cos(a),.325+.58*f,r*Math.sin(a))
      const width=.44-.28*f
      spray(p,width,.415-.136*f,a+.4,.68,2,.86+.27*f)
      spray(p,width,.356-.17*f,a+1.88,-.46,2)
      if(rich)limb(V(0,.377+.58*f,0),p,.008,.003)
    }
    for(const a of [0,1.57])spray(V(0,.818,0),.226,.49,a,0,5)
  }else{
    const street=type===6,tall=type===5
    const height=street?.36:tall?.28:.216
    const joint=V(-.006,height,.013)
    limb(root,joint,street?.024:.029,.016,lite?4:7)
    limb(joint,top,.017,.006,lite?4:6)
    const count=lite?5:rich?10:7
    for(let j=0;j<count;j++){
      const t=j/count,a=j*2.4+.24*Math.sin(j*17.4)
      const r=(tall?.092:street?.224:.207)*(.87+.19*Math.sin(j*13.7))*(1-.46*t)
      const base=joint.clone().lerp(top,t*.78)
      const mid=V(.64*r*Math.cos(a),base.y+.082,.64*r*Math.sin(a))
      const tip=V(r*Math.cos(a+.13),height+.188+t*(.69-height),r*Math.sin(a+.13))
      const w=tall?.235:.403-.092*t,h=tall?.39:.323
      if(lite)limb(base,tip,.012,.004)
      else{
        limb(base,mid,.014-.007*t,.009)
        limb(mid,tip,.01,.003)
      }
      if(!lite&&(rich||winter)){
        const fork=V(tip.x+.096*Math.sin(a),tip.y+.035,tip.z-.096*Math.cos(a))
        limb(mid,fork,.006,.002)
        spray(fork,w*.67,h*.76,a-.86,.51,winter?6:j%2,.88)
      }
      if(winter)tip.y+=.116
      spray(tip,w,h,a,.32,winter?6:j%2,.79+.32*t)
      spray(tip,w*.91,h,a+1.6,-.41,winter?6:(j+1)%2,.89+.22*t)
      if(!winter&&!lite)spray(tip,w,h*1.09,a+2.16,1.18,1,.89+.25*t)
    }
    for(const a of [0,1.57])spray(V(0,.86,0),tall?.23:.354,.34,a,.24,winter?6:0)
  }
  const g=new T.BufferGeometry()
  for(const [name,array,n] of [['position',xyz,3],['normal',normals,3],['color',rgb,3],['uv',uv,2]])
    g.setAttribute(name,new T.Float32BufferAttribute(array,n))
  g.setIndex(indices)
  return g
}

export function woodland(near,material,tier,season,cachedMap){
  const winter=season===3
  for(let k=0;k<near.length;k++){
    if(!near[k])near[k]=tree(k,tier,winter)
    else{
      const uv=new Float32Array(near[k].attributes.position.count*2)
      for(let j=0;j<uv.length;j+=2){uv[j]=.875;uv[j+1]=.25}
      near[k].setAttribute('uv',new T.BufferAttribute(uv,2))
    }
  }
  material.map=cachedMap('tree foliage',1024,512,foliage)
  material.map.anisotropy=1
  material.alphaTest=.34
  material.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      if(color.b>1.8) vColor.rgb=vec3(color.rg,color.b-2.);
      else{
        float l=dot(vColor.rgb,vec3(.24,.64,.12));
        vColor.rgb=mix(vColor.rgb,vec3(l),.13);
      }`)
    // Normals are radial from the crown, independent of which side of
    // a leaf spray the camera sees. Do not flip them on the back face.
    // Generated mipmaps sample black outside the leaf. Unpremultiply
    // that filtered edge before applying light to avoid dark outlines.
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      diffuseColor.rgb/=max(.58,diffuseColor.a);`)
    .replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      if(vMapUv.x<.75||vMapUv.y>.5)normal*=faceDirection;`)
  }
  return [tree(0,tier,winter,true),tree(1,tier,winter,true)]
}
