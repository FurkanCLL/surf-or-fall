# WebSurf roadmap

## Current milestone · Play and View

This is a playable prototype. Keep the assisted camera and minimal interface. Make timing and steering matter in Play. Reserve automatic runs for a score-free View playlist. Refresh the city maps and add two longer fantasy courses. Future courses should give the scenery and the player more time, aiming for at least 90 seconds of normal play.

## Original product brief

A first-person browser surf game for people who bounce off traditional strafe controls. Choose an island or a skyline, jump in, glide down sloping ramps and float over gaps. The default ride takes care of forward motion, turns and landing. Players improve their times by carving down the face, hitting boost lines and timing jumps. Every map is available immediately.

## Delivery sequence

1. **Foundation.** Set up an English TypeScript project, shared course coordinates, deterministic content, local assets, production build and test commands. Track decisions here and in DECISION.md.
2. **Ride.** Simulate inertia, gravity, steering, takeoff, forgiving landings, optional jumps, speed lines, checkpoints and finish at a fixed timestep. Test every route hands-free and under held input. The first jump must feel immediate.
3. **Places.** Author 18 courses in six families. Vary the paths, elevation profiles, ramp banks, gaps, pacing and landmark placement. Give each family distinct silhouettes, light and materials. Use the same geometry for preview and play.
4. **Presentation.** Compose a coastal opening with a curved course, ocean, islands, lighthouse and palms. Build a minimal map selector, guided first run, legible in-game speed and timing, pause and results. Add responsive controls, motion preferences, quality controls and reactive sound.
5. **Replay.** Save settings and map records on this device. Provide a reason to take a faster line, a quick retry, and seamless travel to the next map. Survive unavailable and corrupted storage.
6. **Verification.** Exercise all routes and interactions, inspect actual WebGL output and mobile layouts, check transitions and resource cleanup, run the production build and record reproducible checks and open limitations.

## Acceptance checks

- One click or Space starts the ride. No required mouse capture, bunny hopping or knowledge of strafe physics.
- All maps have a finish and no unavoidable resets. Input can beat a neutral ride. Camera motion follows the track and remains readable on bends and landings.
- Opening view shows a real course. Browsing changes the entire landscape. All controls have a purpose and work from a clean load.
- Pause freezes elapsed time. Retry starts cleanly. Finishing shows an accurate comparison to the best completed run.
- Keep GPU work bounded when changing maps. Prefer a static host with no account, backend or external runtime assets.

## Status

The first prototype shipped as a static site and a self-contained HTML file with 18 courses. The milestones above describe that starting point.

The [verification record](docs/VERIFICATION.md) covers the 17 automated tests, Chrome browser checks, offline audio renders and their limits. [Course authoring](docs/COURSES.md) explains how to add or rebalance maps.

## Publishing

[Play WebSurf on GitHub Pages](https://furkancll.github.io/websurf/). The release workflow checks pull requests and publishes successful builds from `main`. See [the hosting decision](DECISION.md#009--github-pages) for details.

## Next playtest

Watch a first-time player on Sunset Bay and a returning player on Eventide. Check whether they can find the fast line from the approach arrows and whether the camera tilt is comfortable. Measure frame pacing on a physical phone before changing the automatic resolution thresholds. These are follow-up evaluations, not prerequisites for playing.
