import fs from 'node:fs'
import path from 'node:path'
import {deflateSync} from 'node:zlib'

// New and two large legacy desktop terrains use an edge walk. Each child shares a reversed
// edge with its parent, so only the third vertex, original corner order and
// child mask need storing. Leave other legacy blobs reusable by delta updates.
const embedded=new Set(['shang','taer','jiang','danning'])
const compact=new Set([...embedded,'tian','luo','lake'])
function walk(tri,vertices){
  const n=tri.length/3,head=new Int32Array(vertices).fill(-1)
  const link=new Int32Array(tri.length),mate=new Int32Array(tri.length).fill(-1)
  const next=i=>i%3===2?i-2:i+1
  for(let e=0;e<tri.length;e++){
    const a=tri[e],b=tri[next(e)]
    for(let f=head[b];f!==-1;f=link[f]){
      if(tri[next(f)]===a&&mate[f]===-1){mate[e]=f;mate[f]=e;break}
    }
    link[e]=head[a];head[a]=e
  }
  const flags=Buffer.alloc(n),words=new tri.constructor(tri.length)
  const ids=new Int32Array(n).fill(-1),stack=new Int32Array(tri.length)
  let faces=0,pos=0,top=0
  for(let seed=0;seed<n;seed++){
    if(ids[seed]!==-1)continue
    stack[top++]=-1
    while(top){
      const parent=stack[--top],edge=parent===-1?seed*3:mate[parent],face=Math.floor(edge/3)
      if(ids[face]!==-1)continue
      if(parent===-1){
        words[pos++]=tri[edge];words[pos++]=tri[edge+1];words[pos++]=tri[edge+2]
      }else{
        flags[ids[Math.floor(parent/3)]]|=4<<(parent%3)
        flags[faces]=edge%3
        words[pos++]=tri[next(next(edge))]-tri[parent]
      }
      ids[face]=faces++
      for(let e=face*3;e<face*3+3;e++)if(mate[e]!==-1&&ids[Math.floor(mate[e]/3)]===-1)stack[top++]=e
    }
  }
  const planes=Buffer.alloc(pos*tri.BYTES_PER_ELEMENT)
  for(let i=0;i<pos;i++)for(let c=0;c<tri.BYTES_PER_ELEMENT;c++)planes[c*pos+i]=words[i]>>>(8*c)
  return {data:Buffer.concat([flags,planes]),ids}
}

export function packMaps(android){
  return {name:'course-data',setup(b){
    // Keep the centreline bit-exact. Separate the bytes of each float
    // channel before compression so nearby stations share leading bytes.
    b.onResolve({filter:/^road-packed:/},args=>({namespace:'road-z',path:args.path.slice(12)}))
    b.onLoad({filter:/.*/,namespace:'road-z'},({path:file})=>{
      const bytes=fs.readFileSync(file),planes=Buffer.alloc(bytes.length)
      let j=0
      for(let c=0;c<24;c++)for(let i=c;i<bytes.length;i+=24)planes[j++]=bytes[i]
      return {contents:deflateSync(planes,{level:9}),loader:'binary'}
    })
    b.onLoad({filter:/[\\/]road\.bin$/},({path:file})=>({
      contents:"import bytes from "+JSON.stringify('road-packed:'+file)+";import {roadBytes} from './maps.js';export default roadBytes(bytes)",resolveDir:path.resolve('src')
    }))
    const files=new Map()
    b.onLoad({filter:/[\\/](land|trees|tri|fields)\.bin$/},({path:file})=>{
      const dir=path.dirname(file),key=path.basename(dir)
      const name=path.basename(file,'.bin'),encode=!android&&compact.has(key)
      if(name==='fields'&&!encode)return
      if(!files.has(key)){
        const data=[],sizes=[]
        let ids,packed
        for(const part of ['land','tri','trees']){
          const bytes=fs.readFileSync(path.join(dir,part+'.bin'))
          sizes.push(bytes.length)
          const mesh=part==='tri',stride=mesh?1:4
          const U=mesh&&sizes[0]>=65536*8?Uint32Array:Uint16Array
          const src=new U(bytes.buffer,bytes.byteOffset,bytes.length/U.BYTES_PER_ELEMENT)
          if(encode&&mesh){
            const result=walk(src,sizes[0]/8)
            data.push(result.data);ids=result.ids;packed=result.data.length
            continue
          }
          for(let i=src.length-1;i>=stride;i--)src[i]-=src[i-stride]
          const step=stride*U.BYTES_PER_ELEMENT,out=Buffer.alloc(bytes.length)
          let j=0
          for(let c=0;c<step;c++)for(let i=c;i<bytes.length;i+=step)out[j++]=bytes[i]
          data.push(out)
        }
        const buf=deflateSync(Buffer.concat(data))
        const external=android&&!embedded.has(key)
        if(external)fs.writeFileSync('.build/assets/'+key+'.qmap',buf)
        files.set(key,{ids,config:{sizes,source:external?null:buf.toString('base64'),packed}})
      }
      const map=files.get(key)
      if(name==='fields'){
        // Every 16-byte barycentric record starts with its triangle ID.
        // Corner order is unchanged, so all six weights remain byte exact.
        const fields=fs.readFileSync(file)
        for(let i=0;i<fields.length;i+=16){
          const id=map.ids[fields.readUInt32LE(i)]
          if(!(id>=0))throw Error('Invalid field anchor in '+key)
          fields.writeUInt32LE(id,i)
        }
        return {contents:fields,loader:'binary'}
      }
      const config=name==='land'?JSON.stringify(map.config):'null'
      return {contents:"import {register} from './maps.js';export default register('"+key+"','"+name+"',"+config+")",resolveDir:path.resolve('src')}
    })
  }}
}
