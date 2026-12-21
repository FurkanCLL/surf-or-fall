# Surf or Fall · 0.7.0 checks

## Course tests

Run `npm test` with Node.js 24. All 34 tests passed. Across the 21 routes there are 43,600 metres of track, 219 transfers and 387 boost pads.

- The six Easy routes use single jumps. Ten transfers on Medium and 38 on Hard require a timed second jump. A single tap still fails on these at 63 m/s, including a late launch within the grace period.
- All 567 combinations of course, steering, dive or lift and three takeoff times passed. On long transfers the reference rider jumps again 26 m beyond the lip. Pressing twice immediately fails.
- On 88 longer boosts, speed gain depends on the distance ridden on the paint. Crossing the same pad twice on one pass cannot double the reward.
- Missing the last gap restores the starting physics state. Only the fall counter survives.
- The View pilot collected all 387 pads and cleared all 48 double jumps. It uses ordinary inputs and never writes a record.
- Scenery tests check reproducibility and clip triangles against each bank’s clearance corridor. Each Venetian channel also has a test for opposite slopes on its two walls.
- Random covers four full rotations, checking previews, backtracking and cycle boundaries.

| Course | Jumps only | View | Boosts in View |
| --- | ---: | ---: | ---: |
| Islands | 34.804 s | 26.676 s | 8/8 |
| Mountains | 37.086 s | 27.797 s | 9/9 |
| Downtown | 36.447 s | 25.746 s | 10/10 |
| Sky Castle | 116.832 s | 80.854 s | 38/38 |
| Mushrooms | 118.344 s | 84.847 s | 40/40 |
| Venice | 73.832 s | 53.862 s | 25/25 |

The jump-only reference launches 0.25 seconds before the edge. These are simulation times. Real player results will vary.

## Art and packaging

All 21 covers were rendered in Chrome from the game scenes. See the [art review](ART-REVIEW.md) for all 21 routes. The Wind Farm test checks the turning blades at 56 points in time per turbine. Inspect Venice at stations 180, 460, 1,612 and 2,350 m for the channel, rooftop skyline, boat basin and wall detail. Its scenery uses 293,163 triangles in 54 batches. Future additions should recover space from unseen faces first.

Run `npm run artwork` to capture a 1200 × 630 JPEG and the icon set. Site tests read the image headers and check the social card, manifest, structured data, sitemap and policy contact. Check both direct policy URLs and the in-game dialogs. The portable copy contains the two WAVs, policy text, license and track credits without requiring a network connection.

Run `npm run routes` for the ordered route comparisons. The 315 views include regular samples, transfers, low stretches and the gate approaches. Inspect 15 additional views spaced four metres apart near each of the four selected sightlines. At a fixed camera the three waterfall surfaces each render six different frames in 0.6 seconds. Unit tests check shared vertices and increasing fall distance, and check that all courses have geometry in multiple viewing directions above and beyond the ramp extension.

## Browser and audio

Run `npm run build` then `npm run test:browser` with Chrome installed. The tests open the portable file with networking disabled and check all 21 covers, difficulty order, Random, motion preferences, settings and credits. Mobile emulation checks the 88° default, one-finger steering, a single jump and the 72 m double jump on Wind Farm. It also checks orientation changes and skipping from Venice to Islands.

The offline test observes the stereo buffers started by the interface. Check that opening Maps plays the 480 ms click and that Surf and Watch play the 680 ms launch. Pause and skip must use the click. Confirm that all nine track links use their titles, both policy dialogs return to Settings, and a 390 px touch screen shows only Settings beside the crest. The tests also measure title centring in both phone orientations, count the footer rows and scroll both policies to check that the article stays below the heading.

The production build test on Islands checks a boost, Game Over, a fresh attempt, a full timed keyboard run, results, record persistence and View progressing to Mountains. View also rides all of Venice and wraps to Islands without saving a time.

Chrome decodes each of the nine local MP3s as an opening track. A stereo OfflineAudioContext renders one transition per opener and samples the music filters through launch, pause, resume, results and menu changes. The overlaps ranged from 3.53 to 12.24 seconds. No sampled quarter-second window in the left channel was silent and the highest measured absolute peak was 0.681. Separate timing tests exercise all track pairings and late downloads. See [music credits](../public/music/CREDITS.txt).

For a live check, fetch the canonical HTML without JavaScript and request the Open Graph image, touch icon, app manifest, maskable icon, license, sitemap, robots file and both policies. Confirm that the HTTPS responses have the right content types. The [deployment history](https://github.com/FurkanCLL/surf-or-fall/actions/workflows/pages.yml) records each published build. Check the deployed asset names against the local build and fetch the new course cover and music over HTTPS.

## Limits

Islands and Venice are the full real-time browser runs. The other courses use simulation, preview captures and selected touch sequences. Physical phone performance, Safari, Firefox, perceived mix quality on different speakers and sustained frame rates on other hardware remain unverified. Device installation, third-party preview caches and indexing depend on external clients. The policy and license text have not had independent legal review.
