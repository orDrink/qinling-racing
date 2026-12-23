# Building Qinling Racing

## Browser game

Use Node.js 24 and npm. The baked terrain, routes and title artwork are included. Run from the project root.

```sh
npm ci
npm run build
npm test
node tools/dimensions.mjs
node tools/selection.mjs
npm run test:cars
npm run test:weather
npm run test:clearance
```

The clearance check samples the generated road deck at five offsets per metre and checks village plots against the terrain. It shares the full pass geometry with the north stage and tests the mirrored ring road separately. It cannot detect every intersection. On Windows with Edge, `npm run test:mobile` reports draw calls and triangles at 18 fixed viewpoints in Smooth mode. Measure frame rate separately on a physical device.

Open `index.html` in a browser with WebGL 2. On Windows with Edge, `npm run test:browser` exercises the game. With the JDK on PATH and the .NET Framework compiler installed, `npm run test:rooms` connects the two native transports over loopback using browser clients. It also tests release selection against a simulated GitHub response.

## Native builds

Use Windows x64 with .NET Framework 4.8, JDK 17 (set `JAVA_HOME`), Python with Pillow and the Node dependencies above.

- Install [Android SDK Build Tools](https://developer.android.com/tools/releases/build-tools) 36 and SDK Platform 36. Point `QINLING_BUILD_TOOLS` to the folder containing `aapt2.exe` and `QINLING_ANDROID_JAR` to the platform's `android.jar`.
- Extract [Microsoft.Web.WebView2 1.0.3537.50](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3537.50) into `.build/webview/` with its `lib` and `runtimes` directories intact. See [WebView2 runtime distribution](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution).
- Set the update repository in `release.json` before building your own distribution. Run `npm run pack` to build the HTML, Windows ZIP, signed APK and checksums.

The desktop and browser builds embed compressed terrain for offline use. Android bundles the same terrain as local `.qmap` files. Run `node tools/rooms.mjs --android-assets` after packing to exercise route changes with the split assets in a browser. Use `node tools/clearance.mjs --all` to sample all 86 directions with both quality settings represented.

The first build creates a signing identity under `.private/`. Keep an encrypted backup of the entire directory outside the repository. Never publish this directory. Existing installations need the same signing identity for future updates. Windows verifies a signed file manifest. The EXE has no Authenticode signature. Android checks the application ID, signer and version before opening the system installer.

## Publish a stable release

1. Increment the three-part version in `package.json` and the lockfile, for example with `npm version patch --no-git-tag-version`. Run the tests and `npm run pack`.
2. Commit the intended source files with an English commit message. Exclude signing material, raw reference downloads, local settings and build caches.
3. Create a GitHub release with the corresponding tag, such as `v1.0.10`. Write the release title and notes in English. Attach `dist/Qinling-Windows-x64.zip`, `dist/Qinling-Android.apk`, `dist/Qinling-HTML.zip` and `dist/SHA256SUMS.txt`. Keep the asset names unchanged.
4. Publish as the latest stable release. Check the tag and asset digests in the [latest release response](https://docs.github.com/en/rest/releases/releases#get-the-latest-release). Test an upgrade from a previous installation when available.

The updater checks GitHub's SHA-256 digest and the native signature before applying an update. Android prompts for installation approval. Windows stores verified versions under `%LOCALAPPDATA%\QinlingRacing\Versions`.
