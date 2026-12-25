import {atlasSites} from './atlasSites.js'
import * as T from 'three'
import {unzlibSync} from 'three/examples/jsm/libs/fflate.module.js'
import archive from './data/atlas.bin'
import boundaries from './data/prefecture.json'

// The overview and the stage locator use the same east/south survey origins.
export function makeRelief(stage,origins){
  const bytes=unzlibSync(archive),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
  const cols=data.getUint16(0,true),rows=data.getUint16(2,true)
  const [west,south,east,north]=[4,8,12,16].map(offset=>data.getFloat32(offset,true))
  const width=(east-west)*92.484,depth=(north-south)*110.921
  const mesh=new T.PlaneGeometry(width,depth,cols-1,rows-1)
  mesh.rotateX(-Math.PI/2)
  const y=i=>mesh.attributes.position.getY(i)
  let offset=20
  for(let i=0;i<rows;i++){
    let h=0
    for(let j=0;j<cols;j++){
      h=(h+bytes[offset++])&255
      mesh.attributes.position.setY(i*cols+j,h*.014)
    }
  }
  mesh.computeVertexNormals()
  function survey(lon,lat){
    const u=(lon-west)/(east-west),v=(north-lat)/(north-south)
    const a=u*(cols-1),b=v*(rows-1),i=Math.floor(a)+Math.floor(b)*cols
    const h=T.MathUtils.lerp(T.MathUtils.lerp(y(i),y(i+1),a%1),T.MathUtils.lerp(y(i+cols),y(i+cols+1),a%1),b%1)
    return [(u-.5)*width,h,(v-.5)*depth]
  }

  // Red stores the prefecture mask, green the roads and blue the county lines.
  // Drape the ink on the mesh so it follows every change of viewing angle.
  const image=document.createElement('canvas')
  const w=image.width=2048,h=image.height=1344
  const ctx=image.getContext('2d')
  ctx.fillStyle='#000';ctx.fillRect(0,0,w,h)
  ctx.lineJoin=ctx.lineCap='round'
  const outline=coords=>{
    ctx.beginPath()
    for(const [x,y] of coords)ctx.lineTo((x-west)/(east-west)*w,(north-y)/(north-south)*h)
    ctx.closePath()
  }
  const border=boundaries.find(([name])=>name==='商洛市')[1]
  outline(border);ctx.fillStyle='#fa0000';ctx.fill()
  ctx.globalCompositeOperation='lighter'
  for(const [name,coords] of boundaries){
    outline(coords)
    const main=name==='商洛市'
    ctx.strokeStyle=main?'#0000dd':'#000044';ctx.lineWidth=main?2.7:1.3
    ctx.setLineDash(main?[]:[5,6]);ctx.stroke()
  }
  ctx.setLineDash([])
  const paths=Array.from({length:4},()=>new Path2D())
  while(offset<bytes.length){
    const code=data.getUint16(offset,true),path=paths[code>>14];offset+=2
    let x=0,z=0
    for(let i=0;i<(code&16383);i++){
      x+=data.getInt16(offset,true);z+=data.getInt16(offset+2,true);offset+=4
      if(!i)path.moveTo(x*w/16384,z*h/16384)
      else path.lineTo(x*w/16384,z*h/16384)
    }
  }
  paths.forEach((path,i)=>{
    ctx.lineWidth=[.85,1.25,1.9,3.1][i]
    ctx.strokeStyle=['#005300','#007900','#009400','#00dc00'][i];ctx.stroke(path)
  })
  const ink=new T.CanvasTexture(image)
  ink.anisotropy=2
  const material=new T.ShaderMaterial({
    uniforms:{ink:{value:ink},relief:{value:3.4}},
    vertexShader:`
      varying vec2 st;
      varying vec3 terrain;
      varying float altitude;
      uniform float relief;
      void main(){
        st=uv;
        altitude=position.y;
        terrain=normal;
        vec3 p=position;
        p.y*=relief;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      varying vec3 terrain;
      varying float altitude;
      uniform sampler2D ink;
      void main(){
        vec3 layer=texture2D(ink,st).rgb;
        vec3 normal=normalize(terrain*vec3(4.4,1.,4.4));
        float light=dot(normal,normalize(vec3(-.66,.63,-.52)));
        vec3 pine=mix(vec3(.065,.19,.215),vec3(.19,.37,.35),smoothstep(.23,1.32,altitude));
        vec3 hue=mix(pine,vec3(.56,.57,.41),smoothstep(1.16,2.05,altitude));
        hue=mix(hue,vec3(.91,.89,.76),smoothstep(2.01,2.78,altitude));
        vec3 rgb=hue*(.62+.71*light)+vec3(.05,.085,.105);
        float contour=abs(fract(altitude*6.)-.5);
        rgb*=1.-.16*(1.-smoothstep(.0,.085,contour))*(1.-smoothstep(.03,.15,fwidth(altitude)));
        rgb=mix(rgb,vec3(.37,.8,.73),.53*layer.b);
        rgb=mix(rgb,vec3(.81,.86,.78),layer.g*.97);
        vec3 sea=vec3(.026,.066,.097);
        float edge=min(min(st.x,st.y),min(1.-st.x,1.-st.y));
        rgb=mix(sea,rgb,smoothstep(0.,.053,edge)*(.35+.65*layer.r));
        gl_FragColor=vec4(rgb,1.);
      }`
  })
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,1500)
  scene.background=new T.Color(0x071119)
  scene.add(new T.Mesh(mesh,material))
  const landmarks=atlasSites(scene,(course,p)=>{
    const [x,y]=origins[course.key]
    return survey(x+p.x/(course.key==='qin'?92336:92484),y-p.z/110921)
  },stage)
  return {survey,sites:landmarks.sites,draw(render,w,h,cx,cz,scale,pitch,lift,bearing){
    landmarks.update(lift,scale,bearing)
    material.uniforms.relief.value=lift
    camera.left=-(camera.right=w/(2*scale))
    camera.bottom=-(camera.top=h/(2*scale))
    const sn=Math.sin(bearing),cs=Math.cos(bearing),up=Math.cos(pitch),out=Math.sin(pitch)
    camera.position.set(cx+sn*500*out,500*up,cz+cs*500*out)
    camera.up.set(-sn*up,out,-cs*up)
    camera.lookAt(cx,0,cz);camera.updateProjectionMatrix()
    render(scene,camera)
  },dispose(){landmarks.dispose();mesh.dispose();material.dispose();ink.dispose()}}
}
