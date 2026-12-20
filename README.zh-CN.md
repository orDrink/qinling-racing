# 秦岭竞速 · 商洛四季计时赛

在 [GitHub Releases](https://github.com/orDrink/qinling-racing/releases/latest) 下载 Windows x64 压缩包或 Android 10 及以上的 APK。Windows 请先完整解压，再双击 `Qinling.exe`，需要 Edge WebView2 运行时。安卓横屏操作。两端都能离线计时或开好友房。浏览器单机版请下载 `index.html`，使用支持 WebGL 2 且已开启硬件加速的 Edge 或 Chrome 打开。

## Mac 与浏览器单机版

在发布页下载 [Qinling-HTML.zip](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-HTML.zip)，解压后用新版 Chrome 或 Safari 打开 `index.html`，需要 WebGL 2。游戏与赛道都在文件里，无需启动服务器。浏览器版可检查更新并打开发布页，新版需自行下载。Windows 版由 C# WinForms 和 Edge WebView2 加载同一份 Three.js 游戏，好友房间和安装更新由原生程序提供。

主菜单中左右拖动车身可旋转查看，双击背景复位。查看[五款车的三视图](lineup.jpg)。SU7 尾翼会随速度升降，高速制动时增加倾角。尾翼仅影响外观。

## 好友房间与更新

1. 两到四人使用同一版本，先选好车。房主选好赛段、方向和季节，点「好友房间」输入昵称，再点「创建房间」。
2. 核对好友能访问的 IPv4 地址，点「复制邀请」，把包含房间密钥的整行邀请私发给朋友。好友在「好友房间」粘贴后点「加入房间」和「准备」，房主点「全员发车」。
3. 同一局域网最方便。房主使用 TCP 38107，跨网需要朋友能直连的地址。没有公共大厅、转发服务器或自动内网穿透。请保持游戏在前台，联机暂停时计时继续。车辆互不碰撞，房主离开会解散房间。

启动时默认检查 `orDrink/qinling-racing` 的最新正式版。在「更新」里可以关闭自动检查或手动检查。确认后才下载，Windows 校验后重启，安卓需要在系统安装界面确认。构建和签名说明见 [PUBLISH.md](PUBLISH.md)。

## 驾驶

| 按键 | 操作 |
| --- | --- |
| Enter、↑ 或 W | 菜单发车，倒计时结束后开始计时 |
| ↑ 或 W | 加速 |
| ↓ 或 S | 刹车，停车后继续按住倒车 |
| ← → 或 A D | 转向，松开回正 |
| 空格 | 手刹。带方向短按可甩尾，松开后反打修正 |
| R | 回到当前位置的路中央，加时 3 秒 |
| C | 标准 / 近距离第三人称视角 |
| L | 开关建议走线与加减速提示 |
| M | 开关声音 |
| Esc | 暂停 / 继续，暂停后可重新发车 |
 
主菜单的「切换赛段」可以换路。下方三个按钮可换车、换季和调转方向。齿轮菜单及暂停菜单内的「游戏设置」可选灵敏、均衡、沉稳，满舵输入时间约 90、127、175 毫秒。高速时游戏会限制转角，入弯前先减速。想练漂移，可以在北坡转向时短按空格，松开后反打修正。

蓝色提示加速，绿色提示保持，红色提示减速。前方箭头预告制动位置，屏幕下方显示建议时速。算法在路面宽度内平滑走线，根据曲率、坡度、抓地力、制动力与加速能力计算参考速度，不会自动操控车辆，也不保证理论最短用时。

游戏按四等分记录分段用时。第二版按赛段、方向、车型独立保存个人最佳。第一版记录保留在原浏览器存储键下，不计入加长赛段。季节只改变景观、光色和积雪表现，路面均按干燥柏油计算。浏览器隐私模式、清除数据、更换路径或浏览器都可能导致记录不可见。画面卡顿时可切换到流畅模式。

## 赛道和比例

| 赛段 | 方向 | 游戏计时长度 |
| --- | --- | --- |
| 黄沙岭全程 | 黄沙桥 ↔ 二龙山水库湖边 | 11.020 km |
| 黄沙岭北坡 | 垭口 ↔ 二龙山水库湖边 | 5.452 km |
| 老秦岭国道 | 小商塬 ↔ 秦岭头 | 17.590 km |
| 商州北环路 | 丹江西岸 ↔ 东段匝道 | 6.940 km |
| 仙娥湖 · 沿湖路 | 水库坝底 ↔ 黄沙岭底 | 7.340 km |

**[仙娥湖赛段图](仙娥湖赛段.png)** 的青色线对应公开路网有记录的路段，黄色线对应影像及地形估绘部分，灰色线标出原黄沙岭赛段。两条赛段在黄沙岭底的旧 S307 路口相接，比赛分别计时。

仙娥湖从二龙山水库坝下折返上坡，经过东岸村落、库湾和近岭底的跨水路段。前约 1.09 km 参考 [坝下接线](https://www.openstreetmap.org/way/1093992649)和[上坝路](https://www.openstreetmap.org/way/470409754)，末段约 0.60 km 参考 [159520403](https://www.openstreetmap.org/way/159520403)、[159520416](https://www.openstreetmap.org/way/159520416) 和 [159520498](https://www.openstreetmap.org/way/159520498)。中间约 5.65 km 缺少连续的公开道路中心线，按 Esri World Imagery 可见路迹和地形估绘，林下弯道、村间岔路有推断。未确认正式路名、乡道编号或当前通行状况。2018 年曾有[水源地限行报道](https://www.sohu.com/a/244714109_119659)，涉及大坝下与岭底村。请勿按游戏路线实地驾驶。

水岸与岛屿参考 [OSM 二龙山水库轮廓](https://www.openstreetmap.org/relation/2135422)，大坝外形参考[水库资料](https://bkso.baidu.com/item/二龙山水库/13874829)，水面高度与坝下河道为场景估算。沿湖路按约 5.4 米宽的干燥硬化路面制作，不画中央分道线。弯道辅助线随路宽收窄，直道建议速度最高约 83 km/h，不限制玩家车速。

黄沙岭从[北新街黄沙桥路口](https://h5.newaircloud.com/detailArticle/21215612_20371_shangluorb.html)出发，沿 G242 接旧 S307，绕开黄沙岭隧道。翻岭后接[岭底大桥与二龙山水库](https://eslrb.slrbs.com/slrb/20200111/html/content_20200111003006.htm)一带的沿湖公路。主段取自 OpenStreetMap 的 [159520341](https://www.openstreetmap.org/way/159520341)、[159520348](https://www.openstreetmap.org/way/159520348) 和 [1093721180](https://www.openstreetmap.org/way/1093721180)。南北接线来自 1093721179 和 159520368。计时起终点外各留 24 米缓冲。路线按 2 米采样，紧弯局部圆滑、加宽。

老秦岭选用[原 312 国道、现 S101](https://www.sxdaily.com.cn/2021-08/01/content_9161810.html)商州侧。北环路依据[商洛日报的桥隧与绿化介绍](https://eslrb.slrbs.com/slrb/20160119/mhtml/page_08_content_20160119009001.htm)重建双向四车道、丹江桥、西施坡隧道、路灯与银杏行道树。北环计时使用单侧双车道，反向用相同路线镜像布置对向车道。城市建筑、桥隧断面与具体绿化位置采用程序生成。

山林参考[商洛市生物多样性保护专项规划](https://www.shangluo.gov.cn/_mediafile/lyj/ueditor/file/20210111/1610335511746485.pdf)和[商州区本地植被资料](https://www.shangluo.gov.cn/_mediafile/zrzyj/ueditor/20220527/1653618278552806.pdf)。海拔、空间斑块和河谷环境决定松柏、栎类及杨树分布。春日有花树与嫩叶，盛夏林冠浓绿，金秋保留常绿林与彩叶林，冬季有落叶枝干、松冠覆雪和积雪坡地。

车型为原创简化模型与驾驶预设，轴距和车身尺寸参考[小米 SU7](https://s1.xiaomiev.com/activity-outer-assets/0328/env/SU7%E5%8F%82%E6%95%B0%E9%85%8D%E7%BD%AE%E8%A1%A8328.pdf)、[凯迪拉克 CT5](https://www.cadillac.com.cn/resources/pdf/ct5.pdf)、[海豹](https://www.dongchedi.com/auto/params-carIds-73439)及[汉 EV](https://detail.zol.com.cn/1966/1965149/param.shtml)的公开资料。各车按轴距、座舱曲线和前后悬分别生成外形，灯组及轮圈参考 [SU7 外饰设计](https://m.xchuxing.com/article/112188)、[海豹车灯细节](https://www.autohome.com.cn/news/202203/1242048.html)和[汉 EV 外观](https://prod2.byd.com/cn/dynasty-home/models/han/2025han-ev)。质量、轴荷、轮胎与动力响应均为游戏参数，未做实车标定。

地形来自 [Copernicus GLO-30](https://registry.opendata.aws/copernicus-dem/)，它是约 30 米分辨率的地表高程数据，包含树冠和建筑带来的误差。沿线路面高度经过滤波和坡度限制，黄沙岭垭口约 994 米，老秦岭最高约 1501 米。地方志中的山峰高度与公路通行高度含义不同。可驾驶路面宽度（仙娥湖 5.4 米，其余 7.2 米）、路肩、路拱、挡墙、标志、建筑和植被均为游戏估算。地形与路线保留真实量级，未做现场测绘。游戏为封闭计时赛模拟，不适合用于导航或现实驾驶。

[Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer) 用于目视核对北坡折返、谷地、林地和聚落分布，影像未打包。旧路和秋色参考商洛日报[《黄沙岭的最后一抹秋》](https://eslrb.slrbs.com/slrb/20191203/html/content_20191203015001.htm)和[《242 国道黄沙岭隧道贯通》](https://eslrb.slrbs.com/slrb/20181221/html/content_20181221001008.htm)。

## 开发

已有 `src/data/` 预生成数据。安装 Node.js 后在项目根目录运行以下命令即可开发。

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd test
npm.cmd run test:browser
```

- `src/models.js` 配置车辆和转向预设，`src/guide.js` 计算走线及速度并绘制路面箭头。
- `src/main.js` 管理倒计时、比赛、暂停、结算和记录。赛段配置见 `src/track.js`。
- `src/physics.js` 使用 120 Hz 固定步长，简化单轨动力学模型计算侧偏、轴荷转移、手刹、坡度阻力和护栏碰撞。以键盘可控性为目标，带随速转向限制和侧滑辅助。
- `src/world.js` 生成山地、分级植被、路面、标线、护栏、标志与村屋。`src/car.js` 构造原创车模。`src/view.js` 控制镜头和轮胎痕迹。声音由 Web Audio 实时合成。
- `tools/drive.mjs` 用程序化转向和油门跑完五个赛段的正反向，并测试漂移与倒车。`tools/play.mjs` 使用本机 Edge 无头运行，测试键盘、设置、暂停和成绩持久化。加速完赛使用独立测试版本，正式游戏不提供自动驾驶。
- 仙娥湖需另存 [reservoir.osm](https://api.openstreetmap.org/api/0.6/map?bbox=109.891,33.889,109.952,33.946) 到 reference 目录并安装 Matplotlib。估绘点位在 `tools/xiane.csv`，水岸处理见 `tools/reservoir.py`。运行 `python tools/bake.py xiane` 生成路线和地形，`python tools/shore_map.py` 生成赛段图。
- 重新生成地形时，将 [OSM 区域数据](https://api.openstreetmap.org/api/0.6/map?bbox=109.918,33.88,110.025,33.97) 和 [高程栅格](https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N33_00_E109_00_DEM/Copernicus_DSM_COG_10_N33_00_E109_00_DEM.tif) 放在 `reference/area.osm` 和 `reference/N33E109.tif`。还需在 reference 目录中放入 [city.osm](https://api.openstreetmap.org/api/0.6/map?bbox=109.881,33.852,110.018,33.898)、[ridge.osm](https://api.openstreetmap.org/api/0.6/map?bbox=109.593,34.006,109.727,34.091) 和 [N34E109.tif](https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N34_00_E109_00_DEM/Copernicus_DSM_COG_10_N34_00_E109_00_DEM.tif)。安装 Python、NumPy、SciPy、Pillow 后分别执行 `python tools/bake.py lake`、`python tools/bake.py qin`、`python tools/bake.py ring`。选线见 `tools/courses.py`。标题路径由 `tools/title.py` 使用 fontTools 和 Ma Shan Zheng 字体生成。
- `index.html` 为打包产物，修改源文件后运行 `node build.mjs` 重新生成。

## 署名

道路数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，依据 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。源坐标在 `src/data/{lake,qin,ring,xiane}/centerline.json`，处理过程在 `tools/bake.py`。道路衍生数据库按相同许可提供。

Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

Three.js 采用 MIT 许可，Barlow Condensed 与 Ma Shan Zheng 采用 SIL OFL 1.1。许可文本已嵌入单文件游戏。
