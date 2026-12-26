import {col,cube,vertex} from './geometry.js'

// Bake a vertical shadow gradient into the last facade or paving quad.
// This also works on phones without a shadow map.
export function shadeWall(batch,low,high){
  const a=batch.color,start=a.length-12
  for(let j=0;j<12;j++)a[start+j]*=j<6?low:high
}

const rim=col(0xd6d5c8),grille=col(0x45545a),ceramic=col(0x8e573b),lip=col(0xbe7856)
const leaves=[0x667942,0x47683a,0x8d9a53,0x7b813d].map(col)

// Projected on the existing roof slab. Keep service cores away from the
// edges even when a tower steps back on its last few floors.
export function roofCore(b,p,x,y,z,w,d,id,color,trim,lite,high=false){
  const box=(a,h,k,u,v,t,c)=>cube(b,p,x+a,y+h,u,v,t,c,z+k)
  const narrow=id%3===0,W=Math.min(w*(narrow?.27:.41),high?12:9),D=Math.min(d*(narrow?.5:.31),high?14:10)
  const dx=((id>>1)%3-1)*Math.min(2.5,(w-W)*.21),dz=((id>>3)%3-1)*(d-D)*.24
  const h=high?2.46+(id%4)*.52:1.64+(id%3)*.34
  box(dx,0,dz,W,h,D,color)
  if(lite)return
  box(dx,h-.07,dz,W+.38,.18,D+.38,trim)
  for(const k of [-1,1]){
    const v=(a,t)=>vertex(p,x+dx+a,y+t,z+dz+k*(D*.5+.025))
    const l=W*.34
    b.quad(v(-l,h*.26),v(l,h*.26),v(l,h*.79),v(-l,h*.79),grille)
    if(high){
      box(dx,0,dz+k*D*.5,W*.86,.29,.57,trim)
      box(dx,h*.76,dz+k*D*.5,W*.84,.12,.68,rim)
    }
  }
  if(w>=15&&w<=32&&d>=15&&id%2){
    // A service bank facing the opposite way to the lift room.
    const u=dx>0?-w*.365:w*.365
    for(let j=0;j<2+(id%3);j++){
      const pos=(j-1.5)*2.1
      box(u,0,pos,1.38,1.13,1.77,rim)
      const v=(a,k)=>vertex(p,x+u+a,y+1.145,z+pos+k)
      b.quad(v(-.57,-.68),v(.57,-.68),v(.57,.68),v(-.57,.68),grille)
    }
  }
}

// Shaped pots and sprays of broad leaves. All triangles stay in the
// existing wall batch. Keep the base flat at the datum of the porch.
export function planter(b,p,x,y,z,size,seed){
  const v=(a,h,d)=>vertex(p,x+a*size,y+h*size,z+d*size)
  const n=6,r=Math.PI*2/n
  const ring=(i,radius,h)=>v(Math.sin(i*r)*radius,h,Math.cos(i*r)*radius)
  for(let i=0;i<n;i++){
    const a=ring(i,.245,.41),c=ring(i+1,.245,.41)
    b.fade(ring(i,.16,0),ring(i+1,.16,0),c,a,ceramic,lip)
    b.quad(a,c,ring(i+1,.205,.435),ring(i,.205,.435),rim)
    const h=.87+Math.sin(i*5+seed)*.17
    b.fade(v(0,.38,0),ring(i+.35,.15,.57),ring(i,.33,h),ring(i-.36,.115,.64),leaves[1],leaves[(i+seed)%4])
  }
  b.quad(v(-.137,.413,-.137),v(.137,.413,-.137),v(.137,.413,.137),v(-.137,.413,.137),grille)
}
