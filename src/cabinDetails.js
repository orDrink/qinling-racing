import * as T from 'three'

// Visible through the windows from the chase camera and showroom. Keep the
// first-person cockpit independent and reuse shell materials when batching.
export function cabinDetails({model,shape,box,trim,black,grey,mesh,alloy,fine},portable){
  const {pillar,waist,roof}=shape
  const seatZ=model===0?.205:pillar+.065
  const leather=model===1||model===3||model===5?grey:trim
  const curved=fine?.053:0
  box(black,0,.683,.25,1.59,.08,2.34)
  for(const s of [-1,1]){
    const x=s*.383
    box(leather,x,.87,seatZ,.447,.444,.125,curved).rotation.x=.205
    box(leather,x,1.158,seatZ+.053,.244,.157,.126,curved)
    if(model!==0){
      box(trim,x,.875,.914,.646,.326,.165,curved).rotation.x=.23
      box(leather,x,1.054,.966,.23,.123,.122,curved)
    }
    if(!portable)for(const side of [-1,1]){
      box(trim,x+side*.191,.881,seatZ-.045,.073,.396,.152,curved).rotation.x=.18
      box(alloy,x+side*.056,1.09,seatZ+.048,.012,.058,.012)
    }
  }
  const z=roof[0][0]+.314
  box(trim,0,waist-.011,z,1.462,.113,.315,curved)
  if(!portable){
    const wheel=mesh(new T.TorusGeometry(.154,.018,5,fine?24:14),black,-.391,waist+.025,z+.205)
    wheel.rotation.x=.37
    box(trim,-.391,waist+.02,z+.2,.299,.056,.048,.012)
    box(black,0,waist+.092,z+.102,model===3?.318:.247,.152,.027,.012).rotation.x=-.19
    box(grey,0,waist+.092,z+.118,.223,.118,.006).rotation.x=-.19
    const [pillarZ,,mount]=roof[1]
    // On the MINIEV this station is already at the roof header.
    const height=shape.frontHeader===1?mount-.051:mount
    box(trim,0,height-.02,pillarZ+.124,.219,.061,.046,.013)
    box(black,0,height+.013,pillarZ+.072,.024,.066,.093).rotation.x=-.24
  }
}
