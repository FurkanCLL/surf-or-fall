# Surf or Fall · 0.10.1 checks

## Release summary (0.10.1)

- `npm test`: **48/48 passed** across all **26 courses** (`7 Easy`, `9 Medium`, `10 Hard`), verifying full corridor clearance across all spinning/animated landmarks, finish sightlines (`>= 4`), SHA-256 determinism, scenery budgets (`<= 320,000` tris / `<= 55` batches), Early-Z `renderOrder`, zero em dashes in TS/tests, `public/site.webmanifest` + `index.html` 26-map metadata, and all `Clockwork v2` double-jump / medal / single-jump-fail physics invariants.
- `npm run build`: TypeScript (`tsc --noEmit`), Vite bundle, static pages, and portable `Surf-or-Fall.html` (embedding all 26 freshly regenerated map covers) built cleanly in ~202 ms.
- `npm run test:browser`: Full Chrome offline menu (`menu.mjs`, 26 previews, `7/9/10` difficulty filters, touch steering/jump/rotation), real-time Islands Play (`00:35.723`) + Venice -> Paper World -> Clockwork -> Islands View run (`game.mjs`), and 9-track audio mixer (`sound.mjs`, overlaps `3.53-12.24 s`, peak `0.681`) all passed.
- **Hardware GPU benchmark & 26-map memory soak (`Intel(R) Graphics 0x00007D67`, D3D11 ANGLE, `1920x1080 @ 1.5 DPR`):**
  - `sunset-bay` (Islands grounding audit): `7.02 ms` (`142 FPS` Auto) / `12.82 ms` (`78 FPS` High); `247,501` tris / `18` batches; `course.ts` untouched.
  - `brick-bay` (Solid LEGO metropolis rebuild): `5.46 ms` (`183 FPS` Auto) / `12.69 ms` (`79 FPS` High); `192,318` tris / `21` batches; `course.ts` untouched.
  - `windvale` (Cel-shaded anime ink-outline rebuild): `6.78 ms` (`147 FPS` Auto) / `14.25 ms` (`70 FPS` High); `291,696` tris / `42` batches; `course.ts` untouched.
  - `clockwork` (Steampunk canyon + `v2` parkour overhaul): `4.39 ms` (`228 FPS` Auto) / `8.03 ms` (`125 FPS` High); `240,994` tris / `44` batches; `13/16` double jumps (`72-75 m`), `21` boosts (`pilot: 55.88 s`, `medals: [71, 61]`, `recordNamespace: 'v2'`).
  - **26-map GPU memory cycle:** Pass 1 = `67` geometries / `8` textures; Pass 2 = `67` geometries / `8` textures (flat, zero leaks, 0 console errors, 0 console warnings).
- **Art assets & strict adversarial independent ADO review:** Regenerated all 26 covers (`public/maps/*.jpg`) and `public/share.jpg`. Persistent independent reviewer inspected 31 full-resolution (`1280x720` + `430x880` portrait) captures, route sheets, and map covers under the hardened anti-sycophancy rubric: initial grade **8.94 / 10 REVISE** (0 Critical, 1 Major blocker M1: stale 0.10.0 thumbnails + unrun browser E2E; 2 Minor: `m1` Windvale windmill tail-pole brace, `m2` Clockwork center wall pilaster overlapping gear). Orchestrator fixed `m1`, `m2`, regenerated covers & share artwork, rebuilt, ran full `npm test` + `npm run test:browser`, visually verified regenerated covers and post-fix `15-161-1280.png` / `25-1700-1280.png`, and finalized **9.24 / 10 PASS** (orchestrator post-revision verification).

## Previous release · 0.10.0 checks

- `npm test`: **48/48 passed** across all **26 courses** (`7 Easy`, `9 Medium`, `10 Hard`), including new `public/site.webmanifest` count verification in `tests/site.test.ts`, corridor clearance across all 18 new `userData.spin` meshes, finish sightline `>= 4` on every course, SHA-256 determinism, medal reachability, and zero core/cross-map boundary violations.
- `npm run build`: TypeScript (`tsc --noEmit`), Vite bundle, static pages, and portable `Surf-or-Fall.html` (embedding all 26 map covers) built cleanly in ~234 ms.
- `npm run test:browser`: Chrome offline menu (`menu.mjs`, 26 previews, `7/9/10` difficulty filters, Wind Farm -> Windvale backtrack, Clockwork -> Islands wrap), real-time Islands Play (`35.723 s`) + Venice -> Paper World -> Clockwork -> Islands View run (`game.mjs`), and 9-track audio mixer (`sound.mjs`) all passed.
- **Hardware GPU benchmark & 26-map memory soak (`Intel(R) Graphics 0x00007D67`, D3D11 ANGLE, `1920x1080 @ 1.5 DPR`):**
  - `clockwork`: `3.69 ms` (`271 FPS` Auto) / `18.05 ms` (`55 FPS` High); `53,066` tris / `33` batches; 12/16 double jumps, 22 boosts (`pilot: 56.51 s`, `22/22` boosts).
  - `brick-bay`: `4.26 ms` (`235 FPS` Auto) / `10.63 ms` (`94 FPS` High); `142,298` tris / `21` batches; 0 double jumps, 16 boosts (`pilot: 52.29 s`, `16/16` boosts).
  - `windvale`: `6.08 ms` (`164 FPS` Auto) / `15.81 ms` (`63 FPS` High); `140,777` tris / `32` batches; 4/12 double jumps, 20 boosts (`pilot: 59.71 s`, `20/20` boosts).
  - `sunset-bay` (Positano rework): `9.06 ms` (`110 FPS` Auto) / `10.32 ms` (`97 FPS` High); `244,982` tris / `18` batches; `course.ts` untouched.
  - **26-map GPU memory cycle:** Pass 1 = `63` geometries / `8` textures; Pass 2 = `63` geometries / `8` textures (flat, zero leaks, 0 console errors, 0 console warnings).
- **Art assets & persistent independent ADO review:** Regenerated all 26 covers (`public/maps/*.jpg`) and `public/share.jpg`. Inspected 15-station route contact sheets (`0.jpg`, `6.jpg`, `15.jpg`, `25.jpg`), phone portrait previews (`430x880`), and high-res hero captures. Persistent reviewer verdict: **9.14 / 10 PASS** (0 Critical, 0 Major). Both minor findings (`public/site.webmanifest` count + `fwidth` guard margins in `windvale`/`clockwork` custom decks) were fixed and re-verified before commit.

## Previous release · 0.9.1 checks

- `npm test`: **48/48 passed** (adds 2 tests in `tests/architecture.test.ts` verifying front-to-back Early-Z `renderOrder` layers, pre-pass `renderReflection` hook, and Node-safe LRU canvas bitmap caching in `createCanvasAtlas`).
- `npm run build`: TypeScript (`tsc --noEmit`), Vite production bundle, static policy pages, and portable `Surf-or-Fall.html` built cleanly with 0 errors.
- `npm run test:browser`: Chrome offline menu (`menu.mjs`), full real-time Islands Play + Venice -> Paper World -> Islands View runs (`game.mjs`), and 9-track audio mixer (`sound.mjs`) all passed.
- **Hardware GPU timer query benchmark (`EXT_disjoint_timer_query_webgl2`, Intel(R) Graphics `0x00007D67`, D3D11 ANGLE, `1920x1080 @ 1.5 DPR`):**
  - `Auto` (`2.2M` px, 2x MSAA): baseline `7.90 ms` (`127 FPS`) -> **`5.40 ms` (`185 FPS`)**, `-31.6%` GPU frame time; 22/23 courses at `139-266 FPS` (`sunset-bay` `5.06 ms / 198 FPS`, `venice` `11.01 -> 7.06 ms / 142 FPS`, `typhoon` `10.09 -> 4.94 ms / 202 FPS`, `cloudspire` `7.93 -> 4.55 ms / 220 FPS`, `paper-world` `8.47 -> 5.07 ms / 197 FPS`, `golden-fields` `6.46 ms / 155 FPS` isolated and `10.16 ms` cold-transition in 23-map sweep).
  - `High` (`3.6M` px, 4x MSAA): baseline `14.54 ms` (`69 FPS`) -> **`10.17 ms` (`98 FPS`)**, `-30.1%` GPU frame time.
  - **23-map GPU memory soak:** Pass 1 = `50` geometries / `8` textures; Pass 2 = `50` geometries / `8` textures (flat, zero leaks), with **0 console errors and 0 console warnings**.
- **Visual parity (`1280x720` BEFORE vs AFTER captures, 10 shots):** `venice_900_High` `0.706`, `venice_900_Auto` `0.706`, `cloudspire_1200_High` `0.761`, `moonveil_1400_High` `0.784`, `sunset-bay_210_High` `0.829`, `ronin_800_High` `0.870`, `golden-fields_800_High` `0.916`, `skyline_450_High` `0.986`, `sunset-bay_preview_Auto` `1.018`, `paper-world_950_High` `1.212` RMSE (0-255 scale).
- **Persistent independent ADO review:** `9.13 / 10` **PASS** (0 Critical, 0 Major). Four minor hardening refinements (widened `fwidth` guard margins in `track.ts`, hoisted `dFdx`/`dFdy` in `lighting.ts`, `SceneAnimation.target` exclusion and redundant matrix-call cleanup in `view.ts`, and optional `cacheKey` in `atlas.ts`) were applied and re-verified after review.
- **Additional limits for `0.9.1`:** `Low`-quality visual appearance without swapchain MSAA and GPU driver fallback ladders (`R11F_G11F_B10F` -> `HalfFloatType` -> `samples = 0` -> bypass) were audited statically rather than fault-injected on legacy hardware; sustained FPS on discrete desktop GPUs and mobile devices was not separately profiled here.

## Previous release · 0.9.0 checks

- `npm test`: **46/46 passed** (adds 2 tests in `tests/architecture.test.ts` verifying custom `onBeforeCompile` preservation and finite/non-advancing `kit.ts` soft geometry helpers; all clearance, finish skyline, waterfall continuity, determinism, medal, profile, sound, and em-dash tests green).
- `npm run build`: TypeScript, Vite, Pages, and offline portable `Surf-or-Fall.html` built cleanly with all 23 regenerated map covers and `public/share.jpg`.
- `npm run test:browser`: Chrome offline menu, desktop + mobile landscape/portrait logo alignment, Settings -> Show FPS toggle, invisible touch drag steering + tap/double-tap jump (no `#pad`/`#stick`), no W/S dive/lift, no desktop mute button, silent jump takeoff, full Play/View runs, and audio mixer verified.
- `gpu-leak-check.mjs`: Flat geometry/texture allocations across a full 23-map cycle (`sunset-bay`: `52` geo / `10` tex before and after a full cycle; `snowline`: `57 / 10`; `venice`: `141 / 10`; `paper-world`: `75 / 8` before and after reload). `View` uses a shared `opaqueDepthMaterial` (`map` pinned to `null`) to prevent Three.js `0.187.0` from re-uploading disposed `1536x1536` atlas textures during shadow passes, and `PostPipeline` releases its 4 `HalfFloatType` FBO targets whenever bypassed on `Low` or scaled-down `Auto`.
- **Streamlined control verification:** All 23 View runs probed with `pump = 0` finished, collected `432/432` boosts, and beat Gold without modifying any medal target or route layout.
- **Persistent independent review:** Milestone 1 (`9.03/10`), Milestone 2 `Islands` (`6.85/10` REVISE -> all 6 items resolved), Milestone 3 full 23-map gallery (`9.35/10` PASS, 0 Critical, 0 Major).

## Archived baseline · 0.8.2 architecture and parity checks

Run `npm test` with Node.js 24. All **44 tests** passed (including the 8 architecture contract tests in `tests/architecture.test.ts` enforcing 1:1 `courses` <-> `mapWorlds` registration, valid `medals`/`glow`/`budget`, pure simulation and UI import boundaries, zero hardcoded course IDs or `course.theme` switches outside `src/maps/`, zero cross-map imports, zero `.variant` couplings, and `onDispose` lifecycle execution). Across the 23 routes there are 49,540 metres of track, 248 transfers and 432 boost pads.

- All 23 courses matched the `0.8.1` (`250da6e`) baseline identically across IDs, names, grades, seeds, lengths, frames, gaps, boosts, checkpoints, medal targets, record keys (`wide2.paper-world`), jump-only and View simulation times, palettes, triangle/batch counts, mesh animation flags, and SHA-256 geometry+color hashes. Total 23-map scenery build time dropped from `2,742.8 ms` to `1,166.4 ms`.
- Pixel comparison across all 10 rendered baseline vs `0.8.2` plates (`preview-grid.png`, `high-grid.png`, `turn-grid.png`, `portrait-grid.png`, `finish.jpg`, plus route sheets `7.jpg`, `8.jpg`, `12.jpg`, `16.jpg`, and `22.jpg` covering all five non-reflective maps) reported `rmse=0, diff>4=0%, maxDelta=0`.
- WebGL memory cycling across all 23 maps kept geometry and texture counts flat (`sunset-bay`: 45 geo / 5 tex before and after a full 23-map cycle; `snowline`: 52 / 5; `venice`: 140 / 6; `paper-world`: 74 / 4). Non-reflective maps (`avalanche`, `dry-river`, `viper-canyon`, `cloudspire`, `paper-world`) skip `Reflector` render target allocation entirely.

- The six Easy routes use single jumps. Thirteen transfers on Medium and 43 on Hard require a timed second jump. A single tap still fails on these at 63 m/s, including a late launch within the grace period.
- All 621 combinations of course, steering, dive or lift and three takeoff times passed. On long transfers the reference rider jumps again 26 m beyond the lip. Pressing twice immediately fails.
- On 99 longer boosts, speed gain depends on the distance ridden on the paint. Crossing the same pad twice on one pass cannot double the reward.
- Missing the last gap restores the starting physics state. Only the fall counter survives.
- Legacy `wide.paper-world` records from `0.8.0` remain preserved in storage while `0.8.1` runs read and write `wide2.paper-world`, preventing old ghosts from drawing off the revised elevations.
- The View pilot collected all 432 pads and cleared all 56 double jumps. It uses ordinary inputs and never writes a record.
- Scenery tests check reproducibility and clip triangles against each bank's clearance corridor, plus 56 rotor phases for spinning windmills and origami pinwheels. Each Venetian channel also has a test for opposite slopes on its two walls.
- Random covers four full rotations, checking previews, backtracking and cycle boundaries.

| Course | Jumps only | View | Boosts in View |
| --- | ---: | ---: | ---: |
| Islands | 34.804 s | 26.676 s | 8/8 |
| Mountains | 37.086 s | 27.797 s | 9/9 |
| Downtown | 36.447 s | 25.746 s | 10/10 |
| Sky Castle | 116.832 s | 80.854 s | 38/38 |
| Golden Fields | 78.242 s | 55.714 s | 22/22 |
| Mushrooms | 118.344 s | 84.847 s | 40/40 |
| Venice | 73.832 s | 53.862 s | 25/25 |
| Paper World | 76.171 s | 55.332 s | 23/23 |

The jump-only reference launches 0.25 seconds before the edge. These are simulation times. Real player results will vary.

## Art and packaging

The Golden Fields and Paper World covers were re-rendered in Chrome from the `0.8.1` scenes. See the [art review](ART-REVIEW.md) for the `0.8.1` overhaul, Independent Review Council findings and all 21 earlier routes. Golden Fields uses 285,041 triangles in 50 batches (continuous valley heightfield, 6 GPU-animated wheat sections, 6 spinning windmill rotors, full planar river reflections). Paper World uses 46,923 triangles in 23 batches (GPU-flapping origami crane flocks, 7 spinning washi pinwheels, matte folded-paper sea without planar reflection pass). Consecutive animation frames at `0.0 s` and `1.0 s` verified swaying wheat, rotating windmill sails, flapping origami crane wings and spinning pinwheels.

Run `npm run artwork` to capture a 1200 x 630 JPEG and the icon set. Site tests read the image headers and check the social card, manifest, structured data, sitemap and policy contact. Check both direct policy URLs and the in-game dialogs. The portable copy contains the two WAVs, 23 map covers, policy text, license and track credits without requiring a network connection.

Run `npm run routes` for the ordered route comparisons. The 315 views include regular samples, transfers, low stretches and the gate approaches. Inspect 15 additional views spaced four metres apart near each of the four selected sightlines. At a fixed camera the three waterfall surfaces each render six different frames in 0.6 seconds. Unit tests check shared vertices and increasing fall distance, and check that all courses have geometry in multiple viewing directions above and beyond the ramp extension.

## Browser and audio

Run `npm run build` then `npm run test:browser` with Chrome installed. The tests open the portable file with networking disabled and check all 23 covers, difficulty order, Random, motion preferences, settings and credits. Mobile emulation checks the 88° default, one-finger steering, a single jump and the 72 m double jump on Wind Farm. It also checks orientation changes and skipping from Paper World to Islands.

The offline test observes the stereo buffers started by the interface. Check that opening Maps plays the 480 ms click and that Surf and Watch play the 680 ms launch. Pause and skip must use the click. Confirm that all nine track links use their titles, both policy dialogs return to Settings, and a 390 px touch screen shows only Settings beside the crest. The tests also measure title centring in both phone orientations, count the footer rows and scroll both policies to check that the article stays below the heading.

The production build test on Islands checks a boost, Game Over, a fresh attempt, a full timed keyboard run, results, record persistence and View progressing to Mountains. View also rides all of Venice, advances to Paper World without saving a time, and skips to wrap back to Islands.

Chrome decodes each of the nine local MP3s as an opening track. A stereo OfflineAudioContext renders one transition per opener and samples the music filters through launch, pause, resume, results and menu changes. The overlaps ranged from 3.53 to 12.24 seconds. No sampled quarter-second window in the left channel was silent and the highest measured absolute peak was 0.681. Separate timing tests exercise all track pairings and late downloads. See [music credits](../public/music/CREDITS.txt).

For a live check, fetch the canonical HTML without JavaScript and request the Open Graph image, touch icon, app manifest, maskable icon, license, sitemap, robots file and both policies. Confirm that the HTTPS responses have the right content types. The [deployment history](https://github.com/FurkanCLL/surf-or-fall/actions/workflows/pages.yml) records each published build. Check the deployed asset names against the local build and fetch the new course cover and music over HTTPS.

## Limits

Islands and Venice are the full real-time browser runs. The other courses use simulation, preview captures and selected touch sequences. Physical phone performance, Safari, Firefox, perceived mix quality on different speakers and sustained frame rates on other hardware remain unverified. Device installation, third-party preview caches and indexing depend on external clients. The policy and license text have not had independent legal review.
