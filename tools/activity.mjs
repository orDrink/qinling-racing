// Verify actual placements before the forest and distant relief are streamed.
import {build} from 'esbuild'
import assert from 'node:assert/strict'
const js=await build({stdin:{contents:`
  import * as T from 'three'
  import {at,stages,activate,widthAt} from './src/track.js'
  import {actorPose,streetLife} from './src/activity.js'
  import {worldSteps} from './src/world.js'
  import {kerb} from './src/avenueLife.js'
  globalThis.testLife={T,at,stages,activate,widthAt,actorPose,worldSteps,kerb,streetLife}
`,resolveDir:process.cwd()},platform:'node',bundle:true,loader:{'.bin':'binary'},write:false})
new Function(js.outputFiles[0].text)()
const {T,at,stages,activate,widthAt,actorPose,worldSteps,kerb,streetLife}=globalThis.testLife
const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??(()=>ctx)})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const seen=new Set(),totals={},pose=new Float64Array(12)
const bounds={car:[.98,2.24],person:[.28,.23],walk:[.32,.48],cycleRack:[.32,.94],bike:[1.12,1.08],scooter:[1.12,1.08]}
function overlap(a,b){
  const x=b.x-a.x,z=b.z-a.z
  const c=Math.abs(a.c*b.c+a.s*b.s),s=Math.abs(a.c*b.s-a.s*b.c)
  function intersects(u,v){
    return Math.abs(x*u.c+z*u.s)<u.w+c*v.w+s*v.d&&Math.abs(x*u.s-z*u.c)<u.d+c*v.d+s*v.w
  }
  return intersects(a,b)&&intersects(b,a)
}
for(const stage of stages){
  const course=stage.course,key=course.key
  if(seen.has(key))continue
  seen.add(key)
  activate(course)
  let records,terrain
  const settings={quality:1,season:1,inspectActivity:(a,h)=>{records=a;terrain=h}}
  for(const progress of worldSteps(new T.Scene(),settings,stage))if(records)break
  // Signal-controlled crossing paths are checked against moving vehicles in traffic.mjs.
  for(const actor of records)if(actor.crossing){
    const xy=new Float64Array(3)
    for(let i=0;i<=128;i++){
      actor.pose(i*.5,pose)
      actor.pose(i*.5,xy,0,true)
      assert.equal(xy[0],pose[0],'traffic crossing X')
      assert.equal(xy[2],pose[2],'traffic crossing Z')
    }
  }
  records=records.filter(a=>!a.crossing)
  const ids=new Set(),boxes=[],counts={}
  for(const a of records){
    const {kind,id,x,y,z,yaw,length=0,grade=0,bank=0}=a
    const label=key+' '+kind+' '+id
    assert(!ids.has(id),label+' duplicate')
    ids.add(id)
    counts[kind]=(counts[kind]??0)+1
    totals[kind]=(totals[kind]??0)+1
    const [w,d]=bounds[kind],c=Math.cos(yaw),s=Math.sin(yaw)
    const box={id,x,z,c,s,w,d:d+length/2}
    const hit=boxes.find(b=>overlap(box,b))
    assert(!hit,label+' intersects '+hit?.id)
    boxes.push(box)
    let m=0,dist=Infinity
    for(let i=0;i<course.points.length;i++){
      const p=course.points[i],e=(p.x-x)**2+(p.z-z)**2
      if(e<dist){m=2*i;dist=e}
    }
    const axis=at(m),ride=kind==='bike'||kind==='scooter'
    let prev
    for(let tick=0;tick<=(length?720:0);tick++){
      actorPose(a,tick*.1,pose)
      assert(pose.every(Number.isFinite),label)
      const X=pose[0],Z=pose[2],along=(X-x)*s-(Z-z)*c,across=(X-x)*c+(Z-z)*s
      assert(Math.abs(along)<=length/2+.001&&Math.abs(across)<=(ride?.521:.001),label+' outside strip')
      assert(Math.abs(y+along*grade+across*bank-pose[1])<.001,label+' grade')
      if(prev)assert(Math.hypot(X-prev[0],Z-prev[1])<.51,label+' jump')
      prev=[X,Z]
      if(tick%5)continue
      const station=m+(X-axis.x)*axis.s-(Z-axis.z)*axis.c,p=at(station)
      const u=(X-p.x)*p.c+(Z-p.z)*p.s
      if(key==='shang'){
        const sign=Math.sign(u),side=(u-kerb(sign))*sign
        if(ride)assert(side> -2.23&&side<-.55,label+' cycle lane')
        else assert(side>(kind==='car'?6:kind==='walk'?3.5:.44),label+' footway')
      }else{
        assert(Math.abs(u)>widthAt(station)+.65,label+' road clearance')
        assert(!(terrain(X,Z)>pose[1]+.09),label+' below ground')
      }
    }
  }
  if(key==='shang'){
    for(const k in bounds)assert(counts[k]>10,'missing '+k)
    for(const lite of [true,false]){
      // Two separate cells approach together. Only one should be built per
      // update, and neither may draw before reaching the normal range.
      const ahead=new T.Scene(),range=lite?134:222
      const sample=records.find(r=>r.kind==='person')
      const prefetch=streetLife(ahead,[0,1].map(i=>({...sample,x:i?range+28:-range-25,y:0,z:0})),lite)
      const eye={position:new T.Vector3()}
      prefetch(eye,0,1)
      assert.equal(ahead.children.length,1)
      const first=ahead.children[0]
      prefetch(eye,0,1)
      assert.equal(ahead.children.length,2)
      assert(ahead.children.every(o=>!o.visible))
      eye.position.x=-40
      prefetch(eye,0,1)
      assert(first.visible&&ahead.children.includes(first),'reuse on entry while time is paused')
      eye.position.x=1e6
      prefetch(eye,4,1)
      assert.equal(ahead.children.length,0,'evict preloaded cells even if never visible')
      const scene=new T.Scene(),draw=streetLife(scene,records,lite)
      const cam={position:new T.Vector3()}
      for(let m=0;m<course.length;m+=65){
        cam.position.copy(at(m))
        draw(cam,1+m/20,1)
        for(const obj of scene.children)if(obj.visible){
          const g=obj.geometry
          assert(g.boundingSphere.radius<200)
          assert(g.attributes.position.array.every(Number.isFinite))
          assert(g.attributes.slot.array.every(k=>k<24))
        }
      }
      cam.position.set(1e6,0,1e6)
      draw(cam,1000,1)
      assert.equal(scene.children.length,0,'out-of-range geometry')
    }
  }
  console.log(key,records.length,JSON.stringify(counts))
}
console.log('Courses',seen.size,'placements',JSON.stringify(totals))
