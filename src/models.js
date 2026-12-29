import {additions} from './lineup.js'
export const steering=[
 {name:'灵敏',time:.09,return:.059,turn:1.19,damping:.49},
 {name:'均衡',time:.127,return:.071,turn:1.09,damping:.61},
 {name:'沉稳',time:.175,return:.09,turn:1,damping:.70}
]
// Each model is a tuning preset. Drive forces and slip thresholds are gameplay estimates.
export const models=[
 {name:'岭速 GT',detail:'轻量双门 · 后驱',paint:0xd91d0d,mass:1320,base:2.61,front:.456,power:132,accel:6.4,grip:1.06,brake:9.75,steer:1,top:64,size:[4.587,1.96,1.434],scale:[1,1,1]},
 {name:'小米 SU7',detail:'标准版 · 纯电后驱',paint:0x5ccce6,mass:1980,base:3,front:.505,power:103,accel:5.98,grip:1.065,brake:10,steer:1.04,top:58,ev:true,size:[4.997,1.963,1.455],scale:[1.0015,1.0582,1.101]},
 {name:'凯迪拉克 CT5',detail:'28T · 后驱',paint:0x245298,mass:1658,base:2.947,front:.48,power:89,accel:4.73,grip:1.035,brake:9.65,steer:1.055,top:65,size:[4.930,1.883,1.453],scale:[.9607,1.0115,1.0847]},
 {name:'比亚迪 海豹',detail:'长续航 · 纯电后驱',paint:0xcddadb,mass:2015,base:2.92,front:.50,power:103,accel:5.32,grip:1.05,brake:9.8,steer:1.09,top:50,ev:true,size:[4.800,1.875,1.460],scale:[.9566,1.0235,1.0582]},
 {name:'比亚迪 汉 EV',detail:'605 · 纯电前驱',paint:0x842332,mass:2000,base:2.92,front:.445,power:75,accel:4.18,grip:.989,brake:9.2,steer:.98,top:51,ev:true,fwd:true,size:[4.995,1.910,1.495],scale:[.9745,1.043,1.0978]},
 {name:'纳智捷 5 Sedan',detail:'1.8T · 前驱 · 5AT',paint:0xb3aa9d,mass:1410,base:2.72,front:.407,power:68,accel:3.85,grip:.973,brake:8.98,steer:1.025,top:53,fwd:true,ratios:[0,485,303,212,154,120],size:[4.650,1.805,1.490],scale:[.921,1.0344,1.0215]},
 {name:'顺丰厢式货车',detail:'城市配送 · 后驱',fleet:'van',paint:0x272a30,mass:4250,base:3.36,front:.52,power:52,accel:3.05,grip:.951,brake:7.8,steer:1,top:34,size:[5.98,2.14,3.14]},
 {name:'半挂牵引车',detail:'秦岭物流 · 铰接式',fleet:'rig',paint:0xbb3926,mass:16400,base:3.6,front:.49,power:42,accel:2.14,grip:.878,brake:6.58,steer:.97,top:27,size:[5.98,2.49,3.66],trailer:{pin:1.58,base:5.57,tail:7.08}},
 {name:'城市公交',detail:'商州 1 路 · 低地板',fleet:'bus',paint:0x008f83,mass:8350,base:4.35,front:.49,power:45,accel:2.45,grip:.913,brake:7.36,steer:.96,top:23,size:[8.1,2.39,3.1]},
 {name:'长途客车',detail:'商洛客运 · 高地板',fleet:'coach',paint:0xcb9956,mass:11300,base:4.98,front:.51,power:51,accel:2.58,grip:.921,brake:7.48,steer:.98,top:31,size:[9.68,2.45,3.46]},
 ...additions
]
export const seasons=['春日','盛夏','金秋','冬雪']
