# Shangluo map landmarks

The world map projects each landmark from WGS84 longitude and latitude, then samples the relief mesh for height. The route ID only links a landmark to its stage selection. Reversing a route, moving a timing gate or changing road sampling leaves the landmark in place.

The coordinates below document the anchors used in [atlasSites.js](src/atlasSites.js). For large areas the icon identifies a representative feature. The number of decimal places records the map input, not survey accuracy.

| Landmark | Longitude | Latitude | Reference and interpretation |
| --- | ---: | ---: | --- |
| 二龙山水库大坝 | 109.915664 | 33.900732 | Mean of vertices on the [reservoir dam](https://www.openstreetmap.org/way/159520704). |
| 松朵峰 | 109.933611 | 33.908333 | Approximate local summit in the elevation grid, about 1,254 m. The antenna is symbolic. |
| 箭杆岭 · 陕豫界 | 110.628805 | 33.920833 | Approximate intersection of the [pass road](https://www.openstreetmap.org/way/1094334489) with the simplified eastern boundary of Luonan. See the [Shaanxi gazetteer](https://dfz.shaanxi.gov.cn/zslm/fzzlk/xbsxsxz/xbsxz/sls_16207/201405/P020240923607061226362.pdf#page=97). |
| 牛背梁主峰 | 108.969268 | 33.874189 | [Named summit](https://www.openstreetmap.org/node/10313037697). |
| 木王山景区停车场 | 108.652605 | 33.443685 | [Visitor parking area](https://www.openstreetmap.org/node/14016643499) serving the park. |
| 漫川关镇 | 110.056675 | 33.234112 | [Town location](https://www.openstreetmap.org/node/3013865773). |
| 天竺山主峰区域 | 110.009444 | 33.397222 | Approximate summit area using a 2,066 m high point in the elevation grid. The nearby motorway junctions carry the same name. |
| 南秦水库 | 109.846000 | 33.861830 | Midpoint between the north and south [shorelines](https://www.openstreetmap.org/way/159520627) at this longitude. |
| 金丝大峡谷 | 110.557890 | 33.351187 | [Mapped gorge](https://www.openstreetmap.org/node/3803632500), also shown on [Mapcarta](https://mapcarta.com/zh/N3803632500). |
| 北宽坪河谷公路桥 | 110.141291 | 33.918287 | Center of the [mapped road bridge](https://www.openstreetmap.org/way/581282895). The artistic suspension bridge in the riding scene has no verified location on the atlas. |

Map features © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Elevation from [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/) (Skadi). See the repository's data credits for the underlying map and terrain.
