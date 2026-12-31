import {localLights} from './localLights.js'
import {mountainAir} from './seasonLight.js'
import * as T from 'three'

// A shared cutout atlas, baked once per session. Each near spray has its
// own stems, lit leaf tips and shaded undergrowth. Far trees use the same
// shapes at a different scale, so their outlines survive the LOD blend.
const tau=2*Math.PI
function foliage(c,w,rich){
  const side=w/4
  let state=6743
  const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  const ink=v=>'rgb('+v+' '+v+' '+v+')'
  const stroke=(x,y,u,v,r)=>{
    c.lineWidth=r;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
  }
  function leaf(x,y,r,a){
    c.beginPath();c.ellipse(x,y,r,r*.51,a,0,tau);c.fill()
  }
  for(let k=0;k<8;k++){
    c.save();c.translate(k%4*side,Math.floor(k/4)*side);c.scale(side/256,side/256)
    c.beginPath();c.rect(7,7,242,242);c.clip()
    if(k===7){
      // The central texel remains white for bamboo and bare twigs.
      // Leave a generous gutter for their lower mip levels as well.
      c.fillStyle='#fff';c.fillRect(0,0,256,256)
      c.fillStyle='#d4d2cf';c.fillRect(0,0,102,256)
      c.lineCap='round'
      for(let i=0;i<360;i++){
        const x=3+93*random(),y=random()*254
        c.strokeStyle=ink(Math.floor(113+random()*132))
        stroke(x,y,x+random()*7-3,y+3+random()*44,.6+random()*2)
      }
      // The spare edge of the trunk tile holds mottled stone. Share it
      // across all scree instances without a new sampler or draw call.
      if(rich){
        const field=c.createImageData(98,240)
        for(let y=0,i=0;y<240;y++)for(let x=0;x<98;x++,i+=4){
          const h=y*.24+x*.19+1.35*Math.sin(x*.13-y*.07)
          const shade=219+17*Math.sin(h)+10*Math.cos(y*.52-x*.34)+54*(random()-.5)
          field.data[i]=field.data[i+1]=field.data[i+2]=shade
          field.data[i+3]=255
        }
        c.putImageData(field,3*side+150,side+8)
      }
      if(rich)for(let i=0;i<44;i++){
        const x=6+((i*59)%87),y=(i*79)%256
        c.lineWidth=1.4
        c.strokeStyle='#6e6a65'
        c.beginPath();c.moveTo(x,y)
        c.quadraticCurveTo(x-8,y+7,x-3,y+18);c.lineTo(x-6,y+39);c.stroke()
        c.strokeStyle='#edeae4'
        stroke(x-2,y+12,x-2,y+25,.95)
      }
    }
    else if(k===3){
      for(let i=0;i<38;i++){
        const x=95+random()*66,y=25+random()*165,d=2*random()-1
        c.fillStyle=ink(121+Math.floor(random()*133))
        c.beginPath();c.moveTo(x-3,239);c.quadraticCurveTo(x,147,x+86*d,y)
        c.quadraticCurveTo(x+6,147,x+3,239);c.fill()
      }
    }else if(k===6){
      // Fine twigs for the last fork of each leafless branch.
      c.strokeStyle='#faf9f4';c.lineCap='round'
      function split(x,y,a,length,r){
        const u=x+Math.sin(a)*length,v=y-Math.cos(a)*length
        stroke(x,y,u,v,r)
        if(length<15)return
        split(u,v,a+random()*.63-.17,length*.71,r*.68)
        split(u,v,a-random()*.7-.07,length*.72,r*.72)
        if(random()>.7)split(u,v,a+.83,length*.55,r*.71)
      }
      split(128,239,-.08,69,8.5)
    }else if(k===2||k===5){
      // A single bough up close, a whole pine in the distance. Bake the
      // dark undersides and warm, upturned needles into both atlas tiles.
      // Group the highlights so they survive mip filtering on small screens.
      const bough=k===2,layers=bough?15:24
      c.strokeStyle='#676968';stroke(128,238,129,20,bough?4:8)
      for(let j=0;j<layers;j++){
        const t=j/layers,y=206-184*t
        for(const s of [-1,1]){
          const tier=Math.cos(j*2.37+s*.76)
          const radius=(.69+random()*.29+.12*tier)*104*(bough?Math.sin((t+.13)*2.68):1-.92*t)
          const light=77+random()*31+37*t+23*tier
          const drop=(bough?33:27)*(1-.52*t)
          stroke(128,y,128+s*radius,y+drop*.72,bough?2.8:3)
          for(let n=0;n<35;n++){
            const f=random(),x=128+s*radius*f,top=random()
            const h=y+f*(1.54-.82*f)*drop-top*11
            const shade=light+f*58+random()*22
            c.fillStyle=ink(Math.min(255,Math.floor(shade+top*(bough?33:82))))
            leaf(x,h,bough?4+random()*8:4+random()*6,s*(random()-.36-.36*f))
            if(bough){
              const v=Math.min(255,Math.floor(shade+69+top*38))
              c.fillStyle='rgb('+Math.min(255,v+17)+' '+v+' '+(v-35)+')'
              leaf(x+3*s,h-5,3+random()*7,s*(random()-.95-.32*f))
            }
          }
        }
      }
    }else{
      const far=k===4
      const count=far?71:34
      const bunch=[]
      for(let i=0;i<count;i++){
        const a=i*2.4,r=(79+13*Math.sin(a*3+k)+8*Math.sin(a*5.1))*Math.sqrt(i/count)
        bunch.push([126+Math.sin(a)*r,121+Math.cos(a)*r*.96,.68+random()*.55])
      }
      bunch.sort((a,b)=>b[1]-a[1])
      c.lineCap='round'
      c.strokeStyle='#858478'
      for(let i=0;i<count;i+=4){
        const [x,y]=bunch[i]
        stroke(128,far?211:192,x,y,far?4:2)
      }
      for(const [x,y,size] of bunch){
        const shade=99+(1-y/256)*68+random()*42
        const width=(far?21:rich?23:26)*size
        c.fillStyle=ink(Math.floor(shade*.81))
        leaf(x,y,width*.89,random()*.8)
        for(let j=0;j<(far?30:42);j++){
          const a=random()*tau,d=width*Math.sqrt(random()),h=d*Math.cos(a)
          const brightness=Math.min(255,Math.floor(shade-1.85*h+random()*70))
          c.fillStyle=ink(brightness)
          const u=x+Math.sin(a)*d,v=y+h
          leaf(u,v,(far||rich?3:4)+random()*(far?4:5),a+.7)
          if(!far){
            c.fillStyle=ink(Math.min(255,brightness+36))
            leaf(u+2,v-4,(rich?1.8:2.6)+random()*3.7,a*.77)
            if(rich&&j%2===0){
              // Break up the outside silhouette with a lit final leaflet.
              c.fillStyle=ink(Math.min(255,brightness+54))
              leaf(u+8*Math.sin(a),v-4+6*Math.cos(a),3.4,a*1.37)
            }
          }
        }
      }
    }
    c.restore()
  }
}

// Geometry is normalised to tree height. Trunk and crown occupy a single
// indexed stream. Bark and cutouts occupy different parts of one atlas.
function tree(type,tier,winter,far=false,richBark=false,details=null){
  const lite=tier===0,rich=tier>=2
  const xyz=[],rgb=[],uv=[],normals=[],body=[],fine=details?[]:null
  let indices=body
  function point(x,y,z,nx,ny,nz,u,v,tile,tint){
    xyz.push(x,y,z)
    const mag=Math.hypot(nx,ny,nz)||1
    normals.push(nx/mag,ny/mag,nz/mag)
    rgb.push(...tint)
    uv.push((tile%4+.023+u*.954)/4,1-(Math.floor(tile/4)+.023+(1-v)*.954)/2)
  }
  const bark=s=>[.178*s,.126*s,2+.081*s]
  function limb(a,b,r,t,n=3){
    const dir=b.clone().sub(a).normalize()
    const side=new T.Vector3(-dir.y,dir.x,0).normalize()
    const cross=new T.Vector3().crossVectors(side,dir)
    const start=xyz.length/3
    for(let i=0;i<n;i++){
      const v=side.clone().multiplyScalar(Math.sin(tau*i/n)).addScaledVector(cross,Math.cos(tau*i/n))
      for(const [p,size] of [[a,r],[b,t]]){
        const q=p.clone().addScaledVector(v,size)
        const textured=!far&&r>=.012
        const tone=(.63+.49*q.y)*(p===a&&a.y<0?.45:1)
        point(q.x,q.y,q.z,v.x,v.y,v.z,textured?.03+.29*(i%2):.5,textured?p===a?.05:.95:.5,7,bark(tone))
      }
      const k=start+i*2,j=start+(i+1)%n*2
      indices.push(k,k+1,j)
      if(t>0)indices.push(j,k+1,j+1)
    }
  }
  function spray(p,w,h,angle,tilt,tile,tone=1){
    // Twist each spray around its stem and fold its outer corners.
    // Reuse the two triangles so medium-distance stands stay cheap.
    const bend=richBark&&tile<3?.21*Math.sin(angle*3.3+p.y*21):0
    tilt+=bend
    const sx=Math.sin(angle),cx=Math.cos(angle),slope=Math.sin(tilt),rise=Math.cos(tilt)
    const k=xyz.length/3
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
      const a=(u-.5)*w,b=(v-.5)*h+a*bend
      const fold=u===v?0:w*bend*.72
      const q=b*slope+fold*rise
      const x=p.x+a*cx-q*sx,z=p.z+a*sx+q*cx,y=p.y+b*rise-fold*slope
      if(tile===2){
        // The low edge reaches out of the crown. Give its two corners
        // different directions so sunlight tracks the branch, not the card.
        const side=(u-.5)*1.62,radial=v?.42:.86
        const light=tone*(v?.66:1.38)
        point(x,y,z,radial*sx+side*cx,v?.27:.48,-radial*cx+side*sx,u,v,tile,
          [light*(v?.88:1.32),light,light*(v?1.12:.75)])
        continue
      }
      if(tile===5){
        const light=tone*(v?1.82:.57)
        point(x,y,z,(u-.5)*cx,.11+v*.12,(u-.5)*sx,u,v,tile,
          [light*(v?1.28:.85),light,light*(v?.71:1.12)])
        continue
      }
      // Shade the inner crown and lower leaf faces, retaining a cool
      // ambient component. Normals belong to the crown, not the cards.
      const light=tone*(v?1.52:.57)*(far?1:.79+.28*p.y)
      const color=tile===6?bark(.88):[light*(v?1.035:.81),light,light*(v?.84:1.23)]
      point(x,y,z,x+.16*a*cx,(far?.18:.086)+v*.31,z+.16*a*sx,u,v,tile,color)
    }
    if(indices===fine){
      // Curve the outer sprays around a raised, sunlit centre. Seen
      // edge-on from the road they keep a little depth and silhouette.
      const r=w*.22,x=p.x+r*sx*rise,z=p.z-r*cx*rise
      point(x,p.y+r*slope,z,x,.4,z,.5,.5,tile,[tone*1.17,tone*1.19,tone*1.09])
      for(let i=0;i<4;i++)indices.push(k+i,k+(i+1)%4,k+4)
    }else indices.push(k,k+1,k+2,k,k+2,k+3)
  }
  const V=(x,y,z)=>new T.Vector3(x,y,z)
  const root=V(0,-.095,0),top=V(.012,.79,-.021)
  // Each pair grows from opposite sides of the same stem. Fold the
  // blade around its midrib so the sun lights the two halves separately.
  function leaflet(p,angle,length,rise,tone){
    const k=xyz.length/3,dx=Math.cos(angle),dz=Math.sin(angle)
    for(const [along,across] of [[0,0],[.43,-.26],[1,0],[.54,.24]]){
      const light=tone*(.74+.48*along+.25*across)
      const x=p.x+length*(along*dx-across*dz)
      const z=p.z+length*(along*dz+across*dx)
      const y=p.y+length*(along*rise+.42*Math.abs(across))
      point(x,y,z,-rise*dx+1.6*across*dz,1,-rise*dz-1.6*across*dx,.5,.5,7,
        [light*(.85+.17*along),light,light*.91])
    }
    indices.push(k,k+2,k+1,k,k+3,k+2)
  }
  function shoot(p,a,size){
    const tip=V(p.x+Math.cos(a)*size,p.y+.047+.06*Math.sin(2.3*a),p.z+Math.sin(a)*size)
    limb(p,tip,.0038,winter?0:.0013)
    if(winter){
      const twig=V(tip.x-.044*Math.sin(a),tip.y+.028,tip.z+.044*Math.cos(a))
      limb(p.clone().lerp(tip,.61),twig,.0019,0)
      return
    }
    const n=tier>2?5:3
    for(let k=1;k<=n;k++){
      const f=k/n,base=p.clone().lerp(tip,f)
      for(const side of [-1,1]){
        const tilt=Math.sin(k*3.9+a+side)
        leaflet(base,a+side*(1.02-.5*f),.027+.005*tilt-.005*f,.17+.42*tilt,.94+.32*f)
      }
    }
  }
  function trunk(base,tip,r,thin,n){
    if(lite||type!==6&&!richBark){limb(base,tip,r,thin,n);return}
    const collar=V(.002,.063,.003)
    limb(base,collar,r*1.42,r*.86,n)
    limb(collar,tip,r*.86,thin,n)
    if(fine){
      indices=fine
      for(let i=0;i<5;i++){
        const a=i*2.4,radius=r*(2.1+.72*Math.sin(i*7))
        const toe=V(radius*Math.cos(a),-.085,radius*Math.sin(a))
        limb(collar,toe,r*.81,r*.23,4)
      }
      indices=body
    }
  }
  if(type===2||type===3){
    const shrub=type===3
    for(let j=0;j<(shrub?lite?4:7:lite?2:4);j++){
      const a=j*2.4,r=shrub?.24:.067
      spray(V(r*Math.sin(a),shrub?.31:.27,r*Math.cos(a)),shrub?1.13:.43,shrub?.96:.76,a,.22*Math.cos(j*7),shrub?j%2:3)
    }
  }else if(far){
    const pine=type===1
    // Taper the distant trunk to a point inside the crown. A single
    // side triangle suffices at this distance, even for bare trees.
    if(!pine)limb(root,V(0,.73,0),.025,0)
    const count=lite?2:3
    for(let i=0;i<count;i++){
      const angle=i*Math.PI/count
      const bare=winter&&!pine
      // Asymmetric, slightly offset sprays give each azimuth a different
      // skyline. Rotation already differs per tree and needs no new draws.
      const lean=i===1?.029:i===2?-.023:0
      const centre=V(lean*Math.cos(angle),(pine?.52:.651)+lean*.63,lean*Math.sin(angle))
      spray(centre,(pine?.64:bare?.73:.84)*(1-1.7*Math.abs(lean)),
        (pine?1.14:.865)*(1-lean),angle,.18*Math.sin(i*3.8),pine?5:bare?6:4,1-2.8*lean)
    }
  }else if(type===1){
    trunk(root,V(0,.956,0),.024,.004,lite?4:6)
    // Stagger radial boughs around the leader. Wider, drooping lower
    // whorls give way to shorter upward sprays near the growing tip.
    const layers=lite?4:rich?7:5,branches=lite?3:4
    for(let j=0;j<layers;j++){
      const f=j/layers,y=.29+.611*f
      for(let k=0;k<branches;k++){
        const a=j*2.4+k*tau/branches+.12*Math.cos(k*4+j)
        const r=(.125-.082*f)*(1+.25*Math.sin(a*4.63))
        const p=V(r*Math.cos(a),y+.036*Math.sin(a*3),r*Math.sin(a))
        const exposure=1+.21*Math.cos(a*3.1+j)
        spray(p,.429-.249*f,.376-.092*f,a+Math.PI/2,.87-.75*f,2,(.98+.55*f)*exposure)
        if(rich&&k%2===0){
          if(fine)indices=fine
          limb(V(0,y+.04,0),p,.006,0)
          if(fine){
            const end=V(p.x+.127*(1-f)*Math.cos(a),p.y-.043,p.z+.127*(1-f)*Math.sin(a))
            limb(p,end,.004,0)
            spray(end,.22-.14*f,.18,a+.96,1.21,2,.81+.22*f)
            indices=body
          }
        }
      }
    }
    for(const a of [0,1.57])spray(V(0,.818,0),.226,.49,a,0,5)
  }else{
    const street=type===6,tall=type===5
    const height=street?.31:tall?.28:.19
    const joint=V(-.006,height,.013)
    trunk(root,joint,street?.022:.026,.015,lite?4:7)
    limb(joint,top,.017,.006,lite?4:6)
    const count=lite?5:rich?10:7
    for(let j=0;j<count;j++){
      const t=j/count,a=j*2.4+.24*Math.sin(j*17.4)
      const r=(tall?.097:street?.225:.233)*(.91+.23*Math.sin(j*13.7))*(1-.39*t)
      const base=joint.clone().lerp(top,t*.78)
      const mid=V(.53*r*Math.cos(a),base.y+.116,.53*r*Math.sin(a))
      const tip=V(r*Math.cos(a+.13),height+.196+t*(.67-height)+.046*Math.sin(a*3),r*Math.sin(a+.13))
      const w=tall?.235:.43-.074*t,h=tall?.39:.346
      if(lite)limb(base,tip,.012,.004)
      else{
        limb(base,mid,.013-.005*t,.009)
        limb(mid,tip,.01,richBark&&!winter?0:.003)
      }
      if(!lite&&(rich||winter)){
        const fork=V(tip.x+.096*Math.sin(a),tip.y+.035,tip.z-.096*Math.cos(a))
        limb(mid,fork,.006,0)
        spray(fork,w*.67,h*.76,a-.86,.51,winter?6:j%2,.88)
      }
      if(fine){
        indices=fine
        shoot(tip,a+.51,(winter?.34:.53)*w)
        if(!winter&&j%2===0)shoot(tip,a-.59,.46*w)
        indices=body
      }
      if(winter){
        // Place the foot of the twig fan at the end of the limb.
        tip.y+=h*.41
      }
      if(richBark&&!winter){
        // Outer side shoots have their own branch angle and elevation.
        const spur=V(tip.x-.059*Math.sin(a),tip.y+.089,tip.z+.059*Math.cos(a))
        if(fine)indices=fine
        limb(tip,spur,.004,0)
        spray(spur,w*.52,h*.55,a+1.18,.43,j%2,.95+.22*t)
        if(fine){
          const p=V(tip.x+.083*Math.cos(a),tip.y+.033,tip.z+.083*Math.sin(a))
          spray(p,w*.73,h*.83,a+2.16,1.18,1,.89+.25*t)
        }
        indices=body
      }
      spray(tip,w,h,a,.32,winter?6:j%2,.79+.32*t)
      spray(tip,w*.91,h,a+1.6,-.41,winter?6:(j+1)%2,.89+.22*t)
      if(!winter&&!lite&&!fine)spray(tip,w,h*1.09,a+2.16,1.18,1,.89+.25*t)
    }
    for(const a of [0,1.57])spray(V(0,.86,0),tall?.23:.354,.34,a,.24,winter?6:0)
  }
  const g=new T.BufferGeometry()
  for(const [name,array,n] of [['position',xyz,3],['normal',normals,3],['color',rgb,3],['uv',uv,2]])
    g.setAttribute(name,new T.Float32BufferAttribute(array,n))
  g.setIndex(body)
  if(fine?.length){
    const tips=new T.BufferGeometry()
    for(const name in g.attributes)tips.setAttribute(name,g.attributes[name])
    tips.setIndex(fine)
    details[type]=tips
  }
  return g
}

const treeLights=localLights("dot(vViewPosition,vViewPosition)<treeReachSq")

export function woodland(near,material,tier,season,cachedMap,rich,details,weather,reach){
  const winter=season===3
  for(let k=0;k<near.length;k++){
    if(!near[k])near[k]=tree(k,tier,winter,false,rich,details)
    else{
      const uv=new Float32Array(near[k].attributes.position.count*2)
      const p=near[k].attributes.position
      for(let j=0;j<uv.length;j+=2){
        if(k===4&&rich){
          const x=p.getX(j/2),y=p.getY(j/2),z=p.getZ(j/2)
          uv[j]=.944+.033*x+.024*z
          uv[j+1]=.25+.228*y-.12*z
        }else{uv[j]=.875;uv[j+1]=.25}
      }
      near[k].setAttribute('uv',new T.BufferAttribute(uv,2))
    }
  }
  material.map=cachedMap(rich?'tree crown':'tree foliage',1024,512,(c,w)=>foliage(c,w,rich))
  material.map.anisotropy=rich?2:1
  material.alphaTest=.32
  material.defines={...material.defines,CROWN_SEASON:season,...tier>0&&{LEAF_TRANSMISSION:1},...winter&&{FROSTED_BOUGHS:1}}
  material.onBeforeCompile=function(s){
    s.uniforms.treeWeather=weather??{value:new T.Vector4()}
    s.uniforms.treeReachSq=reach
    s.vertexShader='uniform vec4 treeWeather;varying float capSnow;\n'+s.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      capSnow=${winter?'max(.73,treeWeather.w)':'treeWeather.w'}*smoothstep(-.31,.75,normal.y);
      if(color.b>1.8) vColor.rgb=vec3(color.rg,color.b-2.);
      else{
        float l=dot(vColor.rgb,vec3(.24,.64,.12));
        vColor.rgb=mix(vColor.rgb,vec3(l),${season===2?'.041':'.084'});
      }`)
    // Normals are radial from the crown, independent of which side of
    // a leaf spray the camera sees. Do not flip them on the back face.
    // Generated mipmaps sample black outside the leaf. Unpremultiply
    // that filtered edge before applying light to avoid dark outlines.
    // Distant crowns never receive or cast a dynamic shadow. Strip its
    // varyings and samplers from that existing LOD's shader entirely.
    if(this.userData.distantCrown){
      s.vertexShader='#undef USE_SHADOWMAP\n'+s.vertexShader
      s.fragmentShader='#undef USE_SHADOWMAP\n'+s.fragmentShader
    }
    s.fragmentShader='uniform float treeReachSq;varying float capSnow;\n'+s.fragmentShader
    .replace('#include <lights_fragment_begin>',treeLights)
    .replace('#include <map_fragment>',`
      #include <map_fragment>
      diffuseColor.rgb/=max(.58,diffuseColor.a);
      bool leaves=vMapUv.x<.75||vMapUv.y>.5;`)
    .replace('#include <alphatest_fragment>',`
      #include <alphatest_fragment>
      if(leaves&&capSnow>.001){
        float flakes=.31+.54*smoothstep(.09,.67,sampledDiffuseColor.g);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.57,.645,.715),flakes*capSnow);
      }
      #ifdef FROSTED_BOUGHS
        bool pine=(vMapUv.y>.5 && vMapUv.x>.5 && vMapUv.x<.75)
          || (vMapUv.y<.5 && vMapUv.x>.25 && vMapUv.x<.5);
        if(pine){
          float snow=smoothstep(.52,.93,sampledDiffuseColor.g);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.78,.81),snow*.72);
        }
      #endif`)
    .replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      if(leaves)normal*=faceDirection;`)
    .replace('#include <opaque_fragment>',`
      #if defined(LEAF_TRANSMISSION) && NUM_DIR_LIGHTS > 0
        // Thin leaves pass a little warm light when seen against the sun.
        // The same directional light drives day, dusk and headlight scenes.
        if(leaves){
          float back=max(0.,-dot(normalize(vViewPosition),directionalLights[0].direction));
          float tips=smoothstep(.21,.96,sampledDiffuseColor.g);
          outgoingLight+=diffuseColor.rgb*directionalLights[0].color*
            vec3(.156,.118,.049)*(tips*back*back);
        }
      #endif
      #include <opaque_fragment>`)
    mountainAir(s,s.uniforms.treeWeather,winter,true,this.userData.distantCrown===true)
  }
  return [tree(0,tier,winter,true),tree(1,tier,winter,true)]
}
