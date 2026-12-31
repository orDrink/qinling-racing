import {col,cube,vertex} from './geometry.js'

const reveal=col(0x676965),recess=col(0x505450),light=col(0xe1dfd1)
const lead=col(0x727c7d),band=col(0xc1c4b9)
const granite=[0xc5c5b9,0xd0cdc0,0xbbbdb4,0xcfccbe,0xbdbfb9].map(col)
const inset=(a,b,r)=>a.map((x,j)=>x+(b[j]-x)*r)

// The portal faces are static members of the existing road/portal
// batches. The Nanqin road batch can also sample its pier/formwork atlas.
export function portalFace(b,p,dir,origin,compact){
  const point=(x,y,d)=>vertex(p,origin+x,y,-dir*d)
  const box=(x,y,w,h,l,t,d)=>cube(b,p,origin+x,y,w,h,l,t,-dir*d)
  // A normal street cube has no underside. The projecting sills and signal
  // boxes are visible from below, including through the windscreen.
  const beam=(x,y,w,h,l,t,d)=>{
    box(x,y,w,h,l,t,d)
    const v=(i,j)=>point(x+i*w/2,y,d+j*l/2)
    b.quad(v(-1,-1),v(1,-1),v(1,1),v(-1,1),t)
  }
  const panel=(a,c,e,f,t,width)=>{
    if(b.skin)b.skin(a,c,e,f,t,320,496,0,width/8)
    else b.quad(a,c,e,f,t)
  }
  // The hidden edge of the soffit follows the polygon of the bore. Split
  // each span into two curved voussoirs at the front without opening seams.
  function arch(cx,rx,sy,ry,n,depth,thick,top,halfWall,tint){
    const count=n*2
    for(const side of [-1,1]){
      const pier=halfWall+cx*side
      // On the double bore the stones taper over the shared 23 cm mullion.
      const spring=Math.min(thick,pier-rx)
      function pt(i,r,d){
        const angle=i*Math.PI/(2*count)
        const a=Math.sin(angle),s=Math.cos(angle)
        const radial=r*(spring+(thick-spring)*a*a)/thick
        const scale=!d&&i%2?Math.cos(Math.PI/(2*count)):1
        return point(cx+side*(rx+radial)*s*scale,sy+(ry+r)*a*scale,d)
      }
      for(let i=0;i<count;i++){
        // Return the arch soffit from the outer edge to the first tunnel slab.
        const A=pt(i,0,depth),B=pt(i+1,0,depth)
        b.fade(A,B,pt(i+1,0,0),pt(i,0,0),granite[2],reveal)
        const C=pt(i+1,thick,depth),D=pt(i,thick,depth)
        // A narrow recessed joint goes between stones, never over them.
        const v=inset(A,B,.033),w=inset(D,C,.033)
        b.quad(A,v,w,D,recess)
        const l=compact?C:inset(D,C,.962),r=compact?B:inset(A,B,.962)
        b.quad(v,r,l,w,i===count-1?light:granite[(i+2)%5])
        if(!compact)b.quad(r,B,C,l,light)
        const R=pt(i,thick,depth-.21),S=pt(i+1,thick,depth-.21)
        b.fade(D,C,S,R,granite[3],reveal)
        const above=(k)=>point(cx+side*(rx+spring)*Math.cos(k*Math.PI/(2*count)),top,depth-.21)
        panel(R,above(i),above(i+1),S,tint,1)
      }
    }
  }
  // A galvanized rainwater stack joins each catch box to the wing footing.
  function stack(x,foot,lip,d){
    const P=(off,h,f)=>point(x+off,h,d+f)
    beam(x,lip-.4,.34,.4,.31,lead,d+.125)
    box(x,lip-.105,.411,.08,.36,band,d+.143)
    box(x,foot,.32,.56,.32,reveal,d+.148)
    const n=compact?4:8
    const V=(i,h)=>P(.115*Math.cos(i*2*Math.PI/n),h,.154+.115*Math.sin(i*2*Math.PI/n))
    for(let i=0;i<n;i++)
      b.quad(V(i,foot+.52),V(i,lip-.4),V(i+1,lip-.4),V(i+1,foot+.52),i===1?band:lead)
    if(!compact)for(let y=foot+.84;y<lip-.45;y+=1.8)box(x,y,.28,.064,.31,recess,d+.147)
  }
  // Diagonal retroreflective hazard stripes get their own edge frame.
  function marker(x,y,w,dirX,d){
    const h=1.97
    box(x,y,w+.036,h+.1,.115,col(0x32383a),d)
    const V=(s,k)=>point(x+w*s*.5,y+.04+k*.445+dirX*s*.118,d+.076)
    for(let j=1;j<=4;j++)
      b.quad(V(-1,j-.5),V(1,j-.5),V(1,j),V(-1,j),col(0xffc222))
  }
  return {point,box,beam,panel,arch,stack,marker}
}
