# Qinling Racing

[简体中文](README.zh-CN.md) · [Downloads](https://github.com/orDrink/qinling-racing/releases/latest)

Qinling Racing is an offline 3D driving game set in the Qinling Mountains of Shaanxi, China. Follow the reservoir bends at Nanqin Lake, climb the wooded passes above Shangluo, or drive through the signalized intersections of Shangyang Avenue. Road alignments and elevations come from map and terrain data. Buildings, vegetation, water and traffic are reconstructed for the game.

## Racing

- Select a road on the 3D map, choose a section and direction, set the season, weather and time of day, then pick a vehicle.
- Run a time trial or race up to six AI drivers. Set traffic density separately. Watch for buses pulling out of stops and vehicles entering from side streets.
- Play split screen on a desktop or join a private LAN race with two to four players on Windows and Android. The host can add AI opponents.
- Adjust resolution, shadows, reflections and other effects to suit your device. The interface is in Simplified Chinese.

## Play offline

| Platform | Getting started |
| --- | --- |
| [Windows x64](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-Windows-x64.zip) | Extract the entire ZIP and run `Qinling.exe`. Requires [WebView2](https://developer.microsoft.com/microsoft-edge/webview2/). |
| [Android 10+](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-Android.apk) | Install the APK and play in landscape. |
| [Apple silicon Mac](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-macOS-Universal.pkg) | Install on macOS 13 or later. The app is ad hoc signed and the package is not notarized by Apple. |
| [Browser](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-HTML.zip) | Extract and open `index.html` locally in a WebGL 2 browser. |

Use **WASD** or the **arrow keys** to drive, **Space** for the handbrake, **R** to recover, **C** to change cameras, **L** for the racing line and **Esc** to pause. Touch controls and gamepads are also supported.

### Mac updates

Open **版本更新 → 保存并检查更新** and choose **增量更新** when a compatible signed patch is available. Otherwise, use the full installer above.

If you have v2.4.0, v2.5.0, v2.6.0 or v2.6.1, you can use the smaller [Mac upgrade ZIP](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-macOS-Upgrade.zip) once. Keep the old app, extract the ZIP into a different folder and launch the new app. Select the old app if prompted. Replace it only after the new game loads successfully.

## Build

Run `npm ci` and `npm run build` to generate the self-contained `index.html`. Run `npm test` to check the driving simulation. See the [packaging guide](PUBLISH.md) for native builds.

## Credits

Roads, land use, building footprints and bridge alignments © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Derived geographic data in `src/data` is available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA. All rights reserved.

Three.js and fflate use the MIT License. Barlow Condensed and Ma Shan Zheng use the SIL Open Font License 1.1. The standalone HTML includes the license texts.
