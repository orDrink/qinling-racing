import {unzlibSync} from 'three/examples/jsm/libs/fflate.module.js'

export function roadBytes(bytes){
  const planes=unzlibSync(bytes),road=new Uint8Array(planes.length)
  let j=0
  for(let c=0;c<24;c++)for(let i=c;i<road.length;i+=24)road[i]=planes[j++]
  return road
}

const maps=new Map()
let resident
export function register(key,part,config){
  if(!maps.has(key))maps.set(key,{buffers:{}})
  const map=maps.get(key)
  if(config)Object.assign(map,config)
  return map.buffers[part]={}
}

// Recover the two shared corners from the parent edge. Restore the original
// corner order so per-face interpolation uses the same three vertices.
function faces(data,size,U){
  const tri=new U(size/U.BYTES_PER_ELEMENT),n=tri.length/3
  const planes=data.subarray(n),count=planes.length/U.BYTES_PER_ELEMENT
  let pos=0,top=0
  function read(){
    const i=pos++
    let x=planes[i]|planes[i+count]<<8
    if(U===Uint32Array)x|=planes[i+count*2]<<16|planes[i+count*3]<<24
    return x
  }
  const stack=new Int32Array(n)
  for(let i=0;i<n;i++){
    const j=i*3,flag=data[i],k=flag&3
    if(top){
      const edge=stack[--top]
      tri[j+k]=tri[edge%3===2?edge-2:edge+1]
      tri[j+(k+1)%3]=tri[edge]
      tri[j+(k+2)%3]=tri[edge]+read()
    }else{
      tri[j]=read();tri[j+1]=read();tri[j+2]=read()
    }
    for(let c=0;c<3;c++)if(flag&(4<<c))stack[top++]=j+c
  }
  if(pos!==count||top)throw Error('Invalid terrain walk')
  return new Uint8Array(tri.buffer)
}

function restore(raw,sizes,packed){
  if(raw.length!==sizes[0]+(packed??sizes[1])+sizes[2])throw Error('Invalid terrain length')
  let j=0
  return sizes.map((size,index)=>{
    const U=index===1&&sizes[0]>=65536*8?Uint32Array:Uint16Array
    if(index===1&&packed){
      const start=j
      j+=packed
      return faces(raw.subarray(start,j),size,U)
    }
    const target=new Uint8Array(size),stride=index===1?1:4
    const step=stride*U.BYTES_PER_ELEMENT
    for(let c=0;c<step;c++)for(let i=c;i<size;i+=step)target[i]=raw[j++]
    const words=new U(target.buffer)
    for(let i=stride;i<words.length;i++)words[i]+=words[i-stride]
    return target
  })
}

let generation=0
export function loadMap(key){
  if(key==='hsloop')key='lake'
  const map=maps.get(key),ticket=++generation
  if(!map||resident===map)return
  async function install(bytes){
    if(ticket!==generation)return
    // Native inflate can run without blocking the main thread. Older
    // WebViews retain the bundled offline decoder.
    let raw
    if(typeof DecompressionStream==='function'&&Blob.prototype.stream){
      const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))
      raw=new Uint8Array(await new Response(stream).arrayBuffer())
    }else raw=unzlibSync(bytes)
    if(ticket!==generation)return
    const parts=restore(raw,map.sizes,map.packed)
    if(resident)for(const b of Object.values(resident.buffers))b.buffer=null
    for(const [i,name] of ['land','tri','trees'].entries()){
      const {buffer,byteLength}=parts[i]
      Object.assign(map.buffers[name],{buffer,byteOffset:0,byteLength,length:byteLength})
    }
    resident=map
  }
  if(map.source){
    if(Uint8Array.fromBase64)return install(Uint8Array.fromBase64(map.source))
    const s=atob(map.source),bytes=new Uint8Array(s.length)
    for(let i=0;i<s.length;i++)bytes[i]=s.charCodeAt(i)
    return install(bytes)
  }
  // Android serves the selected local file via the WebView asset interceptor.
  return fetch('./'+key+'.qmap').then(r=>{
    if(!r.ok)throw Error('Missing local terrain')
    return r.arrayBuffer()
  }).then(buf=>install(new Uint8Array(buf)))
}
