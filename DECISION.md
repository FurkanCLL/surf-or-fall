# Architecture decisions

## 001 · Client-only game

Use Vite, strict TypeScript and Three.js with WebGL 2. UI is a small native HTML layer with modal dialogs. Host the built directory as static files. No credentials, account, service dependencies or remote runtime media. Keep the production entrypoint independent of environment files.

## 002 · Assisted surf (gap handling superseded by 010)

Decouple longitudinal travel from lateral carving. Simulate position relative to a sloped, changing face so the game handles steering through turns. Resolve height against the same surface the mesh uses. Spring assistance protects the edges. Automatic launch over designed gaps lets an idle player keep moving. Treat the clock as simulation time and explicitly pause on lost focus.

## 003 · Course space

Distances are in metres, time in seconds. Use a right-handed world with +Y up, +X right and -Z forward. Author the centre line by station, with smooth height, lateral bend, half width and signed bank. Render ground, landmarks, camera and the run using the same sampler. Keep the gameplay route pure and independently testable.

## 004 · Art and interface

Create original environments with stylised faceted landforms, atmospheric depth, sunlit architectural details, graphic ramp markings and animated water. The landing view is a course preview. Lead with the illustrated Surf or Fall wordmark. Keep the course name secondary, and keep the browser title fixed across map changes. Reserve explanations for contextual hints and a dedicated controls view.

## 005 · Progress

Local records only. Use stable course IDs. Validate all restored values and continue in memory if persistence is unavailable. A personal best only changes after crossing the finish. Never block new maps behind progression.

## 006 · Simulation and scoring

Use 120 fixed steps per simulated second, plus a fractional step on the finish line. Cap accumulated frame time at 250 ms to avoid a long catch-up loop after a stall. A long stall can make wall time exceed the reported time. Pause automatically when the tab loses focus. Treat the clock as a local practice timer.

Sample the best line in decimetres at four-metre intervals. Rebuild the line in course space on the next run. Compare checkpoint splits with the best run. Award a bronze medal on completion and tune two faster targets against reproducible dive and pad-seeking inputs.

## 007 · Rendering and sound (menu rendering updated in 016)

Render only the active scene. Batch scenery by region along the route, reuse shared materials and dispose of previous geometry, textures, materials and render targets when changing maps. Use a static preview to avoid running a render loop in the menu. Cache the nearby daylight shadow. High quality uses a small planar reflection pass over water. Low skips reflections and shadows. Auto also lowers pixel count after repeated slow frames.

Generate music and effects with Web Audio after a user gesture. Keep music and effects on separate gain buses. Muted audio and devices without a usable context must leave the game playable.

## 008 · Packaging

Keep the static site in `dist/`. Cache the renderer separately from menu and gameplay code. The portable build recombines those modules and embeds the CSS, fonts, title art, icon, map covers and third-party notices in `Surf-or-Fall.html`. Leave generated builds out of version control.

## 009 · GitHub Pages

The [Surf or Fall workflow](.github/workflows/pages.yml) installs the locked dependencies with Node.js 24, runs the tests and builds the game. Only a successful build on `main` can publish `dist/`. The deployment job alone gets Pages and identity permissions. A manual run on `main` can redeploy the site.

GitHub Pages serves the game at `surforfall.surf`. The repository Pages setting owns the custom domain. The Actions build needs no CNAME file. Keep Vite’s relative base for both the site root and portable builds. Browser records remain tied to their original origin.

## 010 · Split the ride into Play and View (recovery superseded by 012)

Keep the assisted camera and lateral carving in both modes. Play leaves the jump to the rider. Allow a short grace period over a lip and one extra jump in the air. A miss returns the rider to the approach with the clock still running. Rewind samples, boosts and checkpoint progress along with the rider.

View drives the same simulation with steering and timed jumps. Loop the playlist without a result screen, medal or record. A visible spectator window can keep playing beside another app. Suspend playback when the tab is hidden. The new storage prefix leaves the earlier prototype data untouched. Start Play records and preferences fresh on the renamed site.

## 011 · Music and responsiveness (score generation superseded by 013)

Prepare the instrument samples in short batches before the first gesture. Start the audio context on that gesture. The menu has its own score clock so browsing a map never requires a continuous 3D render loop. Give each region its own tempo and arrangement. An unavailable audio device should leave all game controls usable.

## 012 · Race from the start

After a fall, rebuild the launch state. Clear the clock, position, splits, ghost samples, boost count and peak speed. Only the session fall count survives. Keep the timing gates as scenery and internal timing references. The visible bar shows continuous progress with no marks or text prompts.

Long gaps use a distance-based flight arc so a fast approach still needs a second jump. Match the two yellow stripes and fins to the same layout flag used by physics and the View pilot. Read pad length from the same layout for contact and rendering. Keep the old internal course IDs. Store scores for widened courses separately so a pre-update ghost cannot cross a gap that has since changed.

## 013 · Regional music and one-finger input (music superseded by 014)

Use locally hosted CC BY recordings with credits in Settings. Decode only the selected track, loop it on the Web Audio clock and remember its position on pause. Keep movement effects on a separate gain bus and leave the second jump silent. The portable build embeds the same audio and credits.

Use the whole play surface for a single pointer. Dragging shows a stick under the thumb. Tapping jumps. A cancelled gesture or a drag that ends near its start never spends a jump.

## 014 · A soundtrack for the whole session

Keep the nine recordings in one shuffled queue, with a preference for nearby tempos. The first gesture unlocks audio. Map changes, retries, pause and results never select a new track. Suspend the audio clock while the tab is hidden.

Prepare the incoming track about 20 seconds before the end. Use four bars of equal-power crossfade for close tempos, two for bigger changes. Hand off the bass near the midpoint and filter the outgoing tail. Let a late download use the old loop as cover.

Behind menus, pause and results, lift the bass by 3.2 dB at 185 Hz, roll off the highs at 1,450 Hz and lower the music gain to 0.64. Smoothly reopen the filter, flatten the bass and raise gain to 0.94 on launch. Apply these changes after the two tracks mix. Keep wind, impact and UI sounds independent.

## 015 · Rotation and retries

Keep course IDs stable through display changes. Sort the default list by difficulty. Random visits each course once per cycle and avoids repeating the last course at a boundary. Play and View share the same order. Looking at the next course on the results screen never consumes it. A retry stays on the current course. A fall briefly shows Game Over before the automatic restart.

## 016 · Canals and camera

Venice uses a curved cross section with a low centre and two rising walls. The same surface profile drives the mesh, camera, rider and pilot. Keep the route deterministic, including the bridge spans and shade. Raising the speed limit from 59 to 63 m/s leaves the distance-based double jumps intact.

Use 88° for coarse pointers and 78° elsewhere. Migrate the former default on touch devices and keep distinct saved angles. Animate the menu preview at about 15 fps at most, or 10 on Low. Stop it behind dialogs and hidden tabs. Respect the player's motion setting and the system preference.

## 017 · Sound and menu actions

Use the supplied stereo WAVs on the effects bus. Reserve the launch cue for activating Surf or Watch, including their keyboard shortcut. Skip, restart and automatic transitions must never start it. Listen on the actual button or input to avoid double feedback from labels. Keep desktop shortcuts accessible when the Space badge is hidden.

The mobile header gives its space to the title. Keep touch instructions and mute in Settings. List the nine edited recordings by title, with source links and attribution independent of the current map.

## 018 · Architecture at two distances

Use one seeded texture atlas for Venetian facades and tile roofs. Place solid railings, canopies, chimneys and corbels on the near houses. Use simpler hipped roofs and textured walls for receding neighbourhoods. Split the meshes along the route for frustum culling. Keep the 320,000 triangle and 55 batch limits. Test the same geometry in Node without constructing a canvas.

## 019 · Hosting, credits and ownership

Generate static policy pages from the same English articles used in Settings. These articles are available without WebGL. Use the owner's GitHub profile for contact. The community license permits private experimentation and gameplay coverage while reserving public redistribution. Third-party notices and music attribution remain independent.

Use the original crest for the social card and installed app, and the wave for small tabs. `npm run artwork` renders these assets with Chrome. The hosted game uses the manifest, while the self-contained HTML omits links to install-only files. No service worker or analytics are installed.

## 020 · A separate identity for each course

Keep IDs, timing, ramp geometry and scores stable for art changes. The first six regions now use different combinations of architecture, relief, textures and atmosphere for each route. Build large objects in the same seeded landscape as the rest of the scenery. Use the existing noise texture for world-space surface details, keeping it off the gameplay simulation. Test moving rotor geometry in world space at multiple phases.

A phone crops the edges of a wide shot. Give each preview a portrait sightline when its landmarks need one. Interpolate toward the wide composition through square aspect ratios. The gameplay camera and the player's saved field of view stay independent.

## 021 · Menu alignment

On phones the crest is centred on the viewport, with Settings positioned independently. Keep help and music on one row above the two policy links. The desktop footer uses a single row. The phone uses the Effects and Music sliders for volume. Only the article body scrolls in the two policy dialogs, keeping the title and close button above it at every scroll position.

## 022 · Review each route from entry through the finish

A cover image cannot show how often a landmark repeats. Inspect 15 views along each route, including the highest jump, a low section and two points on the approach. Add a shorter sequence when a prop appears to hide a landing. Test scenery beyond the last gate separately from the ride clearance test. The spectator still advances as soon as the timer ends.

Use the real grade, seed and course geometry in the browser fixture. Avoid reloading the same scene for each frame. Render waterfall motion with a fixed camera and different shader times. The flight time along a continuous sheet of water determines its texture coordinates. Drive these uniforms from the same clock as the rest of the scenery.

## 023 · Kyoto at two scales

Use a seeded local atlas of twelve paper, timber and plaster fronts plus four roofs. Lit paper screens use baked colour so the shutters stay visible at night. Group facades by stretch. Model roof gardens, shop curtains, lanterns and balconies at canal level. Keep the hillside less dense in the bamboo district. All geometry and its UVs are available without a browser. Create the painted texture only in the renderer.

## 024 · Golden Fields and Paper World

Give both new 2.8-3.1 km themes their own procedural 1536x1536 canvas texture atlases (`Pastoral` for stonework, half-timber barns, roofs and field strips, plus tileable wheat-furrow terrain texture; `Origami` for cotton-rag paper, corrugated kraft, indigo seigaiha washi and cut-paper facades), dedicated world-space surface finishes, bespoke ramp deck shaders and GPU-animated `userData.flow` meshes (bending wheat stalks in `meadow`, flapping origami crane flocks in `paper`). Keep all geometry, UVs and vertex colors deterministic in Node without touching the DOM, and allow Venice-class 320,000-triangle / 55-batch budgets for both detailed themes. Keep planar `Reflector` reflections enabled on `golden-fields` so its central river matches the water quality of the other river and coastal courses, and disable planar reflections on `paper-world` so its matte folded-paper sea stays crisp while saving a duplicate scene pass.

## 025 · Version revised Paper World records and use patch releases for polish (0.8.1)

Because `0.8.1` reshaped Paper World's elevation profile and transfer rhythm after `0.8.0` shipped, key its active record under `wide2.paper-world` while leaving legacy `wide.paper-world` records untouched in `localStorage`. This keeps existing player data intact without rendering `0.8.0` ghosts off the revised deck. Increment the patch version (`0.0.1`) for iterative overhauls and polish updates, reserving minor (`0.1.0`) bumps for major feature or multi-map expansions.

## 026 · Modular map architecture and shared capability layer (0.8.2)

To scale from 23 maps to 50-100+ without editing core engine files per course, reorganize Surf or Fall as a composition-first modular monolith with strict boundaries:

- **Independent map modules (`src/maps/<id>/`).** Each course owns `course.ts` (pure simulation layout, required `medals`, `glow`, `budget`, optional `crossings`, `recordNamespace`, `minClearance`, with zero Three.js or `src/world/` imports) and `world.ts` (`MapWorld` declaring palette, fog, shadow offset, sky, water, track, particles, camera framing, surface finish, scenery builder, and optional custom hooks/disposers). Private atlases and landmarks stay co-located inside their map folder (for example `src/maps/venice/palazzi.ts`, `src/maps/ronin/machiya.ts`, `src/maps/golden-fields/pastoral.ts`, `src/maps/paper-world/origami.ts`).
- **Central registries.** `src/maps/courses.ts` is the canonical ordered course registry (with `src/game/courses.ts` re-exporting it for compatibility) and `src/maps/worlds.ts` maps each course ID 1:1 to its `MapWorld`. Adding a course only requires creating `src/maps/<id>/` and registering it in those two files.
- **Open shared capabilities (`src/world/` and `src/world/env/`).** Core renderers (`view.ts`, `atmosphere.ts`, `track.ts`, `motion.ts`, `scenery.ts`, `palette.ts`) contain zero hardcoded course IDs or `course.theme` switches. Shared helpers live in `src/world/env/` with explicit parameters (grade-based `b.variant` branching is retired). Every shared surface exposes optional escape hatches (`sky.custom`, `water.custom`, `track.customDeck`, `particles.custom`, functional `surfaceFinish`, and `extendScene`) so courses can author bespoke GLSL shaders, procedural geometry, and animations without modifying core systems.
- **UI and simulation isolation.** `src/game/` and `src/ui/` never import `three` or `src/world/`. Menu glow reads `course.glow` directly, `profile.ts` derives record keys from `course.recordNamespace`, and `medals.ts` reads `course.medals` directly.
- **GPU lifecycle and non-reflective optimization.** Maps declaring `water.reflections: false` (`avalanche`, `dry-river`, `viper-canyon`, `cloudspire`, `paper-world`) render a plain water plane without allocating a 512x320 `Reflector` render target. `View.load()` resets camera near/far and `scene.environment`, respects explicit `castShadow`/`noShadow` flags on animated meshes, and `release()` disposes `InstancedMesh`, `Points`, `Line`, `Light.shadow`, material properties, `ShaderMaterial.uniforms` textures, and any registered `onDispose` hooks.
- **Automated boundary enforcement.** `tests/architecture.test.ts` checks 1:1 course/world registration, valid medals/glow/budget, pure simulation and UI import boundaries, zero hardcoded course IDs or `course.theme` checks outside `src/maps/`, zero cross-map imports, zero `.variant` couplings, and disposal hook execution.

## 027 · Storybook graphics pipeline, streamlined controls and 14-map depth overhaul (0.9.0)

Before adding new courses beyond the existing 23, `0.9.0` upgrades the shared rendering aesthetic, simplifies controls and audio cues, and deepens the 14 sparsest environments to match Venice and Kyoto:

- **Soft storybook lighting and adaptive bloom (`src/world/env/lighting.ts`, `src/world/post.ts`, `src/world/env/atlas.ts`).** Every map can customize a `graphics` preset controlling wrap-diffuse softness, warm shadow bounce, grounded height/slope AO, directional sun-scatter fog, soft shadows (`PCFSoftShadowMap`, `shadow.intensity = 0.68`, `shadow.radius = 2.5`), and a lightweight WebGL 2 Dual-Kawase bloom + soft filmic ACES composite (`PostPipeline`). On `Low` quality or scaled-down `Auto` (`scale < 0.85`), `PostPipeline` bypasses itself and releases its four `HalfFloatType` FBO targets immediately so mobile memory stays tight. Custom `onBeforeCompile` hooks (such as functional `surfaceFinish` shaders) are preserved.
- **Shared painted atlases and bevel helpers (`src/world/env/`).** Added `bevelBox`, `dome`, `canopy`, `terrace`, and `arch` helpers to `kit.ts`, plus lazy `document`-guarded 1536x1536 procedural atlases (`shrineAtlas.ts`, `polarAtlas.ts`, `medinaAtlas.ts`, `highlandAtlas.ts`) and map-local `src/maps/sunset-bay/coastalAtlas.ts` (including 2-story cottage elevations selected automatically when `h < 7.5`).
- **Streamlined controls, UI and audio.** Removed the unused W/S (`pump` dive/lift) mechanic after confirming all 23 View runs collect 432/432 boosts and beat Gold with `pump = 0`; steering is left/right only. Removed the visible `#pad`/`#stick` touch overlay while keeping invisible horizontal drag steering and tap/double-tap jump anywhere on screen. Removed the desktop `#mute` button (Effects and Music sliders live in Settings), left-aligned the phone landscape `.brand` crest to match desktop while keeping portrait centered, added a minimal optional Settings -> Show FPS readout (`#fps-meter`), and silenced jump takeoff cues.
- **14-map depth overhaul with preserved routes.** Deepened `sunset-bay` (flagship opening showcase), `snowline`, `red-mesa`, `bloom`, `polar-night`, `avalanche`, `dry-river`, `torii-pass`, `ice-shelf`, `cloudspire`, `typhoon`, `black-diamond`, `viper-canyon`, and `eventide` with multi-band scenery, regional landmarks, and clear finish sightlines while keeping every route layout, ID, seed, medal target, and `localStorage` record key untouched.
- **Terrain silhouette rule.** Outer valley rings must sit well back with asymmetric multi-peak faceted ridges, never smooth tall vertical cylinders or bare hemispherical domes close to the ramp. Oriented architectural details inside rotated `frameAt` blocks must rotate with `yaw` rather than calling world-axis-aligned boxes.
- **Shadow-map texture disposal fix (`src/world/view.ts`).** Three.js `0.187.0` copies `material.map` onto its shared shadow `_depthMaterial` without clearing `uniforms.map.value` when switching to an untextured course, which re-uploaded disposed `1536x1536` atlas textures (`+3` per 23-map cycle). `View` now assigns a shared `opaqueDepthMaterial` (with `map` pinned to `null`) as `customDepthMaterial` on opaque textured shadow casters so GPU texture counts stay flat across map switches.

## 028 · Zero-visual-loss WebGL 2 rendering and runtime optimization (0.9.1)

Profiled all 23 courses with hardware GPU timer queries (`EXT_disjoint_timer_query_webgl2`) and eliminated bandwidth, overdraw, shader, culling, and DOM layout bottlenecks while preserving the exact storybook aesthetic and full scenery detail:

- **32-bit packed HDR (`R11F_G11F_B10F`) post and reflection targets (`src/world/post.ts`, `src/world/atmosphere.ts`).** Prefer WebGL 2 `R11F_G11F_B10F` (`RGBFormat`, `UnsignedInt101111Type`) over 64-bit `HalfFloatType` for `PostPipeline`'s MSAA scene target, bloom pyramid, and planar reflection target when `EXT_color_buffer_float` is supported, halving HDR framebuffer and MSAA resolve bandwidth while keeping full HDR range (`0..65024`). Framebuffer completeness is validated once per target creation with automatic fallback to `HalfFloatType`, then `samples = 0`, then direct bypass. Fullscreen post passes temporarily disable `renderer.autoClear` to avoid redundant full-buffer clears.
- **Single-MSAA swapchain and `PCFShadowMap` (`src/main.ts`, `src/world/view.ts`).** Because `PostPipeline` provides hardware MSAA on `Auto` and `High`, disable redundant default-canvas MSAA (`antialias: false`) to avoid a second full-screen MSAA resolve on every composite pass (`Low` and scaled `Auto < 0.85` intentionally bypass MSAA for maximum mobile throughput). Switch from deprecated `PCFSoftShadowMap` to `PCFShadowMap` in Three.js `0.187.0` for zero console warnings.
- **Front-to-back Early-Z ordering and pre-pass planar reflections (`src/world/track.ts`, `src/world/atmosphere.ts`, `src/world/motion.ts`, `src/world/view.ts`).** Enforce deterministic opaque draw order: `track` (`renderOrder = -10`) -> `scenery` (`0`) -> `water` (`10`) -> `sky` (`50`) -> `particles` (`80`) -> `streaks` (`90`). Replace Three's `Reflector.js` `onBeforeRender` hook with a self-contained pre-pass planar reflector (`air.renderReflection`) invoked before `PostPipeline` binds its MSAA FBO, preventing mid-pass MSAA flushes, hiding `weather` during reflections, tightening `reflectionCamera.far` to `Math.min(camera.far, 780)`, and allowing initial/100 m shadow bakes to run before reflective `MeshLambertMaterial`s sample shadow maps.
- **Fog-exact frustum culling and infinite-depth sky (`src/world/view.ts`, `src/world/atmosphere.ts`).** Tighten `camera.far` per course to `Math.min(1800, Math.ceil(2.85 / density))` (where `FogExp2` exceeds `99.97%` opacity, before `extendScene` runs so custom courses can still override) and pin the procedural sky dome (`SphereGeometry(100, 32, 16)`) to `gl_Position.z = p.w * 0.999999` so it never clips at any `camera.far`.
- **Lossless shader specialization and early-outs (`src/world/atmosphere.ts`, `src/world/env/lighting.ts`, `src/world/track.ts`).** Move static per-map style flags (`NIGHT`, `PAPER`, `CLOUDS`, `LAVA`, `DRY`, `SNOW`, `CANAL`, `MEADOW`, etc.) from runtime uniforms to compile-time GLSL `defines`. Skip horizon-mountain `fbm` loops above their exact analytical ceiling in `skyShader`, early-return `haze` beyond `distanceToSea >= 570` and eliminate overwritten ocean wave math on non-water modes in `oceanShader`, skip distant `surfaceNoise` lookups beyond `176 m` (with hoisted `dFdx`/`dFdy` for strict GLSL ES 3.00 portability) and replace `pow(..., 4.0)` sun scatter in `lighting.ts`, and guard distant stud, launch-lip, boost-pad, and finish-checker ALU in `deckFragment`.
- **Static transform freezing, atlas bitmap cache, and compositor-only HUD (`src/world/view.ts`, `src/world/env/atlas.ts`, `src/ui/race.ts`, `src/ui/styles.css`).** Precompute geometry bounding spheres and freeze `matrixAutoUpdate = false` on unanimated track/scenery/atmosphere meshes during `load()` (exempting lights, `spin`/`swim` meshes, and `SceneAnimation.target`). Cache up to 8 painted procedural 1536x1536 `<canvas>` bitmaps in an LRU map inside `createCanvasAtlas` while still issuing fresh `CanvasTexture`s per load to keep GPU disposal flat. Dirty-check HUD text/attribute updates in `race.ts` and animate `.runner` via GPU-composited `transform: translateX(...)` instead of layout-triggering `left`.

## 029 · 26-map expansion (Brick Bay, Windvale, Clockwork) and Positano-grade Islands rework (0.10.0)

Validate the Decision 026 modular map architecture by shipping three visually distinct custom-rendered courses and rebuilding the opening course without modifying a single core engine file under `src/world/`, `src/game/`, or `src/ui/`:

- **Architectural coastal depth over giant terrain blobs (`src/maps/sunset-bay/`).** Replaced Islands' repeated conical peaks and smooth background hills with 4-tier Positano/Amalfi/Santorini coastal architecture (`positanoTownIsland`, `recedingIslandTown`, Roman aqueduct waterfall, marble acropolis, sea-fortress, and receding forested island settlements) while preserving `sunset-bay/course.ts` (`seed`, `keys`, `medals`, `glow`, and `localStorage` records) verbatim.
- **Self-contained custom universes via escape hatches (`src/maps/brick-bay/`, `src/maps/windvale/`, `src/maps/clockwork/`).** Each new course co-locates its own 1536x1536 procedural atlas (`brickAtlas.ts`, `anemoAtlas.ts`, `brassAtlas.ts`), custom `surfaceFinish`, custom `track.customDeck` (`renderOrder = -10`), and custom `sky.custom` (`renderOrder = 50`, infinite-depth pinned) or `water.custom` (`renderOrder = 10`, `reflections: false` on matte/stylized surfaces). All animated `userData.spin` landmarks set `userData.noShadow = true` and clear swept corridor tests.
- **Majority-double-jump aerial Hard courses (`tests/courses.test.ts`).** Relaxed the Hard-course double-jump upper bound from `doubles < gaps.length / 2` to `doubles <= gaps.length` so dedicated high-flying aerial parkour courses like `Clockwork` (12 double jumps out of 16 transfers, with a landing boost pad after every transfer) remain first-class while preserving `Easy === 0` double jumps, `70-76 m` double spans, and full single-jump-fail / timed-double-jump simulation invariants.
- **Manifest count guard (`tests/site.test.ts`).** Added an explicit assertion checking `public/site.webmanifest`'s description against `courses.length + ' maps'` alongside `index.html` structured data so future map additions cannot leave stale counts in install metadata.

## 030 · Solid bespoke worlds, anime ink-outline shading, terrain-footprint grounding, and Clockwork v2 parkour (0.10.1)

Follow up `0.10.0` with a ground-up visual and gameplay overhaul across `sunset-bay`, `brick-bay`, `windvale`, and `clockwork` while tightening review standards (`AGENTS.md`, `HANDOFF.md`) so every future map delivers flagship Venice/Kyoto density, bespoke rendering, and rock-solid grounding on the first pass:

- **Full-footprint terrain grounding (`src/maps/sunset-bay/world.ts`).** Replace hardcoded local Y offsets on cliffside structures with `footprintMinY(p, yaw, w, d)` + `groundedRetainingH()` sampling all 9 footprint corners/midpoints against the actual terrain heightfield and extending retaining foundations at least `4.5 m` below the lowest corner (with `minH = 16 m` on steep waterfall bluffs) so zero villas or trees ever overhang or float.
- **Solid theme-native floors over empty water defaults (`src/maps/brick-bay/world.ts`, `src/maps/clockwork/world.ts`).** Never default a non-maritime course to empty open water. `Brick Bay` now uses a continuous studded ABS LEGO baseplate and printed gray road-plate shader driven by a 512x1 centerline `DataTexture` (disposed via `onDispose`) with water restricted strictly to the enclosed Harbor Canal, Pirate Lagoon, and Castle Moat. `Clockwork` replaces its wavy cloud/water floor with a solid dark-bronze & gilded rotating watch-movement floor framed by 4-row towering steampunk canyon walls starting at `y = -2`.
- **True cel-shaded anime ink-outline pipeline (`src/maps/windvale/world.ts`, `anemoAtlas.ts`).** Deliver a genuinely distinct anime art style via 3-band stepped toon lighting, cool-periwinkle shadows, golden Fresnel rim highlights, GPU-swaying wildflower meadows, and smooth-normal `BackSide` dark-ink silhouette meshes (`userData.noShadow = true`) across architecture, city walls, windmills, and karst landmarks.
- **Clockwork `v2` rollercoaster parkour (`src/maps/clockwork/course.ts`).** Reshape `Clockwork` into a steep-banked (`74-82%`), wide-elevation (`26-92 m`) rollercoaster featuring 13/16 true double jumps (`72-75 m`) chained directly into immediate touchdown landing boosts (`gap.end + 14..18 m`), keyed under `recordNamespace: 'v2'` (`wide2.clockwork`) so any `0.10.0` ghosts stay isolated in storage while `sunset-bay`, `brick-bay`, and `windvale` keep their original `course.ts` and record keys untouched.
