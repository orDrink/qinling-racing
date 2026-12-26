# 秦岭竞速

[English](README.md) · [下载游戏](https://github.com/orDrink/qinling-racing/releases/latest)

《秦岭竞速》是一款以陕西商洛及秦岭山区为背景的离线 3D 驾驶游戏。你可以沿南秦湖的库岸过弯，翻越林间山口，也可以在商鞅大道的车流中穿过红绿灯路口。赛道走向和起伏以真实路网与高程数据为基础，沿途建筑、植被、水景和交通由游戏重建。

## 比赛方式

- 在三维地图上选择路线、赛段和方向，设置季节、天气与昼夜，再选择车辆。
- 可单人计时，也可与最多 6 名 AI 对手比赛。社会车流密度可单独设置，沿途会遇到进出站的公交车和从支路汇入的车辆。
- 电脑端支持双人分屏。Windows 和 Android 端支持 2 至 4 人局域网比赛，房主可添加 AI 对手。
- 可按设备性能选择画质档位，单独调整分辨率、阴影、反射等效果。

## 下载与运行

| 平台 | 运行方式 |
| --- | --- |
| [Windows x64](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-Windows-x64.zip) | 完整解压后运行 `Qinling.exe`，需要 [WebView2](https://developer.microsoft.com/microsoft-edge/webview2/)。 |
| [Android 10 及以上](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-Android.apk) | 安装 APK 后横屏游玩。 |
| [Apple 芯片 Mac](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-macOS-Universal.pkg) | 适用于 macOS 13 及以上。应用采用本地临时签名，安装包未经 Apple 公证。 |
| [浏览器](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-HTML.zip) | 解压后用支持 WebGL 2 的浏览器直接打开 `index.html`。 |

用 **WASD** 或**方向键**驾驶，**空格**拉手刹，**R** 复位，**C** 切换视角，**L** 切换辅助走线，**Esc** 暂停。也支持触屏和手柄操作。

### Mac 更新

打开「版本更新」→「保存并检查更新」。有匹配的签名补丁时，选择「增量更新」即可。没有匹配补丁时，请使用上方完整安装包。

使用 v2.4.0、v2.5.0、v2.6.0 或 v2.6.1 的玩家，可先用较小的 [Mac 迁移包](https://github.com/orDrink/qinling-racing/releases/latest/download/Qinling-macOS-Upgrade.zip)升级一次。保留旧应用，把迁移包解压到其他文件夹，启动新应用。如出现提示，选中原来的应用。确认新游戏正常载入后再替换旧应用。

## 本地构建

依次运行 `npm ci` 和 `npm run build` 生成可独立运行的 `index.html`。运行 `npm test` 检查驾驶模拟。各平台打包方法见[构建与发布说明](PUBLISH.md)。

## 数据与许可

道路、地块、部分建筑轮廓与桥梁数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。`src/data` 中的衍生地理数据按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。

Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA. All rights reserved.

Three.js 和 fflate 采用 MIT 许可。Barlow Condensed 和 Ma Shan Zheng 采用 SIL OFL 1.1。许可文本已嵌入单文件游戏。
