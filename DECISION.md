# Architecture decisions

## 001 · Client-only game

Use Vite, strict TypeScript and Three.js with WebGL 2. UI is a small native HTML layer with modal dialogs. Host the built directory as static files. No credentials, account, service dependencies or remote runtime media. Keep the production entrypoint independent of environment files.

## 002 · Assisted surf (gap handling superseded by 010)

Decouple longitudinal travel from lateral carving. Simulate position relative to a sloped, changing face so the game handles steering through turns. Resolve height against the same surface the mesh uses. Spring assistance protects the edges. Automatic launch over designed gaps lets an idle player keep moving. Treat the clock as simulation time and explicitly pause on lost focus.

## 003 · Course space

Distances are in metres, time in seconds. Use a right-handed world with +Y up, +X right and -Z forward. Author the centre line by station, with smooth height, lateral bend, half width and signed bank. Render ground, landmarks, camera and the run using the same sampler. Keep the gameplay route pure and independently testable.

## 004 · Art and interface

Create original environments with stylised faceted landforms, atmospheric depth, sunlit architectural details, graphic ramp markings and animated water. The landing view is a course preview. A small wordmark, utility controls, current map and launch controls frame the world. Reserve explanations for contextual hints and a dedicated controls view. Avoid dashboard panels over scenery.

## 005 · Progress

Local records only. Use stable course IDs. Validate all restored values and continue in memory if persistence is unavailable. A personal best only changes after crossing the finish. Never block new maps behind progression.

## 006 · Simulation and scoring

Use 120 fixed steps per simulated second, plus a fractional step on the finish line. Cap accumulated frame time at 250 ms to avoid a long catch-up loop after a stall. A long stall can make wall time exceed the reported time. Pause automatically when the tab loses focus. Treat the clock as a local practice timer.

Sample the best line in decimetres at four-metre intervals. Rebuild the line in course space on the next run. Compare checkpoint splits with the best run. Award a bronze medal on completion and tune two faster targets against reproducible dive and pad-seeking inputs.

## 007 · Rendering and sound

Render only the active scene. Batch scenery by region along the route, reuse shared materials and dispose of previous geometry, textures, materials and render targets when changing maps. Use a static preview to avoid running a render loop in the menu. Cache the nearby daylight shadow. High quality uses a small planar reflection pass over water. Low skips reflections and shadows. Auto also lowers pixel count after repeated slow frames.

Generate music and effects with Web Audio after a user gesture. Keep music and effects on separate gain buses. Muted audio and devices without a usable context must leave the game playable.

## 008 · Packaging

Keep the static site in `dist/`. The build also generates `WebSurf.html` at the project root by embedding the single JS module, CSS, fonts, icon, all JPEG covers and third-party notices. Commit the reproducible sources and map covers. Leave generated builds out of version control.

## 009 · GitHub Pages

The [WebSurf workflow](.github/workflows/pages.yml) installs the locked dependencies with Node.js 24, runs the tests and builds the game. Only a successful build on `main` can publish `dist/`. The deployment job alone gets Pages and identity permissions. A manual run on `main` can redeploy the site.

Keep the relative Vite base so the same build works at `/websurf/` and at a domain root. If the hostname changes, update the README and repository website. Records stay with the original browser origin.

## 010 · Split the ride into Play and View

Keep the assisted camera and lateral carving in both modes. Play leaves the jump to the rider. Allow a short grace period over a lip and one extra jump in the air. A miss returns the rider to the approach with the clock still running. Rewind samples, boosts and checkpoint progress along with the rider.

View drives the same simulation with steering and timed jumps. Loop the playlist without a result screen, medal or record. Store Play records separately so the automatic prototype times never compete with manual runs. Keep existing preferences and old data intact.
