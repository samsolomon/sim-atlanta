# One parked-car kit · 29 December 2026 · Refs #1393

**Lenox's cars are wired into the Buckhead strip, which is off for visitors, so no visitor sees a change there.** They use the light form alone on both tiers (coordinator's decision). **Three downtown garage roofs and the Atlantic deck carry kit cars for visitors:** next section. That work is on main or in a PR, and live only in the release that carries it: check the release notes.

[Strip, cars off and on](../log/parked-cars/strip-on-off.jpg) · [While the ground loads](../log/parked-cars/strip-ground-load.jpg)

| File | What it holds |
| --- | --- |
| `web/src/city/parked-forms.ts`, `parked-cars.ts` | The light bodies, paints, lots and drawing |
| `web/src/city/parked-near.ts` | The road models with lamps off. The strip does not import it; it stays for the Lab and reviews, though no Lab view shows it yet |
| `web/src/city/tiles/lenox-cars.json`, `lenox-cars.ts` | Lenox's 322 Low and 798 High places, laid out ahead of time, and the code that deals cars to them at load |
| `web/scripts/tiles/park-lenox.mjs`, `pipeline/scripts/tile_stalls.py` | The two steps that write that list |
| `fadeByTrip` in `web/src/vignette/vehicles.ts` | The fade patch road traffic and parked cars now share |

## Downtown

Branch `samsolomon/parked-cars-catalogue` (step 2, PR 1). The 34 cars on three garage roofs are dealt from every approved car model. Step 1 (#1430) put the first kit cars there. It is on main and was not in release 83; check the release notes for the release that carries it, and for the one that carries this PR.

[Close, day](../log/parked-cars/downtown-close-day.jpg) · [Close, night](../log/parked-cars/downtown-close-night.jpg) · [As visitors see it, day](../log/parked-cars/downtown-day.jpg) · [Night](../log/parked-cars/downtown-night.jpg) · [Every parked body beside its road model](../log/parked-cars/light-bodies.jpg)

### Adding a car

1. Add one entry to `web/src/vignette/road-catalogue.ts`: how it is built, its size, its paints and its kind (car, SUV, large, pickup, van or truck). Give a rare car a `weight` under 1.
2. Run `pnpm data:cars` and commit `web/src/city/parked-outlines.json`. `pnpm data:bake` runs it too. A stale file fails a test, and CI's bake compares it instead of rewriting it.

The car now parks in every baked lot it fits, and takes its turn among the shapes a strip site draws (`siteShapes`) if it has a light body. Without step 2 it still parks, as its Low road body. City traffic keeps its own shares in `traffic-bodies.ts`, so a new entry does not join traffic. Every new entry reshuffles which car is in which stall.

### How it works

- **The deal.** Cars 35%, SUVs 38%, large 13%, pickups 12%, vans 2%, and the models of a kind share its part. Each stall gets the car furthest behind its share. The Landmark has 11 models among 16 cars, International Garage 9 among 10, Peachtree International 8 among 8. Four of the 34 are Tacomas.
- **Light bodies.** `parked-measure.ts` reads an outline off the Low road model: length, width, axles, roof, glass, lamps, grille and bed. It then checks the light body against the model: height within 10 cm along the car (a step may stand 15 cm off), ends within 10 cm, sides within 6 cm, glass all round, no holes, 150 triangles at most. Seven outlines drawn by hand are kept. Seven are measured. A car that fails, or that the measuring cannot read at all, keeps its road body and the bake carries on. The work van fails the check, so it would park as its road body, but it is too long for every current lot.
- **Longer cars.** A car fits if it is no longer than the paint plus `nose` (0.15 m of the bare deck between paired rows) plus `tail` (0.45 m into the aisle, or none where a parapet is close). On 4.9 m stalls that lets in the Tacoma and the Tahoe and leaves out the F-150. Tests check that no two cars touch and no bumper corner reaches a parapet.
- **Triangles a car.** Measured bodies are 108 to 144, hand-drawn ones 114 to 144. A road body is 356 to 454, or 994 for the F-150.

### Cost on Low

The two garage rows and Atlantic Station are measured against main cafa2cc26, with the Atlantic deck on; the other two against 78e62486a, before the deck, clock frozen, settled median. No draws or programs added; geometry the same to 0.1 MB, heap within 1 MB, scripts +1.5 KB gzipped.

| View | Main | This branch | Change | Ceiling |
| --- | ---: | ---: | ---: | ---: |
| International garages, `400,-640,0,55,300` | 1,024,192 | 1,024,116 | -76 | 1,070,000 |
| The Landmark, `950,-705,0,50,150` | 1,003,973 | 1,003,989 | +16 | 1,050,000 |
| Atlantic Station, `-341,-4465,-154,82,150` | 1,275,254 | 1,275,254 | 0 | 1,280,000 |
| Centennial Park opening shot | 1,081,093 | 1,081,011 | -82 | 2,060,000 |
| Full board | 1,599,757 | 1,599,665 | -92 | 2,060,000 |

On High the same three views change by -76, +16 and -24 triangles, with equal draws and 97 programs.

**Atlantic Station on Low has 4,746 triangles left** under its ceiling, so any car added to that view on Low needs the coordinator first.

A draw-by-draw comparison of the last two views found every draw equal to main's except the two merged building batches that hold these roofs. City traffic's cars, shapes, paints and order are byte-identical to main.

### Still to know

- **Atlantic deck, on by default since #1440:** its six High-only cars are dealt the same way, and [stand clear in their bays](../log/parked-cars/atlantic-deck.jpg). At night they are almost lost in the shade.
- **Lamps and grille lie in one plane**, so they may not overlap or they would flicker. Five cars had overlaps, two of them (compact SUV, full-size SUV) on main since #1430. The others were the minivan, compact crossover and three-row SUV. All are cut clear, and a test holds it: [each body, before and after](../log/parked-cars/grilles.jpg). Only the light parked bodies changed; moving traffic draws its own road models.
- **No phone was used.**
- **The dashes along the white Tacoma are gone.** The ink pass was tracing a real step: beside the cab, the top panel stood up to 3.4 cm above the body side. The two now meet, on the F-150 too, and a test holds it: [before and after](../log/parked-cars/tacoma-rail.jpg).
- **Seen, not changed:** The Landmark's aisles are drawn only 1.7 m wide.
- **Next:** the 266 old sedans on ten decks (#1418).
- **Deploy:** `pnpm data:bake`, which now runs `pnpm data:cars` first, then a `web/dist` rebuild. No new data download.

Cameras: International Garage `482,-624,270,35,150`, Peachtree International `333,-674,0,30,150`, The Landmark `952,-722,210,40,150`. Close, on a dev server with `&dev&mindist=20`: `451.4,-628,270,50,75`, `318,-700,0,45,87`, `960,-731,210,50,45`.

## On the strip

### Lenox from the catalogue (step 2, PR 2)

Branch `samsolomon/parked-cars-lenox`, from main f50aefe86, laid out on bake 2 (strip 9972984e). Buckhead is still off for visitors.

- **Places are saved, cars are dealt at load.** The list holds each stall's place, direction, slope and longest car: 322 on Low (176 roof, 146 lot), 798 on High (391 and 407). A new catalogue car needs no second list.
- **Every light body is tried in every saved stall**, against the mall's walls and against every body the stalls around may hold. 11 Low and 30 High stalls take shorter cars only; 18 and 55 were too tight for some car even so and stay empty. A test repeats this. If a wider car joins the catalogue and it fails, run `park-lenox.mjs` again.
- **Wheels on the ground.** The layout also checks each lot car's four tyres, after its small shift and turn, and refuses more than 8 cm. It probes 25 points under each tyre, out to the face that is drawn (`tyreOff` in `web/src/city/parked-tyres.ts`). Until 30 December it probed one point a tyre, on the middle of the track, and could miss a tyre hanging over a bank: an F-150 whose tyre floats 14 to 17 cm read as 5 to 8. **No saved stall was affected.** With every body in every lot stall, the furthest any tyre floats above the drawn ground is 6.1 cm on Low and 7.3 cm on High, and the deepest it sinks is 3.1 and 4.7 cm. That includes the 2 cm every lot car is placed above the ground. Laying the lots out again gave the same file, byte for byte.
- **Meshes come packed.** A strip build bakes the light bodies' normals beside the packed roof bodies (#1456), and Lenox's instanced meshes read those arrays (`packedMesh`) and share them with the roofs. Visitor builds leave the normals out. A dev server still builds the meshes in the page.
- **One ground tile a car.** Lot cars wait for the detailed ground under them. Stalls within 3.5 m of the line between the two tiles (z -10500) stay empty, so no car can show with half its wheels over coarse ground.
- **Shapes by site.** Each shape is a draw. Low draws 3 and High 10. Number the sites along the strip: Lenox is 1, the next is 2, and neighbours always differ (`siteShapes`). At Lenox, Low has the hatchback, compact crossover and F-150. A car without a light body stays out.
- **Lots inside Lenox.** The five roofs and two front lots each deal in their own order. On High each also leaves out two of the ten, a different two every time, and always keeps the commonest car of each kind. On Low they share the three shapes, so chance breaks up the order: a test fails if a row repeats or two lots line up.

[Close, day](../log/parked-cars/lenox-dealt-close-day.jpg) · [Close, night](../log/parked-cars/lenox-dealt-close-night.jpg) · [Front lot at 330 m and the whole mall](../log/parked-cars/lenox-dealt-wide.jpg)

Counts from camera-test builds of main f50aefe86 and this branch at 2e8a0a96b, both on bake 2 with the road, 1280 x 800, day:

| | Low, main | Low, branch | High, main | High, branch |
| --- | ---: | ---: | ---: | ---: |
| Cars | 323 | 322 | 809 | 798 |
| Car triangles (computed) | 40,390 | 37,998 | 102,864 | 98,688 |
| Frame at 900 m, triangles | 207,166 | 204,774 | 324,462 | 320,286 |
| Frame at 900 m, draws | 29 | 29 | 41 | 44 |
| Programs, settled | 82 | 82 | 95 | 95 |
| Strip ledger, draws of 220 | 107 | 107 | 115 | 118 |

Cameras: front lot `2618,-10524,150,60,150`, garage roof `2804,-10324,195,60,150`, front lot from further off `2618,-10524,150,56,330`, whole mall `2684,-10281,150,52,900`.

The measurements below this section are from the first Lenox list (#1410).

### 30 December: tyre probe and packed bodies

Code head 5911ce934, on main f9fddb398 (#1456), plus the review fix below. Main has since gained #1464, #1465 and #1469, not merged here. PR 3 (#1418) is not started: it waits for the Low culls.

- **Codex review, two rounds, both done.** Round 1 (f4a0fd2e6): the layout measured tyres from ground raised by the 2 cm lift cars are placed with, so a 9 cm float read as 7 and would have been saved. Round 2 (9d44e3268): the new test did not cover the layout script's own choice of ground. Both are corrected. `lotGround` in `parked-tyres.ts` now makes that choice, and the script and the test both call it. With the lift put back in `lotGround`, the test fails (`expected true to be false`, a car 9 cm up). No saved stall was affected and the list is byte-identical. The app loads none of this code. 111 focused tests and `tsc` pass; the results below are from before these corrections and were not rerun.
- **Left to do:** push, put the new text in the PR body, and merge main (the coordinator does all three).
- **Finished:** the tyre probe and its test, the merge of #1456, Lenox on the packed bodies, and the checks below. No code is half-done.
- **Garage roofs:** cars and whole meshes are identical to main in position, colour and triangle order, 34 cars (16, 10, 8). Car hashes: The Landmark 6c1fa513, International Garage 97e321ca, Peachtree International 83bfc42d. The hashes come from bodies built in the page; a round-trip test ties the packed bodies to those.
- **What packing means at Lenox:** its cars are instances, not baked into a roof, so they needed normals that #1456 does not keep. `candidate.config.ts` adds them for the 14 light bodies in strip builds only. A future production strip build must do the same, or Lenox builds its meshes in the page as before.

`test:perf` through the lock, 0 retries. Triangles are the same as before the merge:

| Low view | Triangles | Ceiling | Draws | Programs | Geometry |
| --- | ---: | ---: | ---: | ---: | ---: |
| International garages | 1,024,116 | 1,070,000 | 62 | 82 | 138.6 MB |
| The Landmark | 1,003,989 | 1,050,000 | 61 | 82 | 139.4 MB |
| Atlantic Station north-east | 1,275,254 | 1,280,000 | 70 | 82 | 154.3 MB |

- **Bytes:** visitor scripts are 5,876,232 bytes, main 5,876,206 (+26; 17 fewer gzipped). They hold no packed normals. A strip build carries 12,112 characters of them.
- **Lenox in a strip build:** cars, settled triangles, draws and programs equal the previous head's: 204,774 triangles and 29 draws on Low at 900 m, 320,286 and 44 on High. In stills of four views, day and night on both tiers, only film grain and the toolbar's changing badge differ.
- **Tests:** 4,089 web tests pass, 23 skipped; `tsc` clean; `data:bake` passes; strip-off scan 0 leaks.
- **Join budget, rerun on f4a0fd2e6:** passes. All 8 runs have the same triangles, draws, bytes and programs as on 2e8a0a96b. The peak is 208 of 220 draws on both tiers, with 83 programs on Low and 98 on High.
- **Other tests, rerun on f4a0fd2e6:** strip pipeline tests on the bake 2 ground, 33 passed and 1 skipped; Rust 32 passed; Worker 31 passed; the whole pipeline suite in strict mode, 214 passed and 7 skipped, with every board's saved buildings unchanged.
- **Not run:** any phone.

**Build log text:** The Lenox layout check read one point under each tyre, so a pickup with its outer tyre edge hanging 14 to 17 cm over a bank read as 5 to 8 cm and passed. It now reads 25 points a tyre. The surprise was that no real stall was affected: the worst of 553 lot stalls, tried with all 14 bodies, is 7.3 cm against the 8 cm limit, and laying Lenox out again gave the same file byte for byte. Lenox's cars also read car bodies packed at build time, as the downtown garage roofs do. That costs a strip build 12 KB of text and visitors nothing.

### The first list

**Now: 323 cars on Low (174 roof, 149 lot), 809 on High (390 and 419).** Review found 17 Low and 47 High roof cars inside a mall block that stands on the west deck, some through its wall. They are gone. So are 2 Low and 3 High cars that touched or came within 5 cm of a neighbour: `carGap` now compares whole footprints, mirrors included, where the first check sampled six points. No other car moved. The price is 40,390 triangles and 3 draws on Low, 102,864 and 7 on High (computed from the meshes; the same count matched the renderer before). The ledger reserves 41,500 and 105,000.

The timed run below had those extra cars (342 and 859), so its costs are slightly high. It was not repeated.

One timed run, 40 fresh page loads with the machine to itself, 29 December 2026. Low used the budget's phone-sized window (384 × 692), High 1280 × 800. Clear, 14:04. Figures are off → on; readiness and heap are medians.

| | Low, Lenox at 900 m | High, Lenox at 900 m | Low, Atlantic north-east | High, Atlantic north-east |
| --- | ---: | ---: | ---: | ---: |
| Cars drawn | 0 → 342 | 0 → 859 | 0 → 0 | 0 → 0 |
| Triangles in the frame | 144,078 → 186,912 | 199,242 → 308,500 | 1,784,040, same | 4,739,310, same |
| Draws in the frame | 21 → 24 | 31 → 38 | 84, same | 136, same |
| Programs | 82, same | 95, same | 82, same | 96 or 97, same |
| Strip ledger, triangles | 787,751 → 831,251 | 903,786 → 1,014,286 | 658,465, same | 679,265, same |
| Strip ledger, draws of 220 | 102 → 105 | 106 → 113 | 97, same | 97, same |
| Ready, page opened there | 1,639 → 1,640 ms | 1,945 → 1,951 ms | 1,289 → 1,285 ms | 1,510 → 1,509 ms |
| Heap after GC | 303.3 → 303.6 MB | 375.6 → 376.2 MB | 309.4 → 309.4 MB | 384.2 → 384.2 MB |

- Readiness differs by less than the spread between repeats (up to 77 ms). The cars arrive about 0.1 s after ready, in the same step as the mall.
- Flying from the Atlantic view to Lenox, no main-thread task reached 50 ms, with or without cars. That is this Mac, not a phone.
- At night (untimed) the cars add the same triangles and draws, and the program keys are identical, on both tiers.
- **The Atlantic deck was off**, because this ground packet cannot be used with it. The Low Atlantic row is therefore over the 1,440,000 ceiling, which is for deck-on builds. The cars add nothing there.
- The build was the bake 1 source tree 862dfc3db with this branch's code at 65b2b81b9 on top, so that code and ground match. The merge of #1407 came later; the ground-load stills and checks were made after it, on bfbe52b14 with the newer packet built from main at 01130a896. They show 325 and 812 cars, before the last five went.
- That build's baked downtown streets were stale, so both sides built them in the page. The comparison holds; do not read the ready times as a release's.
- Both sides also download the kit and the car list (49 KB, 14 KB gzipped), because one build serves both. The ready and heap differences leave that out.

- **When they show.** The cars load with Lenox's near form (inside 1,800 m) and go with it (past 2,100 m). They have their own line in the strip ledger. If it has no room, the mall stands with empty lots and asks again a second later.
- **Lot cars wait for the detailed ground.** The coarse ground is up to 8.8 m off it at the stalls, so over coarse ground only the roof cars show. Checked on both tiers by reading the scene after every rendered frame while zooming 900 to 2,100 m and back, moving 1,200 m south and back, and flying in from Atlantic Station: no lot car was drawn without its detailed ground. On that ground every High lot car is within 8 cm of the surface.
- **Lenox's old box cars are gone from City.** The High Lab model keeps them. Phipps keeps its own box cars.
- **"Off" above** is this branch with `&cars=off`, so it has no box cars either.
- **Off switch for tests.** `&cars=off` works only in a `camera-test` build.
- **After a strip bake that moves Lenox's lots**, run `tile_stalls.py`, then `park-lenox.mjs`. A pipeline test compares the list with the bake when `STRIP_WORLD` is set. CI does not set it.
- **Deploy:** run `pnpm data:bake`, then rebuild. The baked downtown streets are keyed to all of `web/src`, so any change there makes them stale and the page builds them itself, which is slower.

The mock-up sections below are the first deliverable's record. Besides the cars above, the strip leaves out 1 Low and 4 High mock-up cars that stood partly inside a neighbour, where two aisles run too close together.

[Garage roof](../log/parked-cars/lenox-roof.jpg) · [Surface lot](../log/parked-cars/lenox-lot.jpg) · [Whole mall](../log/parked-cars/lenox-wide.jpg) · [Near swap](../log/parked-cars/near-swap.jpg) · [Sheet, Low](../log/parked-cars/sheet-low.jpg) · [Sheet, High](../log/parked-cars/sheet-high.jpg)

## What the sheet shows

Each block has three rows. The back row is the road car as traffic draws it, the middle row is the same car parked, and the front row is the light form. The front row is nearest the camera, so it looks slightly larger.

- At 150 m, as close as a visitor can get, the light form keeps each car's outline, glass, wheels and two-tone paint. At 400 m it is hard to tell from the road car.
- At 60 m it is plainly simpler: flat sides, no lamp detail. Only a review camera gets that close.

**The strip uses the light form alone on both tiers.** The kit can still swap in the road model close up, for a Lab or review view: pass `ParkedCars` the distance and `nearParkedGeometry`. The [near-swap stills](../log/parked-cars/near-swap.jpg) show it with the switch at 170 m. At 150 m the road models have better wheels, lamps and body lines, and they stay dark at night. The price at the front lot, measured:

| Camera distance | Low: cars swapped, added triangles, draws | High: cars swapped, added triangles, draws |
| --- | --- | --- |
| 200 m | 2, +720, +1 | 9, +17,549, +3 |
| 170 m | 23, +7,522, +3 | 73, +183,006, +7 |
| 150 m, as close as visitors get | 30, +9,228, +3 | 107, +261,745, +7 |

It adds no program on either tier. `place(eye)` must run as the camera moves, and there is no fade or hysteresis at the switch. Nothing turns the swap on by default.

| Triangles a car | Light | Road car, Low | Road car, High |
| --- | ---: | ---: | ---: |
| Sedan | 114 | 356 | 2,236 |
| Compact SUV | 130 | 384 | 2,624 |
| Tahoe | 130 | 388 | 2,618 |
| Wrangler | 144 | 389 | 1,495 |
| Ioniq 5 | 128 | 388 | 2,722 |
| R2 | 124 | 388 | 2,498 |
| F-150 | 144 | 994 | 3,666 |

A light body is 4.4 to 5.8 KB. Low uses three shapes (sedan, compact SUV, F-150) and High uses seven. The R3 and Telluride have no light body yet.

## How lamps off works

The vehicle shader reads a number on each vertex, `aKind`. Lamps are 1 (head), 2 (tail) and 5 (marker), and only those glow at night. `lampsOff` rewrites them to 4, "fixed colour", in the parked copy of the mesh. The lamp keeps its daytime colour and never lights. The shader and its uniforms are untouched.

### The program count does not change

`__perf.programs()` cache keys, compared as sets before and after adding the Lenox cars:

| | Before | After | Added | Removed |
| --- | ---: | ---: | ---: | ---: |
| Low, day and night | 82 | 82 | 0 | 0 |
| High, day | 96 | 96 | 0 | 0 |
| High, night | 95 | 95 | 0 | 0 |

The key includes the source of the function that patches the shader, so road traffic and parked cars must both call `fadeByTrip`.

**A plain material costs a program.** The first version used a plain `vehicleMaterial` and added one program on each tier. Every road-traffic layer in the test turns on `alphaHash` and adds a `tripOpacity` fade for cars leaving the board, which makes a different program. A control run with the plain material still adds exactly one, and the key differs in the `alphaHash` bit and the fade patch. To wire another place in, give its `StripLandmarkSpec` a `cars` list and cost. `StripLandmark` then builds the shared material: `vehicleMaterial(night, true)`, `fadeByTrip`, the strip's night value and its four clipping planes. The number of planes is part of the key. `ParkedCars` sets `tripOpacity` to 1 on every car; without it the cars vanish.

**Visitors' road traffic is unchanged.** Visitor builds before and after moving the patch hold the same number of programs: 82 on Low and 97 on High, day and night. On Low by day, the two keys that differ do so only in the minifier's variable names.

## Price

*Measured* means read from the renderer in the mock-up. *Computed* means counted from the kit.

### Lenox, roofs and surface lots together (measured)

| | Low | High | High, fuller |
| --- | ---: | ---: | ---: |
| Cars, roof + lot | 193 + 150 = 343 | 438 + 425 = 863 | 736 + 716 = 1,452 |
| Share of stalls asked for | 11%, 9% | 25% | 42% |
| Added triangles | 42,948 | 109,762 | 184,734 |
| Added draws | 3 | 7 | 7 |
| Added programs | 0 | 0 | 0 |
| Buffers, CPU and GPU copies (computed) | about 90 KB | about 210 KB | about 300 KB |

There are 1,752 roof stalls and 1,864 surface stalls. **The 863-car High is the one chosen.** Stalls on ground over 10% stay empty, which is why the lots hold slightly fewer cars than the share asked for. No textures or shadow draws are added. `ParkedCars` also keeps a matrix, a colour and a record per car in JavaScript, which was not measured.

### Each view against its spare

| View | Spare | With the cars |
| --- | --- | --- |
| Lenox at 150 m, Low | Strip ledger 787,751 of 1.5M triangles, 102 of 220 draws. The frame drew 170,467 in 26 draws (roof) and 143,052 in 22 (lot) | Ledger 830,699 and 105 if charged. Frame 213,415 in 29, and 186,000 in 25 |
| Lenox at 900 m, Low | The same ledger. Frame 147,579 in 23 draws | Frame 190,527 in 26 |
| Lenox at 150 m, High | Ledger 903,786, 106 draws. Frame 261,486 in 34 (roof) and 194,131 in 29 (lot) | Ledger 1,013,548 and 113 if charged. Frame 371,248 in 41, and 303,893 in 36 |
| Lenox at 900 m, High | Frame 199,242 in 31 draws | Frame 309,004 in 38. The fuller High: 383,976 in 38 |
| Join camera, about 3.8 km from Lenox | 1,477,901 of 1.5M, 204 of 220 draws on Low (earlier strip measurement) | **0 cars, 0 draws** (measured): all are past the 2 km reach. Without that cut, Lenox alone would break the cap |
| Phipps | Ledger 724,469 Low, 755,805 High, 100 draws (measured) | No stalls laid out yet: allow 12,500 triangles per 100 cars |
| Atlantic Station north-east, Low | 1,436,090 of 1,440,000 with the deck on (the deck branch's own timing; the ceiling is in main since #1402) | 3,910 triangles: at most 31 cars, baked. No parked cars there now |
| Midtown Christmas, Low | 1,527,253 of 1,528,000, about 190 of 192 calls (budget file) | 747 triangles: at most 5 cars, baked. No parked cars there now, so **leave it empty** |
| Full board, High night | 495 of 495 calls, in the Atlantic deck branch's first timing, taken before its later cut | 0 draws, past the reach |
| Programs | Low 82 of 86. High 96 of 100, already inside the reserve that starts at 90 (measured) | None added, so the shared material above is required |

The Lenox and Phipps rows were measured on the bake tree 862dfc3db, with Lenox, Phipps and the Financial Center all in the strip.

One mall is one set of draws, so every car within reach is submitted at 150 m as well as at 900 m.

- **Do not call `place()` every frame.** Each call uploads the instances again. The strip calls it only when the detailed ground changes.
- **Bake cars into the building downtown.** `appendLightCar` writes a car into the building's own mesh: no draw, but about 22 KB a car over CPU and GPU (computed). Instancing suits the malls, where one draw covers hundreds.

## Places to replace, box by box

Counted by building each deck offline. The 266 sedans match the count from the running City. "After" uses the light bodies in Low's mix, 125 triangles on average.

| Place | Centre (x, z) | Cars now | Triangles now | After | How |
| --- | --- | ---: | ---: | ---: | --- |
| **Done:** `landmark-deck.ts`, The Landmark's deck | 950, -705 | 16 boxes | 192 | 2,000 | Baked |
| **Done:** `international-garage.ts` | 471, -614 | 10 boxes | 120 | 1,250 | Baked |
| **Done:** `peachtree-international-deck.ts` | 333, -667 | 8 boxes | 96 | 1,000 | Baked |
| `peachtree-260-parking.ts` | 270, -875 | 7 sedans | 728 | 875 | Baked |
| `marchon-parking.ts` | 1464, 516 | 7 sedans | 728 | 875 | Baked |
| `parking-deck.ts`: deck `10389dea` | 470, -533 | 30 sedans | 3,120 | 3,750 | Baked |
| Grady Piedmont Deck | 792, 98 | 26 sedans | 2,704 | 3,250 | Baked |
| M Deck | 694, 68 | 6 sedans | 624 | 750 | Baked |
| S Deck | 748, 244 | 3 sedans | 312 | 375 | Baked |
| K Deck | 692, 306 | 3 sedans | 312 | 375 | Baked |
| N Deck | 660, 278 | 10 sedans | 1,040 | 1,250 | Baked |
| Pete Hackney Deck | 674, 440 | 29 sedans | 3,016 | 3,625 | Baked |
| `parking-deck.ts`: deck `72f23ef4` | 791, 381 | **145 sedans** | 15,080 | 18,125 | Baked first; the largest by far |
| **Downtown total** | | **300** | **28,072** | **37,500** | +9,428 triangles, 0 draws |
| Lenox roofs | Buckhead | Boxes, High only | not counted | see the price | Instanced |
| Phipps roofs | Buckhead | Boxes, High only | not counted | not laid out | Instanced |
| East Portal lots | | Road models since #1352 | | | Already done |
| **Done:** Atlantic deck, on by default since #1440 | -400, -4465 | 6 sedans, High only | 624 | about 750 | Baked |
| `kroger-725.ts`, Dillard's | | None found | | | Nothing to replace |

The eight `parking-deck.ts` decks were not in the issue. An earlier version of this table said the Atlantic deck had no cars; it had six.

## Lots

- **Who parks where.** Four cars in five take the best stalls: near an entrance, then in clumps about 11 m across, then by chance. The fifth ignores the entrances, so a far lot is thin and not bare. One stall in eleven stays empty even in a full row, always singly.
- **Which way.** Three cars in ten stand nose out.
- **Paint.** Red is aimed at 1 in 12: 1 in 11 on Low's Lenox, 1 in 14 on High's. No two reds are within about 6 m. The rest is mostly white, silver, grey and black.
- **Lamps and trees.** No car stands within 2 m of a lamp post or trunk (`PARKED_CLEAR_M`), measured from the car's outline. The caller passes them as circles; Lenox's come from the strip bake's own lists and the deck's lamp spacing. The nearest at Lenox is 2.5 m. One more stall is kept empty by hand, at x 2632.93, z -10547.89 on the front lot: a car there is 5 m from the pole, but the lamp head covers it from the front camera. `park-lenox.mjs` passes that circle.
- **Slope.** Given the ground, a car rests on its four wheels and tilts along and across. A stall over 10% (`PARKED_STEEPEST`) stays empty: in the first reshoot, 17 of Low's 168 lot cars stood on ground steeper than that, the worst at 86%, either a bank or a step in the surface.
- **Fit.** No car goes in a stall more than 40 cm too short for it, and a long one stands out into the aisle. Neighbours never match in both shape and paint.

The caller must not pass stalls that cross each other, as painted aisles do at their corners.

**The mock-ups use the corrected mall paving (#1391).** The olive patches on the drive lanes in the first shoot are gone. The ones left look like planted islands and verges.

**The Atlantic deck and this ground packet cannot be on together yet.** A deck-on `data:bake` changes `placeholder/board.bin.gz`, and the packet's paint is matched to the deck-off file, so City says "Some ground colours couldn't load". The packet's look index has to be made from a deck-on bake first. The stills here have the deck off and no such notice.

Truth tier: `illustrative`. There is no on-screen label. Key and About do not mention parked cars yet: see Before opening.

## Before opening

Key and About must say parked cars are illustrative when Buckhead opens, not before (coordinator's decision). Change these three phrases:

| File | Now | At opening |
| --- | --- | --- |
| `web/src/ui/next/panel.ts`, Key | "crowds and road traffic are drawn to look right" | "crowds, road traffic and parked cars are drawn to look right" |
| `web/src/ui/next/panel.ts`, About | "walkers and road traffic are illustrative or inferred" | "walkers, road traffic and parked cars are illustrative or inferred" |
| `web/about.html`, illustrative | "car traffic, sidewalk walkers" | "car traffic, parked cars, sidewalk walkers" |

## Not checked

- The phone, and frame rate anywhere. The timed run covers load, heap and counts on the Studio only.
- Atlantic north-east with the deck on.
- One web test fails here, and on `main` when last checked at aedf66212: `tests/house-upload.test.ts`, "`__ATLANTIC_DECK__` is not defined". It is not from this branch and is not touched here.
- Phipps, Atlantic Station and Midtown with cars in them. Those rows are arithmetic.
- Snow, rain, and dawn or dusk.
- The R3 and Telluride, named in the issue, have no light body.
- Entrances and surface-lot stalls are estimates laid over the painted lot, not surveyed.

## How the stills were made

The bake 1 packet (`pin2`) and its source tree 862dfc3db, plus this kit, with the strip on, the Atlantic deck off and Lenox's own box cars hidden. It was not pushed. Clock: Friday 8 January 2027, 14:04 and 21:11, clear. 1280 × 800.

| Still | `cam` |
| --- | --- |
| Garage roof | `2804,-10324,195,60,150` and `…,195,56,330` |
| Surface lot | `2618,-10524,150,60,150` and `…,150,56,330` |
| Whole mall | `2684,-10281,150,52,900` |
| Near swap | `2618,-10524,150,60,` then 200, 170 and 150 |
| Sheet | Lenox's empty east roof, bearing 170, 30° above level |
