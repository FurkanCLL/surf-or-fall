# Building a course

## Shape

Use Venice as a length reference for new routes. Aim for roughly 2.6–3.3 km, between the original short runs and the two long courses. Give each stretch its own landmark and vary how the player moves through it. Choose a simple name that describes the place.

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

Optional `channels` rows contain a start station, end station and rim height in metres. The builder blends a parabolic cross section into the existing bank. Use `elevation` and `incline` at the rider's lateral position for placement and slope. Keep bridge stations in the layout so the spans and their shadows stay aligned.

## Scenery

Review a course as a place. Capture the arrival, tightest turn, lowest stretch and highest jump. Check the sides of the frame for bare water behind city blocks, unfinished side walls and repeated silhouettes. Use rail colour and material details that belong to the setting. Preserve the visibility of the boost arrows and gold double-jump markings.

Venice uses a shared facade atlas in `src/world/landmarks/palazzi.ts`. Reserve geometry for silhouettes and objects that need to cast a shadow. Make sure window rows and physical balconies line up. Include a high view around 1,612 m and a low view under the bridge near 212 m.

Pick a family in `src/world/scenery.ts`. Place landmarks with `Landscape.shore` using a side, distance down the world Z axis and footprint radius. World Z distance differs from course station on a turn. Use seeded random values for variation and flush groups in sections so the camera can cull distant scenery. Use `b.glow` sparingly for windows, lanterns and other self-lit details.

The standard scenery budget is 170,000 triangles and 32 batches. Detailed city buildings use up to 245,000 triangles and 44 batches. Venice and courses of 3,500 m or more can use 320,000 and 55. The scenery test clips triangles against overlapping boxes around the sloped ramp to catch stray branches, bridges or cables. Check the actual view before merging. Small trees can still obscure an important landmark in the camera shot.

## Comparing routes

Use the revised Venice as the minimum level of detail for new work. Landmarks need to be readable from a distance, and nearby walls need visible materials, depth and signs of everyday use. Look at the highest jump and the view from the bottom of the ramp before considering the landscape finished.

Run `npm run routes` to compare each course from entry to the final approach. The numbered sheets in `test-results/routes/` follow the course indices. Review `finish.jpg` separately. The frame at eight metres from the line should show a destination above the ramp. Inspect the sides of each transfer for occlusion as well as physical contact. Pass a list of indices to rerun selected routes, for example `npm run routes -- 5 13 17`.

Run `npm run gallery` to capture four labelled comparisons of all 21 routes in `test-results/`. Each row of the landscape sheets groups courses by setting. For a single view, use `npm run gallery -- portrait` or replace `portrait` with `preview`, `high` or `turn`. The latter two find the highest gap midpoint and the lowest intact section in the interior of a route. Use `capture.mjs` to inspect potential problems at full size.

Have one independent reviewer check every changed course against the captures. Record the view and station behind each finding, verify it in the game and repeat affected checks. Include every new region in future reviews even if its course is outside this comparison set.

## Tuning and review

1. Set silver and gold times in `src/game/medals.ts`. Compare the jump-only run with the pilot in `tests/ride.test.ts`. Check takeoff timing while holding each direction and verify that the pilot can clear every gap without retries.
2. Run `npm test`. Geometry tests cover continuous centre-line movement, clearance over sea level, forward travel, gap spacing, finish timing, collision assistance and repeatability.
3. Inspect the preview and transfers with `node tests/browser/capture.mjs 1280 800 0 0-154`. Replace zero with the course index and 154 with a station near a transfer.
4. Regenerate covers with `npm run thumbnails`. Regenerate the share card and icons with `npm run artwork` after a change to Islands or the brand. Run `npm run build` and `npm run test:browser`. If the total changes, update the inventory assertions, README, metadata, manifest, structured data and public description.
5. Check on a narrow portrait screen, then in landscape. Play through the turns with normal steering. Check the record line on a repeat run.
