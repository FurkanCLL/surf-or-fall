# Surf or Fall contributor guide

New to this project? Read [HANDOFF.md](HANDOFF.md) for the owner's design preferences, a guide to the code and practical examples from past reviews.

- Keep all project files, UI, documentation, and comments in English. Write short human comments explaining new logic, especially the physics, geometry, and browser lifecycle.
- Never read, print, change, stage, or commit .env or .env.local. Keep the game free of secrets. Use explicit file paths when staging. Commit and push do not require a separate confirmation from the owner.
- Work in this directory. Keep authored content deterministic and local. Use original artwork, geometry and sounds.
- Read ROADMAP.md and DECISION.md before changing the architecture. Record consequential changes and update the status and test notes for handoffs.
- Keep browser APIs out of the simulation. View must run hands-free across the entire playlist without scoring. Play requires timed jumps, with forgiving recovery. Test keyboard and touch equally.
- Preserve the full-screen landscape and spare interface. Keep settings, help and map browsing out of the run HUD.
- Work in small, ordered passes. Check each request on its own and then check how the changes work together. Record the results and any remaining gaps.
- Follow the owner's art direction as it evolves. Keep the original logo and glossy ramp finish. Improve small details proactively, especially transitions between menus and play.
- Keep the playlist independent of maps and retries. Music should sound deeper and quieter behind menus, pause and results, then open up smoothly on the course.
- Review every environment from the highest jumps, down at ramp level and in portrait. Build a recognizable setting beyond the first row of scenery. Check silhouettes, material detail, local architecture and visible gaps or overlaps at speed. Avoid generic primitive shapes as finished assets.
- Match the finish of the reworked Venice from the first review of every new map. Give each route its own architecture, material work, depth and recognizable landmarks. Never rely on a shared theme with a palette swap to carry a new place.
- Once the design pass is complete, have one independent reviewer assess every changed map separately. Provide actual browser captures, including high and low sections, and request concrete locations for suspected clipping, gaps, distortion or distracting repetition. Resolve and recheck findings before release.
- Check repetition within each map, including the middle kilometres. Use a route-specific landmark behind the finish and keep its sightline clear through the final jump. Review the route in order with `npm run routes`, follow up on questionable projections at short intervals and use successive close-ups for animated effects. Record any limits of this review.
- Treat UI polish as a release requirement. Check spacing, true optical centering, alignment, tap targets and the full scroll range of dialogs on desktop and phones. Review actual screenshots in both orientations before publishing.
- Treat a change as a whole product update. Follow it through related UI, credits, help, legal pages, metadata, thumbnails, offline packaging, tests and docs. Keep a single source for repeated content when practical.
- Before a handoff, run npm test and npm run build. Check the actual game in a browser after visual, control or camera changes. Report the scope of any unverified behavior.
- Aim for a soft, painterly storybook aesthetic across every map rather than sharp, unrefined primitive Three.js shapes. Use layered depth, beveled/softened forms, warm wrap-diffuse lighting, gentle grounded AO, atmospheric sun-scatter fog, and adaptive bloom/filmic tone mapping while keeping mobile performance fast (bypass post-processing automatically on Low quality or scaled-down Auto).
- Keep controls spare and intuitive: steering is left/right only (no dive/lift W/S mechanic). Touch steering works invisibly anywhere on screen (drag left/right, hold near center to ride straight, tap to jump) with no visible joystick or pad overlay. Jump takeoffs are silent (no jump blurb sound).
- Keep the desktop menu free of a mute button (Effects/Music sliders live in Settings). Keep the mobile crest centered in portrait and aligned left in landscape (matching desktop). Include a minimal optional Show FPS toggle in Settings.
- Keep environment art rich across all three distance bands with zero empty-ocean voids and zero lazy primitive repetition, holding Islands (the opening course) to flagship Venice/Kyoto density and finish.
- When running multi-agent sessions, use at most one persistent independent reviewer across distinct milestones (never spawn a fresh reviewer per milestone unless irrecoverably lost), skip review for small tasks, and have every newly spawned agent read AGENTS.md, HANDOFF.md, and DECISION.md first.
- Never use em dashes (U+2014) anywhere, neither in code/docs nor in chat replies. When talking to the owner in Turkish, speak naturally, plainly, and humanly without drowning the message in heavy technical jargon.
