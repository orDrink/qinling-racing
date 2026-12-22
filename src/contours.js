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
const full=[[0,0],[.085,.075],[.255,.49],[.35,.565],[1,0]]
const small=[[0,0],[.26,.46],[.36,.54],[1,0]]
export function contours(faces,id,lite,emit){
  const levels=lite?small:full,step=(lite?1.78:1.43)+.09*Math.sin(id)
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
    const phase=(y+.36*Math.sin(x*.073+z*.052)+.21*Math.cos(z*.11-x*.046))/step
    verts.push([x,y,z,phase,gain])
    return i
  }
  function edge(i,j){
    const key=Math.min(i,j)*1e6+Math.max(i,j)
    if(!boundary.delete(key))boundary.add(key)
  }
  for(const {v,slope} of faces){
    const gain=clamp((slope-.055)/.09)*clamp((.66-slope)/.19)
    refine(...v,lite?324:121,(a,b,c)=>{
      const i=vertex(a,gain),j=vertex(b,gain),k=vertex(c,gain)
      if(i===j||j===k||k===i)return
      edge(i,j);edge(j,k);edge(k,i)
      cells.push([verts[i],verts[j],verts[k]])
    })
  }
  // Fade into the ground at all outer edges, including holes around yards.
  for(const key of boundary)verts[Math.floor(key/1e6)][4]=verts[key%1e6][4]=0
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
          const grass=clamp(Math.min(t/.09,(.36-t)/.105))
          emit(p,soil,grass,k)
        }
        for(let i=2;i<poly.length;i++){put(poly[0]);put(poly[i-1]);put(poly[i])}
      }
    }
  }
}
