// Crossing surveys contain pairs of one-way polylines, in opposite order.
// The baked samples are ~28 m apart. Work on the ~10 m deck grid before
// splitting it into render cells, so each edge has one position and tangent.
function lowPass(values,passes){
  let a=values,b=new Float64Array(values.length)
  for(let k=0;k<passes;k++){
    b[0]=a[0];b[a.length-1]=a[a.length-1]
    for(let i=1;i<a.length-1;i++)b[i]=.25*(a[i-1]+2*a[i]+a[i+1])
    const old=a;a=b;b=old
  }
  return a
}

function opposite(p,i,n,line){
  // Search only the adjacent part of the other carriageway. A cut or
  // tunnel can have its own alignment and a different surveyed length.
  const centre=Math.round((1-i/(n-1))*(line.length-1))
  let distance=Infinity,nearest
  for(let j=Math.max(0,centre-16);j<=Math.min(line.length-1,centre+16);j++){
    const q=line[j],d=(p.x-q.x)**2+(p.z-q.z)**2
    if(d<distance){distance=d;nearest=q}
  }
  return nearest
}

function measure(line){
  let d=0
  for(let i=0;i<line.length;i++){
    const p=line[i],a=line[i-1]||p,b=line[i+1]||p
    p.d=d+=Math.hypot(p.x-a.x,p.z-a.z)
    const l=Math.hypot(b.x-a.x,b.z-a.z)
    p.s=(b.x-a.x)/l;p.c=(a.z-b.z)/l
  }
}

export function alignDecks(a,b){
  for(const {line} of [a,b]){
    const x=lowPass(line.map(p=>p.x),11),z=lowPass(line.map(p=>p.z),11)
    for(let i=0;i<line.length;i++){line[i].x=x[i];line[i].z=z[i]}
    measure(line)
  }
  const shifts=(line,mate)=>lowPass(line.map((p,i)=>{
    const q=opposite(p,i,line.length,mate)
    const gap=(p.x-q.x)*p.c+(p.z-q.z)*p.s
    // Allow space for both parapets where the source ways pinch together.
    return Math.max(0,(a.w+b.w+2.25-gap)*.5)
  }),14)
  const left=shifts(a.line,b.line),right=shifts(b.line,a.line)
  for(const [line,shift] of [[a.line,left],[b.line,right]]){
    for(let i=0;i<line.length;i++){
      const p=line[i]
      p.x+=p.c*shift[i];p.z+=p.s*shift[i]
    }
    measure(line)
  }
}

// Assign a shared station to corresponding points. A fractional projection
// avoids whole-sample steps on a bend. Separate mountain bores revert to
// their own chainage progressively as the east/west routes diverge.
function stations(line,reference){
  const last=reference.at(-1).d
  const m=line.map((p,i)=>{
    const q=opposite(p,i,line.length,reference)
    const dx=p.x-q.x,dz=p.z-q.z
    const along=q.d+dx*q.s-dz*q.c,nominal=last*(1-p.d/line.at(-1).d)
    const f=Math.max(0,Math.min(1,(Math.hypot(dx,dz)-24)/60))
    return along+(nominal-along)*f
  })
  return lowPass(m,10)
}

export function gradeDecks(a,b,ground){
  const first=a.line,second=b.line,other=stations(second,first)
  const from=Math.min(0,other.at(-1)),to=Math.max(first.at(-1).d,other[0])
  const n=Math.ceil((to-from)/10),step=(to-from)/n
  const heights=new Float64Array(n+1).fill(-Infinity)
  const pairs=[[first,first.map(p=>p.d)],[second,other]]
  for(const [line,m] of pairs)for(let i=0;i<line.length;i++){
    const p=line[i]
    if(p.clearance>=28)continue
    const j=Math.round((m[i]-from)/step)
    heights[j]=Math.max(heights[j],p.roadY+13.8)
  }

  // Anchor the portals to the hillside only at the remote ends. Within
  // a span the valley floor determines pier lengths, never the deck height.
  const cap=step*.032
  for(const [j,p,q] of [[0,first[0],second.at(-1)],[n,first.at(-1),second[0]]]){
    if(Number.isFinite(heights[j]))continue
    const ends=[ground(p.x,p.z),ground(q.x,q.z)].filter(Number.isFinite)
    let nearest=j
    while(nearest>=0&&nearest<=n&&!Number.isFinite(heights[nearest]))nearest+=j?-1:1
    const anchor=heights[nearest]??(ends[0]??p.roadY)+13.8
    const target=ends.length?Math.min(...ends)-6:anchor
    const budget=Math.abs(nearest-j)*cap*.85
    heights[j]=Math.max(anchor-budget,Math.min(anchor+budget,target))
  }
  let prev=0
  for(let i=1;i<=n;i++)if(Number.isFinite(heights[i])){
    const slope=(heights[i]-heights[prev])/(i-prev)
    for(let j=prev+1;j<i;j++)heights[j]=heights[prev]+slope*(j-prev)
    prev=i
  }
  for(let i=1;i<=n;i++)heights[i]=Math.max(heights[i],heights[i-1]-cap)
  for(let i=n-1;i>=0;i--)heights[i]=Math.max(heights[i],heights[i+1]-cap)
  // Rounded crests and sags using a ~100 m filter on this grid. Leave
  // clearance for the box girder and compensate any loss at a crest.
  const smooth=lowPass(heights,200)
  let lift=0
  for(const [line,m] of pairs)for(let i=0;i<line.length;i++){
    const t=(m[i]-from)/step,k=Math.min(n-1,Math.floor(t)),p=line[i]
    p.y=smooth[k]+(smooth[k+1]-smooth[k])*(t-k)
    if(p.clearance<28)lift=Math.max(lift,p.roadY+11.5-p.y)
  }
  if(lift>0)for(const [line] of pairs)for(const p of line)p.y+=lift
}
