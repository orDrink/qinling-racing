import {atlasSites} from './atlasSites.js'
import * as T from 'three'
import {unzlibSync} from 'three/examples/jsm/libs/fflate.module.js'
import archive from './data/atlas.bin'
import boundaries from './data/prefecture.json'

// The overview and the stage locator use the same east/south survey origins.
export function makeRelief(){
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
  // Fixed geometry prevents ridges moving under the roads during zoom.
  // Bake fine relief and local valley shading at the full DEM resolution.
  const step=2
  const pixels=new Uint8Array(heights.length*4)
  const pack=x=>Math.max(0,Math.min(255,Math.round(x)))
  for(let row=0,i=0;row<rows;row++)for(let col=0;col<cols;col++,i++){
    const left=i-Math.min(col,1),right=i+Math.min(cols-col-1,1)
    const north=i-cols*Math.min(row,1),south=i+cols*Math.min(rows-row-1,1)
    const relief=col>6&&col<cols-7&&row>6&&row<rows-7?
      y(i-6)+y(i+6)+y(i-6*cols)+y(i+6*cols)-4*y(i):0
    pixels[i*4]=pack(128+(y(left)-y(right))*64*(cols-1)/width)
    pixels[i*4+1]=pack(128+(y(north)-y(south))*64*(rows-1)/depth)
    pixels[i*4+2]=heights[i]
    pixels[i*4+3]=pack(128-relief*76)
  }
  const reliefMap=new T.DataTexture(pixels,cols,rows)
  reliefMap.generateMipmaps=true;reliefMap.minFilter=T.LinearMipmapLinearFilter
  reliefMap.magFilter=T.LinearFilter;reliefMap.needsUpdate=true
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
    return g
  }
  const mesh=grid(step)
  function survey(lon,lat){
    const u=(lon-west)/(east-west),v=(north-lat)/(north-south)
    // Sample the exact diagonal and weights used by grid().
    const a=T.MathUtils.clamp(u*(cols-1),0,cols-1.00001)/step
    const b=T.MathUtils.clamp(v*(rows-1),0,rows-1.00001)/step
    const i=(Math.floor(a)+Math.floor(b)*cols)*step
    const x=a%1,z=b%1
    const h=y(i+step)*Math.min(x,1-z)+y(i+step*cols)*Math.min(z,1-x)+
      y(i)*Math.max(0,1-x-z)+y(i+step*(cols+1))*Math.max(0,x+z-1)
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
  const paths=Array.from({length:5},()=>new Path2D())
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
    const code=data.getUint16(offset,true),rank=code>>13,path=paths[rank],line=[];offset+=2
    let x=0,z=0
    for(let i=0;i<(code&8191);i++){
      x+=data.getInt16(offset,true);z+=data.getInt16(offset+2,true);offset+=4
      if(rank>=2&&rank<4)line.push([x/16384,z/16384])
      if(!i)path.moveTo(x*w/16384,z*h/16384)
      else path.lineTo(x*w/16384,z*h/16384)
    }
    if(line.length)ribbon(line,rank)
  }
  paths.slice(0,4).forEach((path,i)=>{
    ctx.lineWidth=[1.18,1.68,2.32,3.75][i]
    ctx.strokeStyle=['#007000','#009600','#00b500','#00d400'][i];ctx.stroke(path)
  })
  // Store waterways in inverse alpha, keeping the three ink channels.
  ctx.globalCompositeOperation='destination-out';ctx.strokeStyle='rgba(0,0,0,.77)'
  ctx.lineWidth=2.45;ctx.stroke(paths[4])
  const ink=new T.CanvasTexture(image)
  ink.anisotropy=2
  const material=new T.ShaderMaterial({
    uniforms:{ink:{value:ink},relief:{value:3.35},detail:{value:reliefMap}},
    vertexShader:`
      varying vec2 st;
      varying float range;
      uniform float relief;
      void main(){
        st=uv;
        vec3 p=position;
        p.y*=relief;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        range=relief>0.?-eye.z:0.;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 st;
      varying float range;
      uniform sampler2D ink,detail;
      void main(){
        vec4 layer=texture2D(ink,st);
        vec2 dims=vec2(textureSize(detail,0));
        vec4 slope=texture2D(detail,(vec2(st.x,1.-st.y)*(dims-1.)+.5)/dims);
        vec2 grad=(slope.rg*255.-128.)/128.;
        vec3 n=normalize(vec3(grad.x*2.6,1.,grad.y*2.6));
        float light=dot(n,normalize(vec3(-.61,.66,-.49)));
        float alt=slope.b*3.57;
        vec3 low=mix(vec3(.46,.53,.39),vec3(.235,.365,.29),smoothstep(.32,.99,alt));
        vec3 tint=mix(low,vec3(.49,.505,.39),smoothstep(.97,1.71,alt));
        tint=mix(tint,vec3(.75,.69,.55),smoothstep(1.61,2.34,alt));
        tint=mix(tint,vec3(.94,.90,.83),smoothstep(2.25,2.96,alt));
        vec3 rgb=tint*(.58+.55*light+.34*(slope.a-.5))+vec3(.035,.056,.077);
        float contour=abs(fract(alt*5.+.5)-.5);
        float fw=fwidth(alt)*5.;
        rgb*=1.-.14*(1.-smoothstep(.0,.024+fw,contour))*(1.-smoothstep(.14,.51,fw));
        rgb=mix(rgb,vec3(.27,.675,.91),1.-layer.a);
        rgb=mix(rgb,vec3(.85,.89,.81),layer.g*.73);
        rgb=mix(rgb,vec3(.86,.89,.81),.64*layer.b);
        rgb=mix(rgb,vec3(.49,.63,.72),.29*smoothstep(242.,453.,range));
        vec3 base=vec3(.047,.09,.139);
        float edge=min(min(st.x,st.y),min(1.-st.x,1.-st.y));
        rgb=mix(base,rgb,smoothstep(0.,.061,edge)*(.24+.76*layer.r));
        gl_FragColor=vec4(rgb,1.);
      }`
  })
  const scene=new T.Scene()
  scene.background=new T.Color(0x0c1723)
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
        p.y=(p.y+.009)*relief+.012;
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
  const landmarks=atlasSites(scene,survey)
  return {survey,sites:landmarks.sites,draw(render,{camera,lift},zoom,matches,pixels){
    landmarks.update(lift,zoom,matches,pixels)
    material.uniforms.relief.value=lift
    render(scene,camera)
  },dispose(){landmarks.dispose();mesh.dispose();reliefMap.dispose();roads.dispose();paving.dispose();material.dispose();ink.dispose()}}
}
