import * as T from 'three'

// Profiles are in the body's local coordinates, front to rear.
// Roof stations give longitudinal position, half-width and gutter height.
// Nose and tail dimensions are shared by the shell and its fitted fascias.
export const profiles=[
  {shift:-.022,radius:.34,nose:.72,tail:.901,waist:.825,haunch:.983,pillar:.409,
   roof:[[-.79,.78,0],[-.289,.693,1.224],[-.085,.654,1.321],[.2,.65,1.348],[.57,.659,1.342],[.78,.676,1.276],[1.33,.75,1.008],[1.51,.79,0]]},
  {shift:-.015,radius:.356,nose:.683,tail:.916,waist:.823,haunch:.988,pillar:.036,
   roof:[[-1.012,.787,0],[-.46,.677,1.201],[-.195,.656,1.308],[.17,.645,1.35],[.49,.646,1.341],[.76,.656,1.29],[1.47,.749,1.006],[1.716,.79,0]]},
  {shift:-.084,radius:.34,nose:.777,tail:.954,waist:.882,haunch:.969,pillar:.16,
   roof:[[-.78,.793,0],[-.291,.703,1.205],[-.103,.684,1.303],[.18,.672,1.347],[.636,.678,1.345],[.823,.694,1.296],[1.267,.755,1.039],[1.41,.794,0]]},
  {shift:-.02,radius:.348,nose:.69,tail:.934,waist:.833,haunch:.972,pillar:.018,
   roof:[[-1.06,.795,0],[-.54,.715,1.174],[-.283,.672,1.29],[.104,.649,1.352],[.472,.655,1.335],[.72,.671,1.276],[1.382,.751,1.03],[1.61,.796,0]]},
  {shift:.017,radius:.349,nose:.756,tail:.931,waist:.869,haunch:.965,pillar:.128,
   roof:[[-.924,.794,0],[-.396,.7,1.196],[-.192,.687,1.292],[.112,.68,1.342],[.638,.685,1.342],[.875,.693,1.29],[1.396,.765,1.027],[1.561,.794,0]]},
  {shift:.028,radius:.321,nose:.744,tail:.942,waist:.856,haunch:.974,pillar:.124,
   roof:[[-.936,.788,0],[-.392,.706,1.199],[-.153,.683,1.307],[.174,.674,1.352],[.544,.679,1.349],[.805,.692,1.282],[1.273,.737,1.067],[1.483,.781,0]]}
]
export const endZ=(sign,x)=>sign*(2.25-.10*(x/.92)**4)
const mix=(a,b,t)=>a+(b-a)*t
const clamp=x=>Math.max(0,Math.min(1,x))
function sample(list,z){
  const i=list.findIndex(a=>a[0]>=z)
  if(i<=0)return list[i===0?0:list.length-1]
  const a=list[i-1],b=list[i]
  return a.map((v,j)=>mix(v,b[j],(z-a[0])/(b[0]-a[0])))
}
// Shape-preserving Hermite interpolation keeps the design stations and
// horizontal tangents at arches and roof peaks, with no panel overshoot.
function loft(rows){
  const result=[]
  for(let i=0;i<rows.length-1;i++){
    const a=rows[i],b=rows[i+1],dz=b[0]-a[0]
    const count=Math.max(2,Math.ceil(dz/.145))
    result.push(a)
    for(let k=1;k<count;k++){
      const t=k/count,w=t*t*(3-2*t)
      result.push(a.map((v,j)=>{
        if(!j)return v+dz*t
        const slope=(l,r)=>(r[j]-l[j])/(r[0]-l[0])
        const tangent=(u,v)=>u*v>0?2*u*v/(u+v):0
        const m=slope(a,b)
        const left=i?tangent(slope(rows[i-1],a),m):m
        const right=rows[i+2]?tangent(m,slope(b,rows[i+2])):m
        return mix(v,b[j],w)+dz*t*(1-t)*((1-t)*left-t*right)
      }))
    }
  }
  result.push(rows.at(-1))
  return result
}
export function coachwork({fine,strip,line,box,paint,trim,black,glass,grey,alloy,model,shape,axles,sy,sz,radius}){
  const {nose,tail,waist,haunch,roof,pillar}=shape
  const [front,rear]=axles
  const coupe=model===0,limo=model===4,sharp=model===2
  const edge=sharp||limo?alloy:trim
  // Station layout: z, half-width, upper edge of the door, height at the fender.
  const design=[
    [-2.15,.92,nose,nose-.057],[-1.84,.949,nose+.064,.761],
    [front,.969,waist-.022,sharp?.839:.802],[-.88,.94,waist,waist-.069],
    [-.51,.926,waist+.003,waist-.08],[.22,limo?.942:.92,waist+.019,waist-.064],
    [.78,.947,waist+.042,waist-.027],[rear,haunch,tail-.028,tail-.068],
    [1.788,.971,tail-(model===3?.033:.012),tail-.063],[2.15,.92,tail,tail-.052]]
  const section=fine?loft(design):design
  const at=z=>sample(section,z)
  const deck=z=>at(z)[2]
  const frame=roof.map(([z,w,y])=>[z,w,y||deck(z)+.005])
  const cabin=fine?loft(frame):frame
  const baseWidth=.808
  const yc=radius/sy,rx=(radius+.032)/sz,ry=(radius+.032)/sy
  const stations=section.map(([z])=>z)
  const intervals=fine?30:16
  for(const z of axles)for(let i=0;i<=intervals;i++)stations.push(z-rx*Math.cos(i*Math.PI/intervals))
  const cuts=[...new Set(stations)].sort((a,b)=>a-b)
  const archAt=z=>{
    const d=Math.min(...axles.map(v=>Math.abs(z-v)))
    return d<=rx+.00001?yc+ry*Math.sqrt(Math.max(0,1-(d/rx)**2)):.173
  }
  const shoulder=(z,w,h,f)=>[[0,h+.016,z],[.558,h+.012,z],[baseWidth,h,z],
    [mix(baseWidth,w,.42),mix(h,f,.09),z],[mix(baseWidth,w,.76),mix(h,f,.35),z],
    [mix(baseWidth,w,.95),mix(h,f,.7),z],[w,f,z]]
  const mirror=(s,row)=>row.map(([x,y,z])=>[s*x,y,z])
  for(const s of [-1,1]){
    strip(paint,section.map(a=>mirror(s,shoulder(...a))))
    for(const sign of [-1,1]){
      const rim=shoulder(...at(sign*2.15))
      strip(paint,[rim,rim.map(([x,y])=>[x,y,endZ(sign,x)])].map(r=>mirror(s,r)))
    }
    // Cut actual openings around each tire. End the lower door panels at
    // the opening rather than running solid bodywork through the wheels.
    const wall=(z,minY)=>{const [,w,,f]=at(z)
      const sculpted=(model===1||model===3)?.052:.029
      return mirror(s,[[w,f,z],[w-.003,mix(f,minY,.14),z],[w-.013,mix(f,minY,.24),z],
        [w-sculpted,mix(f,minY,.68),z],[w-.008,minY,z]])}
    for(let i=1;i<cuts.length;i++){
      const a=cuts[i-1],b=cuts[i],arch=archAt((a+b)/2)>.2
      strip(paint,[wall(a,arch?archAt(a):.173),wall(b,arch?archAt(b):.173)])
    }
    for(const sign of [-1,1]){
      // Return the dark valance into the wheel opening.
      const z=sign===1?rear+rx:front-rx
      strip(trim,[[z,.208],[mix(z,sign*2.15,.72),.229],[sign*2.15,sign>0?.30:.235]].map(([pos,y])=>{
        const w=at(pos)[1]
        return mirror(s,[[w+.004,y,pos],[w,.166,pos],[.696,.163,pos]])
      }))
    }
    for(const z of axles){
      const flare=Array.from({length:21},(_,i)=>{
        const t=i===0?0:i===20?Math.PI:(i-1)*Math.PI/18
        return [0,.019,.049].map((r,j)=>{
          const p=z-(rx+r)*Math.cos(t),h=(i===0||i===20)?.174:yc+(ry+r)*Math.sin(t)
          return [s*(j===2?at(p)[1]-.009:.98-j*.004),h,p]
        })
      })
      strip(paint,flare)
      strip(black,flare.map(([p])=>[p,[s*.715,p[1],p[2]]]))
      strip(black,flare.map(([p])=>[[s*.715,p[1],p[2]],[s*.715,.17,p[2]]]))
    }
    const left=front+rx+.015,right=rear-rx-.012
    const trimLength=right-left
    box(trim,s*.916,.186,(left+right)/2,.087,.057,trimLength,.019)
    box(limo?alloy:paint,s*.934,.229,(left+right)/2,.045,limo?.019:.057,trimLength-.03,.01)
    // Rear door follows the forward edge of its wheel well.
    for(const pos of (coupe?[left+.04,pillar+.14]:[left+.042,pillar,.952])){
      const upper=Math.min(pos,right+.17),lower=Math.min(pos-.04,right-.052)
      const path=[0,.14,.24,.68,.9].map((t,j)=>{
        const z=mix(upper,lower,t*t*(3-2*t)),[,w,,f]=at(z)
        const depth=(model===1||model===3)?.052:.029
        const inset=[0,.003,.013,depth,.31*depth+.006][j]
        return [s*(w+.003-inset),mix(f,.173,t),z]
      })
      line(trim,path,.006,[0,0,1])
    }
    for(const z of coupe?[pillar-.11]:[pillar-.132,.778]){
      const [,w,,f]=at(z)
      box(trim,s*w,f-.055,z,.016,.033,.155,.008)
      box(sharp?alloy:paint,s*(w+.006),f-.051,z,.015,.024,.139,.006)
    }
    if(model===1||model===3){
      const z=left+.098
      strip(trim,[[.615,z-.065,z+.048],[.56,z-.082,z+.027],[.42,z-.071,z-.041]].map(([h,a,b])=>[[s*at(a)[1],h,a],[s*at(b)[1],h,b]]))
      if(model===3)for(let i=0;i<3;i++)box(alloy,s*.95,.592-i*.038,z-.016,.012,.011,.077)
    }

    // Crown, panoramic roof and the two windscreens share their edge vertices.
    const lid=([z,w,y])=>mirror(s,[[0,y+.025,z],[w-.085,y+.017,z],[w,y,z]])
    const windscreen=cabin.indexOf(frame[2]),hatch=cabin.indexOf(frame[5])
    strip(glass,cabin.slice(0,windscreen+1).map(lid))
    strip(model===1||model===3?glass:paint,cabin.slice(windscreen,hatch+1).map(lid))
    strip(glass,cabin.slice(hatch).map(lid))
    strip(paint,cabin.map(([z,w,y])=>mirror(s,[[w-.063,y+.022,z],[w+.01,y+.007,z],[w+.024,y-.013,z]])))
    // Split the side windows at the B-pillar and the painted rear sail.
    const end=mix(frame[5][0],frame[6][0],sharp?.68:coupe?.59:.876)
    const pane=z=>{
      const [,w,y]=sample(cabin,z),h=deck(z)
      return mirror(s,[[baseWidth,h-.01,z],[w+.018,y,z]])
    }
    const mid=.037
    for(const [a,b,material] of [[roof[0][0],roof[0][0]+.068,paint],[roof[0][0]+.068,pillar-mid,glass],[pillar-mid,pillar+mid,trim],[pillar+mid,end,glass],[end,roof[7][0],paint]]){
      const rows=[a,...cabin.map(r=>r[0]).filter(z=>a<z&&z<b),b].map(pane)
      strip(material,rows)
      if(material===paint)continue
      line(edge,rows.map(([[x,y,z]])=>[x+s*.005,y+.019,z]),limo?.022:.014)
      strip(edge,rows.map(([[x,h,z],[w,y]])=>[[w+s*.007,y-.008,z],[w+s*.014,y-.032,z]]))
    }
    if(!coupe){
      const z=end-.118
      const [[x,h],[u,y]]=pane(z)
      line(trim,[[x+s*.009,h+.019,z],[u+s*.011,y-.014,z-.041]],.025,[0,0,1])
    }
    const mirrorZ=roof[0][0]+.329
    box(trim,s*.865,waist+.061,mirrorZ,.205,.039,.056,.015).rotation.z=.27*s
    box(trim,s*.991,waist+.101,mirrorZ,.212,.105,.143,.045)
    box(model===3?trim:paint,s*.991,waist+.129,mirrorZ-.012,.223,.077,.135,.032)
    box(grey,s*.992,waist+.112,mirrorZ+.073,.171,.065,.009,.004)
    box(alloy,s*1.047,waist+.102,mirrorZ-.067,.087,.01,.029)
    // Mirror lenses, sill trim and recessed handle pockets.
    box(glass,s*.992,waist+.108,mirrorZ+.072,.173,.068,.012,.006)
    box(alloy,s*.951,.211,(left+right)*.5,.009,.009,trimLength-.08,.004)
    for(const z of coupe?[pillar-.11]:[pillar-.132,.778]){
      const [,w,,f]=at(z)
      box(trim,s*(w-.005),f-.062,z,.014,.048,.179,.007)
    }
    // Two shallow stamped hood creases.
    strip(paint,section.filter(a=>a[0]<=-.87).map(([z,,h])=>{
      const x=mix(.55,.726,(z+2.15)/1.27)
      return mirror(s,[[x-.062,h+.005,z],[x,h+.026,z],[x+.035,h+.004,z]])
    }))
  }
  box(black,0,.171,0,1.44,.042,4.26)
  // Rear screen heater and centre brake lamp track this car's glass slope.
  const screen=t=>sample(cabin,mix(frame[5][0],frame[7][0],t))
  for(let i=1;i<9;i++){
    const [z,w,y]=screen(i/9)
    line(grey,[[-w+.083,y+.02,z],[0,y+.029,z],[w-.083,y+.02,z]],.003,[0,1,1])
  }
  const [z,,y]=screen(sharp?.79:.17)
  box(trim,0,y+.032,z+.008,.478,.029,.034,.009)
  const stop=box(new T.MeshBasicMaterial({color:0xff4838}),0,y+.037,z+.025,.438,.018,.015)
  stop.visible=false
  if(model!==1){
    const [z,,h]=frame[4]
    box(paint,0,h+.043,z-.053,.05,.071,.128,.019).rotation.x=.34
  }
  return stop
}
