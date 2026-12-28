// Subdivide on the graded ground before bending the contour lines. Matching
// edges get identical midpoints, even when the adjacent face is much larger.
function refine(a,b,c,limit,add){
  const ab=length2(a,b),bc=length2(b,c),ca=length2(c,a)
  const max=Math.max(ab,bc,ca)
  if(max<=limit){add(a,b,c);return}
  if(max===bc)[a,b,c]=[b,c,a]
  else if(max===ca)[a,b,c]=[c,a,b]
  const m=[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2]
  refine(a,m,c,limit,add)
  refine(m,b,c,limit,add)
}
const length2=(a,b)=>(a[0]-b[0])**2+(a[2]-b[2])**2
const clamp=t=>Math.max(0,Math.min(1,t))
const ease=t=>t*t*(3-2*t)

// Fit a local plane to the mapped elevations, moving the contour lines
// only. The tread still sits on the exact graded triangle below it.
function shape(verts,boundary,step,lite){
  const radius=lite?23:16,margin=lite?14:10
  const bins=new Map(),cell=x=>Math.floor(x/radius)
  function bucket(x,z){
    const key=x+z*8192
    let b=bins.get(key)
    if(!b){b={points:[],edges:[]};bins.set(key,b)}
    return b
  }
  for(const p of verts)bucket(cell(p[0]),cell(p[2])).points.push(p)
  // Distance to a whole segment matters on thin clipped parcels. An edge
  // can pass within centimetres of a vertex even if both ends are far away.
  for(const key of boundary){
    const a=verts[Math.floor(key/1e6)],b=verts[key%1e6]
    a[4]=b[4]=0
    const x=b[0]-a[0],z=b[2]-a[2],edge={a,x,z,len:x*x+z*z}
    for(let i=cell(Math.min(a[0],b[0])-margin);i<=cell(Math.max(a[0],b[0])+margin);i++)
      for(let j=cell(Math.min(a[2],b[2])-margin);j<=cell(Math.max(a[2],b[2])+margin);j++)
        bucket(i,j).edges.push(edge)
  }
  for(const p of verts){
    const [x,y,z]=p,i=cell(x),j=cell(z)
    if(p[4]){
      let d=margin*margin
      for(const e of bins.get(i+j*8192).edges){
        const u=x-e.a[0],v=z-e.a[2],t=clamp((u*e.x+v*e.z)/e.len)
        d=Math.min(d,(u-e.x*t)**2+(v-e.z*t)**2)
      }
      p[4]*=ease(Math.sqrt(d)/margin)
    }
    let w=0,sx=0,sz=0,sy=0,xx=0,xz=0,zz=0,xy=0,zy=0
    for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++){
      const bin=bins.get(u+v*8192)
      if(!bin)continue
      for(const q of bin.points){
        const a=q[0]-x,b=q[2]-z,h=q[1]-y,f=1-(a*a+b*b)/(radius*radius)
        if(f<=0)continue
        const k=f*f
        w+=k;sx+=k*a;sz+=k*b;sy+=k*h
        xx+=k*a*a;xz+=k*a*b;zz+=k*b*b;xy+=k*a*h;zy+=k*b*h
      }
    }
    const det=xx*zz-xz*xz
    const correction=det>1e-5?(sy-(sx*(xy*zz-zy*xz)+sz*(zy*xx-xy*xz))/det)/w:0
    // Vary the pitch over a group of fields. Broad curves in the survey
    // direction retain the lower shelf at the outside of each bend.
    const bend=.57*Math.sin(x*.061+z*.044+y*.19)+.26*Math.cos(z*.09-x*.042-y*.13)
    const phase=(y+Math.max(-.6,Math.min(.6,correction))+bend)/step
    p[3]=phase+.16*Math.sin(phase*1.43+x*.015-z*.013)
  }
}

// Points store x, ground height, z, contour phase and terrace strength.
// Interpolate all five in the same triangle to keep soil above the hillside.
function clip(poly,h,side){
  const out=[]
  for(let j=0;j<poly.length;j++){
    const a=poly[j],b=poly[(j+1)%poly.length]
    if((a[3]-h)*side>=0)out.push(a)
    if((a[3]-h)*(b[3]-h)<0){
      const t=(h-a[3])/(b[3]-a[3])
      const point=a.map((v,i)=>v+(b[i]-v)*t)
      point[3]=h
      out.push(point)
    }
  }
  return out
}

// A shallow foot, a grassy bank and a rounded lip lead into the planted bed.
// Each pair is a fraction of the vertical interval and the added soil depth.
const full=[[0,0],[.043,.041],[.19,.61],[.247,.715],[.275,.708],[1,0]]
const small=[[0,0],[.205,.65],[.275,.708],[1,0]]
export function contours(faces,id,lite,emit){
  const levels=lite?small:full,step=1.48+.18*Math.sin(id)
  const verts=[],keys=new Map(),boundary=new Set(),cells=[]
  function vertex([x,y,z],gain){
    const key=Math.round(x*100)+Math.round(z*100)*1e7
    if(keys.has(key)){
      const i=keys.get(key)
      verts[i][4]=Math.min(verts[i][4],gain)
      return i
    }
    const i=verts.length
    keys.set(key,i)
    verts.push([x,y,z,0,gain])
    return i
  }
  function edge(i,j){
    const key=Math.min(i,j)*1e6+Math.max(i,j)
    if(!boundary.delete(key))boundary.add(key)
  }
  for(const {v,slope} of faces){
    const gain=clamp((slope-.055)/.053)*clamp((.66-slope)/.2)
    refine(...v,lite?324:121,(a,b,c)=>{
      const i=vertex(a,gain),j=vertex(b,gain),k=vertex(c,gain)
      if(i===j||j===k||k===i)return
      edge(i,j);edge(j,k);edge(k,i)
      cells.push([verts[i],verts[j],verts[k]])
    })
  }
  shape(verts,boundary,step,lite)
  for(const tri of cells){
    if(!tri.some(p=>p[4]>0)){
      for(const p of tri)emit(p,0,0,null)
      continue
    }
    const a=tri[0][3],b=tri[1][3],c=tri[2][3]
    const low=Math.min(a,b,c),high=Math.max(a,b,c)
    for(let k=Math.floor(low);k<=Math.floor(high);k++){
      for(let j=1;j<levels.length;j++){
        const [start,h0]=levels[j-1],[end,h1]=levels[j]
        if(high<k+start||low>=k+end)continue
        let poly=tri
        if(low<k+start)poly=clip(poly,k+start,1)
        if(high>k+end)poly=clip(poly,k+end,-1)
        if(poly.length<3)continue
        const put=p=>{
          const t=p[3]-k,f=clamp((t-start)/(end-start))
          const soil=step*p[4]*(h0+(h1-h0)*f)
          const bank=end<1
          emit(p,soil,bank?clamp(1-t/.275):0,k,bank)
        }
        for(let i=2;i<poly.length;i++){put(poly[0]);put(poly[i-1]);put(poly[i])}
      }
    }
  }
}
