import {score} from './music.js'
// Timbre, tonal ratios and cabin wind levels for each powertrain.
const diesel=[.52,[.5,1,1.51,2,3.005,4.03],[.23,.19,.115,.087,.045,.026],1.12]
const voices=[
 [1,[.5,1,2,3.01,4.02,6.04],[.152,.174,.076,.054,.026,.012],1],
 [.105,[.5,1,1.504,2.01,3.04,4.9],[.071,.054,.018,.024,.011,.004],.71],
 [.92,[.5,1,1.99,2.5,3.01,4.02],[.2,.135,.087,.046,.031,.022],.9],
 [.087,[.5,1,1.33,2.005,2.67,4.01],[.063,.061,.028,.011,.007,.002],.82],
 [.074,[.5,1,1.501,2.01,3.5,5.01],[.093,.046,.021,.014,.004,.002],.61]
]
// Share oscillator banks, but keep motor pitch and road noise vehicle-specific.
const tones=[[3,.91,1.14],[2,.84,1.22],[1,1.23,1.26],[1,1.04,.95],[4,1.06,1.04],
  [2,.958,.84],[2,.994,1.03],[4,.934,.96],[3,.96,1.02]]
for(const [i,[bank,p,w]] of tones.entries()){
  const [pitch,ratio,level,wind]=voices[bank]
  voices[i+10]=[pitch*p,ratio,level,wind*w]
}
export class Sound{
  start(){
    if(!window.AudioContext)return
    if(this.ctx){this.ctx.resume().catch(()=>{});return}
    const ctx=this.ctx=new AudioContext()
    this.score=score(ctx)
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
    this.rain=noise(2900,.65);this.motor=noise(202,.78)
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
    const [pitch,ratio,level,wind]=a.model.fleet?diesel:voices[a.settings.model??0]??voices[a.model.ev?1:2]
    const ev=a.model.ev,load=a.throttle,cut=a.shift?.4:1
    this.bank.forEach(({o,g},i)=>{
      const hz=ev?48+a.rpm*pitch:a.rpm/30*pitch+Math.sin(t*29)*.47
      o.frequency.setTargetAtTime(hz*ratio[i],t,.032)
      const power=ev?Math.min(1,a.speed/5)*(.24+load*.74+a.brake*.32):(.4+load*.67)*cut
      set(g,power*level[i])
    })
    set(this.rain,(a.weather?.rain||0)*(.07+.002*a.speed))
    set(this.motor,ev?.007:load*.12*cut)
    set(this.rush,Math.min(.3,a.speed*.005*wind))
    set(this.skid,a.slide*.6);set(this.bump,a.hit*1.64)
  }
}
