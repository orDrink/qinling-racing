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
npm run test:turnouts
npm run test:field
npm run test:opponents
npm run test:duo
npm run test:lan
npm run test:visuals
npm run test:cockpit
npm run test:atlas
npm run test:fold
```

Use `node tools/field.mjs --pace` to compare a single Expert SU7 against the v1.8.0 forward times. The benchmark uses dry weather, a 120 Hz simulation, an empty track and the same starting slot. Use `node tools/field.mjs --all` for six-car dry and snow simulations across all 124 timed directions. The shorter test includes passing on both sides, blocked lanes, contact, recovery protection and changing grip. On Windows with Edge, `npm run bench:split` reports frame submission plus a one-pixel GPU readback at fixed 1120 × 630 resolution, with zero and six opponents. It measures rendering at prescribed positions, excluding gameplay simulation and input latency.

Use `npm run test:turnouts` to test both directions of every parking approach with a car, bus and semi, drive into marked spaces, check curb and vehicle impacts and verify replay and network positions. Cars reverse out and rejoin after a turn. All three vehicle classes drive through fuel bays. Use `node tools/clearance.mjs --courses` for the full geometry checks including cycle lanes, junctions and bridge clearance.

The clearance check samples the generated road deck at five offsets per metre and checks village plots and shop fronts against the terrain. Offline inspections keep the full terrain index available before the first draw. It shares the full pass geometry with the north stage and tests the mirrored ring road separately. It cannot detect every intersection. On Windows with Edge, `npm run test:mobile` reports draw calls and triangles at 22 fixed viewpoints in Smooth mode. Measure frame rate separately on a physical device.

Open `index.html` in a browser with WebGL 2. On Windows with Edge, `npm run test:browser` exercises the game. With the JDK on PATH and the .NET Framework compiler installed, `npm run test:rooms` connects the two native transports over loopback using browser clients. It also tests release selection against a simulated GitHub response.

Use `npm run test:lan` to check the ten-car grid in all 124 directions and exercise host contact resolution, acknowledgements, recovery, disconnection and AI finishes. Use `node tools/rooms.mjs --ai` for six opponents with each native transport hosting in turn. This also checks that changing the difficulty clears guest readiness. Add `--android-assets` after packing to test the Android map files.

The visual checks cover terrain topology and the atlas camera. The cockpit test uses Edge to count rear-view renders per simulated second and to exercise every playable vehicle. It does not measure device FPS.

To regenerate the world map, run `python tools/atlas.py <data-directory>` with NumPy, SciPy, Shapely 2 and pyosmium. The input folder needs shaanxi.osm.pbf and eight Skadi tiles from N33E108 through N34E111 in .hgt.gz format. The packed network uses three bits for the four road classes and rivers, plus thirteen bits for the point count. Keep the decoder in src/relief.js in sync with the generated archive.

## Native builds

Use Windows x64 with .NET Framework 4.8, JDK 17 (set `JAVA_HOME`), Python with Pillow and the Node dependencies above.

- Install [Android SDK Build Tools](https://developer.android.com/tools/releases/build-tools) 36 and SDK Platform 36. Point `QINLING_BUILD_TOOLS` to the folder containing `aapt2.exe` and `QINLING_ANDROID_JAR` to the platform's `android.jar`.
- Extract [Microsoft.Web.WebView2 1.0.3537.50](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3537.50) into `.build/webview/` with its `lib` and `runtimes` directories intact. See [WebView2 runtime distribution](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution).
- Set the update repository in `release.json` before building your own distribution. Run `npm run pack` to build the HTML, Windows ZIP, signed APK and checksums.

After `node build.mjs --test`, run `node tools/reflections.mjs` in Edge to check road and vehicle reflection refreshes, reuse, tunnel suppression, mobile and split-screen rendering. Use `node tools/performance.mjs` for the mobile scene budget and `node tools/tunnels.mjs` to detect shader compilation at portals.

The desktop and browser builds embed compressed terrain for offline use. Android retains the original 19 local `.qmap` files and embeds the four v2 additions in the page so older hosts can apply signed updates. Run `node tools/test-maps.mjs` to check the packed vertex and face data and field anchors. Run `node tools/rooms.mjs --android-assets` after packing to exercise route changes with the split assets in a browser. Use `node tools/clearance.mjs --all` to sample all 124 directions with both quality settings represented.

The first build creates a signing identity under `.private/`. Keep an encrypted backup of the entire directory outside the repository. Never publish this directory. Existing installations need the same signing identity for future updates. Windows verifies a signed file manifest. The EXE has no Authenticode signature. Android checks the application ID, signer and version before opening the system installer.

## Apple silicon Mac builds

The Mac app requires macOS 13 or later. It is ad hoc signed and the installer is not notarized. The app verifies content patches using the public certificate in `native/mac/release.cer`. It must match the release signer used by `npm run pack`. Keep the private key on the signing machine.

1. After packing, run `node tools/mac-patch.mjs` to check update selection and `node tools/mac-seed.mjs --test` to reconstruct the new page from each supported legacy release. The latter reads the original `Windows.html` baselines under `.build/bases/` and normalizes line endings to LF.
2. Push the release commit with its generated `index.html` to `main`, or run [Build macOS installer](.github/workflows/macos.yml) on that commit. The workflow runs `bash tools/mac-package.sh --test`, verifies the packaged app, checks its embedded page, launches the game and tests the native patch decoder with a temporary identity. The standard Apple silicon job launches the bundled WKWebView. The optional GPU-less x64 builder checks native resource loading and runs the same game startup probe in Chrome with software WebGL.
3. Download the `Qinling-macOS-Universal` artifact for that commit within one day. Check the SHA-256 digests of `Qinling-macOS-Universal.pkg` and `Qinling-macOS-Upgrade.zip` against `mac-checksums.txt`. Compare its `index.html` digest with `.build/bases/vX.Y.Z/macOS.html`. Add the two verified download hashes to `SHA256SUMS.txt` using the release filenames.

The PKG installs the full game. The smaller ZIP lets players migrate once from v2.4.0, v2.5.0, v2.6.0 or v2.6.1. Keep the old app in place, extract the ZIP into a different folder and open the new app. Select the original app if prompted. The new app reconstructs and verifies its game files in the user's Application Support folder. Replace the original app only after the new game loads. Use the PKG if the original files are unavailable.

## Optional content patches

Keep the exact factory files in `.build/bases/vX.Y.Z` after shipping a full release. This ignored directory contains each HTML baseline and `host.json`. Back it up separately from the signing key. Never substitute a rebuilt HTML file for a published baseline. Keep the folder names aligned with the stable releases, including archived ones. Use `node tools/pack.mjs --preview` for test builds to avoid registering an unpublished baseline.

The packer selects the five immediately preceding stable versions within the current major version from that inventory. Check the printed candidates against the release tags. All platforms use the same five versions. Each patch must match the native files and signing certificate, plus the map files on Android. If a baseline is missing or incompatible, players on that installation use the full package. The packer generates a cumulative QR1 patch only when smaller than the full download and at most 16,000,000 bytes. It moves obsolete Qinling patch files from the root of `dist` into `.build/delta/stale-*` and leaves archived releases intact. Run `npm run test:delta` after packing with the JDK tools on `PATH`. The test uses its own temporary certificate.

Mac installations from v2.7.0 onward can apply signed patches in game. For each compatible Mac baseline, `npm run pack` generates `dist/Qinling-macOS-vX.Y.Z.qpatch` using the **installed base version** in the filename. Publish it under the new release tag alongside the full PKG. The Mac packer uses the HTML ZIP as its size limit, and the client also checks that the patch is smaller than the PKG. When the host changes or the major version differs, offer the full installer. The Mac app menu also supports importing a local patch and restoring the installed version.

The client checks the release digest and signature, the platform and native version, the original page digest and the reconstructed page digest. It keeps the factory game intact. A corrupt overlay falls back to the bundled game at launch. A new native host uses its own baseline. Browser players download the complete HTML.

## Publish a stable release

1. Increment the three-part version in `package.json` and the lockfile, for example with `npm version patch --no-git-tag-version`. Run the tests and `npm run pack`.
2. Commit the intended source files with an English commit message. Exclude signing material, raw reference downloads, local settings and build caches.
3. Create a GitHub release tagged `vX.Y.Z` at the tested commit. Write the release title and notes in English. Attach `Qinling-Windows-x64.zip`, `Qinling-Android.apk`, `Qinling-HTML.zip`, `Qinling-macOS-Universal.pkg`, `Qinling-macOS-Upgrade.zip`, the combined `SHA256SUMS.txt` and every `.qpatch` it lists. Skip stale files left in `dist` from previous builds. Keep the asset names unchanged.
4. Publish as the latest stable release. Check the tag and asset digests in the [latest release response](https://docs.github.com/en/rest/releases/releases#get-the-latest-release). Test an upgrade from a previous installation when available.
5. Keep the five latest stable release pages, including the new release. Before retiring an older page, archive its metadata, tag reference and all assets. Verify every file against its published size and SHA-256 digest, and check the release checksum list. Remove only the archived release page and its assets. Keep its Git tag and original installation baselines. The oldest of the five patch sources can therefore remain eligible even after its release page retires.

The updater checks GitHub's SHA-256 digest and the native signature before applying an update. Android prompts for installation approval. Windows stores verified versions under `%LOCALAPPDATA%\QinlingRacing\Versions`.
