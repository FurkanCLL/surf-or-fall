# Surf or Fall roadmap

## Playable prototype · 0.2.0

The first prototype introduced 18 maps and an automatic ride. This update separates the timing challenge from the hands-free experience. Keep the assisted camera, quick start and small interface in both modes.

- **Play.** The player times each jump. A short grace period and a second jump help recover from mistakes. A fall rewinds the approach while the clock runs. Only Play records best times.
- **View.** A pilot steers, jumps and targets boosts using normal controls. Hide the HUD while watching. Roll straight into the next map, wrapping from Moonveil to Sunset Bay.
- **Worlds.** Skyline, Night Shift and Overdrive have distinct waterfronts, streets, lights and skylines. Cloudspire and Moonveil bring the total to 20 courses across eight environments.
- **Presentation.** Keep the game title prominent and the map name secondary. Show the next course as the main action after finishing. Use music for the menu and a separate arrangement for each setting.

## Next playtest

1. Watch new players try Sunset Bay and a harder route. Check whether the green cue gives them time to jump, especially while steering with a thumb.
2. Collect feedback on speed, the second jump, keyboard and touch response, camera comfort and the balance between wind and music.
3. Measure frame pacing and battery use on physical phones, including both long courses and repeated View transitions. Keep reduced-motion support.

## Future courses

Give future routes more room to develop than the first 18. Aim for at least 90 seconds of normal play, with distinct landmarks along the whole ride. The newest routes take roughly two minutes with well-timed jumps and no steering. Keep their themes and rhythm distinct from earlier maps. See [course authoring](docs/COURSES.md).

## Publishing

[Play Surf or Fall on GitHub Pages](https://furkancll.github.io/surf-or-fall/). The release workflow checks pull requests and publishes successful builds from `main`. See [decisions](DECISION.md) and [verification](docs/VERIFICATION.md) for the architecture and coverage.
