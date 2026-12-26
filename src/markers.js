import {col,cube,vertex} from './geometry.js'

const rubber=col(0x26282b),orange=col(0xfa5410),reflector=col(0xfffbed),red=col(0xd8341c),steel=col(0x7f8689)
// A square weighted base, a tapered body and retroreflective collars.
// All markers are baked into the street batch. No lights or draw per cone.
export function cone(b,p,u,lite,h=.01){
  cube(b,p,u,h,.44,.064,.44,rubber)
  const count=lite?4:7
  const ring=y=>Array.from({length:count},(_,j)=>{
    const a=(j+.5)*2*Math.PI/count,r=(.172-.154*y)*(lite?1.16:1)
    return vertex(p,u+Math.cos(a)*r,h+y,r*Math.sin(a))
  })
  let a=ring(.064),white=false
  for(const y of lite?[.34,.52,.724]:[.217,.325,.425,.563,.724]){
    const c=ring(y)
    for(let i=0;i<count;i++){
      const j=(i+1)%count
      b.quad(a[i],a[j],c[j],c[i],white?reflector:orange)
    }
    a=c;white=!white
  }
  for(let i=1;i<count-1;i++)b.quad(a[0],a[i],a[i+1],a[0],orange)
}
export function closure(b,p,width,lite){
  const wide=width>3.8,span=Math.min(1.6,width*.55)
  for(const s of [-1,1]){
    cube(b,p,s*(span-.2),.01,.48,.076,.56,rubber)
    cube(b,p,s*(span-.2),.07,.075,.91,.075,steel)
    cone(b,p,s*(width-.49),lite)
    if(wide)cone(b,p,s*(width-.49+span)*.5,lite)
  }
  cube(b,p,0,.51,span*2,.36,.091,reflector)
  for(let i=-2;i<=2;i++){
    const x=(i-.31)*span*.38
    for(const sign of [-1,1]){
      const v=(d,h)=>vertex(p,x+d,.52+h,.051*sign)
      b.quad(v(0,0),v(span*.19,0),v(span*.19+.155,.34),v(.155,.34),red)
    }
  }
}
