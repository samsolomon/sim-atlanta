# Atlantic Station deck · #1370 · 2026-12-28

The Atlantic deck builder owns integration on `samsolomon/atlantic-deck`. The first price used prototype `b9be090d9` on `61dccba22`. The working branch now builds from `172d14837`, including the independent 171 correction and the cinema in #1388. Visitors get the off build. Set `CITY_ATLANTIC_DECK=1` for both `pnpm data:bake` and the dev server or build. Rebuild matching bakes when switching. CI's `CHECK_STRIP_OFF=1` checks the deck too.

## Review and performance

North/east `bcd6ce15c` includes the cinema merge resolution. Combined scene `7cafeb196` includes the south side and the camera check. Performance runner fixes are at `7b03cded9`. The existing sign mount, clock, light ranges and placeholders now come from main. Only the bottom of the cinema front changes on the deck. The bridge pier, cap and brace work is separate.

Run `CITY_ATLANTIC_DECK=1 pnpm test:perf` to include the 150 m northeast row. The runner copies the public directory to a temporary directory, dereferencing links. Only that copy receives the flagged bakes and Vite reads the same copy. A failed or interrupted run leaves the visitor placeholders untouched. For an existing archive use the same flag with `--no-build` and a matching prebuilt archive. The runner asks for all main-pass draw owners on this row after sampling, including successful samples, and requires the parking frame to have drawn triangles. A plain visitor run skips this row and an explicit request with the switch off fails.

The 7b03cded9 verification passed on the first attempt. The parking frame ranked 46th, beyond the old short list. The Low frame used 154.1 MiB of geometry and 298 MiB of heap both at peak and after collection. Neither sweep compiled any programs after ready (82 Low, 97 High). The board, east and south placeholder files had identical SHA-256 digests before and after the run. The busiest other processes at startup were textunderstandingd (60%) and mediaanalysisd (56%).
The near row on `7b03cded9` ran from 23:26:56 to 23:29:31 Eastern and overlapped April loads 14 and 15 on the phone (930 and 938 ms, similar to the other loads). The counts and heap measurements stand. No timing results came from this row.

### Northeast camera

[Before](../log/atlantic-deck/ne-before.webp) · [After](../log/atlantic-deck/ne-after.webp) · 384 × 692, 28 December 2026 at 14:00 Eastern, `-341,-4465,-154,82,150`. The camera is at z −4592 looking south. The terrain north of it ends at −4900 and the winter tree batch at −4895. Their broad bounding spheres still touched the frustum. The tighter test skips the colour and ink draws for disjoint boxes while leaving shadow maps, picking and the ink registration intact. It follows the terrain mesh through a geometry swap and uses the instance bounds that the seasonal tree builder invalidates.

| Settled frame | Triangles | Calls | Programs |
| --- | ---: | ---: | ---: |
| Main `172d14837`, deck off | 1,793,440 | 83 | 82 |
| Integrated, before checking the row behind the camera | 1,798,598 | 89 | 82 |
| With the bounds check | 1,436,090 | 81 | 82 |

In the same session the only RGB differences were inside the performance overlay, x 42–125 and y 11–59. Terrain saved 166,916 triangles and seven instance draws saved 195,592 more. The ceiling is now 1,440,000. [#1390](https://github.com/samsolomon/sim-atlanta/issues/1390) covers the visitor case. The main frame had no shadow update. A forced refresh added 1,314,722 triangles in 93 calls. Two fully behind-camera house batches contributed 38,702 and 36,534 to the shadow map. An offscreen caster can shade a visible receiver, so those draws remain.

The [standalone #1390 turn and shadow proof](https://github.com/samsolomon/sim-atlanta/blob/samsolomon/brookwood-row-cull/docs/handoffs/brookwood-row-cull.md) covers the same Low bounding-box test without the deck. All 46 settled shadow comparisons matched. The ground returned between −97° and −93° and the pullback kept the near and far terrain visible. When #1390 lands, use its Brookwood Station hook once, remove the deck copy and keep the two shell checks on Midtown Upper and Brookwood South. Keep separate measurements for the visitor and feature builds at this camera.

### First integrated timing before the northeast cut

Timed `2ae456581`, 20:03:36–20:14:58 Eastern, with the three approved models. Both program sweeps held at their ready counts of 82 and 97 with zero late compiles. Only the northeast triangle count missed its limit. Memory columns are MiB. A dash means the run did not sample that peak.

| Camera | Triangles | Calls | Programs | Geometry | Geometry peak | Heap after GC | Heap peak |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| low-christmas-midtown | 1,492,519 | 75 | 82 | 163.3 | — | 298 | — |
| low-atlantic-ne | 1,798,598 | 89 | 82 | 154.1 | 154.1 | 298 | 298 |
| low-board | 1,546,049 | 358 | 81 | 118.7 | — | 288 | — |
| high-visit | 6,271,056 | 511 | 98 | 248.3 | — | 409 | — |
| high-board-april | 6,250,866 | 445 | 94 | 215.3 | — | 355 | — |
| high-night-board | 5,817,155 | 495 | 95 | 215.4 | — | 356 | — |
| low-north | 1,505,230 | 104 | 82 | 153.4 | — | 323 | — |
| low-zoomout | 1,567,133 | 104 | 82 | 122 | — | 290 | — |
| low-east-walk | 1,291,487 | 67 | 82 | 186.9 | 187.2 | 338 | 344 |
| high-east-walk | 3,150,467 | 85 | 97 | 283 | 285.3 | 429 | 435 |

The full audit on this build cleared 3,073,904 slab samples per tier. The 150 m audit cleared 3,210,999 slab, frame and platform samples per tier. Existing ground audit hits elsewhere remain. The rebased build `7cafeb196` repeated both results and passed all ten replay checks. The gallery below shows the rebased scene.

## Complete footprint and Lab integration

Integration owner remains the Atlantic deck builder. The integrated scene includes the full north and east garage, the store platform, the apartment, the cinema and both sides of 17th Street. [South survey and original price](atlantic-deck-south.md) records the bridge, lower streets and Yards. The 171 and Yards replacements are separate Lab work. Their current City forms are the existing 171 landmark and temporary office shells. No new company lettering.

The 17th bridge end row runs from (−169.30, −4166.37) to (−169.38, −4126.86). Its 276.30–276.33 m surveyed finish meets a 276.25 m structural slab. The west earth approach is disabled. The east approach remains. A second pass through the [Georgia point cloud](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B2_2018/ept.json) found the Market carriageway in class 6 between the upper and lower streets. Four-metre half-width samples at z −4125 / −4105 / −4095 / −4075 / −4055 gave 276.17 / 274.86 / 273.88 / 271.90 / 270.20 m. Both rows use 274.37 m at their boundary. West of Market the [arena exit](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7905383,-84.3951370&heading=270&pitch=2&fov=100) descends from the upper service court to the road. Its turn at (−389, −4070) is estimated from the mapped drive. The 2018 ground survey predates the current court. The [opposite side](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7905383,-84.3951370&heading=90&pitch=2&fov=100) has a solid brick cheek. The deck stops behind the houses on 16th.

### Which pieces moved

Base means the lowest wall of the occupied shell, excluding garage supports, and roof means the top of the main roof surface before trim. Numbers are metres NAVD88. A change to both can use an absolute survey target or a mapped height where the survey has no credible cluster. Small mapped projections without a reliable cluster retain their mapped rise. Identifiers are OSM way numbers. The footprint check covers 23 fitted sites in Brookwood South and five in Midtown Upper, with four shared across their seam.

| Site | Change | Roof check |
| --- | --- | --- |
| 201 · 269542287 | Base only | Keep 348.8 slab and 353.3 spine. EPT 348.4 / 353.3. |
| 271 · 269542282 | Base only | Keep 383.2 roof and 389.7 rim. EPT 383.0 / 389.4. |
| Twelve · 247997228 | Base only | Keep 363.3. EPT 363.2. |
| The Atlantic · 269542078 | Base and entrance only | Keep 431 occupied roof and 288.6 garage. EPT upper cluster 430.6 and podium median 288.8. |
| 171 · 269542125 | Both | West 365.4, shaft shoulder 374.4 and lightwell 382.4. See the return counts below. |
| Cinema and attached retail · 269542271 | Both | Main roof 293.9, arch return 302.4. The separate shaped front uses the sign builder’s absolute 301.6 crest and a 276.25 threshold. |
| Apartments · 1469757369 | Both | Lab `bdbe299de`, 309.25 / 303.05 parapets, terraces down to 293.75. |
| Store · 269542267 | Both | Lab `de2012e40`, 293.45 roof and 294.05 main parapet, 282.15 roof and 284.65 parapet on the east, 288.25 north parapet. EPT main 293.5, lower roofs 288 and 282.2. The exposed east elevation follows the Lab study. |
| 17th Street Lofts · 269542145 | Both | 302.2 |
| District Lofts · 269542149 | Both | 295.5 / 281.9 |
| East shops · 269542218 and 269542223 | Both | 300.9 main decks, 304.5 upper projections |
| Central connector · 269542231 | Both | 287.5 |
| Northwest retail · 247997223 | Both | 292.6 and 290.6 on the main blocks |
| West blocks · 1562430039 and 1562430040 | Both | 302.9 / 303.1, with 300.9 / 301 setbacks |
| Green edges · 269542167 and 269542293 | Both | 287.7 / 283.0, small samples |
| Green kiosks · 269542147 and 269542191 | Both, estimated | No roof cluster above pavement. Keep mapped rises up to 6.6. |
| Hotel · 884897813 and arena · 1078514010 | Both, estimated | No surveyed roof. Mapped rises 30 and 26. |
| Yards · 943416885 and 1078513137 | Both, temporary | No surveyed roof. Mapped ranges up to 26 and 41 until the Lab models arrive. |

[Apartment exterior at dusk](https://www.amli.com/apartments/atlanta/midtown-apartments/amli-atlantic-station) and [daytime aerial](https://atlanta.urbanize.city/sites/default/files/styles/1140w/public/2025-03/AMLI%20Atlantic%20Station%202.jpg) guide the stepped balconies, pale walls and scattered warm panes. High adds the violet roof strip. Full-night intensity is estimated. [January 2025 garage doors](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7941481,-84.3947055&heading=180&pitch=0&fov=100) and [the adjacent station](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7941449,-84.3943811&heading=180&pitch=0&fov=100) show pale roll-ups and plain concrete. The apartment supplies those doors. The north garage has pale spandrels, recessed bays, an explicit paved Market end and a curb. [The Fowler recess](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7927480,-84.3937983&heading=270&pitch=0&fov=100) has a 274.5 m round apron with estimated square posts and ramp pitches. The store stands on projecting open bays along the lower road. See [the two bridge views](atlantic-deck-south.md) for the change from the earlier brick-only study.

[The east strip from the Connector, March 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7914964,-84.392966&heading=312&pitch=11&fov=35) and [the store from Fowler, January 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7922335,-84.3936031&heading=270&pitch=22&fov=100) show the brick above a separate curved ramp. The ramp starts at 267.45 m near (−199, −4276), where the ground sample gave 267.48 m. It rises to a flat 271.85 m landing. This is lower than the round apron farther north. The service lane runs down from the retail deck to this landing. Within 2.5 m of each point, the lidar medians are as follows.

| x,z | Height | Class | Returns |
| --- | ---: | --- | ---: |
| −242, −4215 | 276.11 | Ground | 33 |
| −224, −4218 | 274.34 | Ground | 46 |
| −215, −4219 | 273.22 | Ground | 51 |
| −198, −4221 | 271.66 | Building | 30 |
| −187, −4222 | 271.82 | Building | 42 |

The last two samples sit on structure. The model interpolates the run and assumes a level bend. No reliable night image was available for the store. The warm entrances and lit windows are estimates.

### Live tower check before the 171 correction

For each tier the offline City mount used `mountRows` and the deck-off `area.groundAt` on the drawn triangles, including the bridge approaches. The source snapshot was `61dccba22`. Its City and terrain code and data are identical to `94eece258` (the intervening change was a Lab model in another area). The high edge is the maximum around the clipped footprint, sampled every 10 cm or closer. Coordinates identify the side sampled, not a surveyed door centre. All heights are metres NAVD88. A single reading holds on both tiers to the precision shown.

| Model | Live wall base | Landing x,z | Live ground Low / High | High edge Low / High | Base on deck |
| --- | ---: | --- | ---: | ---: | ---: |
| 171 | 262.03 | −204, −4167 | 276.37 / 276.36 | 276.40 | 276.25 |
| 271 | 271.26 | −377, −4168 | 276.26 / 276.30 | 276.55 / 276.52 | 276.25 |
| Twelve | 272.10 | −602, −4171 | 276.31 / 276.32 | 276.55 | 276.25 |
| The Atlantic tower | 272.20 | east canopy −513.46, −4112.3 | 273.09 | 276.40 | 276.25 |
| The Atlantic tower | 272.20 | 17th −547, −4128 | 276.30 | 276.40 | 276.25 |
| The Atlantic podium | 264.47 | east drive −515, −4076 | 272.36 | 276.37 | 276.25 |
| 201 | 275.90 | −284, −4166 | 276.28 / 276.32 | 276.40 | 276.25 |

On the measured version the [landmark shell](../../web/src/city/landmark-shell.ts) starts 35 cm below the lowest footprint vertex. For [171](../../web/src/city/171-seventeenth.ts) the live floor is 262.38, and the lightwell reaches 368.38 from a mapped 106 m rise. The [main fix](fix-171-height.md) puts the occupied floor at 276.25 and the lightwell at 382.4. It keeps glazing down the lower Fowler side. With the deck on, the shell stops at 276.25 and the separate structure carries it. Within the mapped crown, only 21 class 6 points clear 380 m. Including the other classes gives 525 points above 380 m, with a 99th percentile of 382.42 m across the upper returns above 350 m. The class 6 filter hid most of the upper glass. The earlier 370.3 and 374.8 estimates mixed in lower roof decks. The corrected 365.4 / 374.4 / 382.4 m levels match the [9 m and 8 m steps in the November study](../log/ui/171-seventeenth/README.md) and the mapped rises to within 15 cm. At 201, 271, Twelve and The Atlantic the principal roof elevations already come from absolute targets. A buried wall at the uphill side need not mean the crown is low. The Atlantic’s east canopy follows its own drive on main.

The generic sites use [foundation](../../web/src/terrain/model.ts) and [World](../../web/src/vignette/world.ts). The wall starts half a metre below the rounded-down scene footing. The fitted floor can differ substantially. The following High figures are for the old generic shells. The geographic context and the survey predate several of these buildings.

| Site | Live wall base | Live fitted floor | Live ground at side sampled | Structural top for the new base |
| --- | ---: | ---: | ---: | ---: |
| Apartment, Market | 266.3 | 266.8 | 271.82 | 276.25 |
| Store, Market | 262.3 | 272.9 | 276.36 | 276.25 |
| Cinema, retail street | 266.3 | 275.0 | 276.20 | 276.25 |
| Hotel, 17th | 263.3 | 267.7 | 266.58 | 276.25 |
| Yards north, 17th | 261.3 | 264.5 | 265.84 | 276.25 |
| Yards north, southern clip | 262.3 | 265.4 | 264.08 | 276.25 |
| Yards south, north side | 259.3 | 266.4 | 262.90 | 276.25 |
| Arena, 17th | 263.3 | 263.8 | 265.64 | 276.25 |

### Geometry with the curved platform and service descent

Measured on `a48bdcb8e` against the unchanged grids. These figures count both rows in full, before view culling or shadows, and include the night strips.

| Addition | Low triangles | High triangles |
| --- | ---: | ---: |
| Two tops | 75 | 75 |
| Concrete and parking frames | 1,548 | 3,062 |
| Night strips | 76 | 144 |
| Drawn ground change on isolated grids | 2,991 | 3,139 |
| Total before building replacements | 4,690 | 6,420 |
| Apartment, store and curved platform at near range | 2,701 | 13,027 |

The upper four lines use 371,748 / 534,632 additional buffer bytes. The last line uses 145,854 / 992,010 bytes before credit for the removed generic buildings. The far apartment and store together cost 134 triangles. The cinema is priced separately. The Brookwood South bakes are 1,885 / 4,053 KiB gzipped.

### Geometry at the first south proof

These figures precede the latest Lab revisions and the arena exit. The revised apartment alone now costs 1,471 Low triangles in two draws, down 1,528, and 9,795 High in three. Its packed Low near geometry fell from 161,946 to 79,434 bytes.

| New geometry at near range | Low triangles | High triangles |
| --- | ---: | ---: |
| Both tops | 61 | 61 |
| Both concrete frames | 1,635 | 3,165 |
| Night strips | 82 | 152 |
| Drawn ground change on isolated grids | 3,004 | 3,163 |
| Total before building replacements, shadows and view culling | 4,782 | 6,541 |

Both near frames condense to 36 triangles combined past 1,250 m. The two Lab replacements switch from 3,874 / 12,179 near triangles to 124 at 1,150 m. The sign disappears at 1,500 m. The two ground files still match both pinned SHA-256 digests, starting `4f399cfa` and `4b81a2b2`. Brookwood South now bakes to 1,885 / 4,053 KiB gzipped. The placeholder check covers 689/689 and 490/490 buildings. No new textures. The garage cars, people, light positions, street end finishes and ramp geometry are illustrative. No route or data tier changes.

## Low Midtown comparison

Proof `058acea87` · [Before](../log/atlantic-deck/christmas-before.webp) · [After](../log/atlantic-deck/christmas-after.webp) · `640,-3150,250,68,220`, 384 × 692, 28 December 2026 at 14:00 Eastern. In one settled City session with the deck on, freeze the clock and animation timestamp. Disable just the two shell draw callbacks, capture, restore them, and capture again. The performance overlay is left visible so the counts can be read. This is a colour-frame comparison outside the timed gate.

| Frame | Triangles | Draws | Programs |
| --- | ---: | ---: | ---: |
| Original | 1,524,992 | 77 | 82 |
| With bounds test | 1,492,525 | 75 | 82 |

Midtown Upper contributed 19,164 triangles and Brookwood South 13,303. The camera looks away from both. Their wide bounding spheres still pass Three’s usual visibility test. We compare the eight corners of the view volume against the actual bounds of the generic buildings in each row. A disjoint box skips that one colour draw and restores its range immediately. The shadow pass and picking see the complete mesh. Low saves 32,467 triangles and two calls at this camera. High and the visitor build keep their previous behaviour.

The only 2,681 changed RGB pixels lie in the performance overlay (x 42–350, y 4–80 inclusive). All 234,624 pixels below it match exactly. The frame leaves 7,475 triangles under 1.5 million. The formal row still requires the production run on the final models. The new `low-atlantic-ne` row uses the same canvas at `-341,-4465,-154,82,150` with a 1,500,000 triangle limit, 220 calls, 210 MiB geometry, 370 MiB heap after GC and 400 MiB peak heap. Phone confirmation remains with the coordinator.

## South draft checks

[At the bridge, March 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7911702,-84.3927724&heading=244&pitch=2&fov=100) · [Looking toward the office base from Fowler](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7908171,-84.3932333&heading=270&pitch=2&fov=100) · [Market at the houses](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7901786,-84.3951478&heading=40&pitch=2&fov=100). See the [south survey](atlantic-deck-south.md) for the other angles.

High City views on `7cafeb196`, 28 December 2026 at 14:00 and 22:00 Eastern, clear, 1440 × 900. The Yards and 171 models are temporary. Bridge shafts, caps and braces are separate work.

| Camera | Day | Night |
| --- | --- | --- |
| Landing `-172,-4146,-95,78,230` | ![Landing day](../log/atlantic-deck/high-14-landing.webp) | ![Landing night](../log/atlantic-deck/high-22-landing.webp) |
| Yards `-219,-4094,-67,68,410` | ![Yards day](../log/atlantic-deck/high-14-yards.webp) | ![Yards night](../log/atlantic-deck/high-22-yards.webp) |
| Market `-327,-4075,8,74,180` | ![Market day](../log/atlantic-deck/high-14-market.webp) | ![Market night](../log/atlantic-deck/high-22-market.webp) |

The off build, TypeScript, 60 focused tests, bake and 10 replay tests passed. The full-board audit found zero penetrations on 3,024,404 deck-top samples per tier. Its camera sees the distant garage. Running the same solver after moving to the 150 m corner revealed a lip on the western edge of Fowler. In `81381301a` the roadway cut extends under the apron ramp. All ten deck tests passed again. Each tier cleared the same 3,024,404 deck-top samples and all 132,583 close frame samples. Unrelated full-board findings remain.

## Registered work on 28 December, Eastern time

The following intervals are from the local execution log. The timed price and the later draft checks used separate tickets.

| Job | Time |
| --- | --- |
| North build, staging and checks | 14:38:33–14:40:50, 14:40:50–14:41:33, 15:07:49–15:10:50 |
| First matched price | 15:16:24–15:32:24 |
| North integration and south survey | 15:41:55–15:42:42, 15:47:25–15:50:40, 15:50:40–15:53:06, 15:53:15–15:56:49, 15:59:19–16:02:56, 16:02:56–16:03:19 |
| Low Midtown matched frames | 16:30:15–16:30:57 |
| South and ramp checks | 17:36:03–17:40:32, 17:42:08–17:43:08, 17:43:52–17:44:56 |
| Store integration | 17:49:08–17:53:39 |
| Live tower probe and focused tests | 17:55:10–17:55:16, 18:05:30–18:05:35, 18:06:35–18:06:40 |
| Service lane bake and near audit | 18:11:23–18:12:29 |
| North soffit tests | 18:24:31–18:24:36 |
| North and east review snapshot | 18:37:30–18:37:31 |
| Combined close audit after the soffit correction | 18:54:45–18:55:45 |
| After the 171 merge, 14 tests per flag state | 19:56:40–19:56:45 |
| Cinema integration and rerun after the two shared fixes | 19:58:11–19:58:49, 19:59:01–20:03:33 |
| First integrated timing, including archive staging | 20:03:36–20:14:58 |
| Initial bounds experiment, stopped before capture | 20:15:01–20:15:40 |
| Main loading frame and settled repeat | 20:15:45–20:16:18, 20:16:32–20:17:12 |
| Owner probes, first during load and then settled | 20:17:52–20:18:02, 20:18:05–20:18:44 |
| Rebased off build, tests, bake and matched northeast proof | 20:19:38–20:20:56 |
| Rebased production archive, negative flag check and 90 focused tests | 20:21:54–20:22:14 |
| Rebased replay, 60 City renders and full and near audits | 20:23:07–20:26:52 |
| Near verification preflight stopped at CPU listing | 20:51:37–20:51:37 |
| Flagged archive, near verification and program sweeps | 23:26:56–23:29:31 |
| Gallery compression for both branches | 23:32:16–23:32:18 |

The north and east snapshot `aee65d910` passed TypeScript and 32 focused tests. The south extension `0b443a984` reproduces the combined tree exactly. On the combined City the 150 m audit found zero intersections at both tiers. Each tier sampled 3,073,904 points on the two slabs, 132,583 on the garage frame and 4,512 on the store platform including its underside. Five Low contacts had remained after the first cut. Carrying it 2 m north to z −4280 aligned it with a terrain grid line. The correction used the same triangle and buffer counts.

## North price before extension

Raw triangle counts come from the two new meshes, the night batch and a separate Brookwood South GroundSurface carve on the pinned grid. The 20th cut runs first. The northeast column includes the incremental cost of the second cut. The shared meshes submit together when visible.

| Addition | 20th | Northeast | Combined |
| --- | ---: | ---: | ---: |
| Low lid and frame | 503 | 445 | 948 |
| Low terrain | 364 | 175 | 539 |
| High lid and frame | 1,355 | 851 | 2,206 |
| High terrain | 496 | 187 | 683 |
| Low night strips | 36 | 22 | 58 |
| High night strips | 64 | 40 | 104 |

The new mesh and terrain buffers total 100,948 bytes Low and 185,444 bytes High including lights. Visible main-pass draws should rise by two per tier and a third at night. The materials already occur in City. Confirm program reuse, submitted triangles, shell changes, draws and heap with the paired browser runs. The Low and High 0.5 m sweeps measured at least 0.05 m between the slab and terrain. The original and staged ground have SHA-256 `4f399cfaea7173aa5fcd56d2ca52f12aa8cd5afd17a65b10277fb49b5afb624d`.

Three pairs on the Christmas camera all gave the same counts. The 647 added triangles leave 4,396 under 1,528,000. Calls stayed at 77 under the 192 limit. The join rows have their own limits. These measurements compare `61dccba22` with `b9be090d9`. The subsequent off-build guard in `48c06ac87` moved the switch outside the row's try block. The scanner then reported zero leaks in 45 outputs.

| Standard row | Triangles | Calls | Programs | Geometry MiB | Post-GC heap MiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| low-christmas-midtown | 1,522,957 → 1,523,604 | 77 → 77 | 82 → 82 | 162.8 → 162.9 | 297 → 297 |
| low-board | 1,545,997 → 1,546,887 | 351 → 353 | 81 → 81 | 118.5 → 118.5 | 286 → 286 |
| high-board-april | 6,249,063 → 6,252,008 | 438 → 440 | 94 → 94 | 213.7 → 213.8 | 352 → 353 |
| high-visit | 6,269,253 → 6,272,198 | 504 → 506 | 98 → 98 | 246.5 → 246.7 | 406 → 407 |

The first window ran 15:16–15:32 Eastern. It stopped before the candidate night and moving checks because of competing CPU use. The Low base sweep had no late compiles. The High base sweep reached the time limit.

## Height checks and references

- Both base and roof changed for the cinema parent. Its lowest grid footing was about 266.8 m. The sign and shell share the fitted 276.25 m threshold. From the planner's Georgia B2 EPT survey, the class 6 median inside a 0.55 m inset was 293.9 m on 15,820 main-roof returns and 302.4 m on 303 arch returns. Small projections without a reliable roof cluster retain mapped relative heights. [Front at dusk, page 5](https://hines-assets.s3.amazonaws.com/documents/Atlantic-Station-Leasing-Deck.pdf#page=5) shows the warm canopy and lit sign. The separate sign branch fits the supplied parent again, so the row supplies its structural base before that call.
- Both base and roof changed for the apartment shell. The survey predates construction. The [owner](https://www.amli.com/apartments/atlanta/midtown-apartments/amli-atlantic-station) reports 12 stories. The Lab study interprets this as two parking levels and ten above the 276.25 m deck, with a 4.2 m first floor, nine 3.1 m floors and a 0.9 m parapet. The resulting 309.25 m parapet is estimated. The integrated apartment model steps down toward the garage.
- [Northeast aerial](https://atlanta.urbanize.city/sites/default/files/styles/1140w/public/2025-03/AMLI%20Atlantic%20Station%202.jpg) and [southeast aerial](https://atlanta.urbanize.city/sites/default/files/styles/1140w/public/2025-03/AMLI%20Atlantic%20Station%204.jpg) show the recessed podium, apron and brick wall. [20th, January 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.79400,-84.39560&heading=180&pitch=0&fov=100) shows two open levels. [West transition, January 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.79405,-84.39640&heading=180&pitch=0&fov=100) shows local closures. Keep the rising State return low.
- [17th at night](https://commons.wikimedia.org/wiki/File:Atlantic_Station_office_buildings_at_night_-_panoramio.jpg) shows bright lower bays under a darker edge and mixed office lighting. No reliable full-night 20th exposure was available. Fixture brightness, spacing, 0.78 m beams, 0.64 m columns, 1.13 m railing and parking occupancy are estimates.

## City review

Captured in City with clear weather, 28 December 2026 at 14:00 and 22:00 Eastern, speed zero, 1440 × 900. The four review angles are published at 900 px wide, supporting views at 720 px and performance comparisons at their original dimensions. The 42 City images and three planning mockups total 1,745,574 bytes as WebP. The gallery shows combined head `7cafeb196` with the apartment `bdbe299de`, store `de2012e40` and cinema `0958a400e`. North and east are at `bcd6ce15c`. The combined view includes the south extension and both sides of 17th Street. The office buildings at the bridge are temporary. For the north prototype without these models see commit `1e63b66dc`.

| Camera and reference | Low day | Low night | High day | High night |
| --- | --- | --- | --- | --- |
| [March 2025 aerial](https://atlanta.urbanize.city/sites/default/files/styles/1140w/public/2025-03/AMLI%20Atlantic%20Station%202.jpg) `-287,-4425,-138,79,700` | ![northeast low-14](../log/atlantic-deck/low-14-northeast.webp) | ![northeast low-22](../log/atlantic-deck/low-22-northeast.webp) | ![northeast high-14](../log/atlantic-deck/high-14-northeast.webp) | ![northeast high-22](../log/atlantic-deck/high-22-northeast.webp) |
| [20th, January 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.79400,-84.39560&heading=180&pitch=0&fov=100) `-397,-4438,-175,80,620` | ![north low-14](../log/atlantic-deck/low-14-north.webp) | ![north low-22](../log/atlantic-deck/low-22-north.webp) | ![north high-14](../log/atlantic-deck/high-14-north.webp) | ![north high-22](../log/atlantic-deck/high-22-north.webp) |
| [Southeast aerial](https://atlanta.urbanize.city/sites/default/files/styles/1140w/public/2025-03/AMLI%20Atlantic%20Station%204.jpg) `-205,-4297,-84,78,820` | ![connector low-14](../log/atlantic-deck/low-14-connector.webp) | ![connector low-22](../log/atlantic-deck/low-22-connector.webp) | ![connector high-14](../log/atlantic-deck/high-14-connector.webp) | ![connector high-22](../log/atlantic-deck/high-22-connector.webp) |
| [Market, January 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7941356,-84.3951046&heading=198&pitch=0&fov=95) `-341,-4465,-154,82,150` | ![corner low-14](../log/atlantic-deck/low-14-corner.webp) | ![corner low-22](../log/atlantic-deck/low-22-corner.webp) | ![corner high-14](../log/atlantic-deck/high-14-corner.webp) | ![corner high-22](../log/atlantic-deck/high-22-corner.webp) |
| [Fowler, January 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7930111,-84.3938701&heading=215&pitch=8&fov=90) `-223,-4329,-91,74,190` | ![fowler low 14](../log/atlantic-deck/low-14-fowler.webp) | ![fowler low 22](../log/atlantic-deck/low-22-fowler.webp) | ![fowler high 14](../log/atlantic-deck/high-14-fowler.webp) | ![fowler high 22](../log/atlantic-deck/high-22-fowler.webp) |
| [Lower driveway](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7927480,-84.3937983&heading=240&pitch=15&fov=80) `-201,-4283,-80,82,150` | ![drive low 14](../log/atlantic-deck/low-14-drive.webp) | ![drive low 22](../log/atlantic-deck/low-22-drive.webp) | ![drive high 14](../log/atlantic-deck/high-14-drive.webp) | ![drive high 22](../log/atlantic-deck/high-22-drive.webp) |
| [Store platform, January 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7922335,-84.3936031&heading=270&pitch=22&fov=100) `-194,-4248,-115,80,185` | ![platform low 14](../log/atlantic-deck/low-14-platform.webp) | ![platform low 22](../log/atlantic-deck/low-22-platform.webp) | ![platform high 14](../log/atlantic-deck/high-14-platform.webp) | ![platform high 22](../log/atlantic-deck/high-22-platform.webp) |
| [Cinema in August 2023](https://commons.wikimedia.org/wiki/File:Atlantic_Station_Cinema.jpg) and [at dusk](https://hines-assets.s3.amazonaws.com/documents/Atlantic-Station-Leasing-Deck.pdf#page=5) `-430,-4390,0,70,160` | ![regal low 14](../log/atlantic-deck/low-14-regal.webp) | ![regal low 22](../log/atlantic-deck/low-22-regal.webp) | ![regal high 14](../log/atlantic-deck/high-14-regal.webp) | ![regal high 22](../log/atlantic-deck/high-22-regal.webp) |

The cinema starts on the same 276.25 m plane as the shops. The arch glass glows faintly after dark. The navy marquee changes to dim teal until midnight. The colour and closing time are estimates. The front shares one light draw across three independent ranges for the lamps, screen and lobby. Its placeholder follows the lower entrance instead of carrying the crest across the marquee.

On the earlier north prototype the ground audit recorded 255,077 samples on the new top per tier with zero penetrations. The full board still has unrelated hits. Ten focused checks and ten bake and replay tests passed, along with the web type check. The Brookwood South bake grew from 1,813 to 1,827 KiB Low and 3,860 to 3,901 KiB High. The baked triangle deltas agree with the isolated cuts.
