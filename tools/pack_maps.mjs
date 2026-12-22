import fs from 'node:fs'
import path from 'node:path'
import {deflateSync} from 'node:zlib'

// Plane-wise deltas of the existing quantized coordinates and mesh indices.
// All original bytes (including triangle order for the field anchors) survive.
export function packMaps(android){
  return {name:'course-data',setup(b){
    const files=new Map()
    b.onLoad({filter:/[\\/](land|trees|tri)\.bin$/},({path:file})=>{
      const dir=path.dirname(file),key=path.basename(dir)
      if(!files.has(key)){
        const data=[],sizes=[]
        for(const part of ['land','tri','trees']){
          const bytes=fs.readFileSync(path.join(dir,part+'.bin'))
          sizes.push(bytes.length)
          const mesh=part==='tri',stride=mesh?1:4
          const U=mesh&&sizes[0]>=65536*8?Uint32Array:Uint16Array
          const src=new U(bytes.buffer,bytes.byteOffset,bytes.length/U.BYTES_PER_ELEMENT)
          for(let i=src.length-1;i>=stride;i--)src[i]-=src[i-stride]
          const step=stride*U.BYTES_PER_ELEMENT,out=Buffer.alloc(bytes.length)
          let j=0
          for(let c=0;c<step;c++)for(let i=c;i<bytes.length;i+=step)out[j++]=bytes[i]
          data.push(out)
        }
        const buf=deflateSync(Buffer.concat(data))
        if(android)fs.writeFileSync('.build/assets/'+key+'.qmap',buf)
        files.set(key,{sizes,source:android?null:buf.toString('base64')})
      }
      const name=path.basename(file,'.bin')
      const config=name==='land'?JSON.stringify(files.get(key)):'null'
      return {contents:"import {register} from './maps.js';export default register('"+key+"','"+name+"',"+config+")",resolveDir:path.resolve('src')}
    })
  }}
}
