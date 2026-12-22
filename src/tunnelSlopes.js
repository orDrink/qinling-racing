import {current,at,clamp,mix} from './track.js'
import {Batch,col,vertex,vc} from './geometry.js'
import {sampleTerrain} from './embankments.js'

const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}

// Bridge the open terrain cut with a continuous hillside above each vault.
// Cross sections reach into the existing ground on both sides. The uphill
// and valley sides can have very different elevations, especially at Nanqin.
export function tunnelSlopes(scene,space,g,ground,season,dir){
  const twin=current.key==='ring'
  const tunnels=twin?[[4500,5028]]:current.tunnel
  if(!tunnels?.length)return
  const half=twin?10.2:6,crown=twin?9.17:8,centre=twin?-4.265*dir:0
  const width=twin?66:48,n=twin?18:15
  const mantle=new Batch(),wings=new Batch(),sections=[],hills=[]
  const grass=col([0x82944e,0x56763f,0x997c42,0xe1e7e8][season]),rock=col(0x827668)
  for(const [start,end] of tunnels){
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
  sampleTerrain(g,[{sections}])
  space.canopy??=[]
  for(const rows of hills){
    // Filter the two flanks along the road so one steep DEM triangle cannot
    // turn into an isolated peak above the crown.
    const flank=twin?12:11
    const levels=rows.map(({row})=>[-1,1].map(s=>row[n+s*flank].sample[1][1]))
    for(const [i,{row,depth,m}] of rows.entries()){
      const level=s=>[1,2,3,4,3,2,1].reduce((h,w,j)=>h+w*levels[clamp(i+j-3,0,rows.length-1)][s],0)/16
      const left=level(0),right=level(1)
      const rise=smooth(depth/(twin?84:46))
      for(const [j,pt] of row.entries()){
        const {u,v,sample}=pt,r=Math.abs(u),h=v[1],natural=sample[1][1]
        const limit=h+crown
        const ridge=mix(left,right,clamp(.5+u/(width*2),0,1))
        const undulation=1.8*Math.sin(m*.047+u*.07)+1.2*Math.sin(m*.097-u*.084)
        const high=Math.max(limit+(twin?11:6),ridge+4)+undulation
        const edge=Math.max(0,r-half)
        const face=mix(limit-edge*.72,natural-.7,smooth(edge/11))
        const blend=smooth((r-half+1)/(width-half-3))
        const top=mix(face,high-.004*u*u,rise)
        // Bury the last strip rather than leaving a free edge at the seam.
        v[1]=mix(top,natural-1.7,blend)-smooth((r-width+9)/9)*3
        if(r>half)v[1]=Math.max(v[1],natural-.7+smooth(edge/9)*smooth(depth/18)*smooth((width-r)/16)*3.8)
        if(r<=half)v[1]=Math.max(v[1],limit-.04)
        const noise=Math.sin(v[0]*1.71+v[2]*.94)
        pt.color=grass.clone().lerp(rock,(1-rise)*.48).multiplyScalar(.95+.13*noise)
        if(sample[2])pt.color.lerp(sample[2],blend)
        if(i&&j){
          const a=rows[i-1].row[j-1],b=rows[i-1].row[j],c=row[j-1]
          mantle.fade(a.v,b.v,v,c.v,a.color,pt.color,b.color,c.color)
        }
        if(depth>4&&v[1]>natural+.8&&r<width*.88&&noise>.22)
          space.canopy.push(v)
        if(depth===0&&j&&Math.abs((row[j-1].u+u)/2)>half){
          const a=row[j-1].v
          const foot=(q,t)=>[q[0],Math.min(t-2,q[1]-1),q[2]]
          const fill=rock.clone().lerp(grass,Math.min(.65,edge*.05))
          wings.fade(a,v,foot(v,natural),foot(a,row[j-1].sample[1][1]),fill,rock)
        }
      }
    }
  }
  for(let i=0;i<mantle.pos.length;i+=3){
    mantle.uv[i/3*2]=mantle.pos[i]/26
    mantle.uv[i/3*2+1]=mantle.pos[i+2]/26
  }
  const hill=mantle.draw(scene,ground,true)
  hill.name='tunnel hillside'
  hill.receiveShadow=true
  wings.draw(scene,vc(),true).name='portal wings'
}
