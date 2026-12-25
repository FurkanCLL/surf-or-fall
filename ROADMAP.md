# Surf or Fall roadmap

## Playable prototype · 0.10.1

- **Islands (`sunset-bay`) cliffside grounding fix.** Sampled all 9 footprint points across every coastal villa, arcade wall, and cliff tree via `footprintMinY` and `groundedRetainingH` (`247,501` triangles, `18` batches), grounding the villa and trees behind the Roman aqueduct waterfall (`wf1`), `wf2`, and all receding island headlands while preserving the Positano/Amalfi design and untouched `course.ts`.
- **Brick Bay (`brick-bay`) solid LEGO metropolis rebuild.** Removed the open-ocean void and rebuilt the world floor as a wall-to-wall studded LEGO baseplate and printed gray road-plate network (`192,318` triangles, `21` batches) with double-decker buses, trucks, sedans, 4-row modular LEGO city blocks, Fire/Police HQs, elevated Train Viaduct, Classic-Space launchpad, Ferris Wheel & Rollercoaster, enclosed brick-walled Harbor Canal & Pirate Lagoon with Galleon, and a clearly silhouetted Yellow/Gray Dragon Castle finale. `course.ts` and records stayed untouched.
- **Windvale (`windvale`) cel-shaded anime rebuild.** Rebuilt into a distinct Genshin-inspired anime universe (`291,696` triangles, `42` batches) using 3-band toon shading, cool-periwinkle shadows, golden Fresnel rims, smooth-normal `BackSide` dark-ink sticker outlines across architecture and props, GPU-swaying anime wildflower meadows, and dense 4-act staging (walled Mondstadt city & 5 spinning windmills, Liyue karst pillars & jade pavilions, Stormterror circular ruin amphitheaters & 10 floating rune islands, and Grand Twin-Spire Cathedral finale). `course.ts` and records stayed untouched.
- **Clockwork (`clockwork`) steampunk canyon & high-G rollercoaster overhaul (`recordNamespace: 'v2'`).** Replaced the wavy blue/cloud floor with a solid dark-bronze & gilded rotating watch-movement floor framed by a continuous 4-row steampunk canyon metropolis (`240,994` triangles, `44` batches, 20 GPU-spinning gears, glowing foundry arches, dirigibles, astrolabe rings, and rotating Celestial Orrery Cathedral finale). Overhauled `course.ts` (`v2`) with steep `74-82%` banks, `26-92 m` rollercoaster drops, 13/16 wide double jumps (`72-75 m`) chained directly into 21 landing boost pads (`medals: [71, 61]`, `pilot: 55.88 s`).
- **Covers, browser suite and strict adversarial review.** Regenerated updated map covers and `public/share.jpg`, verified `48/48` unit tests, production + portable builds, full Chrome E2E (`menu`, `game`, `sound`), GPU FPS (`142-228 FPS` Auto across all 4 rebuilt maps) with flat 26-map GPU memory soak, and strict full-res independent ADO review (`8.94/10` initial -> all Major/Minor findings resolved).

## Previous update · 0.10.0

- **Islands (`sunset-bay`) architectural rework.** Removed all repeated conical mountains and bald terrain blobs in favor of a Venice/Positano-grade Mediterranean coastal archipelago (`244,982` triangles, `18` batches): multi-tiered whitewashed & terracotta cliffside villages, arched stone waterfront arcades, cobalt domes, dense olive/cypress/stone-pine groves, a Roman stone aqueduct waterfall, carved travertine sea-stack arch, Marble Acropolis rotunda, harbor sea-fortress, receding island settlements, and a clear finish sightline to the Three-Masted Galleon + Acropolis Citadel. Route layout, ID, seed, medals, and player records stayed untouched.
- **Brick Bay (`brick-bay`, Easy, 2,320 m).** Sunlit LEGO / toy brick universe (`142,298` triangles, `21` batches) with a custom glossy ABS plastic finish, real 3D cylindrical brick studs, 1536x1536 printed brick/window/shopfront atlas, pearl-white smooth LEGO tile ramp deck with alternating primary-color studded curbs, shimmering brick-stud toy ocean (`reflections: false`), and four distinct toy sets (Harbor Lighthouse & Crane, Modular Brick City & Elevated Toy Train Viaduct, Classic-Space Rocket Launchpad vs Pirate Galleon & Spinning LEGO Ferris Wheel, Grand Yellow-Blue Brick Castle & Dragon finale).
- **Windvale (`windvale`, Medium, 2,920 m).** Genshin-inspired anime fantasy valley (`140,777` triangles, `32` batches) with cel-shaded 3-band lighting, custom anime cumulus sky with distant floating sky-isle silhouette, alabaster & Anemo-teal filigree ramp deck, 1536x1536 Mondstadt half-timbered/stained-glass atlas, sunlit limestone outcrops & wildflower meadows, 3 spinning timber windmills, lakeside village, levitating rune islands, highland waterfalls, and a Grand Twin-Spire Gothic Cathedral finale.
- **Clockwork (`clockwork`, Hard, 3,080 m).** Signature Celestial Brass Astrolabe & Steampunk Sky-Sanctuary (`53,066` triangles, `33` batches) built for continuous high-flying aerial parkour: 16 transfers with **12 wide double jumps** (`72-74 m`) and **22 boost pads** placing a landing boost right after every transfer. Features a custom twilight-gold astrolabe sky, swirling cloud-and-gear chasm (`reflections: false`), ivory-gunmetal-and-rosegold watchmaker ramp deck, 1536x1536 engraved brass & Roman clock-dial atlas, 12 GPU-spinning gears/orrery/propellers, hovering dirigibles, golden astrolabe sky-rings, and a Monumental Grand Celestial Orrery Cathedral finale.
- **26-map library, assets and review.** Expanded the playlist to 26 courses (`7 Easy`, `9 Medium`, `10 Hard`), regenerated all 26 covers and `public/share.jpg`, updated metadata/manifest/tests, passed `48/48` unit tests, full Chrome `menu`/`game`/`sound` suite, 26-map flat GPU memory soak (`63` geo / `8` tex), and persistent independent ADO review (`9.14/10` PASS, 0 Critical/Major blockers).

## Previous update · 0.9.1

- **Zero-visual-loss WebGL 2 optimization pass.** Cut hardware GPU frame times across all 23 courses by ~31% on `Auto` (`7.90 ms -> 5.40 ms`, **185 FPS average**, 22/23 courses at `139-266 FPS`, Venice `91 -> 142 FPS`, Typhoon `99 -> 202 FPS`, Paper World `118 -> 197 FPS`) and ~30% on `High` (`14.54 ms -> 10.17 ms`, **98 FPS average**) with identical storybook visuals (`RMSE 0.71-1.21 / 255` across 10 before/after captures) and flat GPU memory (`50` geometries / `8` textures across 23-map cycles).
- **Pipeline, shader and runtime improvements.** Added 32-bit packed HDR (`R11F_G11F_B10F`) MSAA/bloom/reflection targets with automatic `HalfFloatType` fallback, removed redundant swapchain double-MSAA, moved planar water reflections to a pre-pass with strict front-to-back Early-Z draw order (`track -10 -> scenery 0 -> water 10 -> sky 50 -> particles 80 -> streaks 90`), tightened fog-exact `camera.far` with an infinite-depth sky dome, compiled static shader flags via GLSL `defines` with lossless early-outs in `skyShader`, `oceanShader`, `lighting.ts`, and `deckFragment`, froze static scene transforms, added an 8-entry LRU CPU bitmap cache for procedural canvas atlases, and converted the HUD progress runner to GPU-composited `transform` with dirty-checked DOM updates.
- **Verification and review.** Passed `48/48` unit tests (adding Early-Z renderOrder, pre-pass reflection, and atlas-cache tests), production + portable builds, full Chrome browser suite (`menu`, `game`, `sound`), and persistent independent ADO review (`9.13/10` PASS, 0 Critical/Major blockers).

## Previous update · 0.9.0

- **Storybook graphics engine.** Added soft wrap-diffuse lighting, warm shadow bounce, grounded AO, atmospheric sun-scatter fog, soft shadows, beveled geometry helpers, reusable procedural canvas atlases (`src/world/env/atlas.ts`), and an adaptive WebGL 2 Dual-Kawase bloom + soft filmic ACES post pipeline (`src/world/post.ts`) that bypasses itself and frees its FBOs on `Low` quality or scaled-down `Auto`.
- **14-map depth overhaul (Islands flagship).** Overhauled `Islands` (`sunset-bay`) into a layered Mediterranean archipelago showcase (lighthouse headland, 2-story cottages, bank-facing waterfalls and sea arches, 3-masted galleon finale) and deepened 13 more routes (`Mountains`, `Canyon`, `Cherry Blossoms`, `Arctic`, `Ski Resort`, `Desert`, `Temples`, `Glacier`, `Sky Castle`, `Wind Farm`, `Alps`, `Badlands`, `Observatory`) with regional painted atlases, recessed multi-peak ridges, zero empty-ocean voids, and clear finish sightlines. All route layouts, IDs, seeds, medals, and records stayed identical.
- **Controls, HUD and audio polish.** Removed W/S (`pump`) dive/lift so steering is left/right only; removed the visible touch stick overlay in favor of invisible drag steering and tap jump; removed the desktop mute button; left-aligned the phone landscape logo (portrait stays centered); added Settings -> Show FPS; and silenced jump takeoff sound effects.
- **Independent review and assets.** Passed three persistent-reviewer gates (Milestone 1: `9.03/10`, Milestone 2 Islands Round 1: `6.85/10` REVISE with all 6 items fixed, Milestone 3 full 23-map release gate: `9.35/10` PASS with zero Critical/Major blockers). Regenerated all 23 map covers, `public/share.jpg`, and icons.

## Previous update · 0.8.2

- **Modular map architecture.** Split all 23 courses into independent packages under `src/maps/<id>/` with pure simulation `course.ts` (zero Three.js imports) and `MapWorld` `world.ts` modules, registered via `src/maps/courses.ts` and `src/maps/worlds.ts`. Co-located bespoke atlases and props (`palazzi.ts`, `machiya.ts`, `procession.ts`, `pastoral.ts`, `origami.ts`) inside their owning map folders and consolidated shared environment builders under `src/world/env/`.
- **Zero core coupling and creative escape hatches.** Removed all hardcoded course IDs, `course.theme` switches, and grade-based `b.variant` branching from `src/world/`, `src/game/`, and `src/ui/`. Added open extension hooks (`sky.custom`, `water.custom`, `track.customDeck`, `particles.custom`, functional `surfaceFinish`, `extendScene`, `animate`, and `onDispose`) plus `tests/architecture.test.ts` to enforce module boundaries as the library scales past 50-100+ maps.
- **GPU lifecycle and 23-map parity.** Non-reflective maps now skip `Reflector` render target allocation, `release()` cleans up `Points`/`Line`/`InstancedMesh`/`Light.shadow`/`ShaderMaterial.uniforms` textures and custom disposers, and `View.load()` resets scene environment and camera clipping planes. All 23 maps passed exact SHA-256 geometry/color, simulation, pixel-level (`10/10` grids/routes `rmse=0`), GPU cycle, and live browser parity checks against `0.8.1`, while total scenery build time dropped from `2,742.8 ms` to `1,166.4 ms`.

## Previous update · 0.8.1

- **Golden Fields overhaul.** Replaced isolated hill domes and painted valley flats with a seamless continuous heightfield valley (`MeadowValley`) along both banks of a full-quality reflective turquoise river (`oceanShader` + planar `Reflector`). Grounded every hamlet, mill, chapel and abbey on smooth level site pads (`SitePad`), added three distinct multi-building hamlet layouts, riverside timber watermill sheds with flumes and spoked wheels, river piers projecting cleanly over the water, dry-stone walls, hedgerows, hayricks, scaled waist-high GPU-swaying golden wheat and sunflowers carpeting near and upper ridges, hot-air balloons, textured ashlar stone crossings and a framed twin-tower Harvest Abbey + Great Golden World-Tree finale. Dialled ambient seed particles down to subtle sunlit flecks.
- **Paper World overhaul.** Rebuilt the 3,080 m route into a dramatic five-act rollercoaster (`74 m` start drop, `18 m` low channels, `82 m` sky-ridge, steeper banks, 16 gaps with 5 doubles and 23 boosts) with a versioned `wide2.paper-world` record key so `0.8.0` ghosts stay preserved in storage without drawing off-deck. Added a spatial occupancy guard so no origami mountain clips buildings or docks, a 3D tangent-framed coiling Origami Dragon across Act 2, beveled origami sky-ring gates, lotus water-lanterns, pleated island plinths under hero pinwheels, varied cut-paper clouds and asymmetric origami horizon peaks, a crisp matte folded-paper sea (skipping the unused planar reflection pass) and a reframed Grand Pop-Up Origami Palace + hovering Golden Sun-Crane finale.
- **Versioning and review.** Routine polish and revision updates now use patch bumps (`0.0.1`), reserving minor bumps (`0.1.0`) for major releases. Both courses went through multi-reviewer Independent Review Council audits and browser verification across route sheets, hero views, animation pairs and phone portraits.

## Previous update · 0.8.0

- **Golden Fields.** New 2,860 m Medium course (`golden-fields`, `meadow` theme) with an animated golden grain floor and winding millbrook, GPU-swaying wheat stalks, drifting dandelion seed plumes, spinning stone windmills, a Roman aqueduct, a timber covered bridge over a sunken valley channel, giant ancient trees and a twin-tower harvest abbey finale.
- **Paper World.** New 3,080 m Hard course (`paper-world`, `paper` theme) with a tessellated folded-paper sea, cut-paper clouds and pleated origami mountains, a tactile 16-tile washi and kraft paper atlas, GPU-flapping origami crane and swallow flocks, spinning pinwheels, folded paper boats, origami lotus gardens, pop-up book islands and a Grand Pop-Up Origami Palace finale.
- **Library and review.** The playlist now holds 23 courses (6 Easy, 8 Medium, 9 Hard). Both new courses passed independent art review and follow-up polish across route sheets, high/low views, animation frames and phone portraits.

## Previous update · 0.7.0

- **Depth and pacing.** All 21 routes now have scenery framed beyond the finish. Large landmarks are spaced by district. Inspect the [route notes](docs/ART-REVIEW.md) for what changed and where to look for repetitions.
- **Kyoto.** Six layers of townhouses and hillside scenery surround the water. Riverside shops, lantern stalls, bamboo, a dragon procession and a keep mark the districts.
- **Mountains.** Moving water runs over a curved surface with a stone lip, foam and a pair of falls beyond the finish.
- **Review.** Include a sequence across the entire route, targeted approach frames and checks for scenery in the forward view beyond the gate. Retain the timing and record keys.

## Previous update · 0.6.0

- **Original routes.** All 18 have an art pass. Level geometry, transfers and record keys stay the same. See [the course review](docs/ART-REVIEW.md) for individual landmarks and remaining limits.
- **Menus.** Centre the crest in portrait and landscape on phones. Show a single line of secondary links on desktop and two aligned rows on phones. Keep the two articles in separate scroll areas. The phone mute switch is gone.
- **Names.** Forest is now Mushrooms. Its existing `moonveil` ID keeps personal records and the last selection intact.
- **Review.** Compare every changed course from high and low positions and check the phone composition. An independent reviewer should identify the specific view behind each visual issue before release.

## Previous update · 0.5.0

- **Venice.** Several rows of tiled roofs and canal houses fill the view from the high jumps. The foreground adds balconies, painted plaster, ironwork and vegetation. Warm stone, green glaze and brass mark the ramp.
- **Other regions.** This pass adds architectural and natural details to all eight existing themes. Keep reviewing individual routes for repetition, especially at the edges of the camera.
- **Interface.** A larger crest and one Settings button lead the mobile menu. Help and mute remain available in Settings. Surf and Watch share a dedicated launch recording. Other buttons use the shorter click.
- **Publishing.** Credits follow the shuffled soundtrack. The site includes home-screen icons, a share image, structured data and public policy pages. The portable game carries both policies and interface recordings.

## Previous update · 0.4.0

- **Music.** One shuffle of nine Nihilore tracks lasts across rides, retries, map changes and results. The mix softens behind panels and opens up when the rider launches.
- **Courses.** The 21 maps run from six Easy through seven Medium to eight Hard. Random shuffles the whole set. Explicitly choosing a map restores the normal order.
- **Venice.** Four curved canal sections take the rider beneath eight bridges. Rooftop transfers break up the low runs. The 3,020 m course has 16 jumps, including five doubles.
- **Play.** A brief Game Over gives a miss a clear ending before a fresh attempt. The speed cap is now 63 m/s. All Easy routes still use single jumps.
- **View.** The pilot steers, double jumps and targets boosts using normal controls. It follows the selected order without recording a score.
- **Presentation.** A glint on the original logo and gentle movement in the preview keep the menu alive. Respect reduced motion. Touch devices start at 88° field of view.

## Next playtest

1. Inspect the Kyoto market, moving water in Mountains and the Atlantic cliffs in Wind Farm at full speed on a phone. Compare the brightest boost pads with the stripes on Badlands in direct sunlight.
2. Listen through several track changes on headphones and phone speakers. Compare menu, launch, pause and results at the same volume setting.
3. Measure frame pacing and battery use on physical phones, including idle previews and repeated View transitions. Check portrait steering with the wider view.

## Future courses

Use Venice as a starting point for length. Give the player a new way to ride each setting. Keep the glossy ramp material and make the scenery recognizable from the first bend. See [course authoring](docs/COURSES.md).

## Publishing

[Play Surf or Fall](https://surforfall.surf/). The release workflow checks pull requests and publishes successful builds from `main` to GitHub Pages. See [decisions](DECISION.md) and [verification](docs/VERIFICATION.md) for the architecture and coverage.
