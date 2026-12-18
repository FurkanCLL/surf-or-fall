# WebSurf

A first-person surf game for the browser. Start a run with **Space** and let the bank carry you across the gaps. Carve into the turns, dive down a slope and catch the coloured boost pads to earn faster times.

## Play

Open **WebSurf.html** from the project folder in a WebGL 2 browser. This generated edition includes the game, map previews, fonts and sounds in one file. It can run with the network disconnected.

For a fresh checkout, use Node.js 24 and run the following in the project directory.

```sh
npm ci
npm run build
npm run preview -- --host 127.0.0.1
```

Open the address printed by Vite. For development, run `npm run dev`. For static hosting, copy the contents of `dist/` to your host. Relative asset URLs also work under a subdirectory.

## Controls

| Action | Keyboard | Pointer |
| --- | --- | --- |
| Choose a course | Left / Right in the menu | Arrows or Maps |
| Start | Space | Surf |
| Carve across the slope | A / D or Left / Right | Drag left or right |
| Dive or lift | W / S or Up / Down | Drag up or down |
| Jump | Space | Touch the jump arrow |
| Pause or resume | Esc or P to pause, Esc to resume | Pause and Resume |
| Restart | R during a run | Pause, then Restart |

On a touchscreen, use the lower-left pad. With a mouse, hold the primary button and drag on the scene. The starting jump, forward motion, turns and gap transfers are automatic. A late jump just before the striped lip carries extra speed. Aim for the centre of each set of three arrows and stay in contact with the ramp to get the boost.

Bronze is awarded for finishing. Silver and gold have map-specific time targets. The results show the next target. Turn on **Show personal best line** in Settings to follow your best route on the next attempt.

Records, checkpoint times and settings stay in this browser. The hosted and file editions have separate storage. Browsers may restrict storage for local files or private windows. Runs still work in memory. Keep the same URL or file path when comparing times.

## Courses

All 18 courses are open from the start. Higher grades increase speed, tighten turns, change the banking more often and lengthen the ride. The same assistance is available at every grade.

| Setting | Easy | Medium | Hard |
| --- | --- | --- | --- |
| Island coast | Sunset Bay | Breakwater | Typhoon |
| Mountain pass | Snowline | Avalanche | Black Diamond |
| Sandstone canyons | Red Mesa | Dry River | Viper Canyon |
| Neon waterfront | Skyline | Night Shift | Overdrive |
| Cherry blossom islands | Bloom | Torii Pass | Ronin |
| Polar observatory | Polar Night | Ice Shelf | Eventide |

## Development

- `npm test` runs the simulation, geometry, scenery, storage and audio fallback tests.
- `npm run build` checks TypeScript, creates the static site and writes the portable HTML edition.
- `npm run test:browser` runs the offline menu, touch, real-time production ride and offline audio tests in installed Chrome. Build first. Screenshots go to `test-results/`.
- `npm run thumbnails` renders the 18 map previews in Chrome. Run this after changing a route, its scenery, or the preview camera, then rebuild.
- `node tests/browser/capture.mjs 1280 800 0 0-154 3-81` renders the first preview, Sunset Bay at 154 m and Skyline at 81 m. Indices start at zero.

See [ROADMAP.md](ROADMAP.md) for scope, [DECISION.md](DECISION.md) for architecture, [docs/COURSES.md](docs/COURSES.md) for map authoring and [docs/VERIFICATION.md](docs/VERIFICATION.md) for playtest coverage.

## Assets and credits

Original procedural landscapes, course geometry, shaders, UI drawings and Web Audio scores live in `src/`. The project uses Three.js, Montserrat and Space Grotesk. Build output includes the respective license texts in `dist/THIRD_PARTY.txt` and in the portable file.
