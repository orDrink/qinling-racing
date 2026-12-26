# Road width audit for v1.5.0

## v1.11.0 update

The table below still describes the motor lanes. The North Ring has an estimated 2.55 m cycle lane along each outer edge on open stretches. The Huangsha Bridge town approach shared by Huangshaling and Songduofeng uses up to 2.35 m on each side. The margins narrow at junctions and tunnel portals. The [local road description](https://eslrb.slrbs.com/slrb/20160119/mhtml/page_08_content_20160119009001.htm) reports four lanes and 26 m overall on the ring. It does not specify individual cycle lane widths. These scene dimensions are estimates. The atlas now lists 20 routes, with Huangshaling North selectable as a section.

The 21 route choices use 19 road geometries. Huangshaling has a separate north-slope start. Songduofeng has a second start that includes the approach from Huangsha Bridge. Splits and reverse runs use the same surface.

## What the map can tell us

The horizontal road coordinates are in metres. The bake uses 92,484 metres per degree of longitude (92,336 for the old Qinling road) and 110,921 per degree of latitude. Across the samples below, the east–west scale differs from the local WGS84 scale by less than 0.8%. The cross sections are placed directly in metres along unit normals. A 7 m surface spans 7 m in plan, irrespective of the screen resolution, camera or vehicle.

We sampled each alignment every 20 m against the local Shaanxi [OpenStreetMap](https://www.openstreetmap.org/copyright) extract. The match column counts samples within 12 m of a nearby mapped road segment. This checks alignment only. It includes nearby parallel roads and some of the game routes were derived from the same source. Matched ways had no usable width tags. G312 has two mapped lanes in the active carriageway. The low match rates at Xian'e Lake, Songduofeng and Xiong'er Mountain reflect incomplete road coverage and hand-fitted paths.

Each row includes a separate visual check on [Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer) at zoom 18. The sample column gives metres from the start of the baked road, before the timing offset. At these latitudes one image pixel spans roughly 0.49–0.50 m. A 14-pixel band represents about 7 m. Shoulders, tree cover, shadows, parallel tracks, image offsets and differing capture dates limit precision. One view cannot establish a constant width for a whole pass.

## Width decisions

Widths are modelled pavement widths in metres, excluding bus bays, gravel shoulders and the opposite carriageway of the ring road. The two base columns give the regular open-road width. The last column includes local widening and the town approach. Road numbers identify corridors. The section categories are game assumptions. A route number alone does not establish a surveyed technical class or design speed.

| Road | Reference and modelled section | Sample m | Match | v1.4.1 | v1.5.0 | New range m |
|---|---|---:|---:|---:|---:|---:|
| 黄沙岭 | S307 mountain road with a four-lane approach | 4106 | 100% | 7.20 | 7.20 | 7.20–14.00 |
| 老秦岭 | S101 two lanes with bend widening | 6358 | 100% | 6.96 | 7.28 | 7.28–8.16 |
| 北环路 | G312 divided, two active lanes | 5888 | 100% | 7.46 | 7.46 | 7.46 |
| 仙娥湖 | Narrow lakeside road with passing space at bends | 3926 | 24.6% | 4.50 | 4.50 | 4.50–5.44 |
| 松朵峰 | Narrow concrete spur after the shared approach | 8536 | 59.0% | 4.50 | 4.50 | 4.50–14.00 |
| 麻街岭 | Old G312, constrained mountain section | 3088 | 100% | 6.46 | 6.72 | 6.72 |
| 箭杆岭 | G344 two lanes | 3894 | 100% | 6.96 | 7.28 | 7.28 |
| 牛背梁 | G211 two lanes | 16934 | 100% | 6.96 | 7.28 | 7.28 |
| 木王山 | G345 two lanes | 12296 | 100% | 6.96 | 7.28 | 7.28 |
| 漫川关 | G242 wider valley road | 10326 | 100% | 7.46 | 7.72 | 7.72 |
| 天竺山 | X212 constrained two lanes | 5942 | 100% | 6.46 | 6.78 | 6.78 |
| 南秦湖 | G242 two lanes with tunnel kerbs | 9878 | 100% | 6.96 | 7.28 | 7.28 |
| 罗敷峪 | G242 two lanes | 9376 | 100% | 6.96 | 7.28 | 7.28 |
| 文公岭 | G242 two lanes | 5384 | 100% | 6.96 | 7.28 | 7.28 |
| 熊耳山 | Narrow village access road | 2576 | 48.9% | 4.50 | 4.50 | 4.50 |
| 金丝峡 | S520 constrained two lanes with wider bends | 5870 | 100% | 6.46 | 6.78 | 6.78–7.72 |
| 鸡冠岭 | S313 two lanes | 10140 | 100% | 6.96 | 7.28 | 7.28 |
| 蟒岭 | X211 constrained two lanes | 16544 | 100% | 6.46 | 6.78 | 6.78 |
| 竹林关 | G345 wider valley road | 9484 | 100% | 7.46 | 7.72 | 7.72 |

The reference for lane dimensions is [JTG B01–2014, table 4.0.2](https://xxgk.mot.gov.cn/2020/jigou/glj/202006/P020230628577830212881.pdf#page=17). Design speed and cross-section type matter. On regular marked two-lane roads the new edge stripe centre is 0.14 m inside the pavement edge, previously 0.234 m. A 6.78 m surface therefore leaves 6.50 m between the stripe centres, and a 7.28 m surface leaves 7.00 m. Narrow access roads keep their existing dimensions. We kept the old Huangshaling pass separate from the [new G242 tunnel alignment](https://eslrb.slrbs.com/slrb/20200111/html/content_20200111003006.htm). The latter's roadbed width cannot be applied to the pavement of the old road.

Run `npm run test:driving` to check all 135,489 cross sections and racing-line limits. Run `node tools/clearance.mjs --all` to test the generated road surface at five lateral positions per metre in all 110 timed directions. These checks cover the game geometry. The dimensions are estimates for a closed-course simulation.
