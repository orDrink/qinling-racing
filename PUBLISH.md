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

The visual checks cover terrain topology and the atlas camera. The cockpit test uses Edge to count rear-view renders per simulated second and to exercise all ten vehicles. It does not measure device FPS.

To regenerate the world map, run `python tools/atlas.py <data-directory>` with NumPy, SciPy, Shapely 2 and pyosmium. The input folder needs shaanxi.osm.pbf and eight Skadi tiles from N33E108 through N34E111 in .hgt.gz format. The packed network uses three bits for the four road classes and rivers, plus thirteen bits for the point count. Keep the decoder in src/relief.js in sync with the generated archive.

## Native builds

Use Windows x64 with .NET Framework 4.8, JDK 17 (set `JAVA_HOME`), Python with Pillow and the Node dependencies above.

- Install [Android SDK Build Tools](https://developer.android.com/tools/releases/build-tools) 36 and SDK Platform 36. Point `QINLING_BUILD_TOOLS` to the folder containing `aapt2.exe` and `QINLING_ANDROID_JAR` to the platform's `android.jar`.
- Extract [Microsoft.Web.WebView2 1.0.3537.50](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3537.50) into `.build/webview/` with its `lib` and `runtimes` directories intact. See [WebView2 runtime distribution](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution).
- Set the update repository in `release.json` before building your own distribution. Run `npm run pack` to build the HTML, Windows ZIP, signed APK and checksums.

After `node build.mjs --test`, run `node tools/reflections.mjs` in Edge to check road and vehicle reflection refreshes, reuse, tunnel suppression, mobile and split-screen rendering. Use `node tools/performance.mjs` for the mobile scene budget and `node tools/tunnels.mjs` to detect shader compilation at portals.

The desktop and browser builds embed compressed terrain for offline use. Android retains the original 19 local `.qmap` files and embeds the four v2 additions in the page so older hosts can apply signed updates. Run `node tools/test-maps.mjs` to check the packed vertex and face data and field anchors. Run `node tools/rooms.mjs --android-assets` after packing to exercise route changes with the split assets in a browser. Use `node tools/clearance.mjs --all` to sample all 124 directions with both quality settings represented.

The first build creates a signing identity under `.private/`. Keep an encrypted backup of the entire directory outside the repository. Never publish this directory. Existing installations need the same signing identity for future updates. Windows verifies a signed file manifest. The EXE has no Authenticode signature. Android checks the application ID, signer and version before opening the system installer.

## Optional content patches

Keep the exact factory files in .build/bases/vX.Y.Z after shipping a full release. This ignored directory contains each HTML baseline and host fingerprints. Back it up separately from the signing key. Never substitute a rebuilt HTML file for a published baseline.

Starting with the v1.3.1 host, the packer compares prior baseline fingerprints with the current native files and signing certificate. Android also requires matching map files. A compatible build generates a cumulative QR1 patch per eligible baseline when it is smaller than the full package and at most 16 MB. Run npm run test:delta after packing with the JDK tools on PATH. The test uses its own temporary certificate.

The client checks the release digest and signature, the platform and native version, the original page digest and the reconstructed page digest. It keeps the factory game intact. A corrupt overlay falls back to the bundled game at launch. A new native host uses its own baseline. Browser players download the complete HTML.

## Publish a stable release

1. Increment the three-part version in `package.json` and the lockfile, for example with `npm version patch --no-git-tag-version`. Run the tests and `npm run pack`.
2. Commit the intended source files with an English commit message. Exclude signing material, raw reference downloads, local settings and build caches.
3. Create a GitHub release with the corresponding tag, such as `v1.0.10`. Write the release title and notes in English. Attach `dist/Qinling-Windows-x64.zip`, `dist/Qinling-Android.apk`, `dist/Qinling-HTML.zip` and `dist/SHA256SUMS.txt`. Attach every .qpatch listed in the new checksum file as well. Skip stale files left in dist from previous builds. Keep the asset names unchanged.
4. Publish as the latest stable release. Check the tag and asset digests in the [latest release response](https://docs.github.com/en/rest/releases/releases#get-the-latest-release). Test an upgrade from a previous installation when available.

The updater checks GitHub's SHA-256 digest and the native signature before applying an update. Android prompts for installation approval. Windows stores verified versions under `%LOCALAPPDATA%\QinlingRacing\Versions`.
