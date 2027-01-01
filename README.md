# Qinling Racing

[简体中文](README.zh-CN.md) · [Downloads](https://github.com/orDrink/qinling-racing/releases/latest)

Race along Nanqin Lake, climb the Qinling mountain passes or weave through Shangluo on Shangyang Avenue. This offline 3D game uses real road alignments and elevation data from Shaanxi, China, with reconstructed scenery and simulated traffic. The interface is in Simplified Chinese.

## Racing

- Pick a route, section and direction on the 3D map. Set the season, weather, time and traffic density, then choose a vehicle.
- Race the clock or up to six AI drivers. Desktop supports two-player split screen. Windows and Android support LAN races for two to four players, with optional AI opponents.
- Adjust resolution, vegetation detail, shadows, reflections, contrast and saturation in graphics settings.

## Download and play

| Platform | Getting started |
| --- | --- |
| [Windows x64](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-Windows-x64.zip) | Extract the entire ZIP and run `Qinling.exe`. Requires [WebView2](https://developer.microsoft.com/microsoft-edge/webview2/). |
| [Android 10+](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-Android.apk) | Install the APK and play in landscape. |
| [Apple silicon Mac](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-macOS-Universal.pkg) | Install on macOS 13 or later. The app is ad hoc signed and the package is not notarized by Apple. |
| [Browser](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-HTML.zip) | Extract and open `index.html` locally in a WebGL 2 browser. |

Drive with **WASD**, **arrow keys**, touch controls or a gamepad. Use **Space** for the handbrake, **R** to recover, **C** to switch cameras, **L** for the racing line and **Esc** to pause.

In the native apps, open **版本更新** and choose **增量更新** when available. Patches cover compatible full installations from the five preceding releases in the same major version. Applying a patch leaves the original installation version unchanged. If no patch matches, use the full download.

For Mac v2.4.0 through v2.6.1, you can also extract the [Mac upgrade ZIP](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-macOS-Upgrade.zip) separately and keep the original app until the new one runs. [Mac upgrade instructions](PUBLISH.md#apple-silicon-mac-builds)

## Build

With Node.js 24, run `npm ci`, then `npm run build` to generate `index.html`. Run `npm test` to check the simulation. See the [build and packaging guide](PUBLISH.md).

## Credits

Roads, land use, building footprints and bridge alignments © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Derived geographic data in `src/data` is available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA. All rights reserved.

Three.js and fflate use the MIT License. Barlow Condensed and Ma Shan Zheng use the SIL Open Font License 1.1. The standalone HTML includes the license texts.
