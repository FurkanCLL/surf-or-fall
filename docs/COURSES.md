# Building a course

## Shape

Plan for at least 90 seconds on a typical first clear. Vary the rhythm of gaps and give each stretch a distinctive landmark. Use Sky Kingdom and Firefly Forest as length references.

Add a layout to `src/game/courses.ts`. A course ID identifies its local record and JPEG preview. Use an unused ID and seed. If a route changes in a way that invalidates records, give it a new ID or migrate the saved data.

Each row in `keys` contains these values in order.

| Value | Meaning |
| --- | --- |
| Station | Integer metres from the start along the horizontal centre line |
| Heading | Degrees right of the initial forward direction |
| Height | Centre height in world metres above sea level |
| Bank | Rise in centimetres per horizontal metre to the right |
| Half-width | Horizontal metres from the centre to either edge |

Start at station zero, facing forward. The final station determines length. The builder smooths each channel independently and integrates heading at one-metre intervals. A positive bank puts the high edge on the right. To switch sides, roll the bank through zero. Spread sharp turns over enough metres to prevent the inside edge doubling back.

Use `gaps` for missing station ranges. Add a third value of `true` for a 70–76 m double jump on a Medium or Hard route. Leave enough distance for the rider to land before the next pad. A `pads` entry holds station, signed width fraction and optional length in metres. The default is 8 m. Use 14, 18 or 22 m for a longer boost. Internal timing gates use `splits`.

## Scenery

Pick a family in `src/world/scenery.ts`. Place landmarks with `Landscape.shore` using a side, distance down the world Z axis and footprint radius. World Z distance differs from course station on a turn. Use seeded random values for variation and flush groups in sections so the camera can cull distant scenery. Use `b.glow` sparingly for windows, lanterns and other self-lit details.

The standard scenery budget is 170,000 triangles and 32 batches. Detailed city buildings use up to 245,000 triangles and 44 batches. Courses of 3,500 m or more can use 320,000 and 55. The scenery test clips triangles against overlapping boxes around the sloped ramp to catch stray branches, bridges or cables. Check the actual view before merging. Small trees can still obscure an important landmark in the camera shot.

## Tuning and review

1. Set silver and gold times in `src/game/medals.ts`. Compare the jump-only run with the pilot in `tests/ride.test.ts`. Check takeoff timing while holding each direction and verify that the pilot can clear every gap without retries.
2. Run `npm test`. Geometry tests cover continuous centre-line movement, clearance over sea level, forward travel, gap spacing, finish timing, collision assistance and repeatability.
3. Inspect the preview and transfers with `node tests/browser/capture.mjs 1280 800 0 0-154`. Replace zero with the course index and 154 with a station near a transfer.
4. Regenerate covers with `npm run thumbnails`. Run `npm run build` and `npm run test:browser`. If the total changes, update the inventory assertions, tests and public description.
5. Check on a narrow portrait screen, then in landscape. Play through the turns with normal steering. Check the record line on a repeat run.
