# 秦岭竞速 · 商洛四季计时赛

[Windows x64](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-Windows-x64.zip) · [安卓 APK](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-Android.apk) · [Mac 和浏览器 HTML 包](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-HTML.zip) · [English](README.md)

![天竺山公路的河谷、岩坡和区间计时](screenshots/sector-road.jpg)

## v1.4.1 · 手机和电脑均可自定义画质

在主菜单或暂停时打开「游戏设置 → 画质与特效」。省电、流畅、均衡、高画质、精细、超清六档分别调整道路视距、植被细节、阴影精度和自动渲染预算。更换预设会重置八项特效，保留分辨率选择。

- 可跟随画质，按原生分辨率的 50%、75%、100%、125% 渲染，或指定短边为 540、720、900、1080、1440 像素。电脑端另有 2160p。面板显示设备限制生效后的像素尺寸。仪表和触控按钮大小保持不变。
- 手动选择分辨率时默认固定。重新开启「动态分辨率」后，帧率持续下降时宽高最低可降至目标的 80%，流畅后逐步恢复。开启帧率显示即可在比赛中查看当前帧率和渲染尺寸。
- 动态阴影、水面倒影、增强灯光、雨雪粒子、轮胎烟雾、车轮水雾、刹车胎印和镜头晃动可分别开关。关闭雨雪粒子后天气仍影响抓地力。「恢复推荐」会载入设备默认设置，点击「应用设置」后保存。

[手机画质面板](screenshots/graphics-mobile-141.jpg) · [电脑画质面板](screenshots/graphics-141.jpg)

## v1.4.0 · 先选赛道，再设置比赛，最后选车

| 01 · 商洛赛道地图 | 02 · 比赛设置 |
| --- | --- |
| ![商洛地形和路网](screenshots/atlas-140.jpg) | ![蟒岭赛段设置](screenshots/setup-140.jpg) |
| **03 · 选车与车漆预览** | **上路 · 公交驾驶位** |
| ![旋转查看车辆](screenshots/garage-140.jpg) | ![公交车驾驶位](screenshots/cockpit-140.jpg) |

主菜单点「选择赛道」。地图根据缩放和屏幕大小显示部分地名，商州附近的相邻路线可以点开分组查看。赛道目录可查找全部 21 条线路。大地图使用更密的高程采样和沿山势铺设的主干路，峡谷、林场、关隘、吊桥与水库均为示意模型。

选好地图，在「比赛设置」中选天气、时段、季节、分段和方向。进入选车页后可拖动车辆旋转查看，调整车漆并发车。返回上一步可修改设置，退出整个选图流程会放弃本次修改。选车页也可以进入好友房间。

按 C 或点相机按钮切换五种视角。驾驶位采用简化内饰，方向盘和仪表随行驶状态变化。货车、公交和客车的跟车镜头抬高，进隧道时自动降低。手机速度数字、挡位和单位随表盘同步缩放。

**从 v1.3.1 升级**时，Windows 和安卓可在「更新」中选择约 3.2 MB 的增量包。更早版本和独立 HTML 版使用完整包。

## v1.3.1 · 港湾式公交站与河谷绿道

| 黄沙桥北 · 公交进站 | 蟒岭 · 会峪河绿道 |
| --- | --- |
| ![城市公交驶入港湾](screenshots/bus-bay.jpg) | ![公路桥下的自行车道](screenshots/huiyu-crossing.jpg) |
| **黑龙口 · 沿街民居** | **黄沙桥 · 夜间行车** |
| ![村镇街景](screenshots/street-detail.jpg) | ![路灯下的车漆和车窗](screenshots/night-drive.jpg) |

选城市公交，从黄沙桥正向上黄沙岭。约 1.56 公里处按路边预告牌减速，从右侧虚线进入港湾，沿站台停稳，再顺着出口并回主路。6 处港湾覆盖 8 种线路与行驶方向组合。站位及公交信息为游戏场景设计。

蟒岭自行车道沿会峪河两岸调整，按整幅路面检查地形和桥下净高。约 12.35 公里处根据河道交叉位置补建过水通道。自行车道、吊桥和这处通道均为近似建模。修正公路延伸段边缘的高墙，改进民居、商铺、街边绿化、车身曲面、后视镜和夜间反射。

**从 v1.3.0 或更早版本升级需要完整更新一次。** 后续 Windows 和安卓版本如果提供匹配的增量包，可以在「更新」中比较体积，选择「增量更新」或「完整更新」。增量更新校验通过后重新载入游戏，无需重装。原生程序变动、安卓地图资源包变化等情况需要完整更新。浏览器版仍需替换独立 HTML 文件。

## v1.3.0 · 过了终点，公路继续向前

| 黄沙桥 · 顺丰厢式货车 | 北宽坪 · 终点后的河谷公路 |
| --- | --- |
| ![黄沙桥起点](screenshots/huangsha-start.jpg) | ![北宽坪终点](screenshots/beikuanping-finish.jpg) |

19 条底层道路的 36 个端点按 OpenStreetMap 路网和当地高程向外续建约 800 米。松朵峰和显神寨保留山顶回车场。延伸段只作为景观，原有计时范围不变。起终点改用路侧旗标和地面标线，自然景区改用石质标识和木构游客驿亭，漫川古镇保留传统门楼。

**立体选图** 支持按住右键拖动，也可以点「旋转」后拖动。左右转动地形，上下调节俯角，点指北针复位。区域地图按高程起伏，放置了吊桥、水坝、电视塔等 9 处立体地标。组合赛道改名为「黄沙岭—松朵峰」。

![旋转中的商洛立体路网](screenshots/atlas-orbit.jpg)

**蟒岭 X211** 沿会峪河经过三道河、何家塬、小宽坪等村落至北宽坪。沿线参考[商洛之窗的村落报道](https://www.slrbs.com/news/shms/2026-10-31/1974481.html)和[景区绿道、吊桥与营地介绍](https://www.rongyaosx.com/jiankangshengtai/76019.htm)。骑行道轨迹和吊桥坐标缺少实测资料，按河岸地形推定。加油站及服务区参考附近的地图点位，公交站、建筑和出入口布局为场景化设计，均在计时路面之外。

| 会峪河 · 吊桥与骑行绿道 | 木王山 · 自然公园入口 |
| --- | --- |
| ![会峪河吊桥](screenshots/huiyu-bridge.jpg) | ![木王山驿亭](screenshots/muwang-park.jpg) |

**新增四款商用车**，包括顺丰厢式货车、半挂牵引车、城市公交和长途客车。半挂车在实际驾驶时按牵引销运动计算挂车转角，幽灵回放和联机对手按道路走向估算转角。车辆调校、涂装和班线为游戏化设计。

**电脑画质** 新增「精细」和「超清」，提升阴影分辨率、远景距离、植被密度与水面反射，雨天增加车轮水雾。调整阴影跟随、标线深度和远山网格边界，减轻行驶中的闪烁。

## v1.2.1 · 黄沙岭弯道优化

黄沙岭约 1.8 公里处高架桥下的缓弯现在会更早开始转向，弯中方向变化更均匀。其他山路根据原始路线的平滑程度分别调整，北环路保留原中心线。路面、标线、护栏和挡墙共用同一组截面，急弯处最密每 0.5 米一个截面，直道保持 2 米间距。

商洛地图和路线预览会在弯道加密，保留完整的起终点。赛段编号、计时里程和黄沙岭岔路位置不变。运行 `npm run test:alignment` 可对比上一版的转向变化，并检查弯道路面、车辆定位和路线预览。

## v1.2.0 · 商洛三维赛道地图

![商洛赛道地图](screenshots/shangluo-atlas.jpg)

点「选择赛道」后，拖动查看商洛山地和路网，用滚轮或双指缩放。点高亮路线或名称进入详情，设置比赛并选车发车。点「赛道地图」可以回到上一次浏览的位置。小屏上，点「商州赛道」展开相邻路线，也可以从「赛道目录」查找全部赛道。

三维总览使用公开高程数据，垂直方向放大 4.6 倍，路网按比例尺简化。比赛中的高程、坡度和计时位置保持不变。起点旗标设在起跑位前方，终点旗标与计时线对齐。木王山、天竺山、漫川古镇和新开岭的入口及显神寨广场采用游戏化设计。

![天竺山反向分段发车](screenshots/start-grid.jpg)

## v1.0.9 · 梯田与隧道过渡

沿南秦湖全程正向行驶到约 17 公里处，护栏右侧的田埂会顺着坡势弯曲，在田块边缘逐渐收低。近处的土坎有草色过渡，窄地块的尖角也更缓和。

| 南秦湖沿线梯田 | 雪天驶入南秦湖第一座隧道 |
| --- | --- |
| ![南秦湖沿线的梯田和山路](screenshots/terrace-bends.jpg) | ![洞外积雪和洞内干燥路面](screenshots/portal-snow.jpg) |

南秦湖两座隧道与北环路西施坡隧道的山坡重新贴合原地形，移除了从旧地面穿入洞壁的植被。雨雪按洞口位置遮挡，进洞时仍能看到洞外积雪和湿路。南秦湖的车漆和玻璃也会映出两排顶灯。赛道里程、车辆物理、计时和原有幽灵记录保持不变。

## v1.0.8 · 山路地形与区间计时

选择全程或短赛段后，海拔图从左到右对应实际行驶方向。切换正反向，图上的起终点、累计爬升、下降和赛道线形会一起更新。短赛段和反向路线还会显示最陡连续 50 米的平均坡度。所有高度均来自游戏使用的平滑路线。

![南秦湖第一段的海拔剖面](screenshots/stage-profile.jpg)

赛道进度条上有三个计时点。单机有完整幽灵车记录时，计时器下方会估算你与个人最佳在同一位置的时间差。完赛后可比较四个区间各自快了多少或慢了多少。触屏上点相机图标切换远近，暂停后可复位并继续，加时 3 秒。

![黄沙桥发车与个人最佳时间差](screenshots/personal-gap.jpg)

弯道和坡度变化处按路面插值误差加密网格。树根、路肩和岩坡按整地后的地形面定位，山体增加岩层明暗，黄沙桥街面增加招牌与遮阳棚。赛道线位、计时点、车辆物理和原有个人最佳的存档键保持不变。店铺与边坡细节为场景估绘。

在 Windows 无头 Edge 的流畅模式下，按 `npm run test:mobile` 的 18 个固定视点比较 v1.0.7 与 v1.0.8，平均每帧绘制调用从 114 次降至 86 次，三角形从 246,293 个降至 186,427 个。实际帧率取决于设备和画面设置。

## v1.0.7 · 河谷梯田与穿山隧道

![天竺山公路沿河梯田](screenshots/tianzhu.jpg)

沿天竺山公路跑到约 12 公里处，可以看见河对岸的梯田。每一级都有较平的种植面和更陡的土坎，田埂顺着山坡弯曲。南秦湖、文公岭和天竺山的 27 处沿河院落也重新选了位置，给岸坡和入户路留出空间。

| 南秦湖 · 库岸山脊 | 北环路 · 西施坡隧道 |
| --- | --- |
| ![南秦湖公路穿过山脊](screenshots/nanqin-spur.jpg) | ![西施坡双洞入口](screenshots/tunnel.jpg) |
| **南秦湖 · 入洞** | **南秦湖 · 出洞前** |
| ![洞门与两侧边坡](screenshots/nanqin-portal.jpg) | ![洞内照明与出口](screenshots/nanqin-bore.jpg) |

南秦湖两座短隧道和北环路双洞上方的山坡向两侧延伸，接入原有地形。接近洞口时，车灯与洞内照明逐渐过渡，减少进出隧道瞬间编译着色器造成的卡顿。

## 21 条基础路线，34 个短赛段，110 个计时方向

在主界面点「选择赛道」。地图支持旋转和缩放，也可以按入门、进阶、挑战筛选。13 条长路线提供 2 到 3 段短赛，每段都有独立起终点、计时和幽灵车。

![在南秦湖选择分段、季节和天气](screenshots/highlands.jpg)

选好比赛条件和方向，点「选择车辆」，最后选择「开始比赛」或「好友房间」。同一地图的短赛和全程共用环境设置。昼夜循环已放慢至 12 分钟，主菜单空闲时每 16 秒切换沿途取景。

![南秦湖沿岸实机驾驶](screenshots/lakeside.jpg)

从罗敷南口沿 G242 进大敷峪，河道一路延伸到文公岭段。贴水弯的路肩、碎石滩和岩坡重新衔接，公路纵坡与河面分开计算。上下段在同一高度交接，分别计时。

![罗敷峪 4.1 至 5 公里弯道地形示意与全段高程图](screenshots/luofu-valley.jpg)

南秦水库重新处理库湾与岸坡，缩小倒影绘制范围。天竺山等路段新增分层梯田，河岸点缀碎石。漫川古镇的马头墙、木构立面和石基连在一起。车身、碰撞范围和道路宽度也做了调整，旧成绩和幽灵车单独保留。Windows 和安卓端增加更新连接状态、自动重试与下载进度条。

![南秦湖赛道沿河村居](screenshots/nanqin-village.jpg)

村镇入口新增地名牌。经过黑龙口、法官镇和漫川关时，可以看到沿街门面、檐棚、货摊和步道。新增六处路边停车区，属于计时路线外的场景，店铺和车位均为估绘。

![漫川临河民居](screenshots/river-homes.jpg)

从黄沙桥出发，跟着黄线越过岭顶，就能一路下到水库边。想登戴云山，出发前选「黄沙岭＋戴云山」，在岭顶石碑前的白色虚线处左转，驶入没有标线的水泥路，一口气跑到松朵峰电视塔。

春天可以沿溪穿过木王山，入秋去黄花岭跑发卡弯。喜欢长距离就试试天竺山，23.222 公里的河谷公路沿途能看到田垄、村屋和桥梁。

| 木王山 · 景区入口 | 漫川关 · 金钱河两岸 |
| --- | --- |
| ![木王山景区入口](screenshots/muwang.jpg) | ![漫川关河湾与村落](screenshots/manchuan.jpg) |
| **天竺山 · 河谷田垄** | **南秦湖 · 沿库岸翻殿岭** |
| ![黄漫路沿岸梯田](screenshots/terraces.jpg) | ![南秦水库大坝](screenshots/nanqin.jpg) |
| **熊耳山 · 显神寨广场** | **黄沙岭 · 戴云山岔口** |
| ![广场与岩坡](screenshots/xionger.jpg) | ![向左登峰，主路向右下山](screenshots/fork.jpg) |

| 箭杆岭 · 溪桥村巷 | 漫川古镇 · 入口门楼 |
| --- | --- |
| ![折返弯下的村落](screenshots/village.jpg) | ![漫川古镇入口](screenshots/old-town.jpg) |

俯瞰画面由游戏引擎的自由镜头拍摄。另可查看[正常驾驶画面](screenshots/driving.jpg)、[地图选择界面](screenshots/highlands.jpg)及[沿途对照点与取段依据](ROUTES.zh-CN.md)。

安卓端按赛道单独读取本地地形和树木，流畅模式减少视野外地形和远处树木的绘制。三端均加入可关闭的驾驶音乐、冲线镜头和个人纪录提示音。

## 下载和运行

在 [GitHub Releases](https://github.com/orDrink/qinling-racing/releases/latest) 下载 Windows x64 压缩包或 Android 10 及以上的 APK。Windows 请先完整解压，再双击 `Qinling.exe`，需要 Edge WebView2 运行时。安卓横屏操作。两端都能离线计时或开好友房。

## Mac 与浏览器单机版

在发布页下载 [Qinling-HTML.zip](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-HTML.zip)，解压后用新版 Chrome 或 Safari 打开 `index.html`，需要 WebGL 2。游戏与赛道都在文件里，无需启动服务器。浏览器版可检查更新并打开发布页，新版需自行下载。Windows 版由 C# WinForms 和 Edge WebView2 加载同一份 Three.js 游戏，好友房间和安装更新由原生程序提供。

主菜单中左右拖动车身可旋转查看，双击背景复位。查看[十款车的三视图](lineup.jpg)。SU7 尾翼会随速度升降，高速制动时增加倾角。尾翼仅影响外观。

## 好友房间与更新

1. 两到四人使用同一版本，先选好车。房主选好赛段、方向、季节、天气和时段，点「好友房间」输入昵称，再点「创建房间」。
2. 核对好友能访问的 IPv4 地址，点「复制邀请」，把包含房间密钥的整行邀请私发给朋友。好友在「好友房间」粘贴后点「加入房间」和「准备」，房主点「全员发车」。
3. 同一局域网最方便。房主使用 TCP 38107，跨网需要朋友能直连的地址。没有公共大厅、转发服务器或自动内网穿透。请保持游戏在前台，联机暂停时计时继续。车辆互不碰撞，房主离开会解散房间。

启动时默认检查 `orDrink/qinling-racing` 的最新正式版。在「更新」里可以关闭自动检查或手动检查。确认后才下载，Windows 校验后重启，安卓需要在系统安装界面确认。构建和签名说明见 [PUBLISH.md](PUBLISH.md)。

## 驾驶

| 按键 | 操作 |
| --- | --- |
| Enter、↑ 或 W | 主菜单进入选图，设置比赛并选车后点「开始比赛」 |
| ↑ 或 W | 加速 |
| ↓ 或 S | 刹车，停车后继续按住倒车 |
| ← → 或 A D | 转向，松开回正 |
| 空格 | 手刹。带方向短按可甩尾，松开后反打修正 |
| R | 回到当前位置的路中央，加时 3 秒 |
| C | 标准跟车 / 近距跟车 / 车头 / 驾驶位 / 高位跟车 |
| L | 开关建议走线与加减速提示 |
| M | 开关声音 |
| Esc | 暂停 / 继续，暂停后可重新发车 |
 
选图后可换季和调转方向，下一步选车。齿轮菜单及暂停菜单内的「游戏设置」可选灵敏、均衡、沉稳，满舵输入时间约 90、127、175 毫秒。高速时游戏会限制转角，入弯前先减速。想练漂移，可以在北坡转向时短按空格，松开后反打修正。

蓝色提示加速，绿色提示保持，红色提示减速。前方箭头预告制动位置，屏幕下方显示建议时速。算法在路面宽度内平滑走线，根据曲率、坡度、抓地力、制动力与加速能力计算参考速度，不会自动操控车辆，也不保证理论最短用时。

游戏按四等分记录分段用时。从 v1.0.2 起按赛段、方向、车型、天气分开存储成绩，单人和好友房分开记录。动态天气按雨、雪分别计时。道路平滑和物理更新后，旧版成绩保留在原存储键中，不参与新版排名。浏览器隐私模式、清除数据、更换路径或浏览器都可能导致记录不可见。画面卡顿时可切换到流畅模式。

## 驾驶音乐与完赛

「设置 → 驾驶音乐」提供轻柔、标准和关闭三档，默认轻柔。按 M 一并静音引擎、环境、音乐和提示音。原创器乐、完赛及新纪录提示音由 Web Audio 在本地合成。

越线时立即锁定成绩，随后播放短暂的滑行镜头。点按画面或按空格、回车、Esc 查看成绩。系统启用减少动态效果时直接显示成绩。

## 天气、车漆与幽灵车

- 选好赛道后，可切换晴天、雨天、降雪与动态天气，时段可选白昼、黄昏、夜间或昼夜循环。动态天气以比赛时间为准，120 秒内从晴转雨再转晴，冬天对应降雪。昼夜循环用时 720 秒。雨天和雪天抓地系数分别为干燥时的 76.5% 和 56%，为游戏调校值。辅助线会按当前抓地力更新。
- 在车型菜单用色块或取色器修改当前车型，支持恢复原色。好友房使用房主的天气与时段，需两端使用相同的正式版本。
- 单机完赛创下最佳时，游戏会在本机保存轨迹。下次用同赛段、方向、车型和天气发车就能追逐幽灵车。通过「游戏设置」开关显示。幽灵车无碰撞，在重叠或距离太远时隐藏。清除浏览器存储会一并删除轨迹。
- `node tools/conditions.mjs` 检查湿滑制动、动态天气、正反向速度建议与幽灵轨迹插值。测试数值仅表示游戏行为。

## 赛道和比例

下表列出 21 条基础路线。短赛段的划分及宽度见[路线说明](ROUTES.zh-CN.md)。

| 赛段 | 方向 | 游戏计时长度 |
| --- | --- | --- |
| 黄沙岭全程 | 黄沙桥 ↔ 二龙山水库湖边 | 11.020 km |
| 黄沙岭北坡 | 垭口 ↔ 二龙山水库湖边 | 5.452 km |
| 老秦岭国道 | 小商塬 ↔ 秦岭头 | 17.348 km |
| 商州北环路 | 丹江西岸 ↔ 东段匝道 | 6.940 km |
| 仙娥湖 · 沿湖路 | 水库坝底 ↔ 黄沙岭底 | 7.340 km |
| 戴云山 · 岔口线 | 黄沙岭岔口前 ↔ 松朵峰电视塔 | 3.988 km |
| 麻街岭 · 老国道 | 隧道南口 ↔ 麻街镇 | 7.120 km |
| 箭杆岭 · 铁锁关 | 高耀镇 ↔ 铁锁关东坡 | 11.894 km |
| 黄沙岭—松朵峰 · 组合线 | 黄沙桥 ↔ 松朵峰电视塔 | 9.456 km |
| G211 牛背梁 · 黄花岭 | 西坡谷口 ↔ 黄花岭村附近 | 18.362 km |
| G345 木王森林公园 | 隧道北口 ↔ 东侧河谷 | 15.768 km |
| G242 漫川古镇 | 金钱河谷 ↔ 漫川古镇西侧 | 15.808 km |
| X212 天竺山 | 漫川关北 ↔ 天竺山景区路口附近 | 23.222 km |
| G242 南秦湖 · 殿岭 | 南秦水库 ↔ 殿岭南坡 | 18.710 km |
| 罗敷峪 · 华金公路 上 | 罗敷南口 ↔ 大敷峪上段 | 17.578 km |
| 文公岭 · 华金公路 下 | 大敷峪上段 ↔ 黄龙铺村一带 | 20.254 km |
| 熊耳山 · 盘山村道 | 金陵寺镇西北 ↔ 显神寨广场 | 5.306 km |
| 金丝峡 · S520 | 太吉河南山道 ↔ 新开岭高处 | 9.360 km |
| 鸡冠岭 · S313 | 杨斜西侧 ↔ 红岩寺镇北 | 18.696 km |
| 蟒岭 · X211 | 夜村北侧 ↔ 北宽坪 | 19.648 km |
| 竹林关 · G345 | 竹林关东 ↔ 金丝峡镇西 | 16.198 km |

[取段依据与估绘范围](ROUTES.zh-CN.md)包含道路编号、里程、地标及重建方法。罗敷至黄龙铺上下两段使用同一处交接点，分别选段计时。黄沙岭垭口主路的中心线与右侧边线沿主路通过，戴云山斜接入口使用短白虚线。

出发前选择岔口线或组合线。组合线从黄沙桥连续计时到松朵峰，中途无需切换赛段。正向登峰在岭顶石碑前左转，右侧通往二龙山水库。上山支路铺设无标线水泥路，按 **L** 可隐藏彩色辅助线。岔口线、组合线及其反向各有独立成绩和幽灵车，戴云山两线、漫川关、熊耳山的旧版记录保留但不参与新版比较。好友房需要所有人使用相同版本。

黄沙岭北坡是全程从垭口到湖边的一段，独立计时。v1.0.3 平滑了老秦岭国道的连续弯，重算后的计时长度为 17.348 km，成绩和幽灵车与旧路线分开保存。好友房请使用相同版本。

- 松朵峰参考[《漫步戴云山》](https://eslrb.slrbs.com/slrb/20241116/html/content_20241116004004.htm)、影像和地形估绘。林下路段、峰顶进场线与电视塔为艺术重建。
- 麻街岭取[旧路](https://www.openstreetmap.org/way/300886161)，绕过 G312 隧道。箭杆岭取高耀镇至铁锁关的 [G344 西段](https://www.openstreetmap.org/way/279938281)和[越岭段](https://www.openstreetmap.org/way/223884482)。山口碑位置和建筑经过游戏化处理。
- 北环路南侧的平整地块、街坊道路和交叉口由程序生成，仅作背景。游戏路线和通行状态不能作为现实导航依据。

**[仙娥湖赛段图](仙娥湖赛段.png)** 的青色线对应公开路网有记录的路段，黄色线对应影像及地形估绘部分，灰色线标出原黄沙岭赛段。两条赛段在黄沙岭底的旧 S307 路口相接，比赛分别计时。

仙娥湖从二龙山水库坝下折返上坡，经过东岸村落、库湾和近岭底的跨水路段。前约 1.09 km 参考 [坝下接线](https://www.openstreetmap.org/way/1093992649)和[上坝路](https://www.openstreetmap.org/way/470409754)，末段约 0.60 km 参考 [159520403](https://www.openstreetmap.org/way/159520403)、[159520416](https://www.openstreetmap.org/way/159520416) 和 [159520498](https://www.openstreetmap.org/way/159520498)。中间约 5.65 km 缺少连续的公开道路中心线，按 Esri World Imagery 可见路迹和地形估绘，林下弯道、村间岔路有推断。未确认正式路名、乡道编号或当前通行状况。2018 年曾有[水源地限行报道](https://www.sohu.com/a/244714109_119659)，涉及大坝下与岭底村。请勿按游戏路线实地驾驶。

水岸与岛屿参考 [OSM 二龙山水库轮廓](https://www.openstreetmap.org/relation/2135422)，大坝外形参考[水库资料](https://bkso.baidu.com/item/二龙山水库/13874829)，水面高度与坝下河道为场景估算。沿湖路按 4.5 米宽的硬化路面制作，急弯适当加宽，不画中央分道线。弯道辅助线随路宽收窄，直道建议速度最高约 83 km/h，不限制玩家车速。

黄沙岭从[北新街黄沙桥路口](https://h5.newaircloud.com/detailArticle/21215612_20371_shangluorb.html)出发，沿 G242 接旧 S307，绕开黄沙岭隧道。翻岭后接[岭底大桥与二龙山水库](https://eslrb.slrbs.com/slrb/20200111/html/content_20200111003006.htm)一带的沿湖公路。主段取自 OpenStreetMap 的 [159520341](https://www.openstreetmap.org/way/159520341)、[159520348](https://www.openstreetmap.org/way/159520348) 和 [1093721180](https://www.openstreetmap.org/way/1093721180)。南北接线来自 1093721179 和 159520368。参考 [Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer) 和 [G242 线位](https://www.openstreetmap.org/way/1093721179)，黄沙桥起步段暂按 14 米双向四车道估建，约 306 至 450 米处收窄至 7.2 米。影像中树影和建筑遮挡较多，车道数、河渠宽度、桥下标高和匝道均未实测。路线按 2 米采样，弯道进行局部平滑与插值，计时端点外增加延伸路与护栏。

老秦岭选用[原 312 国道、现 S101](https://www.sxdaily.com.cn/2021-08/01/content_9161810.html)商州侧，村镇铺面取材于[商州区旅游线路介绍](https://www.sxslnews.com/wap/article/index/470350)里的黑龙口豆腐干。北环路依据[商洛日报的桥隧与绿化介绍](https://eslrb.slrbs.com/slrb/20160119/mhtml/page_08_content_20160119009001.htm)重建双向四车道、丹江桥、西施坡双洞隧道、路灯与银杏行道树。北环计时使用单侧双车道，反向用相同路线镜像布置对向车道。

北环西段的 164 栋建筑用公开轮廓拟合朝向和占地。黄沙岭沿线可见的北环高架、宁西铁路和岭底大桥参考 [G312 桥线](https://www.openstreetmap.org/way/357428869)、[跨库铁路桥](https://www.openstreetmap.org/way/159520665)和[岭底公路桥](https://www.openstreetmap.org/way/1093721183)。其余楼群、村屋位置、垭口石刻、闸门、桥墩、标志、限速及防护设施均按游戏场景设计。楼高、桥面高程、隧道断面与坝体细部不具备测绘精度。

开启「水面倒影」后，能看到山体、桥梁和坝体随视角变化的倒影。流畅模式默认只计算波纹。季节控制植被和底色，实际抓地力由天气控制。

山林参考[商洛市生物多样性保护专项规划](https://www.shangluo.gov.cn/_mediafile/lyj/ueditor/file/20210111/1610335511746485.pdf)和[商州区本地植被资料](https://www.shangluo.gov.cn/_mediafile/zrzyj/ueditor/20220527/1653618278552806.pdf)。海拔、空间斑块和河谷环境决定松柏、栎类及杨树分布。春日有花树与嫩叶，盛夏林冠浓绿，金秋保留常绿林与彩叶林，冬季有落叶枝干、松冠覆雪和积雪坡地。

车型为原创简化模型与驾驶预设，轴距和车身尺寸参考[小米 SU7](https://s1.xiaomiev.com/activity-outer-assets/0328/env/SU7%E5%8F%82%E6%95%B0%E9%85%8D%E7%BD%AE%E8%A1%A8328.pdf)、[凯迪拉克 CT5](https://www.cadillac.com.cn/resources/pdf/ct5.pdf)、[海豹](https://www.dongchedi.com/auto/params-carIds-73439)及[汉 EV](https://detail.zol.com.cn/1966/1965149/param.shtml)的公开资料。各车按轴距、座舱曲线和前后悬分别生成外形，灯组及轮圈参考 [SU7 外饰设计](https://m.xchuxing.com/article/112188)、[海豹车灯细节](https://www.autohome.com.cn/news/202203/1242048.html)和[汉 EV 外观](https://prod2.byd.com/cn/dynasty-home/models/han/2025han-ev)。质量、轴荷、轮胎与动力响应均为游戏参数，未做实车标定。

地形来自 [Copernicus GLO-30](https://registry.opendata.aws/copernicus-dem/)，它是约 30 米分辨率的地表高程数据，包含树冠和建筑带来的误差。沿线路面高度经过滤波和坡度限制，黄沙岭垭口约 994 米，老秦岭最高约 1501 米。地方志中的山峰高度与公路通行高度含义不同。可驾驶路面宽度、路肩、路拱、挡墙、标志、建筑和植被均为游戏估算。地形与路线保留真实量级，未做现场测绘。游戏为封闭计时赛模拟，不适合用于导航或现实驾驶。

[Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer) 用于目视核对北坡折返、谷地、林地和聚落分布，影像未打包。旧路和秋色参考商洛日报[《黄沙岭的最后一抹秋》](https://eslrb.slrbs.com/slrb/20191203/html/content_20191203015001.htm)和[《242 国道黄沙岭隧道贯通》](https://eslrb.slrbs.com/slrb/20181221/html/content_20181221001008.htm)。

### 路边地物

地块参考 OpenStreetMap，取距道路中心约 123 米内的部分，再避让院落、路肩和陡坡。参考点包括[松朵峰沿线光伏场](https://www.openstreetmap.org/way/1094314263)、[黄沙岭光伏场](https://www.openstreetmap.org/way/1094314264)、[麻街岭农地](https://www.openstreetmap.org/way/1270248155)和[老秦岭过水涵洞](https://www.openstreetmap.org/way/1096371160)。组件数量、作物和田垄为场景设计。

箭杆岭向东约 9.46 至 9.70 km 有一对折返弯。南弯外的村落、梯田与出入口按影像相对位置布置，河道和桥位结合玩家描述、谷底地势估绘。部分村屋按可见屋顶推算沿路里程和所在一侧，院落进深经过适配。松朵峰转播设施参考[《漫步戴云山》](https://eslrb.slrbs.com/slrb/20241116/html/content_20241116004004.htm)，天线形制和机房布局为艺术重建。

## 开发

已有 `src/data/` 预生成数据。安装 Node.js 后在项目根目录运行以下命令即可开发。

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd test
npm.cmd run test:browser
npm.cmd run test:graphics
```

- `src/models.js` 配置车辆和转向预设，`src/guide.js` 计算走线及速度并绘制路面箭头。
- `src/main.js` 管理倒计时、比赛、暂停、结算和记录。赛段配置见 `src/track.js`。
- `src/physics.js` 使用 120 Hz 固定步长，简化单轨动力学模型计算侧偏、轴荷转移、手刹、坡度阻力和护栏碰撞。以键盘可控性为目标，带随速转向限制和侧滑辅助。
- `src/world.js` 生成地形与道路。`src/villages.js`、`src/landmarks.js`、`src/roadside.js` 与 `src/reservoir.js` 分别负责村镇、地标、道路设施和水岸。`src/car.js` 构造车模。`src/view.js` 控制镜头和轮胎痕迹。声音由 Web Audio 实时合成。
- 准备好下述 OSM 文件和北环路地形后，运行 `python tools/structures.py` 可再生成 `src/data/structures.json`。构建单文件游戏直接使用已保存的数据。运行 `node tools/pack.mjs --preview` 可将同版本试用包输出到 `dist/preview/`，保留 `dist/` 根目录的发行包。
- `tools/drive.mjs` 用程序化转向和油门跑完 110 个计时方向，并测试漂移与倒车。`tools/play.mjs` 使用本机 Edge 无头运行，测试键盘、设置、暂停和成绩持久化。加速完赛使用独立测试版本，正式游戏不提供自动驾驶。
- 仙娥湖需另存 [reservoir.osm](https://api.openstreetmap.org/api/0.6/map?bbox=109.891,33.889,109.952,33.946) 到 reference 目录并安装 Matplotlib。估绘点位在 `tools/xiane.csv`，水岸处理见 `tools/reservoir.py`。运行 `python tools/bake.py xiane` 生成路线和地形，`python tools/shore_map.py` 生成赛段图。
- 重新生成地形时，将 [OSM 区域数据](https://api.openstreetmap.org/api/0.6/map?bbox=109.918,33.88,110.025,33.97) 和 [高程栅格](https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N33_00_E109_00_DEM/Copernicus_DSM_COG_10_N33_00_E109_00_DEM.tif) 放在 `reference/area.osm` 和 `reference/N33E109.tif`。还需在 reference 目录中放入 [city.osm](https://api.openstreetmap.org/api/0.6/map?bbox=109.881,33.852,110.018,33.898)、[ridge.osm](https://api.openstreetmap.org/api/0.6/map?bbox=109.593,34.006,109.727,34.091) 和 [N34E109.tif](https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N34_00_E109_00_DEM/Copernicus_DSM_COG_10_N34_00_E109_00_DEM.tif)。安装 Python、NumPy、SciPy、Pillow 后分别执行 `python tools/bake.py lake`、`python tools/bake.py qin`、`python tools/bake.py ring`。另可运行 `python tools/bake.py song`、`python tools/bake.py ma` 与 `python tools/bake.py arrow`。松朵峰线位保存在 `tools/song.csv`。重建连线时先运行 `python tools/bake.py lake`，再运行 `python tools/bake.py song` 以复用黄沙岭上坡段并生成岔口信息，最后运行 `python tools/parcels.py` 更新沿线地块。麻街岭和箭杆岭的 OSM 数据分别为 [ma.osm](https://api.openstreetmap.org/api/0.6/map?bbox=109.718,33.904,109.881,34.045) 与 [arrowS.osm](https://api.openstreetmap.org/api/0.6/map?bbox=110.515,33.881,110.648,33.962)，箭杆岭使用东经 110° 的 N33E110 和 N34E110 两张高程瓦片。选线见 `tools/courses.py`。标题路径由 `tools/title.py` 使用 fontTools 和 Ma Shan Zheng 字体生成。
- 重新生成地形三角网后，安装 Shapely 2.1 或更新版本并运行 `python tools/parcels.py`，使各线的 `fields.bin` 对应新地形面索引。运行 `node tools/clearance.mjs --all` 采样全赛段正反向道路、院落、街区、光伏板和村口水道。
- `index.html` 为打包产物，修改源文件后运行 `node build.mjs` 重新生成。

## 署名

道路、地块、部分建筑轮廓与桥梁数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，依据 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。`src/data/{lake,qin,ring,xiane,ma,arrow}/centerline.json` 与 `src/data/structures.json` 等衍生地理数据按相同许可提供。处理过程见 `tools/bake.py` 、`tools/structures.py` 和 `tools/parcels.py`。

Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

Three.js 和 fflate 采用 MIT 许可，Barlow Condensed 与 Ma Shan Zheng 采用 SIL OFL 1.1。许可文本已嵌入单文件游戏。
