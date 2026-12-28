import {col,cube,vertex,roundedBlock} from './geometry.js'

const face=col(0xb6b3a7),sole=col(0x706f65),edge=col(0xd4d0c3)
const dark=col(0x414446),wet=col(0x757971)

// A bearing seat and two wing walls on the land side of the deck. p.bank
// carries crossfall (also the village lane's grade on the transverse span).
export function abutment(b,p,half,bottom,dir,depth,lite){
  const foot=Math.min(bottom-1.18,-depth),cap=bottom-.14
  cube(b,p,0,foot,half*1.84,cap-foot,.93,sole,dir*.19)
  cube(b,p,0,cap-.32,half*1.94,.32,1.27,face,dir*.09)
  for(const s of [-1,1]){
    cube(b,p,half*s*.63,cap,.76,.155,.58,dark)
    const end=half*s
    const v=(a,y,u=0)=>vertex(p,end+s*(a*.24+u),y,dir*(a+.12))
    const h=t=>-.14-.21*t
    b.fade(v(0,foot),v(2.25,foot),v(2.25,h(2.25)),v(0,h(0)),wet,face)
    b.quad(v(0,h(0)),v(2.25,h(2.25)),v(2.25,h(2.25),-.25),v(0,h(0),-.25),edge)
    if(!lite)for(let k=0;k<3;k++){
      const a=.19+k*.71
      b.quad(v(a,foot,.006),v(a+.028,foot,.006),v(a+.028,h(a+.028),.006),v(a,h(a),.006),sole)
    }
  }
}

// Use the graded triangle under the footing. A flared head and bearing
// blocks reach the soffit, even where the road is banked.
export function bridgePier(b,p,lateral,half,bottom,ground,lite){
  const [x,y,z]=vertex(p,lateral,0)
  const low=Math.min(ground(x,z)??y-21,ground(x+p.c,z+p.s)??y,ground(x-p.c,z-p.s)??y)
  const foot=low-y-.88,head=bottom-1.04
  if(foot>=head)return
  const q={...p,x,y,z}
  const colBase={...q,bank:0}
  const height=head+.26-foot
  roundedBlock(b,colBase,0,foot,0,2.16,height,1.84,face,.6,lite)
  if(!lite&&height>2.6){
    roundedBlock(b,colBase,0,foot,0,2.37,1.52,2.05,wet,.63,true)
    for(let i=2.35;i<height-.5;i+=3.1)
      roundedBlock(b,colBase,0,foot+i,0,2.174,.038,1.856,sole,.6,false)
  }
  const width=half*.8
  for(const s of [-1,1]){
    const a=(u,h,t)=>vertex(q,u,head+h,s*t)
    b.quad(a(-1,-.39,.91),a(1,-.39,.91),a(width,.2,1.08),a(-width,.2,1.08),face)
    b.quad(a(s,-.39,-.91),a(s,-.39,.91),a(width*s,.2,1.08),a(width*s,.2,-1.08),sole)
    cube(b,q,width*s*.76,bottom-.224,.74,.246,.94,dark)
  }
  cube(b,q,0,head+.18,width*2,.66,2.2,face)
  cube(b,q,0,head+.7,width*2+.09,.132,2.26,edge)
}
