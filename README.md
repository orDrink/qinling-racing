# Qinling Racing

Climb from Huangsha Bridge to the mountain pass, then chase your best time down to the shore of Xian'e Lake. Qinling Racing is a third-person, low-poly driving game set around Shangluo in the Qinling Mountains of Shaanxi, China.

[Windows x64](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-Windows-x64.zip) · [Android](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-Android.apk) · [macOS and browsers (HTML)](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-HTML.zip) · [Release notes](https://github.com/orDrink/qinling-racing/releases/latest) · [中文说明](README.zh-CN.md)

![The winding G211 through autumn forest near Huanghualing](preview.jpg)

## Choose your stage in v1.0.5

Browse all 17 stages with the arrows, swipe across a photo or pick a thumbnail. Each card shows an in-game view, the route's location in or around Shangluo, distance and elevation change. Choose a season, time of day and weather, then confirm to save those settings for both directions of that stage.

![Xiong'er Mountain selected for a downhill run from Xianshenzhai Square](screenshots/highlands.jpg)

For a downhill start, select **新山路 → 熊耳山 → 反向**. Leave Xianshenzhai Square beside the exposed rock and descend 5.306 km to the village. The revised Daiyun, combined, Manchuanguan and Xiong'er routes have separate personal bests and ghosts. Earlier records stay in local storage.

Start at Huangsha Bridge and take the left fork before the summit marker. The yellow centerline continues toward the reservoir, while a narrow concrete road climbs through the trees to the TV tower on Songduo Peak. The combined run takes you all the way up on a single clock.

The eight stages under 新山路 cover 135.056 km of roads. Follow the river past Manchuanguan, climb through the exposed rock of Dafu Gorge or tackle the unmarked switchbacks on Xiong'er Mountain. Each stage runs in both directions.

| The Muwang entrance | Along the Jinqian River near Manchuanguan |
| --- | --- |
| ![Timber gateway at Muwang](screenshots/muwang.jpg) | ![Riverside houses on G242](screenshots/manchuan.jpg) |
| **Fields along the Tianzhu Mountain road** | **The dam at Nanqin Lake** |
| ![Farms and river along X212](screenshots/tianzhu.jpg) | ![The lakeside road near Dianling](screenshots/nanqin.jpg) |
| **Dafu Gorge from the driver's chase camera** | **The descent to Huanglongpu** |
| ![Rocky slopes on the Luofu climb](screenshots/dafu.jpg) | ![Hillside housing on the second half of Huajin Road](screenshots/wengong.jpg) |
| **The road to Xiong'er Mountain** | **The turn for Daiyun Mountain** |
| ![Xianshenzhai Square and the rocky hillside](screenshots/xionger.jpg) | ![The left turn at Huangshaling](screenshots/fork.jpg) |

| The village at the Jianganling hairpin | The entrance to Manchuanguan |
| --- | --- |
| ![The stream, bridge and village lanes](screenshots/village.jpg) | ![Gateway to the old town](screenshots/old-town.jpg) |

The overhead images use a free camera in the game engine. [See the racing HUD](screenshots/driving.jpg) or [browse the new stage menu](screenshots/highlands.jpg).

Android now loads terrain and trees for the selected course from local files. Smooth mode skips terrain blocks outside the camera view and thins distant trees. All three editions include an optional instrumental soundtrack, a finish camera and a separate sound for personal bests.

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

## Stage guide · 17 stages, 34 directions

Huangshaling North is the descent from the summit on the full Huangshaling stage. Both have their own timing and personal bests.

| Stage | Route | Distance |
| --- | --- | ---: |
| Huangshaling Pass | Huangsha Bridge ↔ Erlongshan Reservoir | 11.020 km |
| Huangshaling North | Summit ↔ Erlongshan Reservoir | 5.452 km |
| Old Qinling Highway | Xiaoshangyuan ↔ Qinlingtou | 17.348 km |
| Shangzhou North Ring Road | Dan River west bank ↔ eastern ramp | 6.940 km |
| Xian'e Lake | Foot of the dam ↔ Huangshaling foothills | 7.340 km |
| Daiyun Mountain · From the fork | Huangshaling fork ↔ Songduo Peak TV tower | 3.988 km |
| Majieling | South portal ↔ Majie town | 7.120 km |
| Jianganling · Tiesuoguan | Gaoyao ↔ East slope of the pass | 11.894 km |
| Huangshaling + Daiyun Mountain | Huangsha Bridge ↔ Songduo Peak TV tower | 9.456 km |
| Niubeiliang · G211 | Western valley ↔ Huanghualing | 18.362 km |
| Muwang Forest Park · G345 | North portal approach ↔ Eastern valley | 15.768 km |
| Manchuanguan · G242 | Jinqian River valley ↔ West of the old town | 15.808 km |
| Tianzhu Mountain · X212 | North of Manchuanguan ↔ Scenic area approach | 23.222 km |
| Nanqin Lake · G242 | Nanqin Reservoir ↔ South slope of Dianling | 18.710 km |
| Huajin Road I · G242 | Luofu ↔ Upper Dafu Gorge | 17.620 km |
| Huajin Road II · G242 | Upper Dafu Gorge ↔ Huanglongpu area via Wengongling | 20.260 km |
| Xiong'er Mountain | Northwest of Jinlingsi ↔ Xianshenzhai Square | 5.306 km |

The **新山路** tab contains the eight mountain stages. The two halves of the Luofu climb share a timing location and have separate timers. X212 follows the valley toward Tianzhu Mountain. The G242 stage ends at the western edge of the old town. The Xiong'er village road is an estimate based on visible switchbacks. The plaza at the top is an interpretation of the clearing seen in imagery. The Huanglongpu endpoint is approximate. See the [route notes](ROUTES.zh-CN.md) for sources and reconstruction limits.

Choose the short climb or the combined stage before starting. Both turn left just below the pass onto a narrow concrete road with no lane markings. Press **L** to toggle the racing line. The combined run uses one timer from bridge to tower. Each direction has its own record and ghost. The updated climb and combination require the same game version for all players in a private room.

The TV tower access road is estimated from imagery and terrain, particularly under forest cover and near the summit. Majieling and Jianganling follow mapped road alignments. The North Ring Road includes simulated hillside terraces and side streets for scenery. See the [Chinese notes](README.zh-CN.md) for data sources.

The stages combine mapped roads, elevation data and hand-built scenery. About 5.65 km of the [lakeside route](仙娥湖赛段.png) was estimated from imagery and terrain. Road widths, structures and handling are gameplay approximations. Never use the course as a real-world navigation guide.

## Updates and development

Choose **驾驶音乐** in Settings for off, soft or standard volume. **M** mutes all audio. The clock stops at the line. Tap or press Space to skip the camera sequence.

After rebaking terrain, run `python tools/parcels.py` with Shapely 2.1 or later to reproject nearby fields and solar arrays. Use `node tools/clearance.mjs --all` to sample all 34 directions.

The game checks the latest stable GitHub release on startup. You can turn this off under **更新** (Updates). Downloads require confirmation. Both native builds verify the package before applying an update.

Run `npm ci` and `npm run build` in the source directory to generate the standalone HTML. Run `npm test` for the driving simulation and `npm run test:clearance` for road and courtyard sampling. See the [build and release guide](PUBLISH.md) for native packages and the [Chinese guide](README.zh-CN.md) for route research and data preparation.

## Credits

Roads, land use, selected building footprints and bridge alignments © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The derived geographic data in `src/data`, including `structures.json`, is available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Building heights, facades, bridge supports and roadside equipment are artistic approximations.

Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA. All rights reserved.

Three.js and fflate are distributed under the MIT License. Barlow Condensed and Ma Shan Zheng are distributed under the SIL Open Font License 1.1. The standalone HTML includes the license texts.
