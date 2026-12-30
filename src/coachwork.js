import {silhouettes} from './lineup.js'
import * as T from 'three'

// Longitudinal stations in the scaled chassis frame. Glazing is registered
// to the axles using the side elevations of each car. A station holds the
// fore/aft coordinate, half-width and gutter height. The end heights are
// evaluated on the deck. pillar, rake, quarter and tip define the side cut.
export const profiles=[
  {shift:-.022,radius:.34,nose:.72,tail:.901,waist:.846,haunch:.98,pillar:.367,rake:.077,quarter:.78,tip:1.066,
   roof:[[-.92,.797,0],[-.484,.728,1.155],[-.181,.671,1.291],[.137,.649,1.351],[.459,.651,1.347],[.674,.665,1.304],[1.11,.74,1.074],[1.424,.791,0]]},
  // Xiaomi SU7. Continuous glass roof, a low rounded backlight and short boot.
  {shift:-.015,radius:.356,nose:.683,tail:.916,waist:.889,haunch:.986,pillar:.256,rake:.089,quarter:1.079,tip:1.327,
   roof:[[-.955,.783,0],[-.502,.72,1.141],[-.136,.657,1.289],[.211,.643,1.353],[.502,.643,1.344],[.799,.663,1.298],[1.396,.744,1.088],[1.772,.791,0]]},
  // CT5. Set-back canopy and an upswept, chrome-framed rear quarter.
  {shift:-.084,radius:.34,nose:.777,tail:.954,waist:.932,haunch:.973,pillar:.214,rake:.079,quarter:.942,tip:1.373,
   roof:[[-.898,.789,0],[-.532,.744,1.178],[-.21,.703,1.311],[.063,.684,1.373],[.582,.686,1.378],[.865,.702,1.332],[1.336,.754,1.174],[1.728,.792,0]]},
  // Seal. Arched side glass over a rising sill and a pointed rear light.
  {shift:-.02,radius:.348,nose:.69,tail:.934,waist:.907,haunch:.978,pillar:.192,rake:.102,quarter:1.114,tip:1.442,
   roof:[[-1.045,.794,0],[-.473,.723,1.178],[-.137,.678,1.299],[.179,.652,1.369],[.563,.651,1.39],[.924,.683,1.345],[1.442,.749,1.155],[1.786,.795,0]]},
  // Han EV. Long greenhouse, high haunch and a broad brushed sill.
  {shift:.017,radius:.349,nose:.756,tail:.931,waist:.942,haunch:.974,pillar:.25,rake:.084,quarter:1.116,tip:1.454,
   roof:[[-.993,.797,0],[-.52,.732,1.191],[-.175,.687,1.325],[.198,.673,1.39],[.573,.677,1.395],[.877,.694,1.351],[1.414,.746,1.171],[1.76,.795,0]]},
  // Luxgen5. Raised rear belt line with a more upright three-box tail.
  {shift:.028,radius:.321,nose:.744,tail:.942,waist:.887,haunch:.972,pillar:.186,rake:.066,quarter:.991,tip:1.257,
   roof:[[-1.027,.793,0],[-.548,.743,1.187],[-.207,.688,1.319],[.135,.669,1.386],[.56,.678,1.409],[.827,.695,1.361],[1.256,.74,1.161],[1.523,.793,0]]}
]
// IDs 6–9 belong to commercial vehicles.
profiles.push(null,null,null,null,...silhouettes)
// Shape the rise from the fascia lip to the windscreen, independently
// of the front axle. Press lines across the bonnet are local relief.
// Heights and lateral offsets are in the unscaled coachwork frame.
profiles[10].hood={bow:.18,centre:-.002,rib:.009,span:.115,shoulder:.70} // Ti7
profiles[11].hood={bow:-.14,centre:.001,rib:.007,span:.086,shoulder:.64} // Tank 300
profiles[14].hood={bow:-.09,centre:.002,rib:0,span:.19,shoulder:.675}  // i6
profiles[17].hood={bow:.50,centre:.001,rib:.012,span:.132,shoulder:.715} // ES8
profiles[18].hood={bow:.26,centre:.002,rib:.004,span:.16,shoulder:.687}  // M7
export const endZ=(sign,x)=>sign*(2.25-.10*(x/.92)**4)
const mix=(a,b,t)=>a+(b-a)*t
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const t=clamp(x);return t*t*(3-2*t)}
export function bonnetHeight(shape,z,outer=false){
  const lip=outer?-2.15:-2.25
  const t=clamp((z-lip)/(shape.roof[0][0]-lip))
  const a=shape.nose-(outer?.057:0),b=shape.waist-(outer?.048:0)
  return mix(a,b,t+shape.hood.bow*t*(1-t))
}
function sample(list,z){
  const i=list.findIndex(a=>a[0]>=z)
  if(i<=0)return list[i===0?0:list.length-1]
  const a=list[i-1],b=list[i]
  return a.map((v,j)=>mix(v,b[j],(z-a[0])/(b[0]-a[0])))
}
// Shape-preserving Hermite interpolation keeps the design stations and
// horizontal tangents at arches and roof peaks, with no panel overshoot.
function loft(rows,step){
  const result=[]
  for(let i=0;i<rows.length-1;i++){
    const a=rows[i],b=rows[i+1],dz=b[0]-a[0]
    const count=Math.max(1,Math.ceil(dz/step))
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
  const {nose,tail,waist,haunch,roof,pillar,rake,quarter,tip}=shape
  const [front,rear]=axles
  const coupe=model===0,su=model===1,sharp=model===2,seal=model===3,limo=model===4,lux=model===5
  const edge=sharp||limo||seal?alloy:trim,panorama=su||seal||shape.panorama
  const yc=radius/sy,rx=(radius+.032)/sz,ry=(radius+.032)/sy
  const base=.808,start=roof[0][0],finish=roof[7][0]
  const step=fine?.112:.256
  // Deck height and fender crown are independent. On the SU7 the rear
  // wheel blisters flare as the glasshouse tucks inwards. The Seal has
  // a pronounced fold above the handles, then a hollow in the door.
  const rise=[.065,.036,.028,.077,.078,.094][model]??(tip>1.6?.038:.062)
  const dent=[.054,.036,.025,.066,.044,.032][model]??.032
  const profile=shape.hood
  const bonnet=(z,w,h,f)=>profile?[z,w,bonnetHeight(shape,z),bonnetHeight(shape,z,true)]:[z,w,h,f]
  const section=loft([
    bonnet(-2.15,.92,nose,nose-.057),bonnet(-1.876,.95,nose+.065,nose+.014),
    bonnet(front,.973,waist-(su?.062:.036),Math.max(yc+ry+.081,waist-.093)),
    [start,.949,waist,waist-.048],[-.55,.933,waist+.008,waist-.047],
    [.128,sharp?.942:.925,waist+rise*.29,waist+rise*.29-(seal?.066:.042)],
    [.729,.952,waist+rise*.62,waist+rise*.62-.048],
    [rear,haunch,waist+rise,waist+rise-(su?.033:.068)],
    [1.824,.951,tail+.031,tail-.042],[2.15,.92,tail,tail-.052]
  ],step)
  const at=z=>sample(section,z)
  const deck=z=>at(z)[2]
  const frame=roof.map(([z,w,y])=>[z,w,y||deck(z)])
  const tank=model===11,blackRoof=model===14
  const {frontHeader=2,backHeader=5}=shape
  // Reserve one ruled span per upright pane. Rounding the roof across a
  // header creates a second slope part way down the screen at either LOD.
  const flatFront=tank||frontHeader===1,hatch=backHeader===6
  const first=flatFront?frontHeader:0,last=hatch?backHeader:7
  const cabin=[...frame.slice(0,first),...loft(frame.slice(first,last+1),step*.77),...frame.slice(last+1)]
  const roofMaterial=model===12?new T.MeshPhongMaterial({color:0xe5e6df,shininess:44,side:T.DoubleSide}):
    panorama?glass:paint
  const stations=[...section.map(([z])=>z),finish]
  const intervals=fine?27:14
  for(const z of axles)for(let i=0;i<=intervals;i++)stations.push(z-rx*Math.cos(i*Math.PI/intervals))
  const cuts=[...new Set(stations)].sort((a,b)=>a-b)
  const archAt=z=>{
    const d=Math.min(...axles.map(v=>Math.abs(z-v)))
    return d<=rx+.00001?yc+ry*Math.sqrt(Math.max(0,1-(d/rx)**2)):.173
  }
  const cap=(z,h)=>{
    if(profile&&z<=start){
      const t=clamp((z+2.25)/(start+2.25))
      const relief=4*t*(1-t),dome=profile.centre*relief,rib=profile.rib*relief
      const crease=mix(.636,profile.shoulder,clamp((z+2.15)/(start+2.15)))
      return [[0,h+.016+dome,z],[crease-profile.span,h+.013+dome*.83,z],
        [crease,h+.012+rib,z],[crease+.044,h+.009+rib*.39,z]]
    }
    const power=ease((z+2.15)/.47)*ease((start-z)/.27)
    const crease=mix(.557,sharp?.656:su?.601:.684,ease((z+2.15)/1.22))
    const crown=(sharp?.039:su?.053:.024)*power
    return [[0,h+.016,z],[crease-.089,h+.011,z],[crease,h+.012+crown,z],[crease+.04,h+.009+crown*.42,z]]
  }
  const top=(z,w,h,f)=>{
    const row=cap(z,h)
    row.push([base,h,z],[mix(base,w,.39),mix(h,f,.065),z],[mix(base,w,.74),mix(h,f,.33),z],
      [mix(base,w,.94),mix(h,f,.66),z],[w,f,z])
    return row
  }
  const hood=section.filter(a=>a[0]<=start),boot=[at(finish),...section.filter(a=>a[0]>finish)]
  const sillHeight=.174
  const doorStart=start+.113,doorBack=coupe?pillar+.222:[0,1.214,1.162,1.217,1.237,1.093][model]??quarter+.09
  const left=front+rx+.015,right=rear-rx-.012
  // Full cross-section of the door. Keep the shoulder highlight and the
  // sill crease at different heights along the wheelbase, not parallel.
  const sideRow=z=>{
    const [,w,,f]=at(z),middle=ease((z-left+.33)/.56)*ease((right+.39-z)/.57)
    const lower=.692+.046*Math.cos((z-.39)*2.9),join=ease((Math.abs(z)-1.844)/.305)
    const narrow=seal?.115:su?.178:sharp?.129:limo?.142:lux?.114:.162
    const bend=narrow+(.03-(z+1)*.024)*(seal||lux?1:.41)
    const y=t=>mix(f,sillHeight,t)
    const row=[[w,f,z],[w-.006,y(bend-.024),z],[w+.004*middle,y(bend),z],
      [w-.011,y(bend+.048),z],[w-.007-dent*middle,y(lower),z],
      [w-.014-.022*middle,y(lower+.061),z],[w-.014,y(.887),z],
      [w-.007-.029*middle,sillHeight,z]]
    if(join){
      // The bumper is bent after batching. Include each fold station on
      // its edge so both sides bend alike, even at the diffuser corners.
      const edge=[f,.62,.51,.369,.296,.255,.215,.174]
      for(let i=1;i<row.length;i++){
        row[i][0]=mix(row[i][0],w,join)
        row[i][1]=mix(row[i][1],edge[i],join)
      }
    }
    return row
  }
  const widthAt=(row,y)=>sample(row.map(([w,h])=>[-h,w]),-y)[1]
  const mirror=(s,row)=>row.map(([x,y,z])=>[s*x,y,z])
  for(const s of [-1,1]){
    const reflect=row=>mirror(s,row)
    const panel=(material,rows)=>strip(material,rows.map(reflect),s<0)
    panel(paint,hood.map(a=>top(...a).slice(0,5)))
    panel(paint,boot.map(a=>top(...a).slice(0,5)))
    const band=section.filter(a=>a[0]>=start&&a[0]<finish).concat([at(finish)])
    // Both sides of the shoulder share every arch station. T junctions
    // here would give the fender uneven normals and striped reflections.
    panel(paint,cuts.map(z=>top(...at(z)).slice(4)))
    // Gaskets and deck returns close the body around the opening for
    // the transparent windscreen. Only the cabin perimeter is opaque.
    panel(trim,band.map(([z,,h])=>[[base,h,z],[.765,h-.021,z],[.738,h-.083,z],[.72,.2,z]]))
    for(const z of [start,finish]){
      const h=deck(z)
      panel(trim,top(...at(z)).slice(0,5).map(([x,y])=>[[x,y,z],[x,.2,z]]))
      panel(trim,[[0,.525,.75].map(x=>[x,h-.015,z]),[0,.525,.75].map(x=>[x,h-.04,z+(z<0?.15:-.16)])])
    }
    for(const sign of [-1,1]){
      const h=sign===1?tail:nose,lip=sign>0?.052:.057
      // Match the same lip samples as the fascia, including the curved corners.
      const row=top(...at(sign*2.15))
      const xs=[0,.32,.558,.68,.762,.808,.855,.882,.92]
      const join=xs.map(x=>{
        const offset=x<=.558?.016-.004*x/.558:x<=.808?.012*(.808-x)/.25:
          x<=.882?(.047-lip)*(x-.808)/.074:.047-lip-.047*(x-.882)/.038
        return [x,h+offset,endZ(sign,x)]
      })
      panel(paint,sign<0?[join,row]:[row,join])
    }
    // Cut the arch out of the full panel. Shrinking the whole section
    // above a tyre would bend all of the door character lines upwards.
    const wall=[]
    for(const z of cuts){
      const row=sideRow(z),bottom=archAt(z)
      if(bottom<.2){wall.push(row);continue}
      const cut=[widthAt(row,bottom),bottom,z]
      if(axles.some(a=>Math.abs(z-a+rx)<1e-6))wall.push(row)
      wall.push(row.map(p=>p[1]<bottom?cut:p))
      if(axles.some(a=>Math.abs(z-a-rx)<1e-6))wall.push(row)
    }
    panel(paint,wall)
    for(const sign of [-1,1]){
      const z=sign===1?rear+rx:front-rx
      const end=sign>0?.326+(seal?.068:0):.245
      const foot=sign>0?.152:.157
      const hem=cuts.filter(p=>p*sign>=z*sign-1e-6).map(pos=>{
        const y=mix(.178,end,ease((pos-z)/(sign*2.15-z)))
        const row=sideRow(pos)
        const waist=[y,.296,.215,.174,foot].map(h=>{
          const v=Math.min(h,y)
          return [widthAt(row,v)+.006,v,pos+sign*(Math.abs(pos)>2.149?.008:0)]
        })
        return [...waist,[.696,foot,pos]]
      })
      panel(trim,hem)
      const rim=(sign>0?hem.at(-1):hem[0]).slice(0,-1)
      panel(trim,[rim,rim.map(([,y,z])=>[.913,y,z])])
    }
    // Land the flares on each fender's actual width and close the arch
    // against its liner at both ends. Keep the rotating tyre independent.
    for(const z of axles){
      const offroad=model===10||model===11
      const flare=Array.from({length:intervals+3},(_,i)=>{
        const t=Math.PI*clamp((i-1)/intervals)
        return (offroad?[0,.043,.081]:[0,.014,.047]).map((r,j)=>{
          const corner=v=>tank?Math.sign(v)*Math.abs(v)**(1-j*.225):v
          const p=z-(rx+r)*corner(Math.cos(t)),h=(i===0||i===intervals+2)?.174:yc+(ry+r)*corner(Math.sin(t))
          const w=at(p)[1]
          if(offroad)return [j===2?w+.005:.999-j*.003,h,p]
          return [j===2?w-.006:Math.max(w,.972)+.008-j*.002,h,p]
        })
      })
      panel(offroad?trim:paint,flare)
      panel(black,flare.map(([p])=>[p,[.715,p[1],p[2]]]))
      panel(black,flare.map(([p])=>[[.715,p[1],p[2]],[.715,.17,p[2]]]))
    }
    // Painted and polished sill strips wrap into the trailing edge of the
    // front arch. The Seal's black blade kicks up towards the rear wheel.
    const sill=[0,.073,.31,.69,.84,.95,1].map(t=>{
      const z=mix(left,right,t),w=at(z)[1]
      const y=.202+(seal?.086:sharp?.064:.033)*ease((t-.61)/.3)*ease((1-t)/.12)
      return [[w-.022,y+.017,z],[w+.002,y,z],[w+.018,.153,z],[w-.093,.155,z]]
    })
    panel(su||seal||limo||coupe?trim:paint,sill)
    if(!su)panel(limo||lux?alloy:paint,sill.map(([,[x,y,z]])=>[[x+.009,y+.033,z],[x+.007,y+.012,z],[x+.005,y,z]]))
    // Door shut lines and handles follow the same stamped cross section.
    const corner=(z,y,out=.006)=>{
      return [s*(widthAt(sideRow(z),y)+out),y,z]
    }
    for(const [a,b] of [[doorStart,left+.02],...coupe?[]:[[pillar,pillar-.046]],[doorBack,coupe?doorBack-.048:right-.205]]){
      const t=[0,.069,.12,.149,.181,.22,.42,.62,.82,.962]
      const seam=t.map(v=>{
        const z=mix(a,b,ease((v-.144)/.84))-(a===doorStart?.023:.009)*Math.sin(Math.PI*v)
        return corner(z,mix(at(z)[3],sillHeight,v),.009)
      })
      seam.unshift([s*.824,deck(a),a],[s*(at(a)[1]-.026),deck(a)-.008,a])
      line(trim,seam,.005,[0,0,1])
    }
    for(const z of coupe?[doorBack-.14]:[pillar-.153,doorBack-.231]){
      const y=at(z)[3]-(seal?.068:su?.092:limo?.069:.075)
      const conventional=sharp||lux||coupe||tank||model===12||model===15||model===16
      const pull=(mat,width,thickness,depth,dy)=>{
        strip(mat,[-1,-.884,-.67,.49,.81,.96,1].map(t=>{
          const u=z+width*t,cy=y+dy+t*(seal?.011:.005)
          const h=thickness*Math.sqrt(1-Math.abs(t)**4)
          const d=depth+(conventional?.008:.003)*(1-t*t)
          return [corner(u,cy+h,d),corner(u,cy+.56*h,d+.003),corner(u,cy-h,d)]
        }))
      }
      pull(trim,.103,conventional?.028:.021,.014,-.005)
      pull(tank?trim:sharp||lux||model===15||model===16?alloy:paint,.098,conventional?.017:.013,conventional?.027:.021,.004)
      if(fine&&conventional)box(grey,corner(z+.061,y,.041)[0],y+.005,z+.061,.006,.015,.005)
    }
    // Fender vents are individual stampings. Keep them behind the arch
    // except the CT5's inlaid crest and the Seal's open arrow.
    const applique=(mat,z,y,d,pairs)=>strip(mat,pairs.map(([v,a,b])=>
      [corner(z+a,y+v,d),corner(z+b,y+v,d)]))
    if(su){
      const y=.683
      applique(trim,doorStart,y,.021,[[.038,-.283,-.01],[.003,-.245,-.01],[-.039,-.149,-.009]])
      for(const dy of [.011,-.012])applique(grey,doorStart,y+dy,.026,[[.004,-.174,-.022],[-.004,-.136,-.022]])
    }else if(seal){
      const y=.698
      applique(black,doorStart,y,.023,[[.076,-.087,-.022],[.036,-.195,-.059],[0,-.223,-.109],[-.033,-.192,-.061],[-.078,-.104,-.018]])
      applique(grey,doorStart,y,.028,[[.013,-.205,-.113],[0,-.19,-.117]])
    }else if(limo){
      applique(alloy,doorStart,.749,.016,[[.009,-.179,.365],[-.01,-.131,.395]])
      applique(trim,doorStart,.749,.021,[[.006,-.16,-.022],[-.008,-.134,-.026]])
    }else if(sharp||lux){
      applique(alloy,doorStart,.733,.018,[[.019,-.174,-.049],[-.01,-.093,-.061],[-.013,-.08,-.077]])
    }
    // A side-access filler or charge hatch is let into the rear quarter.
    if(fine&&s===(seal||sharp||lux?1:-1)){
      const z=rear+(su?.249:seal?.19:limo?.261:.193),h=at(z)[3]-.071
      const loop=Array.from({length:25},(_,i)=>{
        const a=i*Math.PI/12,curve=x=>Math.sign(x)*Math.abs(x)**(su?.48:seal||limo?.7:1)
        return [z+curve(Math.cos(a))*(su?.103:.084),h+.069*curve(Math.sin(a))]
      })
      strip(grey,loop.map(([u,v])=>[.985,1.015].map(t=>corner(mix(z,u,t),mix(h,v,t),.012))))
    }

    // Curved front glass, roof and backlight meet at shared vertices.
    // All three are open underneath for the cabin and rear shelf.
    const lid=([z,w,y])=>{
      if(flatFront&&z<=frame[frontHeader][0]){
        const a=z===start?base:w
        return [0,.49,.81,.939,1].map(t=>[t*a,y,z])
      }
      const taper=ease((z-start)/.26)*ease((finish-z)/.23)
      const skin=(z===start||z===finish)?top(...at(z)).slice(0,5):null
      if(skin)return skin
      const arch=.016+.009*taper
      return [[0,y+arch,z],[.5*w,y+arch*.87,z],[w-.137,y+arch*.6,z],[w-.065,y+arch*.335,z],[w,y,z]]
    }
    const frontLimit=cabin.indexOf(frame[frontHeader]),backLimit=cabin.indexOf(frame[backHeader])
    const glazing=(m,rows)=>panel(m,rows.map(lid))
    glazing(glass,cabin.slice(0,frontLimit+1))
    glazing(roofMaterial,cabin.slice(frontLimit,backLimit+1))
    glazing(glass,cabin.slice(backLimit))
    if(hatch){
      // Span the same crowned edge as the glass. The lip tapers into the
      // rear pillars, so it cannot float clear of the roof corners.
      const rim=lid(frame[backHeader])
      const lip=(dy,dz)=>rim.map(([x,y,z])=>{
        const f=1-.86*(x/frame[backHeader][1])**4
        return [x,y+dy*f,z+dz*f]
      })
      const edge=lip(.001,.106)
      panel(panorama?trim:roofMaterial,[rim,lip(.012,.034),lip(.009,.096),edge])
      panel(trim,[edge,lip(-.023,.099),lip(-.027,.017),rim])
    }
    if(flatFront){
      const rows=cabin.slice(0,frontLimit+1)
      // Black ceramic border and two parked wiper blades on the glass.
      const header=frame[frontHeader]
      const pane=(x,t,d=.006)=>[x,mix(waist,header[2],t),mix(start,header[0],t)-d]
      panel(trim,rows.map(([z,w,y])=>{
        const a=z===start?base:w
        return [[a-.042,y,z-.004],[a,y,z-.004]]
      }))
      for(const [a,b] of [[0,.067],[.946,1]]){
        panel(trim,[a,b].map(t=>[pane(0,t),pane(mix(base,header[1],t),t)]))
      }
      if(fine){
        panel(black,[[.054,.079],[.652,.101]].map(([x,t])=>[pane(x,t,.014),pane(x,t+.021,.014)]))
        panel(trim,[[.192,.042],[.402,.089]].map(([x,t])=>[pane(x,t,.016),pane(x,t+.017,.016)]))
      }
    }
    for(const i of [frontLimit,backLimit]){
      const row=lid(cabin[i])
      panel(trim,[row.map(([x,y,z])=>[x,y+.003,z-.006]),row.map(([x,y,z])=>[x,y+.003,z+.006])])
    }
    const gutter=cabin.map(row=>{
      const [z,w,y]=row
      const end=z===start||z===finish
      const x=end?base:w,k=clamp((y-deck(z))/.085)
      return [[x,y,z],[x+.016*k,y-.009*k,z],[x+.031*k,y-.034*k,z]]
    })
    panel(blackRoof?trim:paint,gutter)
    const glassStart=start+(coupe?.185:su?.226:sharp?.139:seal?.199:.158)
    const half=su?.065:sharp?.056:.061
    const breakpoints=[start,glassStart,glassStart+.084,pillar-half,pillar+half,
      quarter-.015,quarter+.015,tip-.078,tip-.024,tip,finish]
    const zs=[...new Set([...cabin.map(r=>r[0]),...band.map(r=>r[0]),...breakpoints])].sort((a,b)=>a-b)
    const rakeAt=z=>rake*(1-ease((Math.abs(z-pillar)-.078)/.411))+
      (sharp?.027:su?-.044:.108)*(1-ease((Math.abs(z-quarter)-.018)/.23))
    // The window shape is a ruled shell between the curved roof edge and
    // the door belt. Posts rake backwards. Their outer trim shares the
    // opening vertices with the glass instead of overlaying another pane.
    const rail=gutter.map(([[,,z],,[x,y]])=>[z,x,y])
    const span=z=>{
      const h=deck(z),u=z+rakeAt(z),[,w,y]=sample(rail,u)
      const rise=Math.max(0,y-h)
      const rearT=clamp((z-quarter)/(tip-quarter))
      const taper=sharp?ease((rearT-.57)/.43):ease((rearT-.74)/.26)
      const cornerRise=sharp?.52:su?.41:seal?.36:limo?.29:.36
      const low=Math.min(rise*.23,.014)+rise*(cornerRise*rearT**3+.14*taper)
      const drop=rise*(.07+.17*taper)+Math.min(.022,.09*rise)
      const y1=h+low,y2=y-drop
      const px=(v,d=0)=>{
        const f=clamp((v-h)/Math.max(.002,rise))
        return [mix(base,w,f)+.016*Math.sin(Math.PI*f)+d,v,mix(z,u,f)]
      }
      return [[base,h,z],px(y1),px(y2),[w,y,u]]
    }
    const partition=(a,b)=>zs.filter(z=>z>=a&&z<=b).map(span)
    for(const [a,b] of [[start,glassStart],[tip,finish]])panel(blackRoof?trim:paint,partition(a,b))
    const panes=partition(glassStart,tip)
    panel(paint,panes.map(([a,b])=>[a,b]))
    panel(blackRoof?trim:edge,panes.map(([,,a,b])=>[a,b]))
    for(const [a,b,m] of [[glassStart,pillar-half,glass],[pillar-half,pillar+half,trim],
      [pillar+half,quarter-.015,glass],[quarter-.015,quarter+.015,trim],[quarter+.015,tip,seal?black:glass]]){
      const rows=partition(a,b).map(([,a,b])=>[a,b])
      panel(m,rows)
      if(m===glass){
        for(const end of [0,rows.length-1]){
          const [p,q]=reflect(rows[end])
          line(trim,[p,q].map(([x,y,z])=>[x+s*.004,y,z]),.012,[0,0,1])
        }
      }
    }
    for(let i=1;i<=2;i++){
      const offset=i===1?.006:.003
      const p=panes.map(row=>[s*(row[i][0]+offset),row[i][1],row[i][2]])
      line(edge,p,i===1?(limo?.019:.013):.009)
    }
    if(sharp){
      // Distinctive kick in the CT5's bright surround behind the side light.
      const [,lo,hi]=span(tip)
      panel(alloy,[[lo,hi],[[lo[0]+.013,lo[1]+.015,tip+.124],[hi[0]+.014,hi[1]-.009,tip+.124]]])
    }
    if(seal&&fine){
      for(let i=0;i<4;i++){
        const [,p,q]=span(tip-.083-.044*i)
        for(let j=0;j<=i;j++){
          const f=.35+j*.115
          const [x,y,z]=p.map((v,k)=>mix(v,q[k],f))
          box(alloy,s*(x+.004),y,z,.006,.008,.008)
        }
      }
    }
    // A short triangular sail and swept mirror stalk support a two-tone
    // aerodynamic housing. Lens is metallic to keep the back opaque.
    const mz=glassStart+(coupe?.186:su?.216:.218),my=deck(mz)+(su?.021:.078)
    const [,foot,cap]=span(glassStart+.115)
    panel(trim,[[[base+.01,deck(glassStart),glassStart],[base+.011,deck(glassStart)+.019,glassStart]],
      [[foot[0]+.007,foot[1],foot[2]],[cap[0]+.011,cap[1],cap[2]]]])
    panel(trim,[[[.798,my-.032,mz-.056],[.862,my-.075,mz-.014],[.925,my-.03,mz+.036]],
                [[.796,my+.012,mz-.052],[.862,my-.029,mz-.014],[.927,my+.009,mz+.036]]])
    const shell=[[-.094,.889,1.001,.006],[-.06,.875,1.068,.045],[-.008,.865,1.105,.062],[.053,.873,1.088,.057]]
    const skin=shell.map(([z,x,b,dy])=>{
      const d=b-x,k=su?.89:sharp?1.06:1
      return [[x,my+.009,mz+z],[x+.214*d,my+dy*k*.87+.01,mz+z],
        [x+.57*d,my+dy*k+.016,mz+z],[x+.87*d,my+.79*dy*k+.007,mz+z],
        [b,my+dy*.35,mz+z],[b-.006,my-.017,mz+z]]
    })
    panel(seal||tank||blackRoof?trim:paint,skin)
    panel(trim,shell.map(([z,x,b,dy])=>[[b-.006,my-.017,mz+z],[(x+b)/2,my-dy*.72,mz+z],[x,my+.009,mz+z]]))
    panel(trim,[skin[0],skin[0].map(()=>[.96,my,mz-.094])])
    const rim=skin.at(-1)
    const belly=rim.map(([x,,z])=>[x,my-.041+.05*((x-.981)/.108)**2,z])
    belly[0]=rim[0]
    belly[5]=belly[4]=rim[5]
    panel(trim,[rim,belly])
    panel(alloy,[rim,belly].map(row=>row.map(([x,y,z])=>[mix(.981,x,.87),mix(my+.011,y,.78),z+.002])))
    if(tank){
      box(trim,s*.985,my+.017,mz-.016,.238,.158,.146,fine?.032:.012)
      box(grey,s*.985,my+.018,mz+.058,.201,.123,.009)
    }
    line(alloy,skin.map((r,i)=>[s*(r[4][0]+.002),my+.007,mz+shell[i][0]]),.008)
    if(fine){
      const gap=hood.map(a=>{
        const [x,y,z]=top(...a)[3]
        return [s*x,y+.002,z]
      })
      if(profile)gap[0]=[s*.68,nose+.012*(.808-.68)/.25+.002,endZ(-1,.68)]
      line(trim,gap,.005,[1,0,0])
      // A shallow seal follows the lower edge of each windscreen.
      for(const z of [start,finish]){
        const row=reflect(top(...at(z)).slice(0,5))
        line(trim,row.map(([x,y])=>[x,y+.004,z]),.019,[0,0,1])
      }
    }
  }
  box(black,0,.171,0,1.44,.042,4.26)
  const screen=t=>sample(cabin,mix(frame[backHeader][0],finish,t))
  if(fine)for(let i=1;i<10;i++){
    const [z,w,y]=screen(i/10)
    const row=[-1,-.66,0,.66,1].map(t=>[t*(w-.061),y+.029-.019*t*t,z+.003])
    line(grey,row,.0021,[0,1,.7])
  }
  const [z,,y]=screen(hatch?0:sharp||lux?.897:.08)
  const brakeY=y+(hatch?.012:.029),brakeZ=z+(hatch?.096:.008)
  box(trim,0,brakeY,brakeZ,.397,.022,.022,.008)
  const stop=box(new T.MeshBasicMaterial({color:0xff4838}),0,brakeY+.004,brakeZ+.017,.368,.014,.011)
  stop.visible=false
  if(!su&&model<10){
    const [z,,h]=frame[4]
    box(paint,0,h+.042,z-.059,.041,.059,.122,.017).rotation.x=.34
  }
  return {stop,roofMaterial}
}
