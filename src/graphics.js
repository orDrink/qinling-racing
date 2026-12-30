// Keep the original geometry tiers for old saves, the scene tools and rivals.
// Each new preset also controls independent streaming and shading budgets.
const base={shadows:false,reflections:false,lighting:false,weather:true,smoke:true,spray:true,marks:true,motion:true,occlusion:false,atmosphere:false,wetRoad:true}
const high={...base,shadows:true,reflections:true,lighting:true}
export const profiles=[
  {name:'省电',tier:0,pixels:430000,density:.85,floor:.85,shadow:512,range:336,signRange:263,detail:49,radius:390,
    effects:{...base,weather:false,smoke:false,spray:false,marks:false,motion:false,wetRoad:false}},
  {name:'流畅',tier:0,pixels:720000,density:1,floor:1,shadow:1024,range:390,signRange:315,detail:62,radius:475,effects:base},
  {name:'均衡',tier:1,pixels:1500000,density:1.25,floor:1,shadow:1024,range:449,signRange:377,detail:95,radius:670,
    effects:{...base,shadows:true}},
  {name:'高画质',tier:1,pixels:2650000,density:1.5,floor:1,shadow:2048,range:510,signRange:430,detail:133,radius:862,effects:high},
  {name:'精细',tier:2,pixels:4608000,density:1.8,floor:1.14,shadow:3072,range:610,signRange:510,detail:151,radius:980,effects:{...high,spray:true,occlusion:true,atmosphere:true}},
  {name:'超清',tier:3,pixels:8294400,density:2.25,floor:1.4,shadow:4096,range:710,signRange:610,detail:173,radius:1120,effects:{...high,spray:true,occlusion:true,atmosphere:true}}
]
export const resolutions={auto:'跟随画质',half:'原生 · 50%',threeQuarter:'原生 · 75%',native:'原生 · 100%',supersample:'原生 · 125%',
  p540:'540p',p720:'720p',p900:'900p',p1080:'1080p',p1440:'1440p',p2160:'2160p'}
const ratios={native:1,half:.5,threeQuarter:.75,supersample:1.25}
const legacy=[1,3,4,5]
export const profileFor=settings=>profiles[settings.graphics?.preset??legacy[settings.quality]??3]
export const effectsFor=settings=>settings.graphics?.effects??profileFor(settings).effects
const level=v=>Number.isInteger(v)&&v>=0&&v<=3?v:-1
const tier=(settings,key)=>{
  const manual=level(settings.graphics?.[key])
  return manual===-1?profileFor(settings).tier:manual
}
export const modelsFor=settings=>tier(settings,'models')
export const vegetationFor=settings=>tier(settings,'vegetation')
export const macFine=config=>config?.preset===4&&config.resolution==='auto'&&config.dynamic
// Auxiliary buffers have a separate budget from the driver's selected output.
// Keep this stable across resizes. It is also part of the world cache key.
export const macCompact=config=>macFine(config)||config?.resolution==='native'||
  config?.resolution==='supersample'||config?.resolution==='p1440'||config?.resolution==='p2160'
export const toneRanges={brightness:[80,120],contrast:[75,135],saturation:[0,160]}
export function toneFilter(config){
  return Object.keys(toneRanges).filter(key=>Number.isFinite(config?.[key])&&config[key]!==100)
    .map(key=>(key==='saturation'?'saturate':key)+'('+config[key]+'%)').join(' ')||'none'
}

export function graphicsOptions(options,mobile){
  const raw=options.graphics
  const valid=Number.isInteger(raw?.preset)&&!!profiles[raw.preset]
  const old=Number.isInteger(options.quality)?legacy[options.quality]:undefined
  const preset=valid?raw.preset:old??(mobile?1:4)
  const effects={...profiles[preset].effects}
  for(const key in effects){
    if(valid&&typeof raw.effects?.[key]==='boolean')effects[key]=raw.effects[key]
  }
  const resolution=valid&&typeof raw.resolution==='string'&&Object.hasOwn(resolutions,raw.resolution)&&(!mobile||raw.resolution!=='p2160')?raw.resolution:'auto'
  const config={preset,resolution,effects,dynamic:valid&&typeof raw.dynamic==='boolean'?raw.dynamic:resolution==='auto',monitor:valid&&raw.monitor===true,
    models:level(raw?.models),vegetation:level(raw?.vegetation)}
  for(const [key,[lo,hi]] of Object.entries(toneRanges)){
    const value=raw?.[key]
    config[key]=Number.isFinite(value)?Math.min(hi,Math.max(lo,Math.round(value))):100
  }
  return config
}

// 'p' modes target the short edge so the same setting works after rotation.
// The preview and the WebGL buffer must use exactly the same limits.
export function renderSize(config,width,height,dpr,mobile,limit,scale=1,mac=false){
  const {resolution,preset}=config,profile=profiles[preset]
  const area=width*height
  // Retina CSS dimensions are much smaller than the physical buffer.
  // Only the automatic Fine mode opts in. Fixed targets remain literal.
  const retina=mac&&!mobile&&macFine(config)
  const target=resolution==='auto'
    ?Math.min(retina?1.38:profile.density,Math.max(dpr,profile.floor),Math.sqrt((retina?2500000:profile.pixels)/area))
    :resolution.startsWith('p')?Number(resolution.slice(1))/Math.min(width,height):dpr*ratios[resolution]
  const ceiling=Math.min(Math.sqrt((mobile?4608000:8294400)/area),limit/Math.max(width,height))
  const ratio=Math.min(target,ceiling)*(config.dynamic?scale:1)
  const size=value=>Math.max(1,Math.floor(value*ratio+1e-7))
  return {width:size(width),height:size(height),limited:target>ceiling+1e-6}
}
