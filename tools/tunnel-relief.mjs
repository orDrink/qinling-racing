// Restore terrain above bores from the original one arc-second HGTs.
// Run with the same SRTM tile directory used by tools/atlas.py.
import fs from 'node:fs'
import {gunzipSync} from 'node:zlib'
import path from 'node:path'
const root=process.argv[2]||'.build/route-scout'
const load=file=>JSON.parse(fs.readFileSync(file))
const tiles=new Map()
function dem(x,y){
  const west=Math.floor(x),south=Math.floor(y)
  const key='N'+south+'E'+west+'.hgt.gz'
  if(!tiles.has(key))tiles.set(key,gunzipSync(fs.readFileSync(path.join(root,key))))
  const b=tiles.get(key),u=(x-west)*3600,v=(south+1-y)*3600,i=Math.floor(u),j=Math.floor(v)
  const at=(a,c)=>b.readInt16BE((c*3601+a)*2)
  const row=k=>(1-u+i)*at(i,k)+(u-i)*at(i+1,k)
  const h=(1-v+j)*row(j)+(v-j)*row(j+1)
  if(!(h>0&&h<4000))throw Error('Invalid HGT elevation at '+[x,y])
  return h
}
const result={}
for(const key of ['nan','ring','danning']){
  const dir='src/data/'+key+'/'
  const ll=load(dir+'centerline.json')
  const [x,y]=key==='ring'?[109.938,33.876]:[0,1].map(k=>{
    const a=ll.map(p=>p[k])
    return (Math.min(...a)+Math.max(...a))/2
  })
  const road=fs.readFileSync(dir+'road.bin')
  const bores=key==='ring'?[[4500,5028]]:load(dir+'spans.json').tunnel
  const points=result[key]={}
  for(const [start,end] of bores){
    const rows=points[start]=[],count=Math.ceil((end-start)/10)
    const rise=[]
    for(let i=0;i<=count;i++){
      const ix=Math.round((start+i*(end-start)/count)/2)
      const a=(j,k)=>road.readFloatLE(j*24+k*4)
      const dx=a(ix+1,0)-a(ix-1,0),dz=a(ix+1,1)-a(ix-1,1)
      const norm=Math.hypot(dx,dz)
      const h=[-90,-60,-30,0,30,60,90].map(u=>Math.round(2*dem(x+(a(ix,0)-u*dz/norm)/92484,y-(a(ix,1)+u*dx/norm)/110921)))
      rows.push(h);rise.push(h[3]/2-a(ix,2))
    }
    console.log(key,start,end,'raw cover m',...[rise[0],Math.max(...rise),rise.at(-1)].map(Math.round))
  }
}
fs.writeFileSync('src/data/tunnelRelief.json',JSON.stringify(result)+'\n')
