# 秦岭竞速

[English](README.md) · [下载游戏](https://github.com/orDrink/qinling-racing/releases/latest)

《秦岭竞速》是一款以陕西商洛为背景的离线 3D 赛车游戏。沿南秦湖过弯、翻越秦岭山口，或驶入商鞅大道的车流。赛道依据真实路网和高程数据生成，沿途景观与交通由游戏模拟。

## 比赛方式

- 在三维地图上选择路线、赛段和方向，设置季节、天气与昼夜，再选择车辆。
- 可单人计时或挑战最多 6 名 AI 对手，社会车流密度可单独设置。
- 电脑端支持双人分屏。Windows 和 Android 支持 2 至 4 人局域网比赛，房主可添加 AI 对手。
- 画面设置可调整分辨率、植被模型精度、阴影、反射、对比度和饱和度。

## 下载与运行

| 平台 | 运行方式 |
| --- | --- |
| [Windows x64](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-Windows-x64.zip) | 完整解压后运行 `Qinling.exe`，需要 [WebView2](https://developer.microsoft.com/microsoft-edge/webview2/)。 |
| [Android 10 及以上](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-Android.apk) | 安装 APK 后横屏游玩。 |
| [Apple 芯片 Mac](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-macOS-Universal.pkg) | 适用于 macOS 13 及以上。应用采用本地临时签名，安装包未经 Apple 公证。 |
| [浏览器](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-HTML.zip) | 解压后用支持 WebGL 2 的浏览器直接打开 `index.html`。 |

用 **WASD** 或**方向键**驾驶，**空格**拉手刹，**R** 复位，**C** 切换视角，**L** 切换辅助走线，**Esc** 暂停。也支持触屏和手柄操作。

安装版可在「版本更新」中选择「增量更新」。补丁覆盖同一主版本内往前五版的兼容安装包，按上次完整安装的版本匹配。打补丁不会改变这个版本。没有匹配补丁时，请使用完整包。

Mac v2.4.0 至 v2.6.1 也可将 [Mac 迁移包](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-macOS-Upgrade.zip)解压到其他文件夹，按提示选择旧应用，确认新游戏正常载入后再替换。详见 [Mac 迁移说明](PUBLISH.md#apple-silicon-mac-builds)。

## 本地构建

使用 Node.js 24，依次运行 `npm ci` 和 `npm run build` 生成单文件 `index.html`。`npm test` 可检查驾驶模拟。详见[构建与发布说明](PUBLISH.md)。

## 数据与许可

道路、地块、部分建筑轮廓与桥梁数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。`src/data` 中的衍生地理数据按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。

Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA. All rights reserved.

Three.js 和 fflate 采用 MIT 许可。Barlow Condensed 和 Ma Shan Zheng 采用 SIL OFL 1.1。许可文本已嵌入单文件游戏。
