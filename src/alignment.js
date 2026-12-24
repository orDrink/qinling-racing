// Working in the original 2 m station grid preserves the timing, road furniture
// and elevation profile. Fit a fair line by penalising squared second differences
// of X and Z, with a higher survey weight where the 20 m chord cuts a hairpin.
export function fairLine(points,fixed,radius){
  const n=points.length,buffer=()=>new Float64Array(n)
  const penalty=(radius/2)**4
  const weight=buffer(),inverse=buffer(),lower=buffer(),x=buffer(),z=buffer()
  const chord=(i,k)=>points[i-5][k]-2*points[i][k]+points[i+5][k]
  const fourth=(i,k)=>points[i-2][k]-4*points[i-1][k]+6*points[i][k]-4*points[i+1][k]+points[i+2][k]
  for(let i=5;i<n-5;i++){
    if(!fixed[i])weight[i]=(1+chord(i,'x')**2+chord(i,'z')**2)/penalty
  }
  // Ease the fit into fixed gates and portals to avoid a curvature spike
  // at the first movable sample.
  for(let i=5;i<n-5;i++)if(weight[i]){
    for(let d=1;d<=5;d++)if(fixed[i-d]||fixed[i+d]){
      weight[i]+=.25/d**3
      break
    }
  }
  // Solve (W + D²ᵀD²) delta = -D²ᵀD² p. The two off-diagonals
  // are -4 and 1. Use the same banded LDLᵀ factorisation for both axes.
  // A zero inverse keeps the corresponding cross-section fixed.
  for(let pass=0;pass<4;pass++){
    for(let i=5;i<n-5;i++){
      if(!weight[i])continue
      const b=-4-lower[i-1],l=lower[i]=b*inverse[i-1],m=inverse[i-2]
      inverse[i]=1/(6+weight[i]-b*l-m)
      x[i]=-fourth(i,'x')-l*x[i-1]-m*x[i-2]
      z[i]=-fourth(i,'z')-l*z[i-1]-m*z[i-2]
    }
    let retry=false
    for(let i=n-6;i>=5;i--){
      if(!weight[i])continue
      x[i]=(x[i]-x[i+2])*inverse[i]-lower[i+1]*x[i+1]
      z[i]=(z[i]-z[i+2])*inverse[i]-lower[i+1]*z[i+1]
      // Tighten the fit locally instead of clipping offsets at the boundary,
      // which would reintroduce a corner in the line.
      const d2=x[i]*x[i]+z[i]*z[i]
      if(d2>1){weight[i]*=d2*d2;retry=true}
    }
    if(!retry)break
  }
  for(let i=5;i<n-5;i++){
    points[i].x+=x[i];points[i].z+=z[i]
  }
}

// Natural cubic spline derivatives in metres per metre of station. Keeping
// their magnitudes makes heading and curvature continuous even when samples
// are slightly closer together on the inside of a switchback.
export function tangents(points){
  const last=points.length-1,inv=new Float64Array(points.length)
  for(let i=0;i<=last;i++){
    const p=points[i],a=points[i-1],b=points[i+1]
    inv[i]=1/((a&&b?4:2)-(inv[i-1]||0))
    p.dx=(1.5*((b||p).x-(a||p).x)-(a?.dx||0))*inv[i]
    p.dz=(1.5*((b||p).z-(a||p).z)-(a?.dz||0))*inv[i]
  }
  for(let i=last;i>=0;i--){
    const p=points[i],b=points[i+1]
    if(b){p.dx-=b.dx*inv[i];p.dz-=b.dz*inv[i]}
    const scale=1/Math.sqrt(p.dx*p.dx+p.dz*p.dz)
    p.s=p.dx*scale;p.c=-p.dz*scale;p.yaw=Math.atan2(p.s,p.c)
  }
}

// Estimated sagitta of the centreline plus rotation of the outside verge.
// Splitting a chord into k parts reduces its error by approximately k².
export function roadSteps(p,q,halfWidth){
  const turn=Math.hypot(p.s-q.s,p.c-q.c)
  // Across an inflection the headings can coincide even though the
  // outside strip still changes direction between the two samples.
  const inflection=.25*(halfWidth+1)*Math.abs(q.bend-p.bend)
  const error=Math.max(inflection,.25*Math.abs(p.grade-q.grade),turn*.25+turn*turn*(halfWidth+1)*.125)
  return error<=.005?1:error<=.020?2:error<=.045?3:4
}

// Keep both timing marks. Test every surveyed point against its chord so
// that an S-bend with its midpoint on the chord cannot disappear. Cap the
// stride on straights for hit testing and the relief map's height drape.
export function previewLine({course,from,to}){
  const {points}=course,start=Math.min(from,to)/2,end=Math.max(from,to)/2
  const path=[points[start]]
  function append(i,j){
    const a=points[i],b=points[j],dx=(b.x-a.x)/(j-i),dz=(b.z-a.z)/(j-i)
    for(let k=i+1;k<j;k++){
      const x=points[k].x-a.x-dx*(k-i),z=points[k].z-a.z-dz*(k-i)
      if(x*x+z*z>1){
        const mid=(i+j)>>1
        append(i,mid);append(mid,j)
        return
      }
    }
    path.push(b)
  }
  for(let i=start;i<end;i+=32)append(i,Math.min(end,i+32))
  return path
}
