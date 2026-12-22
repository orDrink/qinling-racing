import {unzlibSync} from 'three/examples/jsm/libs/fflate.module.js'

const maps=new Map()
let resident
export function register(key,part,config){
  if(!maps.has(key))maps.set(key,{buffers:{}})
  const map=maps.get(key)
  if(config)Object.assign(map,config)
  return map.buffers[part]={}
}

export function unpack(bytes,sizes){
  const raw=unzlibSync(bytes)
  if(raw.length!==sizes[0]+sizes[1]+sizes[2])throw Error('Invalid terrain length')
  let j=0
  return sizes.map((size,index)=>{
    const target=new Uint8Array(size),stride=index===1?1:4
    const U=index===1&&sizes[0]>=65536*8?Uint32Array:Uint16Array
    const step=stride*U.BYTES_PER_ELEMENT
    for(let c=0;c<step;c++)for(let i=c;i<size;i+=step)target[i]=raw[j++]
    const words=new U(target.buffer)
    for(let i=stride;i<words.length;i++)words[i]+=words[i-stride]
    return target
  })
}

let generation=0
export function loadMap(key){
  const map=maps.get(key),ticket=++generation
  if(!map||resident===map)return
  function install(bytes){
    if(ticket!==generation)return
    const parts=unpack(bytes,map.sizes)
    if(resident)for(const b of Object.values(resident.buffers))b.buffer=null
    for(const [i,name] of ['land','tri','trees'].entries()){
      const {buffer,byteLength}=parts[i]
      Object.assign(map.buffers[name],{buffer,byteOffset:0,byteLength,length:byteLength})
    }
    resident=map
  }
  if(map.source){
    const s=atob(map.source),bytes=new Uint8Array(s.length)
    for(let i=0;i<s.length;i++)bytes[i]=s.charCodeAt(i)
    install(bytes)
    return
  }
  // Android serves the selected local file via the WebView asset interceptor.
  return fetch('./'+key+'.qmap').then(r=>{
    if(!r.ok)throw Error('Missing local terrain')
    return r.arrayBuffer()
  }).then(buf=>install(new Uint8Array(buf)))
}
