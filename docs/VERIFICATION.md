# Surf or Fall · 0.9.0 checks

## Release summary (0.9.0)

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
