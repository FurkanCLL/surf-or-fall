# Surf or Fall · prototype checks

The repeatable checks use Node.js 24 and Chrome on Windows. The GitHub Actions workflow runs the Node tests and builds the site on Linux.

## Simulation

`npm test` exercises all 20 maps. The full set has 40,580 metres of centre line, 203 gaps, 362 boost pads and 99 intermediate gates.

- No jump input in Play leads to a fall. The player gets a fresh approach and the clock keeps running. A retry cannot collect the same boost twice.
- Jumping on the first green cue completed all 180 combinations of map, held steering and dive or lift input. Separate checks cover a late takeoff, a second jump, two quick taps, repeated misses and a clean takeoff.
- The pilot uses ordinary control inputs. It picked up all 362 pads with no falls on the tested layouts. View cannot write a personal best. Earlier automatic results remain separate.
- Collision tests clip scenery triangles against the corridor over each bank and check several phases of the sky whales’ movement. Repeat runs reconstruct the same scenery.

| Course | Play with jumps only | View | Boosts in View |
| --- | ---: | ---: | ---: |
| Sunset Bay | 35.699 s | 27.528 s | 8/8 |
| Skyline | 37.762 s | 26.915 s | 10/10 |
| Night Shift | 48.700 s | 33.523 s | 16/16 |
| Overdrive | 60.008 s | 43.074 s | 23/23 |
| Cloudspire | 120.983 s | 85.178 s | 38/38 |
| Moonveil | 121.533 s | 89.549 s | 40/40 |

The Play reference jumps at 0.38 seconds to each edge. These are simulation times, not predictions of player skill.

## Browser and audio

Run `npm run build` then `npm run test:browser` with Chrome installed. The suite checks the portable file with networking disabled, loads all map covers, exercises the touch layout, drives a timed Sunset Bay run, and verifies the automatic transition to Snowline. It checks that a faster spectator run leaves the player’s saved time alone.

The Web Audio checks use a stereo OfflineAudioContext. They exercise the title music, all eight regional scores, jump effects, boost, fall, wind, pause, mute and stop. A Node test simulates unavailable audio buffers.

The [deployment history](https://github.com/FurkanCLL/surf-or-fall/actions/workflows/pages.yml) records each published build. For a live smoke test, check the page title and logo, the map library, a jump and a View run under the project URL.

## Limits

Sunset Bay is the full real-time browser test. The complete playlist is exercised in simulation. Chrome touch emulation is useful for layout and input checks. Physical phones, Safari, Firefox, speaker latency and sustained frame rates on other hardware remain unverified.
