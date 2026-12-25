import * as T from 'three'
import {offset} from './track.js'

export const col=c=>new T.Color(c)
export const vc=()=>new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
// Keep hard edges between faces, sharing the four corners within each face.
export class Batch{
  pos=[];color=[];uv=[]
  quad(a,b,c,d,color,u=0,v=0,u1=1,v1=1){
    // The majority of road furniture is untextured. Only store explicit
    // UVs, filling in unit squares for textured batches on demand.
    if(u!==0||v!==0||u1!==1||v1!==1){
      this.completeUV()
      this.uv.push(u,v,u1,v,u1,v1,u,v1)
    }
    this.pos.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2],d[0],d[1],d[2])
    const {r,g,b:blue}=color
    this.color.push(r,g,blue,r,g,blue,r,g,blue,r,g,blue)
  }
  completeUV(){
    const n=this.pos.length/3*2
    while(this.uv.length<n)this.uv.push(0,0,1,0,1,1,0,1)
  }
  // Two colours across a strip, interpolated on the existing vertices.
  fade(a,b,c,d,inner,outer,left=inner,foot=outer){
    this.quad(a,b,c,d,inner)
    const k=this.color.length-6
    left.toArray(this.color,k-6)
    outer.toArray(this.color,k);foot.toArray(this.color,k+3)
  }
  draw(scene,material,cast=false){
    const count=this.pos.length/3
    if(!count)return
    const indices=count>65535?new Uint32Array(count*1.5):new Uint16Array(count*1.5)
    const pos=new Float32Array(this.pos),normals=new Float32Array(pos.length)
    const a=new T.Vector3(),ab=new T.Vector3(),ac=new T.Vector3(),ad=new T.Vector3()
    for(let i=0,j=0;i<count;i+=4){
      indices[j++]=i;indices[j++]=i+1;indices[j++]=i+2
      indices[j++]=i;indices[j++]=i+2;indices[j++]=i+3
      // Only the endpoints of the diagonal share two face normals. This
      // keeps Three's area weighting, even on non-planar cuts and quads
      // with a repeated vertex, without revisiting the full index buffer.
      const k=i*3
      a.fromArray(pos,k)
      ac.fromArray(pos,k+6).sub(a)
      ab.fromArray(pos,k+3).sub(a).cross(ac)
      ad.fromArray(pos,k+9).sub(a)
      ac.cross(ad)
      a.addVectors(ab,ac).normalize().toArray(normals,k)
      a.toArray(normals,k+6)
      ab.normalize().toArray(normals,k+3)
      ac.normalize().toArray(normals,k+9)
    }
    const g=new T.BufferGeometry()
    g.setIndex(new T.BufferAttribute(indices,1))
    g.setAttribute('position',new T.BufferAttribute(pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.color,3))
    if(material.map){
      this.completeUV()
      g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    }
    g.setAttribute('normal',new T.BufferAttribute(normals,3))
    const m=new T.Mesh(g,material)
    m.castShadow=cast;m.receiveShadow=true;scene.add(m);return m
  }
}
export function vertex(p,u,y,along=0){
  const v=offset(p,u,y)
  v[0]+=p.s*along;v[2]-=p.c*along
  return v
}
// Rounded corners and a rolled top lip, in the same static batch as the
// surrounding street. Avoid extra objects or per-frame material switches.
export function roundedBlock(b,p,x,y,z,w,h,d,color,r=.1,lite=false){
  const R=Math.min(r,w*.42,d*.42,h*.55),inset=lite?0:R*.43,steps=lite?1:2
  const loop=(dh,cut)=>{
    const pts=[]
    for(let k=0;k<4;k++){
      const sx=k===0||k===3?1:-1,sz=k<2?1:-1
      for(let j=0;j<=steps;j++){
        const a=(k+j/steps)*Math.PI/2
        pts.push(vertex(p,x+sx*(w/2-R)+(R-cut)*Math.cos(a),y+dh,z+sz*(d/2-R)+(R-cut)*Math.sin(a)))
      }
    }
    return pts
  }
  const a=loop(0,0),c=loop(h-inset,0),e=lite?c:loop(h,inset)
  for(let i=0;i<a.length;i++){
    const j=(i+1)%a.length
    b.quad(a[i],a[j],c[j],c[i],color)
    if(!lite)b.quad(c[i],c[j],e[j],e[i],color)
  }
  for(let i=1;i<e.length-2;i+=2)b.quad(e[0],e[i],e[i+1],e[i+2],color)
}
export function cube(batch,p,u,y,w,h,l,c,along=0){
  const pt=(a,b,d)=>vertex(p,u+a,y+b,along+d)
  const row=b=>[pt(-w/2,b,-l/2),pt(w/2,b,-l/2),pt(w/2,b,l/2),pt(-w/2,b,l/2)]
  const a=row(0),b=row(h)
  batch.quad(...b,c)
  for(let j=0;j<4;j++){const k=(j+1)%4;batch.quad(a[j],a[k],b[k],b[j],c)}
}
