import * as T from 'three'

// One indexed mesh per side, shared by both axles. The stationary caliper
// lives on the upright. All depths run outwards from the wheel centre.
export function wheelDesign(model,side,fine,portable,compact){
  if(model>=10)model=[4,0,5,3,1,2,4,1,2][model-10]
  const rim=[.253,.246,.241,.25,.247,.223][model]
  const n=compact?16:portable?22:fine?48:32
  const positions=[],colours=[],indices=[],tau=2*Math.PI
  const carbon=0x20242a,polished=0xc4c9cd,shadow=0x0c0e12,steel=0x585f66
  const tint=new T.Color()
  function point(x,r,a,c,y=0,z=0){
    positions.push(side*x,y+r*Math.cos(a),z+r*Math.sin(a))
    tint.setHex(c).toArray(colours,colours.length)
    return positions.length/3-1
  }
  function face(a,b,c,d){
    if(side===1)indices.push(a,b,c,a,c,d)
    else indices.push(a,c,b,a,d,c)
  }
  // Lathed sections share normals around the circumference. Split the
  // bevels of the rim and brake rotor from the soft rubber sidewall.
  function ring(profile,c,count=n,y=0,z=0){
    const start=positions.length/3
    for(const [r,x] of profile)for(let i=0;i<count;i++)point(x,r,i*tau/count,c,y,z)
    for(let k=1;k<profile.length;k++)for(let i=0;i<count;i++){
      const a=start+(k-1)*count+i,b=start+(k-1)*count+(i+1)%count
      face(a,b,b+count,a+count)
    }
  }
  function disc(r,x,c,count=n,y=0,z=0){
    const center=point(x,0,0,c,y,z)
    for(let i=0;i<count;i++)point(x,r,i*tau/count,c,y,z)
    for(let i=0;i<count;i++){
      const a=center+1+i,b=center+1+(i+1)%count
      indices.push(center,side===1?a:b,side===1?b:a)
    }
  }
  const simple=portable||compact
  const tread=[[rim,-.106],[.319,-.108],[.344,-.078]]
  if(!simple)for(const x of [-.044,0,.044])tread.push([.344,x-.006],[.337,x],[.344,x+.006])
  tread.push([.344,.078],[.328,.101],[.303,.113],[rim,.107])
  ring(tread,0x1b1c20)
  if(!simple){
    ring([[.312,.109],[.309,.114],[.307,.113]],0x242529)
    ring([[rim+.012,.109],[rim+.008,.111],[rim+.006,.109]],shadow)
    ring([[rim,-.107],[rim*.95,.11]],carbon)
  }
  disc(rim,.043,shadow)
  disc(rim*.79,.064,steel)
  if(!simple){
    ring([[rim*.8,.065],[rim*.775,.066]],0x939899)
    ring([[rim*.54,.066],[rim*.43,.069]],carbon)
  }
  if(fine)for(let j=0;j<22;j++){
    const a=j*tau/22,r=rim*(j%2?.64:.713)
    disc(.004,.066,shadow,5,r*Math.cos(a),r*Math.sin(a))
  }
  ring([[rim+.003,.106],[rim-.004,.119],[rim-.014,.108]],model===0?steel:polished)
  // Blade sections are [fraction of rim, sweep, angular half width, depth].
  // Machined faces and dark return edges share a draw with the tyre.
  function blade(a,rows,c,wall=0){
    let left,right
    for(const [r,offset,h,x] of rows){
      const l=point(x,r*rim,a+offset-h,c),u=point(x,r*rim,a+offset+h,c)
      if(left!==undefined){
        face(left,l,u,right)
        if(wall&&!simple)for(const [p,q] of [[left,l],[u,right]]){
          const start=positions.length/3
          for(const [id,d] of [[p,0],[q,0],[q,.018],[p,.018]]){
            positions.push(positions[id*3]-side*d,positions[id*3+1],positions[id*3+2])
            tint.setHex(wall).toArray(colours,colours.length)
          }
          face(start,start+1,start+2,start+3)
        }
      }
      left=l;right=u
    }
  }
  const count=[6,5,10,5,5,5][model]
  for(let i=0;i<count;i++){
    const a=i*tau/count
    if(model===0){
      blade(a,[[.2,0,.36,.101],[.63,-.08,.137,.126],[.98,-.17,.12,.114]],steel,carbon)
      blade(a,[[.5,.07,.022,.128],[.96,-.074,.018,.119]],polished)
    }else if(model===2){
      blade(a,[[.22,0,.26,.103],[.77,.078,.085,.125],[.99,.119,.103,.112]],0x9ea6ad,carbon)
      blade(a,[[.31,-.13,.05,.111],[.78,.04,.045,.127],[.97,.083,.055,.116]],polished)
    }else if(model===3){
      blade(a,[[.22,0,.35,.1],[.61,.13,.31,.12],[.98,.4,.435,.114]],carbon,shadow)
      blade(a,[[.27,.19,.066,.109],[.68,.427,.082,.124],[.964,.695,.112,.12]],polished,steel)
      blade(a,[[.76,.403,.037,.126],[.964,.331,.322,.119]],0x979ea3)
    }else if(model===5){
      for(const s of [-1,1])blade(a,[[.23,s*.12,.134,.101],[.62,s*.219,.085,.122],[.99,s*.268,.087,.111]],polished,steel)
    }else{
      const han=model===4
      blade(a,[[han?.63:.4,0,.15,.099],[.96,0,han?.385:.369,.11]],carbon,shadow)
      if(han&&fine)for(let j=0;j<4;j++){
        const r=.67+j*.069
        blade(a,[[r,0,r-.537,.112],[r+.025,0,r-.514,.115]],steel)
      }
      blade(a,[[.23,0,.333,.099],[han?.44:.54,0,.176,.121]],polished,carbon)
      for(const s of [-1,1]){
        blade(a,[[han?.393:.46,s*.108,.092,.119],[.75,s*(han?.31:.26),.064,.124],[.974,s*.42,.069,.115]],polished,carbon)
        if(!simple)blade(a,[[.78,s*.54,.011,.111],[.964,s*.552,.042,.111]],steel)
      }
    }
  }
  const cap=compact?10:portable?14:24
  disc(.072,.105,model===5?polished:steel,cap)
  disc(.037,.11,polished,cap)
  disc(.031,.112,[0xaf2318,carbon,0x36373e,carbon,0x204573,steel][model],cap)
  if(!simple)for(let j=0;j<5;j++){
    const y=.054*Math.cos(j*tau/5),z=.054*Math.sin(j*tau/5)
    disc(.012,.108,shadow,9,y,z)
    disc(.008,.111,polished,6,y,z)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colours,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
