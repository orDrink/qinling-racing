import {current,at,clamp,mix} from './track.js'
import {Batch,col,vertex,vc} from './geometry.js'
import {sampleTerrain} from './embankments.js'
import {tunnels} from './tunnels.js'
import * as T from 'three'

const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}

// Bridge the open terrain cut with a continuous hillside above each vault.
// Cross sections reach into the existing ground on both sides. The uphill
// and valley sides can have very different elevations, especially at Nanqin.
export function tunnelSlopes(scene,space,groundAt,ground,season,dir){
  const express=current.motorway,twin=express||current.key==='ring'
  const bores=tunnels(current)
  if(!bores.length)return
  const half=express?14.2:twin?10.2:6,crown=express?10:twin?9.17:8,centre=express?-7:twin?-4.265*dir:0
  const width=twin?66:48,n=twin?18:15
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
        const apron=clamp((Math.abs(u)-half)*1.55,0,19)
        const overhang=(.55-apron)*smooth(1-depth/24)*(i<count/2?1:-1)
        const v=vertex(p,centre+u,0,overhang)
        const sample=[[0,Infinity],v.slice()]
        sections.push(sample)
        row.push({u,v,sample})
      }
      rows.push({m,depth,row})
    }
    hills.push(rows)
  }
  sampleTerrain(groundAt,[{sections}])
  space.canopy??=[]
  for(const rows of hills){
    // Filter the two flanks along the road so one steep DEM triangle cannot
    // turn into an isolated peak above the crown.
    const flank=twin?12:11
    const levels=rows.map(({row})=>[-1,1].map(s=>{
      const height=j=>row[n+s*j].sample[1][1]
      return (height(flank-2)+2*height(flank)+height(flank+2))/4
    }))
    for(const [i,{row,depth,m}] of rows.entries()){
      const level=s=>[1,2,3,4,3,2,1].reduce((h,w,j)=>h+w*levels[clamp(i+j-3,0,rows.length-1)][s],0)/16
      const left=level(0),right=level(1)
      const rise=smooth(depth/(twin?84:46))
      for(const [j,pt] of row.entries()){
        const {u,v,sample}=pt,r=Math.abs(u),h=v[1],natural=sample[1][1]
        const limit=h+crown
        const ridge=mix(left,right,clamp(.5+u/(width*1.5),0,1))
        const shift=width*(.12*Math.sin(m*.031)+.065*Math.cos(m*.069))
        const undulation=1.8*Math.sin(m*.047+u*.07)+1.2*Math.sin(m*.097-u*.084)
        const high=Math.max(limit+(twin?11:6),ridge+4)+undulation
        const edge=Math.max(0,r-half)
        const face=mix(limit-edge*.72,natural-.7,smooth(edge/11))
        const blend=smooth(edge/(width-half-4))
        const top=mix(face,high-.004*(u-shift)**2,rise)
        // Ease the high side into the sampled land without a constant-height
        // shelf parallel to the road. Leave extra overlap at the final strip.
        const foot=natural-.55+1.55*smooth(depth/24)*(1-blend)
        const excess=top-foot
        const rounded=.5*(excess+Math.sqrt(excess*excess+4))
        pt.height=foot+(1-blend)*rounded-1.1*smooth((r-width+7)/7)
        if(r<=half)pt.height=Math.max(limit-.04,top)
        pt.floor=r<=half?limit-.04:-Infinity
        const noise=Math.sin(v[0]*1.71+v[2]*.94)
        pt.color=grass.clone().lerp(rock,(1-rise)*.48).multiplyScalar(.95+.13*noise)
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
        if(depth>4&&v[1]>natural+.8&&r<width*.88&&Math.sin(v[0]*1.71+v[2]*.94)>.22)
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
