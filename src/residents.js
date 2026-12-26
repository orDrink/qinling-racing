import {vertex} from './geometry.js'

// All poses below share the lot's axes. Heights are sampled from the paved
// triangles, never from the DEM under the apron. Reject a proposed corridor
// if its wheels, feet or turning circle would fall off that surface.
export function pavement(){
  const pieces=[]
  return {
    add(a,b,c,d){pieces.push([a,b,c],[a,c,d])},
    height(x,z){
      for(const [a,b,c] of pieces){
        const dx=x-a[0],dz=z-a[2],bx=b[0]-a[0],bz=b[2]-a[2],cx=c[0]-a[0],cz=c[2]-a[2]
        const det=bx*cz-bz*cx
        if(Math.abs(det)<1e-7)continue
        const u=(dx*cz-dz*cx)/det,v=(dz*bx-dx*bz)/det
        if(u>=-1e-5&&v>=-1e-5&&u+v<=1.00001)return a[1]+(b[1]-a[1])*u+(c[1]-a[1])*v
      }
    }
  }
}

export function resident(space,id,kind,p,u,z,height,turn=0,length=0,avoid){
  if(!space.activity)return false
  const yaw=Math.atan2(p.s,p.c)+turn,c=Math.cos(yaw),s=Math.sin(yaw)
  const car=kind==='car',ride=kind==='bike'||kind==='scooter'
  const width=car?2.96:ride?2.32:.89
  const depth=length+(car?5.8:ride?2.4:kind==='cycleRack'?2.05:1)
  const [x,,Z]=vertex(p,u,0,z),q={x,z:Z,c,s}
  if(space.roadConflict?.(q,width,depth))return false
  if(avoid?.some(({p:a,w,d})=>{
    const dx=x-a.x,dz=Z-a.z,co=Math.abs(c*a.c+s*a.s),si=Math.abs(c*a.s-s*a.c)
    return 2*Math.abs(dx*a.c+dz*a.s)<w+co*width+si*depth+.65&&
           2*Math.abs(dx*a.s-dz*a.c)<d+co*depth+si*width+.65
  }))return false
  let y,grade=0,bank=0
  if(typeof height==='number')y=p.y+height
  else{
    const sample=(a,b)=>height(x+a*c+b*s,Z+a*s-b*c)
    y=sample(0,0)
    grade=(sample(0,depth*.5)-sample(0,-depth*.5))/depth
    bank=(sample(width*.5,0)-sample(-width*.5,0))/width
    if(!(Math.abs(grade)<.09&&Math.abs(bank)<.085))return false
    const steps=Math.ceil(depth/1.5)
    for(let i=0;i<=steps;i++)for(const a of [-width*.5,0,width*.5]){
      const b=depth*(i/steps-.5)
      if(!(Math.abs(sample(a,b)-y-b*grade-a*bank)<.055))return false
    }
  }
  space.activity({kind,x,y,z:Z,yaw,length,id,variant:(Math.imul(id,48271)>>>4)%101,grade,bank})
  return true
}
