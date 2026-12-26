import {version} from '../package.json'
export {version}
const windows=window.chrome?.webview,android=window.Qinling,mac=window.webkit?.messageHandlers?.qinlingUpdate
export const platform=android?'Android':windows?'Windows':mac?'macOS':'浏览器'
// Only these two hosts have a LAN service.
export const packaged=!!(android||windows)
const handlers=[]
export function listen(fn){handlers.push(fn)}
export function send(obj){
  const s=JSON.stringify(obj)
  if(android)android.post(s)
  else if(mac&&obj.op==='delta')mac.postMessage(obj)
  else windows?.postMessage(s)
}
function receive(s){
  let payload
  try{payload=JSON.parse(s)}catch{return}
  for(const f of handlers)f(payload)
}
if(android||mac)window.qinlingReceive=receive
if(windows)windows.addEventListener('message',e=>receive(e.data))
