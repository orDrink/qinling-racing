# Qinling Racing

Climb from Huangsha Bridge to the mountain pass, then chase your best time down to the shore of Xian'e Lake. Qinling Racing is a third-person, low-poly driving game set around Shangluo in the Qinling Mountains of Shaanxi, China.

[Windows x64](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-Windows-x64.zip) · [Android](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-Android.apk) · [macOS and browsers (HTML)](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-HTML.zip) · [Release notes](https://github.com/orDrink/qinling-racing/releases/latest) · [中文说明](README.zh-CN.md)

![Autumn switchbacks on the Old Qinling Highway, seen from above in the game](preview.jpg)

## Explore eight stages in v1.0.3

Three new roads take you beyond Huangshaling. Follow a narrow forest road to the TV tower on Songduo Peak, take the old G312 over Majieling, or climb G344 to Tiesuoguan. Run any stage in reverse to turn the climb into a descent.

| Songduo Peak, looking out over the TV tower | Through the forest on the old G312 |
| --- | --- |
| ![Songduo Peak above the valley](screenshots/songduo.jpg) | ![Taking a bend on Majieling](screenshots/majieling.jpg) |
| **Autumn on the way to Tiesuoguan** | **New hillside streets along the North Ring Road** |
| ![Jianganling on G344](screenshots/tiesuoguan.jpg) | ![Crosswalks and side streets below the hills](screenshots/north-ring.jpg) |
| **Xian'e Lake in summer** | **Choosing a stage and direction** |
| ![A red GT follows the shore](screenshots/lakeside.jpg) | ![Eight stages in the selection menu](screenshots/stages.jpg) |

The 17.348 km Old Qinling Highway now has smoother bends. Its new times and ghosts are stored separately from earlier runs. On the North Ring Road, terraced building lots, side streets and intersections now follow the hillside.

## Play

The game interface is in Simplified Chinese. Both native versions support offline time trials and private races for two to four players. A WebGL 2 capable GPU is required.

- **Windows** — Extract the entire ZIP and run `Qinling.exe`. The game uses the [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/).
- **Android 10 or later** — Install the APK and play in landscape with touch controls.
- **macOS and browsers** — Extract `Qinling-HTML.zip` and open `index.html` locally in a current version of Chrome, Safari or Edge with WebGL 2 enabled. All assets are embedded. This edition supports solo play and links to new releases. Private rooms and in-app installation require a native build.

Drive with the arrow keys or WASD. Tap **Space** while turning to start a handbrake drift, then countersteer. Press **R** to recover with a three-second penalty, **C** to change the chase camera, **L** to toggle the racing line and **Esc** to pause. Blue suggests accelerating, green means hold your speed and red warns you to brake.

Choose one of five cars and three steering presets. Each car has its own personal best for each direction of a stage. Season controls the scenery. Set the weather and time of day separately. Android starts in **流畅** (Smooth) mode with simpler trees, fewer lights and a lower rendering budget. Choose **高画质** (High) for real-time shadows and reservoir reflections.

Drag horizontally on the car in the main menu to turn it around. Double-click the background to reset the view. Each model has a distinct roofline, wheel design, lighting and bodywork. The SU7's rear spoiler rises at speed and tilts under braking. These are stylized models with game-specific handling.

![The five cars seen from the rear, side and front](lineup.jpg)

## Race with friends

1. Use the same release on all devices. Pick a car. The host also selects the route, direction, season, weather and time of day.
2. Open **好友房间** (Friends), enter a nickname and choose **创建房间** (Host). Check the host's reachable IPv4 address and use **复制邀请** (Copy invite). Share the invitation privately because it contains the room key.
3. Friends paste the full invitation, choose **加入房间** (Join) and press **准备** (Ready). The host starts the countdown with **全员发车** (Start race).

The host listens on TCP port 38107 while the room is open. Use a shared LAN or a directly reachable host address. There is no public lobby, relay or automatic NAT traversal. Cars can pass through each other. The clock keeps running during multiplayer pauses, and the room closes when the host leaves.

## Eight stages, sixteen directions

Huangshaling North is the descent from the summit on the full Huangshaling stage. Both have their own timing and personal bests.

| Stage | Route | Distance |
| --- | --- | ---: |
| Huangshaling Pass | Huangsha Bridge ↔ Erlongshan Reservoir | 11.020 km |
| Huangshaling North | Summit ↔ Erlongshan Reservoir | 5.452 km |
| Old Qinling Highway | Xiaoshangyuan ↔ Qinlingtou | 17.348 km |
| Shangzhou North Ring Road | Dan River west bank ↔ eastern ramp | 6.940 km |
| Xian'e Lake | Foot of the dam ↔ Huangshaling foothills | 7.340 km |
| Songduo Peak | Huangshaling junction ↔ TV tower | 3.986 km |
| Majieling | South portal ↔ Majie town | 7.120 km |
| Jianganling · Tiesuoguan | Gaoyao ↔ East slope of the pass | 11.894 km |

The TV tower access road is estimated from imagery and terrain, particularly under forest cover and near the summit. The other two courses follow mapped road alignments. The North Ring Road includes simulated hillside terraces and side streets for scenery. See the [Chinese notes](README.zh-CN.md) for data sources.

The stages combine mapped roads, elevation data and hand-built scenery. About 5.65 km of the [lakeside route](仙娥湖赛段.png) was estimated from imagery and terrain. Road widths, structures and handling are gameplay approximations. Never use the course as a real-world navigation guide.

## Updates and development

The game checks the latest stable GitHub release on startup. You can turn this off under **更新** (Updates). Downloads require confirmation. Both native builds verify the package before applying an update.

Run `npm ci` and `npm run build` in the source directory to generate the standalone HTML. Run `npm test` for the driving simulation and `npm run test:clearance` for road and courtyard sampling. See the [build and release guide](PUBLISH.md) for native packages and the [Chinese guide](README.zh-CN.md) for route research and data preparation.

## Credits

Roads, selected building footprints and bridge alignments © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The derived geographic data in `src/data`, including `structures.json`, is available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Building heights, facades, bridge supports and roadside equipment are artistic approximations.

Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA. All rights reserved.

Three.js is distributed under the MIT License. Barlow Condensed and Ma Shan Zheng are distributed under the SIL Open Font License 1.1. The standalone HTML includes the license texts.
