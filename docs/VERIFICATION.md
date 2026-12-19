# Surf or Fall · 0.3.0 checks

## Course tests

Run `npm test` with Node.js 24. Across the 20 routes there are 40,580 metres of track, 203 transfers and 362 pads.

- The six Easy routes use single jumps. Ten transfers on Medium and 33 on Hard require a timed second jump. A single tap still fails on these at maximum speed, including a late launch within the grace period.
- A jump-only policy finished every map. All 540 combinations of route, steering, dive or lift input and three takeoff times passed. On long transfers the reference rider jumps again 26 m beyond the lip. Pressing twice immediately fails.
- On 81 longer boosts, speed gain depends on the distance ridden on the paint. Crossing the same pad twice on one pass cannot double the reward.
- Missing the last gap restores the starting physics state. Only the fall counter survives. Play records on widened courses have a separate key so old lines cannot mislead players.
- The View pilot collected all 362 pads and cleared all 43 double jumps. It uses ordinary inputs and never writes a record.
- Scenery tests check reproducibility and clip triangles against each bank’s clearance corridor, including different phases of the sky whales’ movement.

| Course | Jumps only | View | Boosts in View |
| --- | ---: | ---: | ---: |
| Lighthouse Bay | 34.804 s | 26.676 s | 8/8 |
| Neon Pier | 36.447 s | 25.746 s | 10/10 |
| Midnight Market | 46.741 s | 33.180 s | 16/16 |
| Rush Hour | 57.906 s | 42.757 s | 23/23 |
| Sky Kingdom | 116.832 s | 83.667 s | 38/38 |
| Firefly Forest | 118.344 s | 88.363 s | 40/40 |

The jump-only reference launches 0.25 seconds before the edge. These are simulation times. Real player results will vary.

## Browser and audio

Run `npm run build` then `npm run test:browser` with Chrome installed. The tests open the portable file with networking disabled, load the 20 covers and check the help, settings and credits panels. The mobile test uses one contact to steer, jump and clear the 72 m transfer on Storm Surge. It also checks orientation changes and skipping from the final map back to the first in View.

The production test on Lighthouse Bay checks a boost, a full reset after the first gate, a complete timed run, the results screen, stored records, and View progressing to First Snow. Timing is based on the displayed progress bar.

Chrome decodes the nine MP3s from the built site. A stereo OfflineAudioContext checks playback, looping configuration, pause, resume offset, speed-sensitive wind and silence after stop. See [music credits](../public/music/CREDITS.txt).

The [deployment history](https://github.com/FurkanCLL/surf-or-fall/actions/workflows/pages.yml) records each published build. For a live smoke test, check the page title, logo, map library and media paths at [surforfall.surf](https://surforfall.surf/).

## Limits

Lighthouse Bay is the full real-time browser run. Other routes were checked in simulation with selected rendered views and touch sequences. Physical phone performance, Safari, Firefox, speaker latency and sustained frame rates on other hardware remain unverified.
