import {current,at,clamp,mix} from './track.js'
import {Batch,col,vertex,vc} from './geometry.js'
import {sampleTerrain} from './embankments.js'
import {tunnels} from './tunnels.js'
import relief from './data/tunnelRelief.json'
import * as T from 'three'

const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}

// The archived terrain directly under a bore is cut down to road level.
// Reconstruct the uncut surface from a small ladder of absolute HGT samples
// (10 m between rows, 30 m between rails, half-metre height quantization).
function elevation(rows,t,u){
  const q=t*(rows.length-1),i=Math.min(rows.length-2,Math.floor(q))
  const x=clamp(u/30+3,0,6),j=Math.min(5,Math.floor(x))
  const h=r=>mix(rows[r][j],rows[r][j+1],x-j)
  return mix(h(i),h(i+1),q-i)*.5-800
}

// Bridge the open terrain cut with a continuous hillside above each vault.
// Cross sections reach into the existing ground on both sides. The uphill
// and valley sides can have very different elevations, especially at Nanqin.
export function tunnelSlopes(scene,space,groundAt,ground,season,dir){
  const express=current.motorway,twin=express||current.key==='ring'
  const bores=tunnels(current)
  if(!bores.length)return
  const half=express?14.2:twin?10.2:6,crown=express?10:twin?9.17:8,centre=express?-7:twin?-4.265*dir:0
  const width=twin?94:66,n=twin?21:16
  const pos=[],uv=[],colors=[],indices=[],wings=new Batch(),sections=[],hills=[]
  const grass=col([0x82944e,0x56763f,0x997c42,0xe1e7e8][season]),rock=col(0x827668)
  for(const [start,end] of bores){
    const rows=[],count=Math.ceil((end-start)/4)
    for(let i=0;i<=count;i++){
      const m=mix(start,end,i/count),p=at(m),depth=Math.min(m-start,end-m)
      const row=[]
      for(let j=-n;j<=n;j++){
        const edge=twin?3:2
        const u=Math.sign(j)*(Math.abs(j)<=edge?half*Math.abs(j)/edge:
          half+(width-half)*(Math.abs(j)-edge)/(n-edge))
        // The approach cut opens gradually into the valley on each side.
        const apron=32*(1-Math.exp(-Math.max(0,Math.abs(u)-half)/16))
        const overhang=(.55-apron)*smooth(1-depth/42)*(i<count/2?1:-1)
        const v=vertex(p,centre+u,0,overhang)
        const sample=[[0,Infinity],v.slice()]
        sections.push(sample)
        row.push({u,v,sample})
      }
      rows.push({m,depth,row})
    }
    hills.push({rows,profile:relief[current.key][start]})
  }
  sampleTerrain(groundAt,[{sections}])
  space.canopy??=[]
  for(const {rows,profile} of hills){
    for(const [i,{row,depth,m}] of rows.entries()){
      const t=i/(rows.length-1),rise=smooth(depth/(twin?55:38))
      // Preserve cross-slope where the route bores into a valley wall.
      // Short bores may be missed by the coarse DEM. Spread the necessary
      // vault clearance across the hill instead of raising a narrow ledge.
      const axis=elevation(profile,t,centre)
      const fill=Math.max(0,row[n].v[1]+crown+(twin?13:10)-axis)
      for(const [j,pt] of row.entries()){
        const {u,v,sample}=pt,r=Math.abs(u),h=v[1],natural=sample[1][1]
        const limit=h+crown
        const edge=Math.max(0,r-half)
        const blend=smooth((r-width*.60)/(width*.4))
        const uncut=elevation(profile,t,u+centre)
        const rounded=fill*(1-smooth(r/(width*.88)))
        const detail=.55*Math.sin(m*.057+u*.078)+.36*Math.sin(m*.117-u*.077)
        const high=uncut+rounded+detail
        const face=mix(limit-edge*.73,natural-.7,smooth(edge/11))
        const top=mix(face,high,rise)
        const foot=natural-.6
        const excess=top-foot
        pt.height=foot+(1-blend)*.5*(excess+Math.sqrt(excess**2+2))-smooth((r-width+8)/8)
        pt.floor=r<=half?limit-.04:-Infinity
        const noise=Math.sin(v[0]*1.71+v[2]*.94)
        pt.color=grass.clone().lerp(rock,(1-rise)*.35*(1-blend)).multiplyScalar(.95+.13*noise)
        if(sample[2])pt.color.lerp(sample[2],blend)
      }
    }
    // Smooth the interior only. Pin the portal faces and the buried edges.
    // Share section vertices so the normal field also crosses each seam.
    const stride=2*n+1
    for(const [i,{row,depth}] of rows.entries()){
      for(const [j,pt] of row.entries()){
        const {u,v,sample,height}=pt,r=Math.abs(u),natural=sample[1][1]
        let h=height
        if(i>0&&i<rows.length-1&&j>0&&j<stride-1){
          const neighbours=row[j-1].height+row[j+1].height+rows[i-1].row[j].height+rows[i+1].row[j].height
          h=mix(h,neighbours*.25,.72*smooth(depth/10)*smooth((width-r)/8))
        }
        v[1]=Math.max(pt.floor,h)
        const k=pos.length/3
        pos.push(...v);uv.push(v[0]/26,v[2]/26);colors.push(pt.color.r,pt.color.g,pt.color.b)
        if(i&&j)indices.push(k-stride-1,k-stride,k,k-stride-1,k,k-1)
        if((depth>5||r>half+6)&&v[1]>natural+.8&&r<width*.96&&Math.sin(v[0]*1.71+v[2]*.94)>.05)
          space.canopy.push(v)
        if(depth===0&&j&&Math.abs((row[j-1].u+u)/2)>half){
          const a=row[j-1].v
          const foot=(q,t)=>[q[0],Math.min(t-2,q[1]-1),q[2]]
          const fill=rock.clone().lerp(grass,Math.min(.65,(r-half)*.05))
          wings.fade(a,v,foot(v,natural),foot(a,row[j-1].sample[1][1]),fill,rock)
        }
      }
    }
  }
  const surface=new T.BufferGeometry()
  for(const [name,data,size] of [['position',pos,3],['uv',uv,2],['color',colors,3]])
    surface.setAttribute(name,new T.Float32BufferAttribute(data,size))
  surface.setIndex(indices)
  surface.computeVertexNormals()
  const hill=new T.Mesh(surface,ground)
  hill.castShadow=true
  scene.add(hill)
  hill.name='tunnel hillside'
  hill.receiveShadow=true
  wings.draw(scene,vc(),true).name='portal wings'
}
