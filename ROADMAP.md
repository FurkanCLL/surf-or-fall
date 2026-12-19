# Surf or Fall roadmap

## Playable prototype · 0.3.0

This update keeps the assisted camera and separates the timing challenge from the hands-free ride.

- **Play.** A fall starts a fresh timed run. All six Easy routes use single jumps. Medium and Hard introduce 43 wide gaps marked by paired gold stripes. Staying on the longer boost pads adds momentum.
- **View.** The pilot steers, double jumps and targets boosts using normal controls. The playlist advances without recording a score and wraps from Firefly Forest to Lighthouse Bay.
- **Worlds.** Neon Pier, Midnight Market and Rush Hour have distinct waterfronts and skylines. Sky Kingdom and Firefly Forest bring the total to 20 courses across eight environments.
- **Presentation.** Play and View sit next to Maps. Keep hints and checkpoint markers off the HUD. A key diagram and a one-finger gesture guide replace the old help text. The soundtrack uses nine edited recordings.

## Next playtest

1. Watch new players try Lighthouse Bay and returning players try Northern Lights. Check that the takeoff stripes are visible early enough, especially when steering with a thumb.
2. Collect feedback on speed, the second jump, keyboard and touch response, camera comfort and the balance between wind and music.
3. Measure frame pacing and battery use on physical phones, including both long courses and repeated View transitions. Keep reduced-motion support.

## Future courses

Give future routes more room to develop than the first 18. Aim for at least 90 seconds of normal play, with distinct landmarks along the whole ride. The newest routes take roughly two minutes with well-timed jumps and no steering. Keep their themes and rhythm distinct from earlier maps. See [course authoring](docs/COURSES.md).

## Publishing

[Play Surf or Fall](https://surforfall.surf/). The release workflow checks pull requests and publishes successful builds from `main` to GitHub Pages. See [decisions](DECISION.md) and [verification](docs/VERIFICATION.md) for the architecture and coverage.
