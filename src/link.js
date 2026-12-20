// Each connection uses the room key, a new challenge and ordered AES-GCM
// records. TCP carries one bounded ASCII line per record on both platforms.
const enc=new TextEncoder(),dec=new TextDecoder()
const random=n=>crypto.getRandomValues(new Uint8Array(n))
const encode=b=>btoa(String.fromCharCode(...b)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
const decode=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),x=>x.charCodeAt(0))
export const makeToken=()=>encode(random(16))
export function parseInvite(s){
  const m=/^(\d{1,3}(?:\.\d{1,3}){3})(?::38107)?#([a-zA-Z0-9_-]{22})$/.exec(s.trim())
  if(!m||m[1].split('.').some(n=>n>255||String(+n)!==n)||m[1]==='0.0.0.0'||encode(decode(m[2]))!==m[2])return null
  return {ip:m[1],token:m[2]}
}
export function link(host,token,write,got,fail){
  const key=crypto.subtle.importKey('raw',decode(token),'AES-GCM',false,['encrypt','decrypt'])
  let incoming=Promise.resolve(),outgoing=Promise.resolve(),tx=0,rx=0,queue=0,closed=false
  let challenge=host?makeToken():''
  function fault(){if(!closed){closed=true;fail()}}
  const params=(iv,d,n)=>({name:'AES-GCM',iv,additionalData:enc.encode('qinling/1/'+challenge+'/'+d+'/'+n)})
  if(host)write('QL1 '+challenge)
  return {
    push(obj){
      if(closed||!challenge)return
      const msg=enc.encode(JSON.stringify(obj))
      if(++queue>32||msg.length>3000)return fault()
      outgoing=outgoing.then(async()=>{
        const iv=random(12)
        const encrypted=await crypto.subtle.encrypt(params(iv,+host,tx++),await key,msg)
        if(!closed)write(encode(iv)+encode(new Uint8Array(encrypted)))
        queue--
      }).catch(fault)
    },
    read(data){
      if(closed)return
      if(!challenge){
        if(!/^QL1 [a-zA-Z0-9_-]{22}$/.test(data))return fault()
        challenge=data.slice(4);got({t:'challenge'});return
      }
      if(++queue>32||data.length>4096)return fault()
      incoming=incoming.then(async()=>{
        const plain=await crypto.subtle.decrypt(params(decode(data.slice(0,16)),+!host,rx++),await key,decode(data.slice(16)))
        if(!closed)got(JSON.parse(dec.decode(plain)))
        queue--
      }).catch(fault)
    },
    close(){closed=true}
  }
}
