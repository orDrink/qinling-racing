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
  const heights=new Uint8Array(cols*rows)
  const y=i=>heights[i]*.014
  let offset=20
  for(let i=0;i<rows;i++){
    let h=0
    for(let j=0;j<cols;j++)heights[i*cols+j]=h=(h+bytes[offset++])&255
  }
  // Use typed arrays directly. Keep the overview light on phones and only
  // allocate the denser mesh when the user zooms in.
  function grid(step){
    const nx=(cols-1)/step,nz=(rows-1)/step,count=(nx+1)*(nz+1)
    const pts=new Float32Array(count*3),uv=new Float32Array(count*2)
    const faces=new Uint32Array(nx*nz*6)
    for(let z=0,k=0,f=0;z<=nz;z++)for(let x=0;x<=nx;x++,k++){
      pts[3*k]=(x/nx-.5)*width
      pts[3*k+1]=y((z*cols+x)*step)
      pts[3*k+2]=(z/nz-.5)*depth
      uv[2*k]=x/nx;uv[2*k+1]=1-z/nz
      if(z<nz&&x<nx){
        const b=k+nx+1
        faces[f++]=k;faces[f++]=b;faces[f++]=k+1
        faces[f++]=b;faces[f++]=b+1;faces[f++]=k+1
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(pts,3));g.setAttribute('uv',new T.BufferAttribute(uv,2))
    g.setIndex(new T.BufferAttribute(faces,1))
    g.computeVertexNormals()
    return g
  }
  const mesh=grid(2)
  let detailed
  function survey(lon,lat){
    const u=(lon-west)/(east-west),v=(north-lat)/(north-south)
    const a=T.MathUtils.clamp(u*(cols-1),0,cols-1.00001),b=T.MathUtils.clamp(v*(rows-1),0,rows-1.00001),i=Math.floor(a)+Math.floor(b)*cols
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
  // Main roads are continuous ribbons with a local elevation at each
  // station. Local lanes remain in the terrain texture.
  const vertices=[],indices=[],classes=[]
  function ribbon(line,rank){
    let last
    for(let j=1;j<line.length;j++){
      const [x,z]=line[j-1],dx=line[j][0]-x,dz=line[j][1]-z
      const len=Math.hypot(dx*width,dz*depth)
      if(!len)continue
      const n=Math.ceil(len/.23)
      const r=rank===3?.176:.105
      for(let i=last==null?0:1;i<=n;i++){
        const u=x+dx*i/n,v=z+dz*i/n
        const [a,h,b]=survey(west+u*(east-west),north-v*(north-south))
        const l=-dz*depth*r/len,d=dx*width*r/len
        const k=vertices.length/3
        vertices.push(a+l,h,b+d,a-l,h,b-d)
        classes.push(rank,rank)
        if(last!=null)indices.push(last,last+1,k,k,k+1,last+1)
        last=k
      }
    }
  }
  while(offset<bytes.length){
    const code=data.getUint16(offset,true),rank=code>>14,path=paths[rank],line=[];offset+=2
    let x=0,z=0
    for(let i=0;i<(code&16383);i++){
      x+=data.getInt16(offset,true);z+=data.getInt16(offset+2,true);offset+=4
      if(rank>=2)line.push([x/16384,z/16384])
      if(!i)path.moveTo(x*w/16384,z*h/16384)
      else path.lineTo(x*w/16384,z*h/16384)
    }
    if(line.length)ribbon(line,rank)
  }
  paths.forEach((path,i)=>{
    ctx.lineWidth=[1.18,1.68,2.32,3.75][i]
    ctx.strokeStyle=['#007000','#009600','#00b500','#00d400'][i];ctx.stroke(path)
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
        vec3 normal=normalize(terrain*vec3(3.25,1.,3.25));
        float light=dot(normal,normalize(vec3(-.66,.63,-.52)));
        vec3 pine=mix(vec3(.08,.21,.225),vec3(.225,.415,.36),smoothstep(.23,1.32,altitude));
        vec3 hue=mix(pine,vec3(.59,.58,.435),smoothstep(1.16,2.05,altitude));
        hue=mix(hue,vec3(.91,.89,.76),smoothstep(2.01,2.78,altitude));
        vec3 rgb=hue*(.73+.58*light)+vec3(.05,.085,.105);
        float contour=abs(fract(altitude*6.)-.5);
        rgb*=1.-.16*(1.-smoothstep(.0,.085,contour))*(1.-smoothstep(.03,.15,fwidth(altitude)));
        rgb=mix(rgb,vec3(.48,.89,.78),.72*layer.b);
        rgb=mix(rgb,vec3(.84,.86,.79),layer.g*.83);
        vec3 sea=vec3(.026,.066,.097);
        float edge=min(min(st.x,st.y),min(1.-st.x,1.-st.y));
        rgb=mix(sea,rgb,smoothstep(0.,.053,edge)*(.35+.65*layer.r));
        gl_FragColor=vec4(rgb,1.);
      }`
  })
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,1500)
  scene.background=new T.Color(0x071119)
  const mountain=new T.Mesh(mesh,material)
  const roads=new T.BufferGeometry()
  roads.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  roads.setAttribute('rank',new T.Float32BufferAttribute(classes,1));roads.setIndex(indices)
  const paving=new T.ShaderMaterial({
    uniforms:material.uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`attribute float rank;
      uniform float relief;
      varying float road;
      varying vec2 coord;
      void main(){
        road=rank;
        coord=vec2(.5+position.x/${width.toFixed(4)},.5-position.z/${depth.toFixed(4)});
        vec3 p=position;
        p.y=(p.y+.028)*relief+.035;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`uniform sampler2D ink;
      varying vec2 coord;
      varying float road;
      void main(){
        float mask=texture2D(ink,coord).r;
        gl_FragColor=vec4(mix(vec3(.85,.88,.82),vec3(.99,.81,.52),road-2.),.73*mask);
      }`
  })
  const corridors=new T.Mesh(roads,paving)
  corridors.renderOrder=1
  scene.add(mountain,corridors)
  const landmarks=atlasSites(scene,(course,p)=>{
    const [x,y]=origins[course.key]
    return survey(x+p.x/(course.key==='qin'?92336:92484),y-p.z/110921)
  },stage)
  return {survey,sites:landmarks.sites,draw(render,w,h,cx,cz,scale,pitch,lift,bearing,zoom,matches){
    if(zoom>1.8&&!detailed)detailed=grid(1)
    mountain.geometry=zoom>1.8?detailed:mesh
    landmarks.update(lift,scale,bearing,zoom,matches)
    material.uniforms.relief.value=lift
    camera.left=-(camera.right=w/(2*scale))
    camera.bottom=-(camera.top=h/(2*scale))
    const sn=Math.sin(bearing),cs=Math.cos(bearing),up=Math.cos(pitch),out=Math.sin(pitch)
    camera.position.set(cx+sn*500*out,500*up,cz+cs*500*out)
    camera.up.set(-sn*up,out,-cs*up)
    camera.lookAt(cx,0,cz);camera.updateProjectionMatrix()
    render(scene,camera)
  },dispose(){landmarks.dispose();mesh.dispose();detailed?.dispose();roads.dispose();paving.dispose();material.dispose();ink.dispose()}}
}
