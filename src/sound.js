export class Sound{
  start(){
    if(!window.AudioContext)return
    if(this.ctx){this.ctx.resume().catch(()=>{});return}
    const ctx=this.ctx=new AudioContext()
    this.master=ctx.createGain();this.master.gain.value=0;this.master.connect(ctx.destination)
    const voice=(source,gain,filter)=>{
      const g=ctx.createGain();g.gain.value=gain
      if(filter){source.connect(filter);filter.connect(g)}else source.connect(g)
      g.connect(this.master);source.start();return g
    }
    this.bank=[.5,1,2,3.01,4.02,6.04].map((k,i)=>{
      const o=ctx.createOscillator()
      o.type=i>1?'sine':'triangle'
      return {o,k,g:voice(o,0)}
    })
    const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),samples=buffer.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
    const noise=(f,q)=>{
      const filter=ctx.createBiquadFilter();filter.type='bandpass';filter.frequency.value=f;filter.Q.value=q
      const src=ctx.createBufferSource();src.buffer=buffer;src.loop=true
      return voice(src,0,filter)
    }
    this.rush=noise(510,.48);this.skid=noise(1640,5);this.bump=noise(145,1.6)
  }
  beep(f,duration=.13){
    if(!this.ctx)return
    const c=this.ctx,v=c.createOscillator(),g=c.createGain()
    v.type='sine';v.frequency.value=f
    g.gain.setValueAtTime(.28,c.currentTime)
    g.gain.exponentialRampToValueAtTime(.001,c.currentTime+duration)
    v.connect(g);g.connect(this.master);v.start();v.stop(c.currentTime+duration)
  }
  update(a,on){
    if(!this.ctx)return
    const t=this.ctx.currentTime
    this.master.gain.setTargetAtTime(on?.49:0,t,.048)
    if(!on)return
    const set=(g,v)=>g.gain.setTargetAtTime(v,t,.046)
    this.bank.forEach(({o,k,g},i)=>{
      const ev=a.model.ev
      o.frequency.setTargetAtTime((ev?64+a.rpm*.098:a.rpm/30+Math.sin(t*29)*.47)*k,t,.032)
      set(g,ev?Math.min(1,a.speed/5)*(.21+a.throttle*.75)*[.067,.037,.022,.008,.002,.001][i]:(.46+a.throttle*.63)*[.153,.18,.071,.057,.024,.013][i])
    })
    set(this.rush,Math.min(.3,a.speed*.005))
    set(this.skid,a.slide*.6);set(this.bump,a.hit*1.64)
  }
}
