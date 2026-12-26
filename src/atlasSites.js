import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// WGS84 site anchors, independent of the associated route's survey origin,
// timing gates and direction. Sources and representative points in SITES.md.
export const landmarks=[
  [4,'二龙山水库大坝','lake',109.915664,33.900732],
  [5,'松朵峰','radio',109.933611,33.908333],
  [7,'箭杆岭 · 陕豫界','pass',110.628805,33.920833],
  [9,'牛背梁主峰','peak',108.969268,33.874189],
  [10,'木王山景区停车场','forest',108.652605,33.443685],
  [11,'漫川关镇','town',110.056675,33.234112],
  [12,'天竺山主峰区域','spire',110.009444,33.397222],
  [13,'南秦水库','lake',109.846,33.86183],
  [17,'金丝大峡谷','gorge',110.557890,33.351187],
  [19,'北宽坪河谷公路桥','bridge',110.141291,33.918287]
]
// All pieces of one site share one geometry, including the painted details.
export function atlasSites(scene,survey){
  const sites=[],material=new T.MeshLambertMaterial({vertexColors:true,flatShading:true})
  const sun=new T.DirectionalLight(0xffebc7,2.12)
  sun.position.set(-20,32,11);scene.add(sun,new T.HemisphereLight(0xebf8ff,0x516f75,1.65))
  const clay=0xcf4930,ivory=0xfff2cf,brass=0xffbd59,wood=0x99512d,ink=0x293d41
  function site([id,name,type,lon,lat]){
    const p=survey(lon,lat)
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
    const crag=(x,z,r,h,tint)=>{
      const g=new T.CylinderGeometry(r*.49,r,h,7,3)
      const v=g.attributes.position
      for(let j=0;j<v.count;j++){
        const a=v.getX(j),b=v.getY(j),c=v.getZ(j)
        const k=1+.12*Math.sin(a*12+b*3-c*9)
        v.setXYZ(j,a*k+.087*b,b+.14*Math.sin(a*4+c*2),c*k)
      }
      g.computeVertexNormals()
      put(g,x,.54+h/2,z,tint)
    }
    if(type==='gorge'){
      for(const s of [-1,1]){
        crag(s*.89,.3,.71,2.15+s*.35,0x91674e)
        crag(s*.65,-.56,.89,3.24-s*.31,0xb98865)
        for(let i=0;i<3;i++)pine(s*(.58+i*.22),-.43,.62+i*.16)
        pine(s*1.3,.84,.88)
      }
      box(0,.71,.2,.78,.18,2.74,0x3fbdc8)
      box(0,1.84,-.58,.55,2.56,.13,0x8ad8e0)
      box(0,1.07,.88,2.22,.123,.37,wood)
      for(const s of [-1,1])box(0,1.33,.88+s*.155,2.1,.048,.042,brass)
    }else if(type==='forest'){
      for(let j=-2;j<=2;j++){
        const r=1.4-.19*Math.abs(j)
        const x=j*.57,z=.45*Math.cos(j*4)
        cone(x,.61+r*.18,z,.077,.1,r*.8,wood)
        for(let n=0;n<3;n++)cone(x,.92+r*(.49+n*.41),z,.046,r*(.58-n*.11),r*1.33,[0x1b5846,0x368850,0x8dac4f][n],7)
      }
      box(.15,.92,1.05,1.06,.63,.64,0xe2bb86)
      for(const s of [-1,1])box(.15+s*.33,1.41,1.05,.84,.13,.88,clay,-s*.53)
      box(.15,.88,1.39,.24,.53,.04,wood)
    }else if(type==='spire'){
      for(let j=-2;j<=2;j++){
        const h=[1.44,2.83,4.21,2.37,1.78][j+2]
        crag(j*.59,j%2*.42,.67,h,j%2?0x92877a:0xb6a692)
      }
      pine(-.85,.75,.86);pine(.67,.86,1.34)
    }else if(type==='pass'){
      for(const s of [-1,1]){
        crag(1.1*s,-.55,.72,1.4,0x738477)
        box(s*.84,1.28,.51,.54,1.46,.75,0x908875)
      }
      box(0,1.98,.51,2.46,.32,.79,0xa49b87)
      box(0,2.43,.51,1.74,.77,.65,clay)
      for(const s of [-1,1])box(.51*s,2.92,.51,1.36,.21,1.16,ink,-s*.36)
      box(0,2.44,.86,.8,.36,.05,brass)
    }else if(type==='bridge'){
      box(0,.48,0,3.54,.19,1.93,0x2eafbc)
      box(0,1.19,0,4.4,.28,1.36,ivory)
      box(0,1.37,0,4.4,.09,1.21,ink)
      for(const s of [-1,1]){
        box(s*.94,.85,0,.26,.81,1.04,ivory)
        box(0,1.72,s*.62,4.4,.13,.13,clay)
        for(let j=-4;j<=4;j++)box(j*.51,1.52,s*.62,.08,.43,.09,clay)
        pine(1.54*s,-.82,1.18)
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
      if(id===13){
        crag(.4,-.93,.94,1.52,0x718574)
        for(const x of [.1,.78]){
          box(x,1.36,-.15,.51,.72,.23,ink)
          cone(x,1.69,-.15,.28,.28,.46,ivory)
        }
      }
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
    sites.push({id,obj,p,name})
  }
  landmarks.forEach(site)
  return {sites,update(lift,zoom,matches,pixels){
    for(const entry of sites){
      const {id,obj,p}=entry
      entry.shown=matches(id)&&(![4,5,13].includes(id)||zoom>=2.4)
      const scale=lift?pixels(p):0
      obj.visible=entry.shown&&scale>0
      if(!obj.visible)continue
      obj.position.y=p[1]*lift
      obj.rotation.y=-.27
      obj.scale.setScalar(Math.min(2.6,Math.max(.22,(8+Math.min(3,2.2*(zoom-1)))/scale)))
    }
  },dispose(){for(const {obj} of sites)obj.geometry.dispose();material.dispose()}}
}
