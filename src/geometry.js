import * as T from 'three'
import {offset} from './track.js'

export const col=c=>new T.Color(c)
export const vc=()=>new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
// Keep hard edges between faces, sharing the four corners within each face.
export class Batch{
  pos=[];color=[];uv=[]
  quad(a,b,c,d,color,u=0,v=0,u1=1,v1=1){
    for(const p of [a,b,c,d]){
      this.pos.push(...p);this.color.push(color.r,color.g,color.b)
    }
    this.uv.push(u,v,u1,v,u1,v1,u,v1)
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
    for(let i=0,j=0;i<count;i+=4){
      indices[j++]=i;indices[j++]=i+1;indices[j++]=i+2
      indices[j++]=i;indices[j++]=i+2;indices[j++]=i+3
    }
    const g=new T.BufferGeometry()
    g.setIndex(new T.BufferAttribute(indices,1))
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.color,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));g.computeVertexNormals()
    const m=new T.Mesh(g,material)
    m.castShadow=cast;m.receiveShadow=true;scene.add(m);return m
  }
}
export function vertex(p,u,y,along=0){
  const v=offset(p,u,y)
  v[0]+=p.s*along;v[2]-=p.c*along
  return v
}
export function cube(batch,p,u,y,w,h,l,c,along=0){
  const pt=(a,b,d)=>vertex(p,u+a,y+b,along+d)
  const row=b=>[pt(-w/2,b,-l/2),pt(w/2,b,-l/2),pt(w/2,b,l/2),pt(-w/2,b,l/2)]
  const a=row(0),b=row(h)
  batch.quad(...b,c)
  for(let j=0;j<4;j++){const k=(j+1)%4;batch.quad(a[j],a[k],b[k],b[j],c)}
}
