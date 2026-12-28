import * as T from 'three'

// All joint rotations are performed on local vertices before the actor's
// road transform. The static geometry can also be rendered without skinning.
// stride = joint, local pivot y,z, signed side (or wheel turns per cycle).
export const streetAttributes=`
attribute vec4 stride;
vec2 streetKnee(vec2 hip,vec2 ankle){
  vec2 d=ankle-hip;
  float r=dot(d,d);
  return hip+.5*d+vec2(-d.y,d.x)*sqrt(max(0.,.175561/r-.25));
}
vec2 streetTurn(vec2 v,vec2 from,vec2 to){
  vec2 axis=vec2(dot(from,to),from.x*to.y-from.y*to.x)/dot(from,from);
  return mat2(axis,vec2(-axis.y,axis.x))*v;
}
`

export const streetMotion=`
{
  float bone=stride.x;
  vec2 pivot=stride.yz;
  float side=stride.w;
  if(bone>8.5){
    float angle=-phase*side;
    vec2 axis=vec2(cos(angle),sin(angle));
    transformed.yz=pivot+mat2(axis,vec2(-axis.y,axis.x))*(transformed.yz-pivot);
  }else if(bone>0.5){
    float shift=(fract(phase*.318309886)-.5)*.58;
    float drop=shift*shift*.62*effort;
    if(bone<1.5||bone==5.){
      if(bone==5.){
        float swing=-.384*cos(phase)*side*effort;
        vec2 axis=vec2(cos(swing),sin(swing));
        transformed.yz=pivot+mat2(axis,vec2(-axis.y,axis.x))*(transformed.yz-pivot);
      }
      transformed.y-=drop;
    }else{
      bool bike=bone>5.5;
      vec2 hip=bike?vec2(.968,.20):vec2(.923,0.);
      vec2 foot=bike?vec2(.378,.13):vec2(.093,0.);
      vec2 knee=streetKnee(hip,foot);
      vec2 h=hip,f=foot;
      if(bike){
        // The odometer freezes at a stop. Keep both shoes locked to the
        // pedals even when the rider coasts to rest part-way through a turn.
        f+=side*.155*vec2(cos(phase),-sin(phase));
      }else{
        // Constant-speed support phase plants the foot against moving ground.
        float beat=fract(phase*.159154943+(side<0.?.5:0.))*2.;
        float travel=beat<1.?beat:1.-smoothstep(1.,2.,beat);
        float lift=max(0.,-sin(phase)*side);
        h.x-=drop;
        f+=effort*vec2(.125*lift*lift,.58*(travel-.5));
      }
      vec2 k=streetKnee(h,f);
      float part=bike?bone-4.:bone;
      if(part<2.5)transformed.yz=h+streetTurn(transformed.yz-hip,knee-hip,k-h);
      else if(part<3.5)transformed.yz=k+streetTurn(transformed.yz-knee,foot-knee,f-k);
      else transformed.yz+=f-foot;
    }
  }
}
`

const shirts=[0xb95339,0x486690,0xd19b36,0x46776c,0xad6061,0xd3c7ad,0x353e45,0x746485]
const dark=0x253144, sole=0xeff0ea, tyre=0x202327, metal=0xb6c8cc
const P=(x,y,z)=>new T.Vector3(x,y,z)
const still=[0,0,0,0]
const TAU=Math.PI*2

export function streetPerson(kind,variant=0,lite=false){
  const id=variant&7,shirt=shirts[id],skin=[0xd59c78,0xe4b792,0xc89166,0xf0c3a0][id%4]
  const bike=kind==='bike',scooter=kind==='scooter',rack=kind==='cycleRack',walk=kind==='walk'
  const seated=bike||scooter
  const xyz=[],rgb=[],index=[],stride=[]
  const tint=new T.Color()
  function vertex(v,c,rig){
    tint.setHex(c)
    xyz.push(v.x,v.y,v.z);rgb.push(tint.r,tint.g,tint.b);stride.push(...rig)
    return xyz.length/3-1
  }
  function link(a,b,n){
    for(let j=0;j<n;j++){
      const k=(j+1)%n
      index.push(a+j,b+j,a+k,a+k,b+j,b+k)
    }
  }
  function cap(a,n,flip){
    for(let j=1;j<n-1;j++)index.push(a,a+j+(flip?1:0),a+j+(flip?0:1))
  }
  // Elliptical rings (y, centre z, radius x, radius z).
  function shell(rows,c,rig=still,n=lite?4:6,x=0){
    let last
    for(const [y,z,w,d,tone=c] of rows){
      const start=xyz.length/3
      for(let j=0;j<n;j++){
        const a=(j+.5)*TAU/n
        vertex(P(x+w*Math.cos(a),y,z+d*Math.sin(a)),tone,rig)
      }
      if(last==null)cap(start,n,false)
      else link(last,start,n)
      last=start
    }
    cap(last,n,true)
  }
  function rod(a,b,r,t,c,rig=still,n=lite?3:4,closed=false){
    const line=b.clone().sub(a).normalize()
    const u=P(0,0,1)
    if(Math.abs(line.z)>.9)u.set(0,1,0)
    u.cross(line).normalize()
    const v=new T.Vector3().crossVectors(u,line)
    const start=xyz.length/3
    for(const [base,size] of [[a,r],[b,t]])for(let j=0;j<n;j++){
      const theta=TAU*(j+.5)/n
      vertex(base.clone().addScaledVector(u,size*Math.cos(theta)).addScaledVector(v,size*Math.sin(theta)),c,rig)
    }
    link(start,start+n,n)
    if(closed){cap(start,n,false);cap(start+n,n,true)}
  }
  function block(x,y,z,w,h,d,c,rig=still){
    shell([[y-h/2,z,.707*w,.707*d],[y+h/2,z,.707*w,.707*d]],c,rig,4,x)
  }
  function shoe(p,rig){
    const row=(y,z,w,d,c)=>{
      const first=xyz.length/3
      for(const [s,t] of [[1,1],[-1,1],[-1,-1],[1,-1]])
        vertex(P(p.x+s*w,p.y+y,p.z+z+d*t),c,rig)
      return first
    }
    const base=row(-.09,-.051,.053,.117,sole)
    cap(base,4,false)
    const soleTop=lite?base:row(-.066,-.051,.053,.117,sole)
    if(!lite)link(base,soleTop,4)
    const top=row(.024,.001,.049,.055,id%3?dark:0x5b4535)
    link(soleTop,top,4)
    cap(top,4,true)
  }
  // Overlapping tapered segments leave room for the knee and elbow to flex.
  function segment(a,b,r,t,c,rig){
    const d=b.clone().sub(a).normalize()
    rod(a.clone().addScaledVector(d,-r*.38),b.clone().addScaledVector(d,t*.35),r,t,c,rig,lite?3:4,true)
  }
  function person(){
    const coat=id===3||id===6
    const pants=[dark,0x75665c,0x243044,0x354957][id%4]
    const hair=[0x282523,0x51392d,0x1e2225,0x332c29][id%4]
    const body=walk?[1,0,0,0]:still
    const hip=bike?P(0,.968,.20):scooter?P(0,.814,.166):P(0,.923,0)
    const z=hip.z,y=hip.y,lean=bike?-.285:scooter?-.076:-.019
    const h=y+(bike?.408:.491),head=z+lean+(bike?-.072:-.014)
    const w=[.222,.198,.205,.194,.201,.209,.224,.191][id]
    const hem=y-(coat?.102:.044),zip=id===1||coat
    const seam=new T.Color(shirt).multiplyScalar(.51).getHex()
    const torso=[[hem,z,w,.147,seam],[h-.048,z+lean,w*1.09,.123],[h+.023,z+lean,w*.49,.083]]
    if(!lite)torso.splice(1,0,[hem+.037,z,w*1.01,.145],[y+.125,z+lean*.26,w*.855,.121],[h-.172,z+lean*.73,w*.988,.139])
    shell(torso,shirt,body, lite?4:8)
    rod(P(0,h-.045,z+lean),P(0,h+.124,head),.074,.068,skin,body)
    const face=[[h+.073,head-.037,.067,.069],[h+.226,head,.101,.108]]
    if(!lite)face.splice(1,0,[h+.118,head-.016,.098,.106],[h+.159,head-.011,.107,.113])
    shell(face,skin,body,lite?4:8)
    const hat=seated||id===2
    const capRows=[[h+.205,head+.005,hat?.135:.113,hat?.14:.134],[h+(hat?.323:.304),head+.008,.064,.066]]
    if(!lite)capRows.splice(1,0,[h+.25,head,hat?.13:.112,hat?.139:.125])
    shell(capRows,hat?(id%2?sole:0xe2b042):hair,body,lite?4:8)
    if(!lite){
      // Clothing and facial accents move on the torso bone. Use strips
      // for thin details so they remain in the original street draw.
      function patch(a,b,c,d,tone){
        const k=xyz.length/3
        for(const v of [a,b,c,d])vertex(P(...v),tone,body)
        index.push(k,k+1,k+2,k,k+2,k+3)
      }
      if(hat)block(0,h+.212,head-.123,.172,.016,.104,dark,body)
      else shell([[h+.121,head+.074,.093,.064],[h+.218,head+.047,.115,.087]],hair,body,6)
      if(!hat&&id%2)rod(P(0,h+.206,head+.123),P(0,h+.024,head+.153),.045,.028,hair,body,5,true)
      const pack=!seated&&id%3===0
      if(pack){
        shell([[h-.336,z+.148,.128,.065],[h-.107,z+.129,.159,.097],[h-.052,z+.124,.102,.05]],0x485658,body)
        block(0,h-.248,z+.222,.191,.094,.042,0x67777a,body)
      }
      if(zip){
        for(let j=1;j<torso.length;j++){
          const n=([y,z,,d],s)=>[s*.006,y,z-.932*d]
          patch(n(torso[j-1],1),n(torso[j-1],-1),n(torso[j],-1),n(torso[j],1),0x999b99)
        }
      }
      shell([[h+.006,z+lean,.123,.103],[h+(zip?.061:.028),z+lean,.087,.088]],seam,body)
      for(const s of [-1,1]){
        if(pack){
          const strap=(x,y,d)=>[s*x,h+y,z+d]
          patch(strap(.126,-.032,.129),strap(.087,-.032,.129),strap(.086,.033,-.072),strap(.126,.02,-.072),dark)
          patch(strap(.086,.033,-.072),strap(.126,.02,-.072),strap(.19,-.257,-.076),strap(.158,-.257,-.101),dark)
        }
        const p=(x,delta,depth)=>[s*x,h+delta,head-depth]
        patch(p(.018,.18,.118),p(.057,.18,.11),p(.05,.188,.112),p(.02,.186,.118),hair)
        patch(p(.022,.159,.119),p(.048,.16,.116),p(.046,.171,.116),p(.023,.17,.119),hair)
        patch(p(0,.111,.118),p(.024,.113,.117),p(.02,.119,.117),p(0,.118,.118),0x985b4a)
        patch(p(.09,.139,.026),p(.119,.143,.007),p(.116,.174,.006),p(.093,.171,.021),skin)
        patch(p(.095,.162,.04),p(.107,.146,-.039),p(.112,.224,-.046),p(.094,.224,.076),hair)
      }
      rod(P(0,h+.155,head-.109),P(0,h+.136,head-.134),.018,.009,skin,body,3,true)
    }
    if(!lite||seated)shell([[y-.085,z,.171,.124],[y+.022,z,.178,.114]],pants,body,lite?4:6)
    for(const side of [-1,1]){
      const x=side*.106
      const ankle=bike?P(x,.378,.13):scooter?P(side*.139,.235,-.073):P(x,.093,0)
      const upper=P(x,y,z),d=ankle.clone().sub(upper)
      const bend=Math.sqrt(Math.max(0,.419**2/d.lengthSq()-.25))
      const knee=upper.clone().lerp(ankle,.5).add(P(0,-d.z*bend,d.y*bend))
      const leg=k=>walk||bike?[k+(bike?4:0),0,0,side]:still
      segment(upper,knee,.099,.075,pants,leg(2))
      segment(knee,ankle,.077,.049,pants,leg(3))
      shoe(ankle,leg(4))
      const arm=walk?[5,h-.04,z+lean,side]:still
      const a=P(w*side*.84,h-.04,z+lean)
      const phone=!seated&&!walk&&side===1&&(id===2||id===5)
      const elbow=seated?P(.251*side,h-.214,z+lean-.162):P(side*(w+.027),h-.294,z+(phone?-.098:.023))
      const hand=bike?P(side*.259,1.018,-.438):scooter?P(side*.275,1.058,-.417):phone?P(.106,h-.166,-.253):P(side*(w+.021),h-.539,z-(id%2?.128:.061))
      segment(a,elbow,.075,.056,shirt,arm)
      segment(elbow,hand,.062,.041,zip?shirt:skin,arm)
      if(!lite){
        const cuff=zip?hand:a.clone().lerp(elbow,.84)
        rod(cuff,cuff.clone().lerp(zip?elbow:a,.115),zip?.045:.064,zip?.049:.065,seam,arm,5)
        rod(hand,hand.clone().add(phone?P(-.047,.011,.022):P(0,-.078,-.019)),.044,.031,skin,arm,5,true)
        if(phone)block(.07,h-.123,-.222,.07,.126,.015,0x1b2026,arm)
      }
    }
  }
  if(!rack)person()
  if(rack||seated)vehicle()
  function vehicle(){
    const radius=scooter?.24:.33,base=scooter?.566:.535
    const frame=shirts[(id+3)%8]
    const tube=(a,b,r=.021,c=frame)=>rod(a,b,r,r,c,still,3)
    for(const side of [-1,1]){
      const z=base*side,turn=rack?still:[9,radius,z,scooter?1:2]
      const segments=lite?9:16,thick=scooter?.091:.048
      const start=xyz.length/3
      // Triangular tyre section, with the front bead visible head on.
      for(let j=0;j<segments;j++){
        // An odd-sided mobile tyre must also have a vertex at ground level.
        const angle=TAU*(j+(segments%2)*.5)/segments
        for(const k of [0,1,-1]){
          const r=radius-(k?thick:0)
          vertex(P(thick*k*.64,radius+r*Math.cos(angle),z+r*Math.sin(angle)),k&&scooter?dark:tyre,still)
        }
        link(start+j*3,start+(j+1)%segments*3,3)
      }
      // A smooth circular tyre is visually stationary. Rotate only the
      // spokes and reflector, keeping low-poly contact patches still.
      for(let j=0;j<(lite?2:scooter?3:5);j++){
        const a=j*Math.PI/(lite?2:scooter?3:5),cs=Math.cos(a),sn=Math.sin(a)
        const k=xyz.length/3,t=scooter?.016:.004
        for(const [u,v] of [[-1,-1],[-1,1],[1,1],[1,-1]]){
          const length=(radius-.8*thick)*u
          vertex(P(0,radius+cs*length-v*t*sn,z+sn*length+v*t*cs),metal,turn)
        }
        index.push(k,k+1,k+2,k,k+2,k+3)
      }
      if(!lite){
        rod(P(-.057,radius,z),P(.057,radius,z),scooter?.079:.031,scooter?.079:.031,metal,still,4,true)
        if(!scooter)block(0,radius*1.68,z,.028,.072,.024,0xffb821,turn)
      }
    }
    const front=P(0,radius,-base),rear=P(0,radius,base)
    if(scooter){
      block(0,.107,0,.328,.087,.656,dark)
      shell([[.15,.234,.174,.203],[.398,.244,.221,.305],[.683,.259,.174,.256]],frame)
      shell([[.665,.234,.18,.319],[.732,.22,.178,.306]],tyre)
      tube(front,P(0,.594,-.459),.052,metal)
      tube(P(0,.614,-.458),P(0,1.055,-.417),.047,metal)
      tube(rear,P(0,.25,.312),.062,tyre)
      shell([[.133,-.262,.151,.108],[.694,-.433,.202,.118]],frame)
      tube(P(-.319,1.059,-.417),P(.319,1.059,-.417),.029,tyre)
      block(0,1.01,-.438,.289,.141,.145,frame)
      if(!lite){
        block(0,1.021,-.518,.162,.076,.023,0xfff6d2)
        block(0,.609,.515,.193,.076,.051,0xcc2521)
        block(0,.493,.545,.133,.091,.021,0xc6dbd4)
        for(const s of [-1,1]){
          const tip=P(s*.315,1.259,-.446)
          tube(P(s*.191,1.052,-.417),tip,.011,metal)
          block(tip.x,tip.y,tip.z,.101,.073,.04,tyre)
        }
      }
    }else{
      const axle=P(0,.31,.055),seat=P(0,.85,.204),stem=P(0,.808,-.454),handle=P(0,1.018,-.438)
      tube(rear,axle);tube(axle,seat);tube(axle,stem)
      tube(P(0,.747,.176),stem,.018);tube(front,stem,.023);tube(stem,handle,.018,metal)
      tube(P(-.312,handle.y,handle.z),P(.312,handle.y,handle.z),.021,tyre)
      tube(rear,P(0,.746,.174),.016)
      block(0,.871,.203,.167,.058,.255,tyre)
      for(const s of [-1,1]){
        if(!lite)tube(P(.06*s,.33,.535),P(.06*s,.31,.055),.011,metal)
        const pivot=[9,.31,.055,1]
        if(!rack){
          // Bind crank points straight up. The pedal oscillator rotates it
          // to the same orbit as the foot at either side of the bottom bracket.
          const a=P(s*.091,.31,.055),b=P(s*.091,.31+s*.155,.055)
          rod(a,b,.019,.013,metal,pivot,3)
          if(!lite)rod(b,P(s*.164,b.y,b.z),.021,.021,dark,pivot,3)
        }else tube(P(s*.083,.31,.055),P(s*.083,.31,.055-s*.16),.018,metal)
      }
      if(!lite){
        rod(P(-.098,.31,.055),P(.098,.31,.055),.042,.042,dark,still,5,true)
        block(0,.904,-.478,.061,.059,.054,sole)
        block(0,.79,.256,.057,.042,.043,0xeb3d25)
        if(rack)tube(P(0,.325,.29),P(.169,.009,.423),.016,tyre)
      }
    }
  }
  const g=new T.BufferGeometry()
  for(const [name,data,n] of [['position',xyz,3],['color',rgb,3],['stride',stride,4]])
    g.setAttribute(name,new T.Float32BufferAttribute(data,n))
  g.setIndex(index);g.computeVertexNormals()
  return g
}
