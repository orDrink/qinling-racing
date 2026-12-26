import {version,platform,packaged,send,listen} from './platform.js'
const preset=typeof __REPO__==='string'?__REPO__:''
export function repository(value){
  const s=value.trim().replace(/^https:\/\/github\.com\//i,'').replace(/\/$/,'').replace(/\.git$/,'')
  return /^[a-z\d][a-z\d-]{0,38}\/[a-z\d_-][a-z\d._-]{0,99}$/i.test(s)?s:''
}
export function release(data,repo,current=version,mobile=platform==='Android',base=window.qinlingBase||window.Qinling?.baseVersion?.(),mac=platform==='macOS'){
  const v=/^v?(\d{1,4})\.(\d{1,3})\.(\d{1,3})$/
  if(!v.test(data.tag_name)||data.draft||data.prerelease)throw Error('请使用 v1.0.1 这样的正式版本标签')
  const tuple=s=>s.match(v).slice(1).reduce((n,x)=>n*1000+Number(x),0)
  if(tuple(data.tag_name)<=tuple(current))return null
  const os=mac?'macOS':mobile?'Android':'Windows'
  const file=mac?'Qinling-macOS-Universal.pkg':mobile?'Qinling-Android.apk':'Qinling-Windows-x64.zip'
  const url='https://github.com/'+repo+'/releases/download/'+data.tag_name+'/'+file
  const a=data.assets?.find(f=>f.name===file&&f.browser_download_url?.toLowerCase()===url.toLowerCase())
  if(!a||!/^sha256:[a-f0-9]{64}$/i.test(a.digest))throw Error('新版缺少 '+file+' 或 SHA-256 校验值')
  const result={url:a.browser_download_url,hash:a.digest.slice(7),tag:data.tag_name}
  if(base&&base.startsWith('v')&&v.test(base)&&tuple(base)<=tuple(current)&&v.exec(base)[1]===v.exec(data.tag_name)[1]){
    const name='Qinling-'+os+'-'+base+'.qpatch'
    const match=url.slice(0,-file.length)+name
    const p=data.assets.find(f=>f.name===name&&f.browser_download_url?.toLowerCase()===match.toLowerCase())
    if(p&&/^sha256:[a-f0-9]{64}$/i.test(p.digest)&&p.size>0&&p.size<=16000000&&p.size<a.size){
      result.delta={url:p.browser_download_url,hash:p.digest.slice(7),tag:data.tag_name}
      result.sizes=[p.size,a.size].map(n=>Math.max(.1,n/1048576).toFixed(1)+' MB')
    }
  }
  return result
}
export function initUpdates({$,open,storage}){
  let repo=repository(storage.get('repository')??preset),auto=storage.get('auto')!==false,latest=null,checking=false,downloading=false
  const status=s=>$('#updateStatus').textContent=s
  function meter(label,done=0,total=0){
    const bar=$('#updateMeter progress'),mb=n=>(n/1048576).toFixed(1)+' MB'
    $('#updateMeter').hidden=!label
    $('#updateMeter span').textContent=label+(total>0?'　'+Math.floor(100*done/total)+'%　'+mb(done)+' / '+mb(total):done?'　'+mb(done):'')
    if(total>0)bar.value=100*done/total
    else bar.removeAttribute('value')
  }
  const hint=()=>$('#autoCheck').textContent='启动时自动检查　'+(auto?'已开启':'已关闭')
  const badge=()=>$('#updates').textContent=latest?'发现新版 '+latest.tag:'v'+version+'  ·  更新'
  const button=()=>{
    badge();hint()
    $('#updates').classList.toggle('new',!!latest)
    $('#fetchDelta').hidden=(!packaged&&platform!=='macOS')||!latest?.delta
    if(latest?.delta)$('#fetchDelta').textContent='增量更新 · '+latest.sizes[0]+' · 无需重装'
    $('#fetchUpdate').hidden=!latest
    $('#fetchDelta').disabled=$('#fetchUpdate').disabled=$('#check').disabled=$('#repo').disabled=downloading||checking
    $('#fetchUpdate').textContent=platform==='macOS'?'打开完整安装包下载页':latest?.delta?'完整更新 · '+latest.sizes[1]:packaged?'下载并更新至 '+(latest?.tag||''):'打开 GitHub 发布页'
  }
  async function check(){
    if(checking||downloading)return
    latest=null
    if(!repo){status('填写 GitHub 的用户名/仓库名，保存后即可自动检查。');button();return}
    checking=true;button();status('正在检查 '+repo)
    try{
      for(let attempt=0;attempt<3;attempt++){
        const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),[10500,17000,24000][attempt])
        meter(attempt?'连接中断，正在重试 '+attempt+' / 2':'正在连接 GitHub')
        try{
          const r=await fetch('https://api.github.com/repos/'+repo+'/releases/latest',{signal:abort.signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'})
          if(r.status===404)throw Error('没有找到公开仓库或正式 Release。')
          if(r.status===403||r.status===429)throw Error('GitHub 限制了请求频率或访问权限，请稍后重试。')
          if(!r.ok)throw new TypeError('HTTP '+r.status)
          meter('已连接，正在核对版本')
          latest=release(await r.json(),repo)
          status('GitHub 已连接 · '+(latest?'当前 v'+version+'，可更新至 '+latest.tag:'当前已是最新版本 v'+version))
          return
        }catch(e){
          if(!(e instanceof TypeError||e instanceof SyntaxError||abort.signal.aborted))throw e
          if(attempt===2||navigator.onLine===false)throw Error(navigator.onLine===false?'网络未连接':abort.signal.aborted?'连接 GitHub 超时':'连接失败，请检查网络和 GitHub 可用性')
          await new Promise(r=>setTimeout(r,850*(attempt+1)))
        }finally{clearTimeout(timer)}
      }
    }catch(e){status(e.message+' · 可重新检查')}
    finally{meter('');checking=false;button()}
  }
  $('#repo').value=repo
  status(repo?'当前版本 v'+version:'未配置更新仓库。可在发布后填写。')
  button()
  $('#updates').onclick=$('#updateSettings').onclick=()=>{open('update');$('#repo').value=repo;button()}
  $('#repo').oninput=()=>{$('#fetchDelta').hidden=$('#fetchUpdate').hidden=true}
  $('#autoCheck').onclick=()=>{auto=!auto;storage.save('auto',auto);hint()}
  $('#check').onclick=()=>{
    const v=$('#repo').value
    if(v.trim()&&!repository(v)){status('请输入用户名/仓库名或完整 GitHub 仓库地址。');return}
    repo=repository(v);storage.save('repository',repo);$('#repo').value=repo;check()
  }
  $('#fetchUpdate').onclick=()=>download(false)
  $('#fetchDelta').onclick=()=>download(true)
  function download(delta){
    if(!latest||downloading||repository($('#repo').value)!==repo)return
    if(!packaged&&!(platform==='macOS'&&delta)){window.open('https://github.com/'+repo+'/releases/latest','_blank','noopener');return}
    downloading=true;button();status('等待确认下载 '+latest.tag);meter('等待系统确认')
    const {url,hash,tag}=delta?latest.delta:latest
    send({op:delta?'delta':'update',url,hash,tag})
  }
  listen(e=>{if(e.type==='progress'&&downloading){
    meter(e.message,e.done,e.total);status('更新至 '+latest.tag+' · 请保持游戏运行')
  }else if(e.type==='update'){downloading=false;meter('');button();status(e.message)}})
  if(auto&&repo)setTimeout(check,1600)
}
