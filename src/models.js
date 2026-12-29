import {additions} from './lineup.js'
export const steering=[
 {name:'灵敏',time:.09,return:.059,turn:1.19,damping:.49},
 {name:'均衡',time:.127,return:.071,turn:1.09,damping:.61},
 {name:'沉稳',time:.175,return:.09,turn:1,damping:.70}
]
// Each model is a tuning preset. Drive forces and slip thresholds are gameplay estimates.
// Approximate daylight sRGB paints. The first swatch is the showroom
// default. Commercial entries represent liveries, GT is a fictional car.
const finishes=[
 {竞速红:0xc42a23,冰白:0xe1e1dc,石墨黑:0x23282d,赛道橙:0xe57b31,海军蓝:0x27436a},
 {流星蓝:0x344764,海湾蓝:0x53b8c5,雅灰:0x969c9d,熔岩橙:0xd54f27,橄榄绿:0x777a65,霞光紫:0x9289a7,寒武岩灰:0x45494c,珍珠白:0xe6e6e2,钻石黑:0x16181c},
 {多瑙蓝:0x214579,极光青:0x2a504d,玛雅黑:0x16191e,曼哈顿灰:0x545860,阿拉斯加白:0xe5e5df,暗夜紫:0x383245},
 {北冰蓝:0xb6cbce,海透镜蓝:0x4b7089,玄空黑:0x191d24,极光白:0xe5e6e4,亚特兰蒂斯灰:0x59636b,迷迭灰:0x898987},
 {赤帝红:0x9e1c2b,雪域白:0xe5e4e0,玄空黑:0x171c21,时光灰:0x64686f},
 {星砂银:0xb3b6b7,宝石黑:0x191b1e,法瓷白:0xe1e1dc,星光檀:0x645951,珊瑚红:0x8f3338},
 {顺丰黑:0x22252a},
 {重卡红:0xb92b22,工程白:0xdbdedd},
 {商州公交蓝:0x2784bf},
 {商州快巴浅蓝:0x8dc5df},
 {山水绿:0x63746b,曜石黑:0x191c1f,星月银:0xb8baba,晨光蓝:0x8da6b2,旭日金:0xb5a48b},
 {心想事橙:0xe45622,黑凤梨:0x1a1b1d,率真白:0xe1e1db,轻松米:0xc7b998},
 {泡泡绿:0xa8d6c4,膨膨蓝:0xacc8de,甜甜咖:0xd1bdad},
 {珍珠白:0xe5e6e6,纯黑:0x141618,深海蓝:0x173866,星空灰:0x4e535a,烈焰红:0xa51b2b},
 {外星银:0xb4b8bb,珍珠白:0xe7e6e1,黑武士:0x181a1d,小灰鲨:0x747c83,云朵黄:0xe6d7a1},
 {星际黑:0x1c2024,朱鹭白:0xe4e4df,天云灰:0x6f747b,探索蓝:0x29435d},
 {量子银灰:0x73767c,魅夜黑:0x191b1f,高山莹白:0xe8e7e2},
 {南极星蓝:0x253b54,极夜黑:0x16191d,云白:0xe6e5e1,曙光金:0xb8a88f,星辰绿:0x354c47,星澜灰:0x676e76},
 {牧野青:0x394d47,海岛蓝:0x6892aa,鎏金黑:0x181b20,暖云白:0xe6e3dc,珊瑚红:0x9d3740,星际蓝:0x293959}
]
export const models=[
 {name:'岭速 GT',detail:'轻量双门 · 后驱',mass:1320,base:2.61,front:.456,power:132,accel:6.4,grip:1.06,brake:9.75,steer:1,top:64,size:[4.587,1.96,1.434],scale:[1,1,1]},
 {name:'小米 SU7',detail:'标准版 · 纯电后驱',mass:1980,base:3,front:.505,power:103,accel:5.98,grip:1.065,brake:10,steer:1.04,top:58,ev:true,size:[4.997,1.963,1.455],scale:[1.0015,1.0582,1.101]},
 {name:'凯迪拉克 CT5',detail:'28T · 后驱',mass:1658,base:2.947,front:.48,power:89,accel:4.73,grip:1.035,brake:9.65,steer:1.055,top:65,size:[4.930,1.883,1.453],scale:[.9607,1.0115,1.0847]},
 {name:'比亚迪 海豹',detail:'长续航 · 纯电后驱',mass:2015,base:2.92,front:.50,power:103,accel:5.32,grip:1.05,brake:9.8,steer:1.09,top:50,ev:true,size:[4.800,1.875,1.460],scale:[.9566,1.0235,1.0582]},
 {name:'比亚迪 汉 EV',detail:'605 · 纯电前驱',mass:2000,base:2.92,front:.445,power:75,accel:4.18,grip:.989,brake:9.2,steer:.98,top:51,ev:true,fwd:true,size:[4.995,1.910,1.495],scale:[.9745,1.043,1.0978]},
 {name:'纳智捷 5 Sedan',detail:'1.8T · 前驱 · 5AT',mass:1410,base:2.72,front:.407,power:68,accel:3.85,grip:.973,brake:8.98,steer:1.025,top:53,fwd:true,ratios:[0,485,303,212,154,120],size:[4.650,1.805,1.490],scale:[.921,1.0344,1.0215]},
 {name:'顺丰厢式货车',detail:'城市配送 · 后驱',fleet:'van',mass:4250,base:3.36,front:.52,power:52,accel:3.05,grip:.951,brake:7.8,steer:1,top:34,size:[5.98,2.14,3.14]},
 {name:'半挂牵引车',detail:'秦岭物流 · 铰接式',fleet:'rig',mass:16400,base:3.6,front:.49,power:42,accel:2.14,grip:.878,brake:6.58,steer:.97,top:27,size:[5.98,2.49,3.66],trailer:{pin:1.58,base:5.57,tail:7.08}},
 {name:'城市公交',detail:'商州 1 路 · 低地板',fleet:'bus',mass:8350,base:4.35,front:.49,power:45,accel:2.45,grip:.913,brake:7.36,steer:.96,top:23,size:[8.1,2.39,3.1]},
 {name:'长途客车',detail:'商洛客运 · 高地板',fleet:'coach',mass:11300,base:4.98,front:.51,power:51,accel:2.58,grip:.921,brake:7.48,steer:.98,top:31,size:[9.68,2.45,3.46]},
 ...additions
].map((spec,i)=>{
  const swatches=Object.entries(finishes[i])
  return {...spec,swatches,paint:swatches[0][1]}
})
export const seasons=['春日','盛夏','金秋','冬雪']
