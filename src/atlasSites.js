import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Exaggerated relief-map symbols anchored to the corresponding road stations.
// All pieces of one site share one geometry, including the painted details.
export function atlasSites(scene,project,stage){
  const sites=[],material=new T.MeshLambertMaterial({vertexColors:true,flatShading:true})
  const sun=new T.DirectionalLight(0xffebc7,2.12)
  sun.position.set(-20,32,11);scene.add(sun,new T.HemisphereLight(0xebf8ff,0x516f75,1.65))
  const clay=0xcf4930,ivory=0xfff2cf,brass=0xffbd59,wood=0x99512d,ink=0x293d41
  function site(id,m,type){
    const {course}=stage(id),p=project(course,course.points[Math.round((m||course.length-24)/2)])
    const pieces=[]
    const put=(g,x,y,z,tint,angle=0)=>{
      g.rotateZ(angle);g.translate(x,y,z)
      const c=new T.Color(tint),rgb=new Float32Array(g.attributes.position.count*3)
      for(let i=0;i<rgb.length;i+=3)c.toArray(rgb,i)
      g.setAttribute('color',new T.BufferAttribute(rgb,3))
      pieces.push(g)
    }
    const box=(x,y,z,w,h,l,c,a)=>put(new T.BoxGeometry(w,h,l),x,y,z,c,a)
    const cone=(x,y,z,a,b,h,c,n=8)=>put(new T.CylinderGeometry(a,b,h,n),x,y,z,c)
    const pine=(x,z,r)=>{
      cone(x,r*.55,z,0,.43*r,r*1.8,0x143e36)
      cone(x,r*1.14,z,0,.37*r,r*1.4,0x2f7550)
    }
    cone(0,-.1,0,1.58,1.07,1.1,0x9b8055,10)
    cone(0,.52,0,1.55,1.62,.21,brass,10)
    if(type==='bridge'){
      box(0,1,0,6,.34,1.15,ivory)
      for(const s of [-1,1]){
        for(const z of [-.53,.53])box(1.61*s,1.6,z,.23,3.8,.23,clay)
        box(1.61*s,3.22,0,.32,.24,1.34,clay)
      }
      const cable=x=>1.45+Math.min(1.52,.68*x*x)-1.16*Math.max(0,Math.abs(x)-1.65)
      for(let j=-12;j<12;j++){
        const x=j/4,h=cable(x),v=cable(x+.25)
        box(x+.125,(h+v)*.5,.55,.295+Math.abs(h-v)*.48,.104,.12,brass,Math.atan2(v-h,.25))
        if(!(j%2))box(x,(1+h)*.5,.55,.057,h-1,.065,ivory)
      }
    }else if(type==='radio'){
      for(let i=0;i<8;i++)cone(0,1+i*.42,0,.49-i*.059,.56-i*.059,.46,i%2?ivory:clay,5)
      cone(0,4.45,0,.043,.068,1.46,ivory)
      for(let i=0;i<2;i++)cone(0,2.47+i*.7,0,.54,.56,.18,ink)
      pine(-1,0,1.1);pine(1,.2,.78)
    }else if(type==='lake'){
      cone(0,.72,0,1.48,1.46,.25,0x47cde1)
      for(let i=-3;i<=3;i++)box(i*.51,.53,.62-.043*i*i,.51,1.43,.33,ivory)
      for(const x of [-1.18,0,1.18])box(x,1.39,.47,.26,.4,.36,ink)
      pine(-.98,-.72,.94);pine(.55,-1,1.33)
    }else if(type==='town'){
      for(const s of [-1,1])box(.83*s,1.47,0,.55,2.15,.83,clay)
      for(let j=0;j<2;j++){
        box(0,2.08+j*.92,0,2.45-j*.76,.7,1.43-j*.48,wood)
        cone(0,2.65+j*.91,0,.6-j*.37,2.58-j*.66,.74,ink,4)
        cone(0,2.27+j*.91,0,2.54-j*.66,2.63-j*.66,.14,brass,4)
      }
    }else{
      for(let j=0;j<3;j++){
        const h=[2.26,3.61,2.74][j],x=(j-1)*.95
        cone(x,h*.5+.48,0,.18,1.26,h,j===1?0x889282:0x637168,5)
        cone(x,h+.45,0,.07,.6,.88,ivory,5)
      }
      pine(-1.23,.8,.91);pine(1,.76,1.18);pine(.42,1.13,.68)
    }
    const obj=new T.Mesh(mergeGeometries(pieces),material)
    for(const g of pieces)g.dispose()
    obj.position.set(...p);obj.name=type;scene.add(obj)
    sites.push({id,obj,p})
  }
  site(4,6800,'lake');site(5,0,'radio');site(9,8610,'peak')
  site(10,5912,'peak');site(11,15226,'town');site(12,22672,'peak')
  site(13,1880,'lake');site(17,9144,'peak');site(19,18882,'bridge')
  return {sites,update(lift,scale,bearing){
    for(const {obj,p} of sites){
      obj.visible=!!lift
      obj.position.y=p[1]*lift
      obj.rotation.y=bearing*.24-.27
      obj.scale.setScalar(Math.min(2.07,Math.max(.38,13/scale)))
    }
  },dispose(){for(const {obj} of sites)obj.geometry.dispose();material.dispose()}}
}
