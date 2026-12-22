// Original instrumental loop. Schedule only the next few notes on the audio
// clock, so a suspended tab or a pause never queues a burst of missed bars.
export function score(ctx){
  const gain=()=>{
    const b=ctx.createGain()
    b.gain.value=0;b.connect(ctx.destination)
    return b
  }
  const bed=gain(),flag=gain(),step=60/106/4
  const hz=n=>440*2**((n-69)/12)
  const beat=ctx.createBuffer(1,.18*ctx.sampleRate,ctx.sampleRate)
  const noise=beat.getChannelData(0)
  for(let i=1,prev=0;i<noise.length;i++){
    const n=Math.random()-.5
    noise[i]=(n-prev)*Math.exp(-i/(ctx.sampleRate*.041));prev=n
  }
  function note(bus,t,n,len,level,type='sine',attack=.009){
    const g=ctx.createGain()
    let src
    if(type==='noise'){
      src=ctx.createBufferSource();src.buffer=beat
    }else{
      src=ctx.createOscillator()
      src.type=type==='kick'?'sine':type
      src.frequency.setValueAtTime(hz(n),t)
      if(type==='kick')src.frequency.exponentialRampToValueAtTime(46,t+.09)
    }
    g.gain.setValueAtTime(0,t)
    g.gain.linearRampToValueAtTime(level,t+attack)
    g.gain.exponentialRampToValueAtTime(.00001,t+len)
    src.connect(g);g.connect(bus);src.start(t);src.stop(t+len)
  }
  const chords=[[38,57,61,64,66],[45,57,59,61,64],[40,56,59,62,66],[42,57,61,64,68],
                [38,54,57,61,64],[45,52,57,59,61],[47,54,57,61,62],[40,56,59,62,64]]
  const theme=[[76,73,71,69],[73,76,81,80],[76,71,68,71],[73,69,68,64],
               [66,69,73,76],[76,73,71,69],[71,73,78,76],[71,68,64,69]]
  function pulse(i,t){
    const bar=i>>4,s=i%16,k=bar%8,c=chords[k],rest=bar%32>=24
    if(!s)for(const n of c.slice(1))note(bed,t,n,3.35,.042,'triangle',.31)
    if(s===0||s===10)note(bed,t,c[0],1.42,.21,'sine',.018)
    if(!rest){
      if(s%4===0)note(bed,t,47,.35,s%8?.19:.29,'kick')
      if(s%4===2)note(bed,t,0,.105,.067,'noise')
      if(s%8===4)note(bed,t,0,.17,.17,'noise')
    }
    if([0,3,6,10,12,15].includes(s)&&!rest)
      note(bed,t,c[1+((s+bar)%4)]+12,.53,.047,'triangle')
    const j=[0,6,9,12].indexOf(s)
    if(j>=0&&bar%16>=4&&(!rest||j===0)){
      const n=theme[k][j]+(bar%32>=16?-12:0)
      note(bed,t,n,1.31,.086,'sine',.026)
      note(bed,t+step*3,n,.85,.03)
    }
  }
  let next=0,index=0,volume=0
  function play(v){
    const now=ctx.currentTime
    if(volume!==v){
      if(!volume){index=0;next=now+.025}
      bed.gain.setTargetAtTime(v,now,v?.38:.05)
      volume=v
    }
    if(!v)return
    if(next<now)next=now+.005
    while(next<now+.21){pulse(index++,next);next+=step}
  }
  function stop(){
    play(0)
    flag.gain.setTargetAtTime(0,ctx.currentTime,.02)
  }
  function finish(best){
    play(0)
    const t=ctx.currentTime+.01
    flag.gain.setTargetAtTime(.49,t,.005)
    note(flag,t,52,.64,.48,'kick')
    note(flag,t,0,.18,.25,'noise')
    const run=best?[69,73,76,81,85,88]:[64,69,73,76]
    run.forEach((n,i)=>{
      note(flag,t+i*.092,n,1.34,.177,'triangle')
      note(flag,t+i*.092+.19,n,1.2,.055)
    })
    for(const n of [45,57,64,69,73])note(flag,t+.33,n,2.35,.113,'sine',.093)
  }
  return {play,stop,finish}
}
