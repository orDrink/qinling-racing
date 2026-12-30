import {at,offset} from './track.js'
import {confluence} from './passLoop.js'
import {accessAt} from './turnouts.js'
import {bayWidth} from './bus.js'
import {groundSampler} from './ground.js'
import {roadLimit} from './roadLimits.js'
import {cone,drum} from './markers.js'

// Only actual side roads and closed scenic links belong here. A missing
// guardrail alone might be a house, a bus bay or an open service entrance.
// Traffic-controlled city and motorway closures have their own live batch.
export function courseMarkers(scene,space,stage){
  const {course,dir}=stage,rows=new Map()
  if(course.urban||course.motorway)return rows
  const keys=new Set(space.junctions)
  for(const key of space.closedAprons)keys.add(key)
  // A guardrail cut at a hairpin spans more than one approach. Sample the
  // final clipped triangles, not the rectangular extent of the cut. This
  // also places the drums on the right level of a banked intersection.
  const decks=space.passGates?scene.children.filter(o=>o.userData.junctionDeck)
    .map(o=>groundSampler(o.geometry)):[]
  const mouths=new Map()
  for(const key of keys){
    const side=key%2?1:-1,m=key-(side>0)+1
    if(course.key==='ring'&&side!==dir)continue
    if(accessAt(m,side,course.key)||bayWidth(m,side,course.key)>0)continue
    const r=at(m),u=side*(roadLimit(stage,m,side)+.27)
    const [x,h,z]=offset(r,u)
    let y=h
    if(space.passGates?.has(key)){
      // S307 has a continuous railing opposite the lakeside T. Only the
      // approaches on the reservoir side are open to the junction.
      if(course.key==='lake'&&side>0&&Math.abs(m-confluence)<13)continue
      if(course.key==='xiane'&&Math.abs(m-(course.length-24))>5)continue
      y=undefined
      for(const sample of decks){
        const height=sample(x,z)
        if(height!=null&&Math.abs(height-h)<.55){y=height;break}
      }
      if(y==null)continue
    }else if(course.key==='ring'&&m>=6490&&m<6502)continue // slip has no width at its tip
    mouths.set(key,{m,side,u,y})
  }
  for(const [key,marker] of mouths){
    const first=!mouths.has(key-2),last=!mouths.has(key+2)
    if(first&&last)continue
    // Keep the ends distinct. On long, shallow splits the middle markers
    // are spaced four metres apart. The same stations survive every LOD.
    if(!first&&!last&&mouths.has(key-4)&&mouths.has(key+4)&&Math.floor(key/2)%2)continue
    const i=(marker.m-1)/2
    if(!rows.has(i))rows.set(i,[])
    rows.get(i).push({...marker,drum:first||last})
  }
  return rows
}

export function drawMarkers(batch,row,lite){
  for(const {m,u,y,drum:wide} of row){
    const p=at(m)
    const base=y-p.y-u*p.bank
    if(wide)drum(batch,p,u,lite,base)
    else cone(batch,p,u,lite,base-.014)
  }
}
