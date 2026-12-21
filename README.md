[![Surf or Fall above the Islands course](public/share.jpg)](https://surforfall.surf/)

# Surf or Fall

I wanted the feeling of surfing in Counter-Strike without spending hours learning how to stay on a ramp. Here the camera follows the bends. You choose your line, catch the boosts and time the jumps.

**[Play in your browser](https://surforfall.surf/)** · [Privacy](https://surforfall.surf/privacy-policy/) · [Terms](https://surforfall.surf/terms-of-use/)

## Your first run

Start on **Islands**. Press Space just before the striped edge. Aim for the painted arrows to build speed. Later you'll see two gold stripes. Jump again near the top of your arc to clear the longer gap.

| Action | Keyboard | Phone |
| --- | --- | --- |
| Steer | A / D or ← / → | Drag sideways |
| Dive or climb | W / S or ↑ / ↓ | Drag up or down |
| Jump | Space | Tap |
| Double jump | Space again in the air | Tap again in the air |
| Pause | Esc or P | Pause button |
| Restart | R | Pause → Restart |

**Play** saves your best times and a line you can race against. A fall starts a fresh attempt. Your records stay in this browser.

**View** lets the game take over. It rides all 23 maps without touching your scores. Pick **Random** in Maps to shuffle the route order in either mode.

## A few places to start

| [Mountains](public/maps/snowline.jpg) | [Golden Fields](public/maps/golden-fields.jpg) | [Paper World](public/maps/paper-world.jpg) |
| --- | --- | --- |
| ![Balloons above a mountain lake](public/maps/snowline.jpg) | ![Swaying golden wheat and windmills](public/maps/golden-fields.jpg) | ![Folded origami peaks and paper cranes](public/maps/paper-world.jpg) |
| **Easy** · Follow the waterfalls through the valley. | **Medium** · Carve past swaying wheat fields, giant trees, windmills and a stone aqueduct. | **Hard** · Soar between folded origami mountains, flapping paper cranes and five double jumps. |

If you like exploring, look for the lantern dragon over Kyoto’s night market. The view on the way in is different from the one you get looking down from the next jump.

## Run it locally

Use Node.js 24 and a browser with WebGL 2.

```sh
npm ci
npm run dev
```

Open the URL printed in the terminal. To take the game offline, run `npm run build` and open `Surf-or-Fall.html`. The same command builds the website in `dist/`.

New to the codebase? Start with the [developer handoff](HANDOFF.md) for a tour of the game, its design and the checks we use before publishing. The [course guide](docs/COURSES.md) and [design decisions](DECISION.md) go deeper.

Run `npm test` for the simulation and site checks. After building, `npm run test:browser` runs the [Chrome playtests](docs/VERIFICATION.md).

## Music and reuse

The soundtrack features nine recordings by [Nihilore](https://www.nihilore.com/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The game edits and blends them into a continuous mix. See the [track list and credits](public/music/CREDITS.txt).

You’re welcome to study the source, make private changes and share gameplay. Please ask before publishing a copy of the game or reusing its assets. See the [community license](LICENSE) for details.
