import {version} from '../package.json'
export {version}
const windows=window.chrome?.webview,android=window.Qinling
export const platform=android?'Android':windows?'Windows':'浏览器'
export const packaged=!!(android||windows)
const handlers=[]
export function listen(fn){handlers.push(fn)}
export function send(obj){
  const s=JSON.stringify(obj)
  if(android)android.post(s)
  else windows?.postMessage(s)
}
function receive(s){
  let payload
  try{payload=JSON.parse(s)}catch{return}
  for(const f of handlers)f(payload)
}
if(android)window.qinlingReceive=receive
if(windows)windows.addEventListener('message',e=>receive(e.data))
