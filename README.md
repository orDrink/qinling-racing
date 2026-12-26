# Qinling Racing

## v2.4.0 · Buses, side streets and longer rallies

**Mac** · This release supports **Apple silicon Macs running macOS 13 or later**. [Download the installer](https://github.com/orDrink/qinling-racing/releases/download/v2.4.0/Qinling-macOS-Universal.pkg) and open Qinling Racing from Applications. The package includes both architectures, but Intel Macs are outside this release's support scope. Press Control–Command–F for fullscreen. The offline WebKit app stores scores and settings locally, with full package updates and no native LAN bridge. It has an ad hoc app signature and no Apple notarization. To build and test it on a Mac, run `bash tools/mac-package.sh --test`.

**Updates** · Windows and Android receive signed patches within the same major version, based on the original installation. Use a full package to move from 1.x to 2.x, even if an older installation has already applied a 2.x overlay. Historical releases retain their full downloads.

| Pulling into a bus bay on the old Qinling highway | Joining Shangyang Avenue |
| --- | --- |
| ![Bus at the platform](screenshots/station-240.jpg) | ![A car entering from the side street](screenshots/jam-240.jpg) |

Turn on **车流** in race setup to see six passenger car designs, delivery trucks, city buses and [intercity coaches](screenshots/dusk-240.jpg). Buses serve six existing bays, [open their doors](screenshots/doors-240.jpg) and [wait for space to rejoin](screenshots/pullout-240.jpg). Expect traffic in both directions on mountain roads. Drivers check bends, oncoming vehicles and the return gap before passing.

Shangyang Avenue now has traffic entering from 14 side-street approaches, [revised ramps](screenshots/interchange-240.jpg), new direction signs and paths to buildings. Elevation samples restore the hills above the tunnels on [North Ring Road](screenshots/ridge-240.jpg), Nanqin Lake and the [Danning Expressway](screenshots/mountain-240.jpg).

[Ta'erping](screenshots/taer-240.jpg) now runs 9.850 km and [Jiangjunmiao](screenshots/jiang-240.jpg) runs 10.186 km. Both combine loose and paved surfaces. The new timings and ghosts for these two routes are stored separately from the short layouts. See the [route data notes](ROUTES.zh-CN.md) and [visual development plan](VISUAL-PLAN.zh-CN.md) in Chinese.

## v2.3.0 · Road traffic

| Shangyang Avenue at dusk | Turning into a side street |
| --- | --- |
| ![Cars stopped at a signal on wet pavement](screenshots/glow-230.jpg) | ![A vehicle turning after the crossing clears](screenshots/exit-230.jpg) |

Choose **车流** in race setup. The four choices are Off, Light, Normal and Heavy. Off is the default. Traffic is independent of AI rivals and does not appear in the standings. Solo best times and ghosts are kept separately for each density. In a LAN room, the host chooses the density and resolves collisions for all drivers.

On Shangyang Avenue, cars queue at [red lights](screenshots/light-230.jpg), follow the vehicle ahead and [yield to people and bicycles](screenshots/rush-230.jpg) before turning off the avenue. On two-way mountain roads, watch for [oncoming cars](screenshots/pass-230.jpg). North Ring and Danning Expressway use both carriageways. Traffic lights govern ordinary vehicles only. There is no red-light penalty for racers.

## v2.2.0 · Street life and reflections

| Shangyang Avenue | Shop windows and wet pavement |
| --- | --- |
| ![Cyclist and pedestrians beside the shops](screenshots/streets-220.jpg) | ![Paint and glass reflecting the street at night](screenshots/wet-close-220.jpg) |

Follow Shangyang Avenue past [parking bays](screenshots/park-220.jpg), bus stops and cyclists on the green lanes. Look for people outside [village shops](screenshots/houses-220.jpg) and along the [Huangshaling approach](screenshots/shops-220.jpg). The new street activity stays outside the racing line and follows short local paths. These are ambient models with no new collision targets. Existing drivable service areas keep their original collision rules.

Balconies, window frames, shop interiors and masonry have more depth. On the two highest desktop presets, **环境反射** captures the surrounding scene in stages for [paint, parked cars and nearby glazing](screenshots/skylight-220.jpg). Rain adds a separate road reflection. Mobile and split-screen skip these captures. Mobile also uses simpler people and vehicles, shorter visibility and grouped draws.

## v2.1.0 · Street detail and rain

| [Shangyang Avenue after dark](screenshots/wet-210.jpg) | [Tree-lined blocks in daylight](screenshots/city-210.jpg) |
| --- | --- |
| ![Wet street at night](screenshots/wet-210.jpg) | ![Street trees and residential towers](screenshots/city-210.jpg) |

Shangyang Avenue mixes nine facade layouts with recessed shop windows, projecting balconies, stepped roofs, shelters and small street fixtures. See the [shopfronts](screenshots/streets-210.jpg) and the [Huangshaling approach](screenshots/market-210.jpg). North Ring homes and village shops have also changed. New [forest canopies](screenshots/forest-day-210.jpg) use tapered branches and seasonal leaf clusters.

Pick rain at night on Shangyang Avenue for [reflections in the glazing and paint](screenshots/wet-close-210.jpg). Try [Wengongling at dusk](screenshots/oldwet-210.jpg) for wet pavement on a grade. In **环境反射**, the top two desktop presets share a low-resolution scene capture between the car and wet pavement. On mobile and in split screen the game uses simplified highlights and skips the extra scene pass. Road reflections fade when the road bends away from the sampled plane.

## v2.0.0 · From the Dan River to the mountain passes

| Shangyang Avenue at dusk | Rain on the residential stretch |
| --- | --- |
| ![Sunset by the river](screenshots/shang-dusk-200.jpg) | ![Street lights and shopfronts in the rain](screenshots/shang-night-200.jpg) |

Open **选择赛道 → 赛道目录 → 商鞅大道** for a 5.5 km closed race through Shangzhou. The course passes a stadium, river gardens, a [bridge junction](screenshots/bridge-200.jpg), the Nanqin Road interchange and several residential blocks. The timing line stays on one carriageway in both directions. Look for turn arrows, raised cycle separators, tactile paving and street lighting. The layout uses mapped streets and footprints with building styles and planting interpreted from aerial views. Individual facades, heights and minor streets are approximate.

Try the [Ta'erping gravel climb](screenshots/taer-200.jpg), the [Jiangjunmiao dirt road](screenshots/jiang-200.jpg) or the 17.012 km [Danning Expressway](screenshots/danning-200.jpg). Braking and the racing line respond to the reduced grip of loose roads. The expressway includes three shorter races.

**Graphics** • Start with 流畅 and dynamic resolution on phones. 精细 and 超清 add surface texture, wet highlights, leaf shading and ripples along the Dan River. The six presets keep independent resolution and effect controls. This is a stylized driving game. See the [route notes](ROUTES.zh-CN.md) for the reconstruction limits.

## v1.11.0 · Turn off the highway

| Parking access on the old Qinling road | Cycle lanes on the North Ring |
| --- | --- |
| ![A two-way entrance with planted islands](screenshots/turn-1110.jpg) | ![The barrier follows the outside edge of the cycle lane](screenshots/ring-1110.jpg) |

At **14 parking lots, park entrances and rest stops**, slow down and turn between the planted islands. The arrows lead into the parking aisle. Use the same junction on the way out. The six [fuel stations](screenshots/fuel-1110.jpg) and the bus stops retain their tapered bays. Watch the trailer during tight turns. Parking time still counts.

Parts of the North Ring and the [Huangsha Bridge approach](screenshots/huangsha-1110.jpg) have cycle lanes. The racing line stays in the motor lanes. Roadside widths and entrances are scene estimates. On [Wengongling](screenshots/wen-1110.jpg), the terrain now blends between adjacent hairpins. Moving shadows fade at the edge of the shadow map.

The map now groups **北坡** under **黄沙岭**, with the original records and ghosts. The [atlas](screenshots/atlas-landmark.jpg) separates course names from landmark labels. Look for the [North Ring underpasses](screenshots/ring-underpass.jpg), [Mangling greenway](screenshots/mang-greenway.jpg), [Nanqin dam](screenshots/nan-dam.jpg) and [motorway crossings](screenshots/nan-crossing.jpg). Side roads outside the timed course are closed during races.

## v1.10.0 · Pull in, park and rejoin the road

| Muwang Mountain parking entrance | Tianzhu Mountain service area |
| --- | --- |
| ![The road widens into a forest parking lot](screenshots/muwang-1100.jpg) | ![Parked beside the lounge](screenshots/parking-1100.jpg) |

You can now drive into **20 roadside stops on 11 routes** from either direction. Slow down at the dashed edge line, follow the taper and steer into an [empty space](screenshots/parked-1100.jpg). Release the brake once stopped or hold the handbrake (Space). Hold the regular brake at a standstill to reverse. Check traffic before merging. **The clock keeps running while parked.**

The approaches follow the road camber and flatten into the parking aisles. Parked vehicles stay in place on impact. Watch for canopy posts, chargers, pumps and curbs, especially when swinging a trailer around a corner.

## v1.9.0 · Shangzhou streets and faster opponents

| Huangsha Bridge approach | Tianzhu Mountain service area |
| --- | --- |
| ![Shops along the climb](screenshots/shangzhou-190.jpg) | ![Forecourt and charging bays](screenshots/tianzhu-190.jpg) |

The [Huangsha approach](screenshots/huangsha-190.jpg) now passes shops, staggered apartment rows and workshops. The [North Ring Road](screenshots/ring-190.jpg) alternates between open slopes and built-up valleys. Original low-poly models follow the visible patterns in [Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer) and the existing mapped road alignment. [Shangluo Daily](https://eslrb.slrbs.com/slrb/20160119/mhtml/page_08_content_20160119009001.htm) describes the river crossing, plantings and tunnel. Building heights, individual storefronts and side streets are approximations. The game ships without imagery tiles.

Look for solar canopies, charging bays, fuel pumps and the bicycle rack at Beikuanping. Villages now mix shops, timber galleries, lean-tos, roof terraces, gables and hipped roofs.

Select **专家** for the fastest opponents. They use more of the available grip, brake into bends and correct for sideways motion. In solo dry runs across all 21 forward routes, the median reduction in Expert finish time was **21.3%** against v1.8.0. The player's speed advice and vehicle physics are unchanged.

Climb from Huangsha Bridge to the mountain pass, then chase your best time down to the shore of Xian'e Lake. Qinling Racing is a third-person, low-poly driving game set around Shangluo in the Qinling Mountains of Shaanxi, China.

[Windows x64](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-Windows-x64.zip) · [Android](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-Android.apk) · [macOS and browsers (HTML)](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-HTML.zip) · [Release notes](https://github.com/orDrink/qinling-racing/releases/latest) · [中文说明](README.zh-CN.md)

## v1.8.0 · Driver's view and Shangluo from above

| Driver's view on Huangsha Ridge | Perspective map of Shangluo |
| --- | --- |
| ![Driver instruments and live route display](screenshots/cockpit-180.jpg) | ![Oblique view of Shangluo's terrain and roads](screenshots/atlas-180.jpg) |

Press **C** or tap the camera icon until you reach **驾驶位**. The wheel turns with the front wheels. The cluster shows speed, gear and engine speed. Electric cars show a power gauge based on accelerator and brake input. The navigation screen follows the actual stage in either direction. Rain activates the wipers, and the cabin lights respond to daylight and tunnels. These are stylized interiors shared by vehicle class.

The rear view now keeps its own terrain and tree buffers. At a steady 60 FPS the mirror targets 24–30 updates per second on desktop, 20–24 on mobile and 15 per player in split screen.

Open **选择赛道** and drag with the right mouse button, or tap **旋转** and drag to orbit. Pitch changes keep a fixed focal length. A denser elevation grid, mapped river lines and hill shading bring out the valleys. **2D** gives a straight overhead view.

Terrain loading repairs collapsed and folded triangles, and hillside fields use more stable edge shading. Race setup and pause actions now line up. Touch controls have distinct icons and pressed states.

## v1.7.0 · LAN races with up to ten cars

| Four players and six AI drivers at Nanqin Lake | Shangluo relief map with independent landmark positions |
| --- | --- |
| ![The ten-car starting grid](screenshots/lan-170.jpg) | ![Shangluo stage selection](screenshots/atlas-170.jpg) |

In **好友房间**, the host can add up to six AI drivers and choose one of four difficulty levels. The host runs the AI and resolves vehicle contacts. All players share the countdown, standings and damaged barriers. Distant cars use simpler geometry, and the standings panel follows your position in the field.

Ten [landmarks](SITES.md) now have their own geographic coordinates. Select an icon to open the associated route. Zoom in around Shangzhou to see nearby sites separately.

## v1.6.0 · Race against AI drivers

| Set the grid and difficulty | Two players and six opponents |
| --- | --- |
| ![Opponent settings](screenshots/setup-160.jpg) | ![Eight-car start](screenshots/field-160.jpg) |

Choose a route, then set **AI 对手** to 1–6 cars and choose **难度** (Beginner, Normal, Advanced or Expert). Start a local race or choose split screen on desktop. The grid starts ahead of the players. Opponents use the timed racing line, with individual braking and acceleration profiles. They look for space on either side, leave room for overlapping cars and brake behind traffic when the road narrows.

Everyone uses the same contact physics and shares broken barriers. Recoveries add three seconds. Positions update during the race. Results use corrected finish times, with distance remaining for cars still on course when the players finish and their penalties expire. AI races leave time-trial records and ghosts untouched. Turn AI off for time trials or a two-player duel.

Split screen now keeps separate vegetation, guide and reflection data for each view. Nearby chase cameras reuse a shadow map. The forest switches to simpler crowns earlier while retaining the distant tree line.

## v1.5.0 · Side-by-side racing

| Driver's seat | Two players on one computer |
| --- | --- |
| ![Left-hand drive](screenshots/cockpit-150.jpg) | ![Split-screen driving](screenshots/split-150.jpg) |
| ![Commercial cab and live side mirror](screenshots/coach-150.jpg) | ![A heavy impact on a steel rail](screenshots/guardrail-150.jpg) |

On desktop, choose a stage and conditions, select the first car, then click **同屏双人**. Choose the second car and press **双人发车**. Both drivers have their own view, timer, resets and finishing time. Split-screen is local. For a LAN race, open **好友房间** on matching Windows and Android installations.

| Action | Player 1 | Player 2 | Standard gamepad with PlayStation labels |
| --- | --- | --- | --- |
| Drive | WASD | Arrow keys | Left stick, R2 throttle and L2 brake |
| Handbrake | Space | Right Shift | Square |
| Camera | C | / | Triangle |
| Recover with a 3 s penalty | R | Backspace | Create |
| Pause or resume | Esc | Esc | Options |

Press a pad button to activate it. In settings, assign a single controller to either seat or connect two for separate control. Browser support requires the [standard Gamepad mapping](https://www.w3.org/TR/gamepad/). Analog inputs have a small dead zone. The two-pad test uses simulated devices. Physical DualSense support depends on the platform and driver.

Vehicle contacts use oriented footprints, mass, impact angle and yaw. The host resolves LAN collisions. Overlapping starts and resets are protected until the cars separate. Strong lateral impacts can fold a steel roadside rail and send a car off the road. Recovery adds three seconds. Bridge parapets, tunnels and retaining walls stay solid. The simulation uses a simplified roll and ground response. Prior records remain in their original storage keys and new times use a separate leaderboard.

The guide compares the estimated time of multiple lines using bends, camber, grip, grade, power and braking. It tries different apex positions and retains the best candidate. For context see [TUM's trajectory optimisation approaches](https://github.com/TUMFTM/global_racetrajectory_optimization). See the [road width audit](ROAD-WIDTHS.md) for the measurement assumptions, map coverage and changes across 19 road geometries.

## v1.4.1 · Graphics on phones and desktops

Open **游戏设置 → 画质与特效** from the main menu or during a pause. Power saver, Smooth, Balanced, High, Fine and Ultra change the drawing distance, vegetation detail, shadow resolution and automatic render budget. Selecting a preset resets all eight effects while keeping your resolution choice.

- Choose automatic sizing, 50%, 75%, 100% or 125% of native resolution, or a short edge of 540, 720, 900, 1080 or 1440 pixels. Desktop also offers 2160p. The preview shows the effective size after hardware and pixel limits. Menus, instruments and touch targets keep their size.
- Choosing a manual size turns dynamic resolution off. Enable it again to allow the 3D view to scale down to 80% per axis under sustained load. Enable the race monitor to see FPS and current pixel dimensions.
- Toggle shadows, water reflections, enhanced lights, precipitation, tyre smoke, wheel spray, skid marks and camera movement independently. Weather still affects grip. Tap **应用设置** to save or **恢复推荐** to load the device defaults.

[Mobile preview](screenshots/graphics-mobile-141.jpg) · [Desktop preview](screenshots/graphics-141.jpg)

## v1.4.0 · Choose a road, set up the race, then pick a car

| 01 · Shangluo route atlas | 02 · Conditions and direction |
| --- | --- |
| ![Shangluo terrain and routes](screenshots/atlas-140.jpg) | ![Setting a stage on the Huiyu River](screenshots/setup-140.jpg) |
| **03 · Garage and paint preview** | **On the road · bus cockpit** |
| ![Rotate the selected vehicle](screenshots/garage-140.jpg) | ![Driver's seat in a city bus](screenshots/cockpit-140.jpg) |

Open **选择赛道**. Tap a road or landmark, or browse the 24 routes in **赛道目录**. Zoom in to separate nearby routes around Shangzhou. Leader lines connect route names to the course. Green labels mark landmarks at their geographic locations. Landmark models are stylized, including the Huiyu suspension bridge, forest, gorge, mountain pass and reservoirs.

Set weather, time of day, season, section and direction. Choose a vehicle, drag to rotate it, adjust its paint and start. Use the back buttons to revise your choices before committing. The last step also lets you open a private room.

Press **C** or tap the camera button for standard chase, close chase, front bumper, driver's seat and high chase. The simplified cockpit uses a moving steering wheel and live instruments. Taller vehicles have raised chase positions that lower at tunnel entrances. The mobile speed, gear and unit labels scale together.

**Updating from v1.3.1** on Windows or Android? Select **增量更新** for the signed download of about 3.2 MB. Older native clients and standalone HTML players use the full package.

## v1.3.1 · Pull into a bus bay

| Huangsha Bridge North · city bus | Mangling · Huiyu River trail |
| --- | --- |
| ![A city bus beside the shelter](screenshots/bus-bay.jpg) | ![Greenway crossing beneath the road](screenshots/huiyu-crossing.jpg) |
| **Heilongkou · village street** | **Huangsha Bridge · after dark** |
| ![Shopfronts and roadside planting](screenshots/street-detail.jpg) | ![Car paint and windows under street lights](screenshots/night-drive.jpg) |

Try the city bus on the outbound Huangshaling climb. Dashed markings open into the bay on the right about 1.56 km from the start. Slow down, steer through the taper, stop alongside the shelter and merge back onto the road. Six stops share this layout across eight route and direction combinations. The shelters and service information are illustrative.

The Mangling path now follows the banks with clearance checks across the full deck. An opening near 12.35 km is inferred from the river crossing. The cycle alignment, suspension bridge and opening have no surveyed dimensions. Road extensions now meet the slopes without tall exposed edges. Updated bodywork, mirrors, windows and signs respond to changing light.

**Updating from v1.3.0 or earlier** requires one full update. Future compatible Windows and Android releases can offer a smaller signed download under **更新 → 增量更新**, with the full package still available. The game reloads after applying the patch. Host changes and changes to Android map bundles require a full update. Browser players still replace the standalone HTML.

## v1.3.0 · Beyond the finish line

| Huangsha Bridge · SF Express van | Beikuanping · river road beyond the finish |
| --- | --- |
| ![New starting markers at Huangsha Bridge](screenshots/huangsha-start.jpg) | ![Road beyond the timing line](screenshots/beikuanping-finish.jpg) |

**Follow the road.** The 19 underlying road surveys now have 36 scenic connections to the surrounding OpenStreetMap network. Each continues for roughly 800 m beyond the survey, using local elevation samples, curved roadbeds, new shoulders and a distance fade. Songduo Peak and Xianshenzhai retain their turning areas. The timed limits have not moved. Natural park entrances use low stone signs and timber shelters. The old town at Manchuanguan keeps its traditional gateway.

**Explore Shangluo.** Right-drag or tap the rotation button and drag. Horizontal movement turns the terrain, vertical movement changes the viewing angle. Use the compass to reset. Nine model landmarks sit on the enlarged relief, including a suspension bridge, a dam and a transmitter. The combined climb is now Huangshaling–Songduo Peak.

![Rotating the terrain and route network](screenshots/atlas-orbit.jpg)

**Drive X211.** Follow the red greenway and the Huiyu River past Sandaohe, Hejiayuan and Xiaokuanping to Beikuanping. The reconstruction uses [local reporting on the villages](https://www.slrbs.com/news/shms/2026-10-31/1974481.html) and [a description of the riverside attractions](https://www.rongyaosx.com/jiankangshengtai/76019.htm). The game derives the cycle path and bridge crossing from the river banks. Exact positions were unavailable. Fuel stops and rest areas use nearby map features. Shelters, buildings and access layouts are illustrative scenery outside the race.

| Huiyu River footbridge | Muwang Mountain trailhead |
| --- | --- |
| ![Footbridge over the Huiyu River](screenshots/huiyu-bridge.jpg) | ![Stone sign and visitor shelter](screenshots/muwang-park.jpg) |

**Drive four new vehicles.** Try the SF Express box truck, articulated semi, city bus and long-distance coach. The live trailer uses a fifth-wheel steering model. Replays and multiplayer opponents approximate its angle from the road ahead of the trailer axle. Vehicle tuning, liveries and service displays are stylized.

**Desktop graphics.** Fine and Ultra add higher resolution shadows, longer draw distances, denser trees, wheel spray in rain and sharper reflections. Shadow movement, coplanar road markings and distant terrain edges have been adjusted to reduce shimmer.

## v1.2.1 · Smoother mountain bends

Huangshaling now eases into bends gradually, especially under the viaduct near 1.8 km. The same alignment pass adapts to the original survey on the other mountain roads. The North Ring Road keeps its original centreline. The racing surface, paint, guardrails and retaining walls share cross-sections as close as 0.5 m on hairpins, while straight roads keep their 2 m spacing.

The offline map and route previews retain both timing marks and sample more densely through bends. Stage IDs, timing distances and the Huangshaling junction remain in place. Run `npm run test:alignment` to compare heading changes with v1.2.0 and check the mesh, vehicle positioning and route previews.

## v1.2.0 · Shangluo in 3D

![Three-dimensional route atlas of Shangluo](screenshots/shangluo-atlas.jpg)

Open the map to see all 24 routes on the mountain relief. The gold line marks the current course. Select a highlighted road or its label, choose your section, direction and conditions, and start the race. You can drag, pinch or scroll to explore. The compass resets the view and the 2D button switches to a flat map. On compact displays, tap the Shangzhou group or open the directory to pick between nearby runs.

The offline atlas uses the same geographic origins as the timed routes. It combines [OpenStreetMap](https://www.openstreetmap.org/copyright) roads from the [Geofabrik Shaanxi extract](https://download.geofabrik.de/asia/china/shaanxi.html) with [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/). The regional overview simplifies the road network and exaggerates vertical relief by 4.6×. Timing stations and in-race slopes are unchanged.

![Tianzhu Mountain reverse grid with the new timing gate](screenshots/start-grid.jpg)

| Finish approach | Tianzhu Mountain entrance |
| --- | --- |
| ![Gold-edged finish gantry and flags](screenshots/finish-gate.jpg) | ![Layered eaves, stone lanterns and a brush-lettered sign](screenshots/tianzhu-gate.jpg) |

The start gantry sits ahead of the painted grid so drivers can see it during the countdown. The finish arch stands at the timing line. Muwang Mountain, Tianzhu Mountain, Manchuanguan and Xinkailing now have separate entrance treatments. The timber structures, stone signs and summit plaza are stylized interpretations.

Run `npm run test:atlas` after building to check map navigation and race setup. Run `npm run test:gates` to check vehicle clearance in both directions. To regenerate the atlas, place the Shaanxi OSM PBF and Skadi tiles N33–N34, E108–E111 in `reference/` and run `python tools/atlas.py`.

## v1.1.0 · Four Shangluo roads and the Luxgen 5 Sedan

The four new roads add 63.902 km of full-length stages, eight shorter sections and 24 timed directions. Earlier records and ghosts retain their original stage IDs.

| S520 · Xinkailing lookout | X211 · Huiyu River cycleway |
| --- | --- |
| ![Autumn at the Jinsixia ridge pavilion](screenshots/xinkailing.jpg) | ![Luxgen 5 Sedan beside the red cycleway](screenshots/huiyu.jpg) |

Try the climb from Jinsixia, cross Jiguanling in either direction, follow the Huiyu River through Mangling or drive alongside the Danjiang from Zhulinguan. The new routes use mapped centrelines and elevation samples. Bend radii, road widths, waterside structures and landmarks are adapted for the game. The [2013 Luxgen 5 Sedan](https://www.autohome.com.cn/news/201311/666478.html) joins the garage with front-wheel drive and a five-speed automatic. Its handling is tuned for the game.

Trees, signs and roadside details now fade with distance. The renderer filters distant rock detail and reserves the background depth for the sky. A short transition reveals the starting grid before the solo countdown. After a pause, the local clock resumes on the first frame. Sustained frame pressure can lower 3D resolution independently of the controls and timing. All five touch buttons share one size on square and unfolded screens.

## v1.0.10 · Faster stage loading and smoother driving

Quick starts, stage selection and retries now show the route, distance and loading progress as soon as you start a race. The solo countdown begins after the first frame at the starting line. In multiplayer, everyone still follows the host's clock.

![The Nanqin Lake loading screen with the route and starting point](screenshots/stage-loading.jpg)

The game builds nearby road sections first, including adjacent bends on switchbacks. It prepares the rest in small steps as you drive and releases distant sections. On Nanqin Lake, the outbound start in High quality needs just 5 of the 118 road sections. The racing line, terrain and tyre marks also reuse unchanged GPU data between frames.

## v1.0.9 · Terraces and tunnel entrances

Around kilometre 17 on the outbound Nanqin Lake route, the terraces on the right now follow the contours of the slope. Grassy banks taper into the parcel edges, including narrow corners.

| Nanqin Lake terraces | Entering the first tunnel in snow |
| --- | --- |
| ![Terraces along the road by Nanqin Lake](screenshots/terrace-bends.jpg) | ![Snow outside the portal and dry pavement inside](screenshots/portal-snow.jpg) |

Both Nanqin Lake tunnels and the Xishipo twin bore on the North Ring Road have smoother hillside joins. Trees rooted under the new slopes no longer protrude through the walls. Rain and snow stop at each portal, leaving wet or snowy pavement visible outside. Paint and glass reflect both rows of lamps at Nanqin Lake. Route distances, handling, timing and existing ghosts are unchanged.

## v1.0.8 · Mountain roads and sector times

Select a full route or a short stage to see the elevation profile in driving order. Reverse the run to swap start and finish, ascent and descent. Short stages and reverse runs show the steepest 50 m average grade along the smoothed road.

![The first section of the Nanqin Lake road](screenshots/stage-profile.jpg)

Three timing gates divide each run into four sectors. With a complete solo ghost, the timer estimates the gap to your personal best at the same distance. Compare all four sectors at the finish. On touchscreens, tap the camera to switch views or recover from the pause menu for a three-second penalty.

![Starting at Huangsha Bridge with a personal best ghost](screenshots/personal-gap.jpg)

The road mesh adds samples through bends and changes in gradient. Trees, verges and rock cuts meet the graded terrain. Shopfronts and rock formations are artistic reconstructions. Routes, timing stations, driving physics and personal best keys carry over.

Across the 18 fixed Smooth-mode views in `npm run test:mobile` on headless Edge for Windows, average draw calls fell from 114 to 86 and triangles from 246,293 to 186,427 compared with v1.0.7. Actual frame rates depend on the device and settings.

## v1.0.7 · Terraced fields and mountain tunnels

![Autumn terraces along the Tianzhu Mountain road](screenshots/tianzhu.jpg)

Follow the river on X212 to the stepped fields near the 12 km mark. The planted beds follow curved contours, with a distinct earthen bank between levels. Along the Nanqin Lake, Wengongling and Tianzhu routes, 27 riverside yards now leave room for the water and the drive up from the road.

| Nanqin Lake · Hillside | North Ring Road · Xishipo Tunnel |
| --- | --- |
| ![Road entering the forested spur by Nanqin Lake](screenshots/nanqin-spur.jpg) | ![The twin portals on the North Ring Road](screenshots/tunnel.jpg) |
| **Nanqin Lake · Approach** | **Nanqin Lake · Inside the tunnel** |
| ![Portal on G242](screenshots/nanqin-portal.jpg) | ![Driving toward daylight](screenshots/nanqin-bore.jpg) |

Both short tunnels by Nanqin Lake and the twin bore on the North Ring Road now meet the surrounding hillsides. Headlights and overhead lights fade in as you approach. Keeping the same set of light sources through the crossing avoids a burst of shader compilation at the portal.

## 55 courses and sections

Open **选择赛道** from the home screen. Browse all 24 routes or filter by difficulty. Fourteen longer routes include 38 shorter sections with their own start, finish, personal best and ghost. Each run works in both directions, for 124 timed choices.

![Choosing a section of the Nanqin Lake road](screenshots/highlands.jpg)

Choose weather, time, season, section and direction. Select **选择车辆**, pick your car and use **开始比赛** or **好友房间**. Day and night now cycle over 12 minutes. The home camera changes location on the selected road while idle.

**Huajin Road** follows the Luofu River into Dafu Gorge. The road now climbs steadily past gravel banks and exposed rock. Both stages share one continuous riverbed and meet at the same elevation. The river runs under the bridge about 8.16 km into the Wengongling stage.

![Game terrain map and elevation profile for Dafu Gorge](screenshots/luofu-valley.jpg)

**Along the route** — Nanqin Lake has a reshaped shoreline and a smaller reflection pass. Look for stepped fields in the Tianzhu valley, gravel bars along the river and timber bays under the stepped gables in Manchuanguan. Vehicle body dimensions and road widths have been revised. Earlier records stay in local storage, separate from this version’s times.

![Time trial along Nanqin Lake](screenshots/lakeside.jpg)

![A riverside village on the Nanqin route](screenshots/nanqin-village.jpg)

Follow the village signs to Heilongkou and Faguan. Look for shop awnings, market stalls and six new roadside parking areas. These are scenic details outside the timed road. Shop names and parking layouts are illustrative.

**Updates** — Connection status, automatic retries and download progress are available on Windows and Android. The offline HTML edition opens the release page in your browser.

For a downhill start, select **熊耳山 → 反向** and descend 5.306 km from Xianshenzhai Square. Start at Huangsha Bridge and take the left fork before the summit marker. The yellow centerline continues toward the reservoir, while a narrow concrete road climbs through the trees to the TV tower on Songduo Peak. The combined run takes you all the way up on a single clock.

Follow the river past Manchuanguan, climb through the exposed rock of Dafu Gorge or tackle the unmarked switchbacks on Xiong'er Mountain. Each stage runs in both directions.

| The Muwang entrance | Along the Jinqian River near Manchuanguan |
| --- | --- |
| ![Timber gateway at Muwang](screenshots/muwang.jpg) | ![Riverside houses on G242](screenshots/manchuan.jpg) |
| **Fields along the Tianzhu Mountain road** | **The dam at Nanqin Lake** |
| ![Stepped fields on X212](screenshots/terraces.jpg) | ![Autumn on the shore of Nanqin Lake](screenshots/nanqin.jpg) |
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
- **macOS and browsers** — Extract `Qinling-HTML.zip` and open `index.html` locally in a current version of Chrome, Safari or Edge with WebGL 2 enabled. All assets are embedded. This edition supports time trials, local AI races and desktop split screen. Private rooms and in-app installation require a native build.

Drive with the arrow keys or WASD. Tap **Space** while turning to start a handbrake drift, then countersteer. Press **R** to recover with a three-second penalty, **C** to switch between the five camera views, **L** to toggle the racing line and **Esc** to pause. Blue suggests accelerating, green means hold your speed and red warns you to brake.

Choose one of ten vehicles and three steering presets. Each car has its own personal best for each direction of a stage. Season controls the scenery. Set the weather and time of day separately. Android starts in **流畅** (Smooth) mode with simpler trees, fewer lights and a lower rendering budget. Enable shadows and water reflections individually or choose **高画质** (High) for both.

Drag horizontally on the car in the main menu to turn it around. Double-click the background to reset the view. Each model has a distinct roofline, wheel design, lighting and bodywork. The SU7's rear spoiler rises at speed and tilts under braking. These are stylized models with game-specific handling.

![The ten vehicles seen from the rear, side and front](lineup.jpg)

## Race with friends

1. Use the same release on all devices. Pick a car. The host also selects the route, direction, season, weather and time of day.
2. Open **好友房间** (Friends), enter a nickname and choose **创建房间** (Host). Check the host's reachable IPv4 address and use **复制邀请** (Copy invite). Share the invitation privately because it contains the room key.
3. The host sets the number of AI opponents (off or 1–6) and their difficulty. Friends paste the full invitation, choose **加入房间** (Join), check the settings and press **准备** (Ready). Changes to the AI settings clear guest readiness.
4. With two to four people in the room, choose **全员发车** (Start race). The countdown starts after everyone loads the track. Stay in the room after finishing to let the remaining drivers finish.

The host listens on TCP port 38107 while the room is open. Use a shared LAN or a directly reachable host address. There is no public lobby, relay or automatic NAT traversal. The host handles contact between cars. The clock keeps running during multiplayer pauses, and the room closes when the host leaves.

## Stage guide · 24 base routes plus 38 sections

Select **黄沙岭 → 北坡** to drive the 5.452 km descent from the summit to Erlongshan Reservoir. This section keeps its existing times and ghosts in both directions.

| Stage | Route | Distance |
| --- | --- | ---: |
| Huangshaling Pass | Huangsha Bridge ↔ Erlongshan Reservoir | 11.020 km |
| Old Qinling Highway | Xiaoshangyuan ↔ Qinlingtou | 17.348 km |
| Shangzhou North Ring Road | Dan River west bank ↔ eastern ramp | 6.940 km |
| Xian'e Lake | Foot of the dam ↔ Huangshaling foothills | 7.340 km |
| Daiyun Mountain · From the fork | Huangshaling fork ↔ Songduo Peak TV tower | 3.988 km |
| Majieling | South portal ↔ Majie town | 7.120 km |
| Jianganling · Tiesuoguan | Gaoyao ↔ East slope of the pass | 11.894 km |
| Huangshaling–Songduo Peak | Huangsha Bridge ↔ Songduo Peak TV tower | 9.456 km |
| Niubeiliang · G211 | Western valley ↔ Huanghualing | 18.362 km |
| Muwang Forest Park · G345 | North portal approach ↔ Eastern valley | 15.768 km |
| Manchuanguan · G242 | Jinqian River valley ↔ West of the old town | 15.808 km |
| Tianzhu Mountain · X212 | North of Manchuanguan ↔ Scenic area approach | 23.222 km |
| Nanqin Lake · G242 | Nanqin Reservoir ↔ South slope of Dianling | 18.710 km |
| Huajin Road I · G242 | Luofu ↔ Upper Dafu Gorge | 17.578 km |
| Huajin Road II · G242 | Upper Dafu Gorge ↔ Huanglongpu area via Wengongling | 20.254 km |
| Xiong'er Mountain | Northwest of Jinlingsi ↔ Xianshenzhai Square | 5.306 km |
| Jinsixia · S520 | Taiji River south road ↔ Xinkailing ridge | 9.360 km |
| Jiguanling · S313 | West of Yangxie ↔ North of Hongyansi | 18.696 km |
| Mangling · X211 | North of Yecun ↔ Beikuanping | 19.648 km |
| Zhulinguan · G345 | East of Zhulinguan ↔ West of Jinsixia town | 16.198 km |
| Shangyang Avenue | Gouyukou east ↔ Guishan Avenue | 5.500 km |
| Ta'erping | Northern valley ↔ Hillside | 9.850 km |
| Jiangjunmiao | Southern junction ↔ Northern plateau | 10.186 km |
| Danning Expressway · G4015 | West of Zhulinguan ↔ Towards Yinhua | 17.012 km |

The two halves of the Luofu climb share a timing location and have separate timers. X212 follows the valley toward Tianzhu Mountain. The G242 stage ends at the western edge of the old town. The Xiong'er village road is an estimate based on visible switchbacks. The plaza at the top is an interpretation of the clearing seen in imagery. The Huanglongpu endpoint is approximate. See the [route notes](ROUTES.zh-CN.md) for sources and reconstruction limits.

Choose the short climb or the combined stage before starting. Both turn left just below the pass onto a narrow concrete road with no lane markings. Press **L** to toggle the racing line. The combined run uses one timer from bridge to tower. Each direction has its own record and ghost. The updated climb and combination require the same game version for all players in a private room.

The TV tower access road is estimated from imagery and terrain, particularly under forest cover and near the summit. Majieling and Jianganling follow mapped road alignments. The North Ring Road includes simulated hillside terraces and side streets for scenery. See the [Chinese notes](README.zh-CN.md) for data sources.

The stages combine mapped roads, elevation data and hand-built scenery. About 5.65 km of the [lakeside route](仙娥湖赛段.png) was estimated from imagery and terrain. Road widths, structures and handling are gameplay approximations. Never use the course as a real-world navigation guide.

## Updates and development

Choose **驾驶音乐** in Settings for off, soft or standard volume. **M** mutes all audio. The clock stops at the line. Tap or press Space to skip the camera sequence.

After rebaking terrain, run `python tools/parcels.py` with Shapely 2.1 or later to reproject nearby fields and solar arrays. Use `node tools/clearance.mjs --all` to sample all 124 timed directions.

The game checks the latest stable GitHub release on startup. You can turn this off under **更新** (Updates). Downloads require confirmation. Both native builds verify the package before applying an update.

Run `npm ci` and `npm run build` in the source directory to generate the standalone HTML. Run `npm test` for the driving simulation and `npm run test:clearance` for road and courtyard sampling. See the [build and release guide](PUBLISH.md) for native packages and the [Chinese guide](README.zh-CN.md) for route research and data preparation.

## Credits

Roads, land use, selected building footprints and bridge alignments © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The derived geographic data in `src/data`, including `structures.json`, is available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Building heights, facades, bridge supports and roadside equipment are artistic approximations.

Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA. All rights reserved.

Three.js and fflate are distributed under the MIT License. Barlow Condensed and Ma Shan Zheng are distributed under the SIL Open Font License 1.1. The standalone HTML includes the license texts.
