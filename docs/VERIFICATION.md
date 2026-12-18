# WebSurf release checks

Checked 18 December 2026 on Windows with Node.js 24.15, npm 11.12 and installed Chrome. See the npm scripts in [README.md](../README.md) to reproduce these checks.

## Simulation and content

All 17 Node tests passed. The route set contains 31,560 metres of centre line, 162 gaps, 284 boost pads and 77 intermediate gates. All 18 maps reached the finish without steering. Tests also drove each map with sustained input, repeated jumps, an uninterrupted dive and a policy that steers towards the next pad.

| Course | Neutral | Dive | Pad steering |
| --- | ---: | ---: | ---: |
| Sunset Bay | 36.21 | 32.86 | 29.38 |
| Snowline | 38.78 | 33.73 | 31.10 |
| Red Mesa | 42.06 | 38.49 | 33.90 |
| Skyline | 38.65 | 31.87 | 29.73 |
| Bloom | 43.89 | 40.15 | 36.24 |
| Polar Night | 44.89 | 38.54 | 34.84 |
| Breakwater | 44.40 | 37.37 | 35.78 |
| Avalanche | 46.12 | 38.63 | 37.71 |
| Dry River | 47.98 | 40.97 | 38.08 |
| Night Shift | 49.70 | 44.65 | 38.20 |
| Torii Pass | 51.88 | 42.44 | 39.20 |
| Ice Shelf | 54.92 | 47.70 | 42.44 |
| Typhoon | 53.80 | 47.52 | 42.38 |
| Black Diamond | 55.45 | 46.37 | 43.47 |
| Viper Canyon | 59.97 | 52.82 | 48.39 |
| Overdrive | 61.51 | 52.88 | 47.35 |
| Ronin | 63.37 | 54.00 | 51.12 |
| Eventide | 71.64 | 62.98 | 57.76 |

Times are simulated seconds rounded to two decimals. The game displays milliseconds. These runs check reachability and scoring. Human play is still needed to judge how natural the turns feel and how approachable the medal targets are.

## Browser and audio

- The production build passed TypeScript and Vite. WebSurf.html opened with the browser network disabled. All 18 cover images decoded. Changing difficulty, selecting a map, toggling sound, changing graphics, adjusting field of view and saving preferences survived the tested flows.
- The production game test in Chrome used a 720 × 405 viewport on Low. Space launched the run. Steering and diving hit the first boost. Pause froze the timer, resume continued it and R restarted it. Sunset Bay then finished in 00:36.215 without more input. Three splits, 281 recorded positions and the bronze medal were verified. The record persisted after moving to Snowline, quitting and reloading. The saved line was enabled on a repeat run.
- In Chrome touch emulation at 390 × 844 and 844 × 390, map selection, analog pad movement and recentering, jump input, pause, nested settings and orientation change passed. The in-app browser also rendered the live title screen.
- Each theme was rendered in a stereo OfflineAudioContext. The stress mix peaked between 0.402 and 0.513 at full volume. Paused, muted and stopped samples were silent. Missing audio support was tested independently.
- Visual checks included every course preview, multiple transfer and gate positions, day and night lighting, the map library, controls, settings, boost, results and personal best line.

## Limits

Only Sunset Bay was timed end to end in a real-time browser run. Other courses were completed with the same simulation in Node. Browser automation and emulator results cannot establish physical phone performance, GPU frame rates on other hardware, speaker latency, or player comfort. Safari and Firefox were not tested.

## Publishing checks

The GitHub Pages setup passed all 17 tests and the local production build. Check the [workflow history](https://github.com/FurkanCLL/websurf/actions/workflows/pages.yml) for the result of each hosted build. For a live smoke test, open the game at its project URL, load the map library and start a ride. This checks that the scripts, fonts and map covers resolve under the project path.

For the full local browser suite, run `npm run build` followed by `npm run test:browser` with Chrome installed. These checks cover the offline menu, touch controls, a timed ride, storage and audio.
