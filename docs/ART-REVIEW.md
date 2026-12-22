# Course art review · 0.9.0

The `0.9.0` pass upgraded the shared renderer to a soft storybook pipeline (`lighting.ts`, `post.ts`, `atlas.ts`, bevel helpers in `kit.ts`), deepened 14 sparse/priority maps to Venice and Kyoto density, and held one persistent independent reviewer (`Gemini Neon (High)`) across three gates:

- **Milestone 1 (Storybook graphics engine + adaptive bloom):** `9.03 / 10.00` PASS (0 Critical). Fixed `M1-1`..`M1-6` (preserved custom `onBeforeCompile`, released FBOs when bypassed, clipped atlas sub-rects, instancing + NaN guards in `lighting.ts`, `arch` extrados shading order, 2 new architecture tests).
- **Milestone 2 (`Islands` Round 1):** `6.85 / 10.00` REVISE. Resolved all 6 concrete defects (`M2-1`..`M2-6`): removed floating `farPeak` canopy discs and boulders, added oriented `rotBox` for rotated villa/balcony/parapet geometry, replaced uniform cliff spikes and gumdrop finish peaks with stepped terracotta strata and multi-ridge peaks, moved both hero waterfalls and Sea Arch #2 to the open downhill sides of banked turns, fixed 4 buried finish villas / pier sailboat / lighthouse cottage / lookout bastion overlaps, and added 2-story cottage UV tiles for `h < 7.5`.
- **Milestone 3 (All 14 overhauled maps + full 23-map gallery release gate):** `9.35 / 10.00` PASS (0 Critical, 0 Major). Confirmed all 6 `Islands` Round 2 fixes, verified zero empty-ocean voids and clean portrait/phone framing on all 23 maps, and confirmed zero regressions on the 9 unchanged maps (`Venice`, `Kyoto`, `Paper World`, `Golden Fields`, `Mushrooms`, `Downtown`, `Tokyo`, `Metro`, `Harbor`).

| Map | 0.9.0 depth overhaul and painted atlas |
| --- | --- |
| Islands (`sunset-bay`) | `109,990` tris / `14` batches. Flagship coastal archipelago with `CoastalAtlas` villas and 2-story cottages, lighthouse headland with curved parapet, open-side waterfalls and sea arches, stepped strata cliffs, lookout bastion, and 3-masted galleon finale. |
| Mountains (`snowline`) | `92,710` tris / `17` batches. Recessed multi-peak faceted snow ridges replacing dome blobs, chalets, stone bridges, pine bands, hot air balloons, and all 3 animated waterfalls preserved with grand finish framing. |
| Canyon (`red-mesa`) | `121,942` tris / `11` batches. `MedinaAtlas` adobe cliff pueblos, stepped sandstone amphitheater walls, natural rock arches, braced timber mining tower, suspension bridges, river boulders, and double-flanked finish arch. |
| Cherry Blossoms (`bloom`) | `123,143` tris / `23` batches. Rose-mist multi-peak horizon, `ShrineAtlas` pavilions, mossy boulder island skirts, carp streamers, curved red bridges, floating lanterns, and torii + pagoda finish. |
| Arctic (`polar-night`) | `52,015` tris / `27` batches. Aurora curtains, icebreaker, radar dish, crystal spires, `PolarAtlas` cabins, ice floes filling the fjord, and glowing geodesic finish base. |
| Ski Resort (`avalanche`) | `111,924` tris / `23` batches. Faceted twilight amphitheater peaks, beveled multi-story hotels, `PolarAtlas` lit ski cabins, gondolas, ski jump, balloon, and fireworks clock village finish. |
| Desert (`dry-river`) | `72,824` tris / `15` batches. `MedinaAtlas` palace with twin windcatchers and teal dome, medina quarters, palm oases, colonnade ruins, bazaar tents, stepped mesas, and twin-pyramid finish. |
| Temples (`torii-pass`) | `161,593` tris / `25` batches. Golden-mist multi-peak hills, `ShrineAtlas` pavilions, mossy cliff skirts, lanterns, pagodas, torii gateways, and clear temple complex finish. |
| Glacier (`ice-shelf`) | `51,844` tris / `23` batches. Angular glacier ridges and rocky nunataks replacing smooth snow domes, cyan spires, icicle arch, polar geodesic dome, and crystal-crown finish. |
| Sky Castle (`cloudspire`) | `272,567` tris / `43` batches. `HighlandAtlas` storybook sky cottages, pastel canopies, airships, windmill, armillary, all 4 animated sky whales (`stationRange: [1580, 2320]`), and twin-tower citadel finish. |
| Wind Farm (`typhoon`) | `77,580` tris / `28` batches. Asymmetric stepped basalt headlands replacing smooth moorland domes, `HighlandAtlas` whitewashed cottages, dry-stone walls, ruined fort, 5 spinning turbines preserved, lighthouse, sailboats, and basalt sea-arch finish. |
| Alps (`black-diamond`) | `120,138` tris / `26` batches. Faceted glacier cirque massifs, beveled Bernina viaduct and train, timber avalanche shelters, `HighlandAtlas` refuge huts, gondola, and three-tower summit abbey finish. |
| Badlands (`viper-canyon`) | `50,090` tris / `12` batches. Basalt caldera terraces, magma fissures, obsidian arches, fossil ribs, organ pipes, controlled lava bloom, and jagged caldera horns framing the solar eclipse finish. |
| Observatory (`eventide`) | `64,898` tris / `29` batches. Aurora and ringed gas giant, telescope island, armillaries, geodesic dome, orbiting satellites, crystal spires, and rocket gantry finish. |

Minor non-blocking polish notes from Milestone 3 (`M3-1`..`M3-3`): tropical cliff lip flecks beside `Islands` Waterfall #1 (`0-300-1280.png`), slightly simpler middle-route cliffs in `Cherry Blossoms` (`804-871 m`), and pale arch contrast against high-key mist before `Glacier` finish (`1768-1795 m`).

## Archived review · 0.8.1

Both new themes received a full visual and layout overhaul after playtesting and an Independent Review Council Round 1 audit (`7.03 / 10.00`, REVISE), followed by targeted fixes across every reported geometry, grounding, framing and atmosphere issue.

| Map | 0.8.1 overhaul and Council Round 1 -> Round 2 follow-up |
| --- | --- |
| Golden Fields | Rebuilt terrain as a continuous heightfield valley (`MeadowValley`) flanking a full-quality reflective turquoise river (`oceanShader` + `Reflector`) with smooth level site pads for every village, mill and landmark. Fixed all 17 inverted river piers so decks, pilings and lanterns project cleanly out over the river; subdivided dry-stone walls with `Pastoral` stone masonry skipping every hamlet pad; replaced detached waterwheels with grounded riverside timber mill sheds (stone foundations, flumes, horizontal axles and spoked wheels); rescaled swaying wheat stalks to natural height (`1.35-2.6 m`) and clothed upper ridges and finish hills with wheat bands, hedgerows, hayricks, layered orchard trees and giant oaks; diversified `hamletCluster` into three distinct layouts (courtyard farmstead + hay cart, vineyard manor + hayricks, timber/thatched hamlet); clad the Roman aqueduct, covered bridge piers (with recessed arched lantern niches), harvest arch and twin Abbey bell towers in textured ashlar stone; aligned windmill/silo/chapel windows to local faces and framed the Abbey rose window inside a projecting stone pediment. Reduced ambient seed particles from 620 to 165. |
| Paper World | Rebuilt the 3,080 m track into a faster, more varied five-act rollercoaster (`74 m` launch drop, `18 m` channels, `82 m` sky-ridge, steeper banks, 16 gaps with 5 doubles, 23 boosts) with a versioned `wide2.paper-world` ghost/PB key. Added a spatial occupancy guard (`occupied` / `placeMountainClear`) so zero origami mountains clip opening villas, pop-up books, pagodas or harbor cottages; rebuilt the Act 2 coiling Origami Dragon with a tangent-perpendicular orthonormal frame so every bend keeps crisp 3D diamond volume and framed its sculpted head and antlers cleanly ahead of the rider at `820 m`; upgraded the floating sky-ring gates to 3D mitered beveled frames clear of checkpoint arches; wired floating `waterLantern` accents into the Lotus Basin and pleated `paperIslandPlinth` bases under hero and finish pinwheels; de-stamped cut-paper clouds and asymmetric origami horizon peaks and mixed mesas/fan-ridges into Rows 3-4; disabled unused planar `Reflector` passes on the matte folded-paper sea; matched the Cathedral Bridge parapet to indigo/gold; and reframed the Grand Pop-Up Origami Palace with a recessed pointed sanctuary arch, setback golden sunburst, wide-set finish pinwheels and a lower, uncropped Golden Sun-Crane framed cleanly inside the finish sightline. Reduced ambient paper scraps from 620 to 165. |

## Archived review · 0.8.0

Two new themes join the playlist: **Golden Fields** (Medium, 2,860 m) and **Paper World** (Hard, 3,080 m). Both were captured across 15 ordered route frames, full-size hero/high/low views, consecutive animation frames and 390 x 844 portraits, then audited by an independent reviewer before polish.

| Map | Landmark sequence and review follow-up |
| --- | --- |
| Golden Fields | Spinning stone windmill, Tuscan farmhouses, five-arch Roman stone aqueduct, Giant Tree Grove, sunken harvest valley channel with covered timber bridge, cobblestone Harvest Village, Windmill Ridge and the twin-tower Harvest Abbey + Great Golden World-Tree finale. Polish grounded all hilltop terraces with full retaining-wall skirts, replaced blocky wheat clusters with slender GPU-swaying wheat stalks blanketing the valley floor around a winding millbrook, separated the World-Tree from the abbey spires with real Romanesque belfry arches and bells, articulated bridge piers, refined aqueduct ivy tendrils and hanging lanterns, moved checkpoint 1 clear of the aqueduct and centered the windmill in portrait. |
| Paper World | Folded cream, kraft and indigo seigaiha origami mountains, terraced pleated hills, Paper Harbor with folded paper boats, covered Washi Pavilion Bridge in curved channel 1, banking paper airplanes, Pinwheel Terrace and Origami Lotus Garden, Pop-Up Book Citadel with Die-Cut Cathedral Bridge in channel 2 and the Grand Pop-Up Origami Palace + hovering Golden Sun-Crane finale. Polish relocated finish pinwheels clear of flanking mountains onto freestanding plinths, shifted the opening pinwheel out of the track sightline, removed the bunting pole from the 1,670 m jump landing, enlarged the lotus garden clusters, replaced bare bridge piers with framed washi pavilion arches and glowing vellum windows, softened paper deck glare in sunlit channels, upgraded clouds to crisp cut-paper puffs, added zigzag folded snow-cap collars and raised the finish Sun-Crane clear of the spire. |

## Archived review · 0.7.0

The 0.6 review concentrated on a handful of views. It missed how often landmarks repeated over a whole ride, the empty backdrops at several finish gates and the static waterfall strips. This pass reviews the course as a sequence.

Run `npm run routes` to capture a numbered sheet per course and a comparison of the view eight metres before each finish. Use `npm run gallery -- phone` for the crest and controls on a narrow phone. All captures use the game renderer in Chrome.

| Map | Landmark sequence and review changes |
| --- | --- |
| Islands | The lighthouse and stilt village lead to a stepped hilltop ruin and a tall ship anchored inside the reef. |
| Mountains | Water follows a curved sheet at the hanging lake. A mill replaces an obstructed waterfall. The twin falls frame the last gate. |
| Canyon | The sandstone arch, mining lookout and rope crossing replace repeated paired spires. A larger rock span closes the river. |
| Downtown | The midway gives way to a concert pier, bridge and skyline of illuminated shells. |
| Cherry Blossoms | Timber bridges meet planted landings. An old flowering tree spreads above the lake beyond the line. |
| Arctic | One radio dish, an icebreaker, tracked rescue vehicle, expedition camp and beacon lead to the research domes. |
| Harbor | Cargo and boiler quays, dry dock and ferry canopy separate the two banks. The bridge now ties into both breakwaters. |
| Ski Resort | Short sections of flags, the inrun, lodge lights and lift cabins lead into the clock village. |
| Desert | Market, excavated columns, palms and stepped pyramids. Move dunes back from the low houses near the turns. |
| Tokyo | Picture signs and lantern markets share the waterfront with an illuminated folding fan. Sign names now rotate. |
| Temples | Tree terraces alternate with stairs, pagodas and a broad worship hall across the last waterway. |
| Glacier | Ice vaults bracket a survey outpost and broken shelves. The last bend opens onto a fan of ice. |
| Sky Castle | Suspended harps and orchard islands separate the mill district, whale crossing and airship port. More spires frame the palace. |
| Wind Farm | Five rotating turbines in place of ten. Heather, chalk, caves, gliders and a fort lead to a weathered sea arch. |
| Alps | One express crossing, mountain hamlets, a cableway, a hillside shelter and the lakeside abbey. |
| Badlands | A shorter fossil section, separated basalt spires and an eclipse over the basin. Moved spikes off the inside bend. |
| Metro | Side tracks follow the bend between stations. The new tower setback keeps the terminal clock clear. |
| Kyoto | Lantern procession, tea gardens, roof terraces, split curtains and a bamboo district. A tiered keep overlooks the gate. |
| Observatory | A separate telescope island and orbital lab lead to the rocket gantry. The second satellite was removed. |
| Mushrooms | Fewer repeated portals. Glowing petals open onto the moon dial between two large caps. |
| Venice | A carnival mask, two open timber crossings and fewer repeated domes and campaniles distinguish the districts. |

## Independent review and limits

One reviewer examined 21 route sheets twice. The second check called out the Metro clock, a Badlands landing and the projected silhouettes at Observatory. The reviewer rechecked those approaches in frames four metres apart after adjustments. The final sheets showed clear landings and the station clock. The waterfall close-ups showed downward motion across six frames per sheet. They cannot establish smooth playback on all devices.

The tests cover geometry in the ride corridor, sampled rotor motion and the presence of scenery beyond each gate. They cannot detect every visual overlap between background objects. Some architectural and terrain elements repeat intentionally. The long-distance skyline and the visibility of low props while riding high on a bank remain areas to watch on physical phones.

## Archived review · 0.6.0

This pass covers the 18 original routes. The updated Venice is the reference for layered surroundings, recognizable local architecture and detail at riding speed. The simulation, medals and record keys remain unchanged. The separate rename of Forest to Mushrooms keeps the same course and artwork.

## What to look for

The independent review used the menu camera, a high jump, a low section and a portrait crop of each course. These are comparison views, not a continuous recording of every turn. Use `npm run gallery` to recreate them, and `npm run gallery -- phone` for the menu with its title and controls at 390 × 844.

| Course | Distinguishing details | Review focus |
| --- | --- | --- |
| Islands | Stilt villas, narrow piers, palms and a lighthouse | Keep the sails and takeoff edge clear of the glare. |
| Harbor | Cargo ships, gantries, tanks, warehouses and harbour control | Check the approach past the cranes from above. |
| Wind Farm | Grass cliffs, heather, coastal cottages and ten rotating turbines | Check the near hub in portrait and the swept area of each blade. |
| Mountains | Waterfalls, snowy firs, turquoise water and balloons | Check the distant slopes behind the balloons. |
| Ski Resort | Lit lodges, lift cabins and slalom flags at dusk | Keep cables legible against the far mountains. |
| Alps | Red express trains on masonry viaducts, green uplands | Verify the arch clearance and where the rail meets the slope. |
| Canyon | A river cuts through exposed sandstone, arches and hoodoos | Keep the boost arrows visible around bends. |
| Desert | Dunes, an oasis, blue domes and a market district | Keep the approach clear of the dunes and frame the palace on phones. |
| Badlands | Cooling lava, basalt columns, vents and rising embers | Keep the amber rail distinct from the lava. |
| Downtown | Boardwalks, roller coasters, a wheel and a striped sunset | Check the pink edge against bright waterfront reflections. |
| Tokyo | Picture signs made of neon tubing, food stalls and a crescent moon | Inspect the narrow landing by the red tower. |
| Metro | Orange and cyan station vaults, commuter trains and signal towers | Check overhead trusses and side columns. |
| Cherry Blossoms | Carp streamers, parasols, floating leaves and pink canopies | Check the sightline across the torii and the high transfer. |
| Temples | Stone stairs, lanterns, vermilion gates and autumn maples | Check the terrace wall on the lowest bend. |
| Kyoto | Timber shopfronts, festival strings and layered roofs | Check for repeated roof and window patterns from above. |
| Arctic | Icebreakers, field camps, low ice shelves and radio dishes | Keep ship and station readable against the ice. |
| Glacier | A daylight ice gorge with four vaulted crossings | Inspect the icicles and edges of the blue columns. |
| Observatory | A ringed planet, astronomy terraces and brass armillary spheres | Keep the planet visible beneath the phone title. |

## Findings and follow-up

- An early clearance test found scenery in the Desert riding corridor at 78 m. The revised dunes leave a wider buffer. The viaducts in Alps gained additional spans and mountain abutments after visual inspection.
- The independent review flagged vertical streaks on the three mountain horizons. The sky now uses altitude-dependent gullies and snow shading.
- Phone previews needed better framing around the turbines, the ringed planet and the palace. Several routes now have a dedicated portrait composition. Check both orientations after camera changes.
- Kyoto's upper stories repeated too visibly. The later pass varies the setbacks, building heights, window spacing, dark rooms, roof pitch and chimneys.

The same reviewer checked the refreshed captures of all 18 courses in five views, including the phone menu. The four findings on distant ridges, turbine framing, planet framing and repeated rooflines were resolved. No new major issues were reported in these views.

The clearance tests cover the ride envelope and sampled rotor angles. They do not measure every potential scenery-to-scenery overlap or guarantee visual stability on every graphics driver. Test sustained frame pacing and changes of direction on physical phones before claiming device coverage.
