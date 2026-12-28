import assert from 'node:assert/strict'
import fs from 'node:fs'
import {atlasCamera} from '../src/atlasCamera.js'
import {stitchTerrain} from '../src/terrainEdges.js'

const pose=atlasCamera()
for(const [w,h] of [[1440,900],[760,760],[390,844],[844,390]]){
  for(const pitch of [0,.18,.78,1.19])for(const bearing of [0,1.3,-.8])for(const zoom of [1,2,8]){
    const {camera,scale}=pose.update(w,h,2,-4,zoom,pitch,bearing)
    assert.equal(!!camera.isPerspectiveCamera,pitch>0)
    // Test the same focal plane used by the pointer transform. Moving the
    // camera by the difference should keep this anchor under the cursor.
    const xyz=[2+6/zoom,1.04,-4+4/zoom],p=pose.view(...xyz)
    const [x,y]=pose.delta(...p,zoom)
    assert(Math.abs(x-6/zoom)<1e-7&&Math.abs(y-4/zoom)<1e-7)
    assert(Math.abs(pose.pixels([2,1.04,-4])-scale)<1e-7)
    const [u,v]=pose.delta(p[0]+4,p[1]-2,zoom*1.1)
    pose.update(w,h,2+x-u,-4+y-v,zoom*1.1,pitch,bearing)
    const q=pose.view(...xyz)
    assert(Math.abs(q[0]-p[0]-4)<1e-7&&Math.abs(q[1]-p[1]+2)<1e-7)
  }
}
console.log('Atlas camera, pan, zoom and pointer projection OK')
let routes=0,total=0,original=0,remaining=0
for(const name of fs.readdirSync('src/data')){
  const file=part=>'src/data/'+name+'/'+part+'.bin'
  if(!fs.existsSync(file('land')))continue
  const read=part=>new Uint8Array(fs.readFileSync(file(part))).buffer
  const a=new Int16Array(read('land')),count=a.length/4
  const ids=new (count>=65536?Uint32Array:Uint16Array)(read('tri'))
  const xyz=new Float32Array(count*3)
  // The Danning motorway also uses the long-range axis in expansion.js.
  const wide=['danning','jin','ji','mang','dan'].includes(name)
  const axis=v=>wide&&Math.abs(v)>31000?Math.sign(v)*(7750+(Math.abs(v)-31000)*4):v*.25
  for(let i=0;i<count;i++){
    xyz[3*i]=axis(a[4*i]);xyz[3*i+1]=a[4*i+2]*.05;xyz[3*i+2]=axis(a[4*i+1])
  }
  function slivers(){
    let count=0
    for(let i=0;i<ids.length;i+=3){
      const a=ids[i]*3,b=ids[i+1]*3,c=ids[i+2]*3
      if(a===b||a===c||b===c)continue
      const area=(xyz[b]-xyz[a])*(xyz[c+2]-xyz[a+2])-(xyz[c]-xyz[a])*(xyz[b+2]-xyz[a+2])
      if(area<=0)count++
    }
    return count
  }
  const before=slivers()
  stitchTerrain(xyz,new Float32Array(count*2),ids,ids.length)
  const after=slivers()
  assert(after<=before,name+' new folded triangles')
  for(let i=0;i<count;i++){
    assert.equal(xyz[3*i+1],Math.fround(a[4*i+2]*.05))
    assert(Math.hypot(xyz[3*i]-axis(a[4*i]),xyz[3*i+2]-axis(a[4*i+1]))<.32)
  }
  routes++;total+=ids.length/3;original+=before;remaining+=after
}
console.log({routes,total,original,remaining})
assert.equal(remaining,0)
