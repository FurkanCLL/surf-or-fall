# Surf or Fall · Developer handoff

[Play the game](https://surforfall.surf/) · [Repository](https://github.com/FurkanCLL/surf-or-fall) · [Roadmap](ROADMAP.md) · [Review notes](docs/ART-REVIEW.md)

**Start here if you are taking over the project.** Surf or Fall is a first-person browser game for people who love the sensation of Counter-Strike surf and find its controls hard to learn. The camera takes the bends. The player reads the ramp, times the jump and chooses a fast line. Someone who just wants to watch can leave View running.

**Where we left off.** The reference build is `0.10.0` (26 courses: zero-visual-loss WebGL 2 optimization pass, Positano/Amalfi coastal rework of `Islands`, and three bespoke worlds: `Brick Bay`, `Windvale`, and `Clockwork`). Every course lives as an independent module under `src/maps/<id>/`, with reusable procedural canvas atlases and bevel helpers under `src/world/env/`. Check the current branch and package version before relying on snapshot numbers here.

**Working on one issue?** Jump to [game feel](#what-should-survive-a-rewrite), [code paths](#follow-one-frame-through-the-code), [environment art](#build-a-place-the-player-can-remember), [new courses](#adding-a-course), [interface and sound](#details-that-affect-the-feel) or [verification](#verify-and-ship).

## Your first session

1. Read [AGENTS.md](AGENTS.md) and the latest owner request. Check the working tree and recent commits. Preserve any work already in progress. Never read, print, edit, stage or commit `.env` or `.env.local`.
2. Read the current section of [ROADMAP.md](ROADMAP.md). Before architectural changes, read [DECISION.md](DECISION.md) in order. Later entries supersede earlier experiments. For example, checkpoint recovery and music tied to regions are retired.
3. On a fresh checkout use Node.js 24 and `npm ci`. Start `npm run dev` and open the local address it prints in a WebGL 2 browser. In PowerShell, `npm.cmd` works if the shell blocks npm's script shim.
4. Play Islands. Miss a jump on purpose, retry, then chase a boost. Try a gold-striped gap on Wind Farm with one thumb. Watch Venice down at canal level and above the roofs. Switch courses while listening to the same song. This is the baseline for judging a change.
5. Turn the request into a short list of observable outcomes. Capture the current problem, make a focused change, inspect it in motion, then check neighbouring features. Keep working through routine choices. Ask only when a consequential owner decision is missing.

### How to work with the owner

- Speak Turkish in progress updates and delivery. Keep game text, code comments, documentation and commits in natural English. Explain tricky choices briefly next to the code.
- The owner values a finished first pass. Take initiative on details such as an obstructed landing, a silent button or a stale credit. Preserve the art direction. A compliment about one area does not close feedback on the others.
- Examples usually identify a whole class of problems. When the owner mentions one repeated radar, audit repeated landmarks across the library. Revisit the specific example after the broader fix.
- Be economical with the owner's usage budget. Start with targeted tests, local scripts and saved captures. The owner has specifically objected to expensive desktop automation. Use the existing Playwright checks for game work and Git or GitHub tools for repository work.
- Report what changed, where to see it, what passed and what remains uncertain. Distinguish your own review, an independent review and the owner's judgment.

## What should survive a rewrite

| Area | Expected experience | Regression to catch |
| --- | --- | --- |
| Play | Forward movement and camera turns feel effortless. Timing and steering still matter. | Leaving controls untouched clears gaps, or success requires expert strafing. |
| View | A skilled pilot carves, collects boosts, jumps and advances forever in the selected order. | A score is saved, a result dialog interrupts playback, or the pilot teleports past a mistake. |
| Feedback | The ramp teaches through striped lips, twin gold markings and arrows. Speed comes through motion, field of view and wind. | Jump instructions, checkpoint ticks, persistent gesture tips or debug text appear during a run. |
| Failure and finish | A brief Game Over leads straight into a new attempt. Next map is the primary result action. | A fall resumes at a gate, retains the old time or carries a boost into the next attempt. |
| Brand | The original illustrated crest leads a full-screen scene. Preserve the glossy ramp, subtle sparkle, warm action colour and quiet typography. | The map name dominates, the logo reads as a pasted rectangle, or extra panels crowd the landscape. |
| Sound | One continuous shuffled set, deeper behind menus and clear on the course. | Browsing, falling, pausing or finishing restarts a track. |

## Follow one frame through the code

The game uses strict TypeScript, Vite, Three.js, native HTML dialogs and Web Audio. It ships as a static site and a self-contained HTML file. There is no account service or game backend.

| If you are changing… | Follow this path |
| --- | --- |
| State and timing | [main.ts](src/main.ts) owns the menu, riding, pause and results transitions. Its frame accumulator invokes `tick()` at 120 Hz, then updates sound, HUD and the rendered view. |
| Input or difficulty | [input.ts](src/ui/input.ts) and [pilot.ts](src/game/pilot.ts) both produce `Controls` for [Ride.step](src/game/ride.ts). Keep the simulation independent of browser timing, the DOM and Three.js. |
| Route shape | [src/maps/courses.ts](src/maps/courses.ts) → `src/maps/<id>/course.ts` → [courseBuilder.ts](src/game/courseBuilder.ts) → [types.ts](src/game/types.ts). Physics, camera, track and pilot share the sampled surface. |
| Rendering | [view.ts](src/world/view.ts) reads [src/maps/worlds.ts](src/maps/worlds.ts) and drives [scenery](src/world/scenery.ts), [track](src/world/track.ts), [atmosphere](src/world/atmosphere.ts), [motion](src/world/motion.ts), [lighting](src/world/env/lighting.ts), [post](src/world/post.ts) and [palette](src/world/palette.ts) from each map's `MapWorld` ([src/world/types.ts](src/world/types.ts)). |
| Navigation and records | [order.ts](src/game/order.ts), [profile.ts](src/game/profile.ts), [medals.ts](src/game/medals.ts) and [race.ts](src/ui/race.ts) cover rotation, persistence, medal targets and results. |
| Menus and audio | [index.html](index.html), [menu.ts](src/ui/menu.ts), [styles.css](src/ui/styles.css) and [sound.ts](src/sound.ts). Check the same control in the hosted and portable builds. |

### Physics and saves

- `s` is distance along the centre line in metres. A frame's `width` is half-width. Positive offsets go right. Sample `elevation`, `incline` and `point` at the intended offset. A linear bank calculation breaks the curved walls in Venice.
- Use one jump pulse per press. The current late grace is 0.17 seconds. Ordinary jumps adapt to the approach. Long transfers advance flight by distance, which keeps a timed second jump necessary even at the 63 m/s cap. Double-tapping immediately should fail on the long gaps. A second jump is silent.
- A fall rebuilds the launch state after about 1.2 seconds. Only the fall count survives. `main.ts` also clears splits, the trail and pending input. Test a miss at the first gap and again near the end.
- View uses the same forces as Play. Keep both safeguards against scoring, the early return in `finish()` and the mode check in `Profile.complete()`. Random starts a shuffled rotation. `peek()` previews the next choice without consuming it. Retrying stays on the same course.
- IDs outlive names. Mushrooms still uses `moonveil`, Kyoto uses `ronin`, Mountains uses `snowline`. IDs select the cover, medals and local records. The current storage prefix is `surf-or-fall.v1.`, with separate `wide.` and `play.` keys. Ghost samples store offset and absolute height in decimetres every four metres. If a route edit invalidates old lines or times, design a migration before shipping. Keep blocked storage playable.

## Build a place the player can remember

The owner chose **the reworked Venice** as the quality reference for the first delivery of a new map. Study [its route](src/maps/venice/course.ts), [the waterfront](src/maps/venice/world.ts) and [the facade atlas](src/maps/venice/palazzi.ts). Look at how the same buildings read under a bridge and from a jump. Apply that level of care to the new setting while giving it its own shapes and materials.

| Reference | What to borrow |
| --- | --- |
| [Venice](public/maps/venice.jpg) | Several layers of roofs, a silhouette beyond the first street, visible side walls and a ramp palette tied to the place. |
| [Kyoto](src/maps/ronin/world.ts) | [Painted screens and roof tiles](src/maps/ronin/machiya.ts) carry distant detail. Actual balconies, shop curtains, roof gardens, bamboo and the [festival dragon](src/maps/ronin/procession.ts) change the skyline and the river edge. |
| [Mountains](src/world/env/waterfall.ts) | Build the physical path of the effect first. The water follows a continuous curved sheet. Texture coordinates encode flight time, so moving detail travels faster near the lake. Inspect the lip and impact point together. |
| [Wind Farm](src/maps/typhoon/world.ts) | Five turbines leave room for sheltered coves, gliders, a fort and a [weathered arch](src/world/env/headlands.ts). Repetition is most obvious when the rider sees the same silhouette after every turn. |

### A practical art pass

1. **Plan the ride in sections.** Sketch the opening view, several changes of scenery, a memorable crossing and a destination. Mark where each landmark first becomes visible and when it leaves the frame. Let a quiet stretch separate two busy ones. If the middle could be shuffled without changing the experience, give it a stronger sequence.
2. **Work at three distances.** Shape the horizon and the far bank first. Add mid-distance structures that explain the setting. Spend nearby geometry on silhouettes, supports, eaves, contact shadows and objects the rider can pass beneath. Use textures for fine patterns and lit interiors. A row of detailed front walls still looks empty from above.
3. **Vary the structure.** Change the roof pitch, footprint, height, function, light pattern and setback. Reserve a distinctive object for one section. Keep intentional repeats together, like a cluster of vessels at a port. Preserve negative space around takeoff markings and landings.
4. **Build the view beyond the line.** The course sampler continues straight after the finish. Place a destination beyond the ramp extension and frame it with both banks. Check the last jump, 65 m before the line and 8 m before it. The rider needs to see it before the automatic transition.
5. **Review the weakest frame at full resolution.** A beautiful menu shot or a tiny 400 px contact sheet can hide a floating cliffside foundation, a sparse empty green hillside, a water-like floor that does not fit the theme, or a roof buried in a dune. Always inspect full-resolution (`>= 1280 px`) captures of the opening vista, mid-course stretches, cliff/waterfall grounding, and finish before review.
6. **Hard-won lessons from 0.10.0 map reviews (enforce on pass 1):**
   - **Never default to empty water.** A toy brick city belongs on solid studded baseplates and road plates, and a steampunk clockwork world belongs above a solid mechanical undercity and dense canyon walls, not isolated small islands floating in an empty ocean or wavy blue cloud plane.
   - **Use the detail budget.** Leaving 50-85% of the 320,000-triangle budget unused while hills or flanks look empty is a failure. Pack worlds 4-5 rows deep like Venice and Kyoto on the first pass.
   - **Never hardcode structure heights on sloped cliffs.** Always sample the terrain across all corners of a building footprint and extend retaining foundations well below the lowest corner (and sink tree roots into the slope) so nothing ever floats.
   - **Deliver true visual differentiation.** When a map asks for an anime / Genshin-inspired look, use real crisp dark-ink outlines, sharp multi-band cel shading, and dense swaying grass/foliage carpets rather than default shading with greener hills.
   - **Reject sycophantic reviews.** Passing unit tests does not make a sparse or generic map a 9/10. Any floating structure, bare/empty vista, unmet visual style, or dull parkour pacing is an automatic REVISE blocker.

### Geometry and performance

Use [Landscape](src/world/env/kit.ts) for seeded placement, facets, bevel helpers (`bevelBox`, `dome`, `canopy`, `terrace`, `arch`) and regional batches. Reuse shared procedural 1536x1536 atlases under `src/world/env/` (`atlas.ts`, `shrineAtlas.ts`, `polarAtlas.ts`, `medinaAtlas.ts`, `highlandAtlas.ts`) or co-locate a bespoke atlas inside your map folder (`sunset-bay/coastalAtlas.ts`). Outer valley ridges should sit well back with asymmetric multi-peak faceted silhouettes (never close smooth vertical cylinders or bare hemispherical domes), and rotated architectural boxes inside `frameAt` blocks must rotate with `yaw`. `shore(side, distance, radius, extra)` expects distance along negative world Z. For a landmark at station `s`, derive `const f = course.frame(s)` and pass `-f.z`. Give the footprint room for overhangs, branches and moving parts. On sharp turns, place each object in a long cluster against its own local stretch. A single centre point caused a Badlands spike to enter the ride at 1,644 m.

Changing the order of `b.rand()` calls can move everything farther down a route. Compare the full ride after changing a seeded loop. Flush chunks with `b.section()` so the renderer can cull them. Reserve `b.glow` for emissive details. Check the limits in [scenery.test.ts](tests/scenery.test.ts) before adding density. Recover space from hidden faces or repeated meshes before raising a budget.

Use the current render clock for animation. Reset per-scene callbacks and release GPU resources when switching maps. Check reduced motion, Low quality, repeated View transitions and a hidden tab. The menu preview runs at a lower rate and stops behind dialogs. Avoid per-frame geometry allocation.

### Worked example · “This map feels empty”

Suppose the owner says Wind Farm feels empty halfway through. Start with `npm run routes -- 13` and open `test-results/routes/13.jpg`. Compare the first bend with the middle and the final approach. Then run `node tests/browser/capture.mjs 1280 720 13-515 13-717 13-919`. Those three views exposed repeating cliff profiles in an earlier pass.

Look for the cause before adding objects. If the skyline disappears on a high jump, extend the far bank. If every turn shows the same green plateau, change the outline, height and geology. If the landing disappears, move the competing object first. Check the actual run to decide whether the player has time to notice the change. Review Islands and Harbor too if you touched shared helpers under [src/world/env/](src/world/env/coastalParts.ts).

### Adding a course

Follow [COURSES.md](docs/COURSES.md) for units, gap widths and geometry. Use a plain English place name. The owner prefers a length near Venice, roughly 2.6-3.3 km, between the short early courses and the two longest ones.

- Create `src/maps/<id>/course.ts` (pure layout with required `medals`, `glow` matching `palette.light`, and `budget`) and `src/maps/<id>/world.ts` (`MapWorld` using shared `src/world/env/` helpers or custom shaders/geometry/animations/disposers). Do not edit core files under `src/world/`, `src/game/`, or `src/ui/` for a new map.
- Register the course in [src/maps/courses.ts](src/maps/courses.ts) and its `MapWorld` in [src/maps/worlds.ts](src/maps/worlds.ts). `tests/architecture.test.ts` checks 1:1 registration, import isolation, and zero cross-map imports.
- Give the route a distinct way to ride. Keep Easy single-jump friendly. Tune silver and gold against jump-only, dive and steering runs. Ensure the pilot clears every transfer and collects every boost.
- Keep Easy → Medium → Hard ordering and Random first in Maps. Update course counts, filter expectations, names, browser test indices, gallery grouping, README, metadata, structured data and manifest. Regenerate covers. Check both the last-to-first transition and the preview of the next course on results.
- Start the dependency check in [courses.test.ts](tests/courses.test.ts), [menu.mjs](tests/browser/menu.mjs), [game.mjs](tests/browser/game.mjs), [gallery.mjs](tests/browser/gallery.mjs) and [routes.mjs](tests/browser/routes.mjs). Some checks select a route by array index. Adding a Medium route shifts every Hard index. A screenshot can look perfectly valid while showing the wrong course.

## Details that affect the feel

**Interface.** Keep Play and View beside Maps. Leave the Space badge and kilometre label off the menu. On desktop there is no top-level mute button (Effects and Music sliders live in Settings). On phones the crest is centred in portrait and left-aligned in landscape to match desktop. Settings includes an optional minimal Show FPS toggle (`#fps-meter`). Check both orientations, including the actual title over the preview. Use a single footer row on desktop and two aligned rows on phones. Only the article body scrolls in the privacy and terms dialogs. Help is a key or gesture diagram. Keep the tab title simply *Surf or Fall*.

**Touch.** One pointer owns the whole play surface with no visible stick or pad overlay. Drag horizontally to steer left or right (hold near center to ride straight), tap to jump, tap again in the air. Cancelling or dragging back to the origin must never spend a jump. Keep the pause button out of gesture handling. The current starting FOV is 88° for coarse pointers and 78° elsewhere. Preserve custom choices and test both fresh and returning profiles. Jump takeoffs are silent (no jump blurb cue).

**Audio.** The owner likes the nine [Nihilore recordings](public/music/CREDITS.txt). Unlock Web Audio on a gesture. Keep the music queue independent of course order. `setList` favours nearby tempos and `mixPlan` schedules overlapping tracks on the audio clock. Exchange the bass gradually. During menus, pause and results, soften the highs and bring the bass forward on the shared music bus. Let the full mix return smoothly when riding. Effects use a separate bus.

Use the supplied `click-sound.wav` for interface actions and `start-run.wav` only for Surf or Watch activation, including the equivalent shortcut. Avoid a double trigger from label and input events. Check mute, retry, skip, map selection, finish and tab visibility. Track IDs still have regional names internally. Credits are a list of tracks. Changes to the music catalogue also touch beat metadata, portable packaging and credits.

## Verify and ship

Use the smallest relevant check while iterating. Read its output and inspect the resulting images. These examples use **zero-based** course indices from 0.7.0. Confirm the current sorted order before reusing them.

| Command | What it tells you |
| --- | --- |
| `npm test` | Simulation, course shape, pilot, records, rotations, clearance, finish scenery, water geometry and site assets. |
| `node tests/browser/capture.mjs 1280 800 20 20-212 20-1612` | Venice preview, canal and high view at exact stations. Use `home` alone for the full initial menu. |
| `npm run routes -- 1 5 13 17` | Ordered contact sheets for Mountains, Arctic, Wind Farm and Kyoto, plus fixed-camera views of the falls. |
| `npm run routes` | Full library, finish comparison and targeted approach frames under `test-results/routes/`. |
| `npm run gallery -- phone` | Actual phone menus with the crest and controls. Use `npm run gallery` for preview, high, low and portrait comparisons. |
| `npm run thumbnails` · `npm run artwork` | Rewrite tracked covers or the share card and icon set. Run the relevant generator when its source art changes. Inspect the diff. |
| `npm run build` then `npm run test:browser` | Typecheck, site, portable file, then Chrome tests for offline menus, touch, real-time Play and View runs and the audio mixer. |

**For every changed map**, give one independent reviewer the actual captures after the design pass. Ask for the course, station, visible defect and severity. Have them inspect repetition, unsupported objects, landing visibility, the final horizon and consecutive frames of animated effects. Reproduce findings before fixing them. Regenerate affected sheets and have the same reviewer check the result. If a review cannot be obtained, disclose the gap. A Metro tower passed the collision test while hiding the finish clock from the rider. See [ART-REVIEW.md](docs/ART-REVIEW.md) for the follow-up.

**Before handoff**, run `npm test` and `npm run build`. After gameplay or visual changes, check the game in Chrome with keyboard and touch, including a deliberate miss, a successful run and View advancing without a score. The GitHub workflow runs unit tests and builds the site. Browser inspections happen separately. [VERIFICATION.md](docs/VERIFICATION.md) records the exact coverage and remaining limits.

**Packaging.** Vite uses relative paths. [portable.mjs](scripts/portable.mjs) embeds the game, images, fonts, recordings and notices into `Surf-or-Fall.html`. [pages.mjs](scripts/pages.mjs) publishes the same policy articles used in Settings. Keep the site and offline copy consistent. Preserve the [community license](LICENSE), attribution and the owner's GitHub profile as the public contact. Revisit privacy disclosures if data handling changes.

**Publishing.** Stage explicit paths, check the staged diff and make small English commits describing the visible outcome. The owner permits commits and pushes without a separate confirmation. A push to `main` triggers [Pages](.github/workflows/pages.yml). When publishing, verify both jobs for the actual commit, then check the live HTTPS page, asset names and changed files. Leave generated builds and review captures out of Git. Keep the configured domain intact.

Update [ROADMAP.md](ROADMAP.md) for status, [DECISION.md](DECISION.md) for consequential decisions and the appropriate review or verification notes for evidence. Keep this handoff focused on lessons the next developer needs. End by telling the owner what they can inspect and what you could not verify.
