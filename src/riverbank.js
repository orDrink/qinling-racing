// The rendered water and the building setbacks must follow the same bends.
export function riverWidth(key,line,j){
  const [x,z]=line[j]
  return key==='luo'||key==='wen'?1+.036*Math.sin(j*.24)+.02*Math.sin(j*.48):
    1+.083*Math.sin(j*.39+x*.016)+.063*Math.sin(j*.81+z*.07)
}

// Index short stretches of channel, including the widest part of each bend.
// Test in the plot's local frame so a long frontage can run along the bank.
export function channelMask(course){
  if(!course.streams?.length)return ()=>false
  const cells=new Map(),cell=x=>Math.floor(x/32)
  for(const line of course.streams){
    let last
    for(let j=0;j<line.length;j++){
      const [x,z,,u,v]=line[j],width=Math.hypot(u,v)*riverWidth(course.key,line,j)
      if(last){
        const {x:a,z:b}=last,r=Math.max(last.width,width)
        const seg={a,b,x,z,r}
        for(let i=cell(Math.min(a,x)-r);i<=cell(Math.max(a,x)+r);i++)
          for(let k=cell(Math.min(b,z)-r);k<=cell(Math.max(b,z)+r);k++){
            const id=i+k*65536
            if(!cells.has(id))cells.set(id,[])
            cells.get(id).push(seg)
          }
      }
      last={x,z,width}
    }
  }
  return (p,w,d)=>{
    const radius=Math.hypot(w,d)
    for(let i=cell(p.x-radius);i<=cell(p.x+radius);i++)
      for(let k=cell(p.z-radius);k<=cell(p.z+radius);k++){
        const list=cells.get(i+k*65536)
        if(!list)continue
        for(const {a,b,x,z,r} of list){
          const u=(a-p.x)*p.c+(b-p.z)*p.s,v=(a-p.x)*p.s-(b-p.z)*p.c
          const du=(x-a)*p.c+(z-b)*p.s,dv=(x-a)*p.s-(z-b)*p.c
          // Separating axes of the rectangle and the river segment.
          if(Math.abs(u+du*.5)>w+r+Math.abs(du)*.5||Math.abs(v+dv*.5)>d+r+Math.abs(dv)*.5)continue
          if(Math.abs(u*dv-v*du)<=Math.abs(dv)*(w+r)+Math.abs(du)*(d+r))return true
        }
      }
    return false
  }
}
