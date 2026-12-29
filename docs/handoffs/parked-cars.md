# One parked-car kit · 28 December 2026 · Refs #1393

Branch `samsolomon/parked-cars`, from `origin/main` at 980776b42. This is the first deliverable: the kit, a sheet, two mock-ups and the price. **Nothing is wired in, so no visitor sees a change.**

Code: `web/src/city/parked-forms.ts` (the light bodies), `web/src/city/parked-cars.ts` (paints, lots, drawing).

[Garage roof](../log/parked-cars/lenox-roof.jpg) · [Surface lot](../log/parked-cars/lenox-lot.jpg) · [Whole mall](../log/parked-cars/lenox-wide.jpg) · [Sheet, Low](../log/parked-cars/sheet-low.jpg) · [Sheet, High](../log/parked-cars/sheet-high.jpg)

## What the sheet shows

Each block has three rows. The back row is the road car as traffic draws it, the middle row is the same car parked, and the front row is the light form. The front row is nearest the camera, so it looks slightly larger.

- At 150 m, as close as a visitor can get, the light form keeps each car's outline, glass, wheels and two-tone paint. At 400 m it is hard to tell from the road car.
- At 60 m it is plainly simpler: flat sides, no lamp detail. Only a review camera gets that close.

**Recommendation: use the light form alone on both tiers.** The kit can swap in the road model close up (`closer`), but at 150 m that costs up to seven more draws for little gain. The swap has unit tests and has not been run in City.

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

This holds for a material that carries `RoadTraffic`'s own patch function. The key includes that function's source, so a retyped copy would not match. The kit does not provide that material yet.

**A plain material costs a program.** The first version used a plain `vehicleMaterial` and added one program on each tier. Every road-traffic layer in the test turns on `alphaHash` and adds a `tripOpacity` fade for cars leaving the board, which makes a different program. A control run with the plain material still adds exactly one, and the key differs in the `alphaHash` bit and the fade patch. To wire a place in:

1. Build a `vehicleMaterial(night, true)`, set `alphaHash`, and give it the *same* `onBeforeCompile` function as `RoadTraffic`. That patch needs a small shared export, which is **not written**; the mock-up borrowed it from the live material.
2. Share the traffic `night` uniform.
3. Give it four clipping planes. The count is part of the key. Traffic's own planes stop at the old board and would cut the malls' cars away.
4. `ParkedCars` sets `tripOpacity` to 1 on every car. Without it the cars vanish.

## Price

*Measured* means read from the renderer in the mock-up. *Computed* means counted from the kit.

### Lenox, roofs and surface lots together (computed)

| | Low | High | High, fuller |
| --- | ---: | ---: | ---: |
| Cars, roof + lot | 193 + 168 = 361 | 438 + 466 = 904 | 736 + 783 = 1,519 |
| Share of stalls | 11%, 9% | 25% | 42% |
| Added triangles | 45,206 | 114,938 | 193,250 |
| Added draws | 3 | 7 | 7 |
| Added programs, textures, shadow draws | 0 | 0 | 0 |
| Buffers, CPU and GPU copies | about 90 KB | about 220 KB | about 315 KB |

There are 1,752 roof stalls and 1,864 surface stalls. **The 904-car High is the one proposed.** The first shoot *measured* 337 cars, 42,108 triangles and 3 draws on Low, and 1,308 cars, 166,150 triangles and 7 draws on High: the same 125 to 127 triangles a car as here. The new counts wait for the reshoot. `ParkedCars` also keeps a matrix, a colour and a record per car in JavaScript, which was not measured.

### Each view against its spare

| View | Spare | With the cars |
| --- | --- | --- |
| Lenox at 150 m, Low | Strip ledger 776,905 of 1.5M triangles, 100 of 220 draws (measured at 420 m and 900 m; 150 m waits for the reshoot) | 822,111 and 103 (computed) |
| Lenox at 900 m, Low | The same ledger. The frame itself drew 139,673 triangles in 22 draws (measured) | 184,879 in 25 (computed) |
| Lenox at 150 m, High | Ledger 888,780, 104 draws (measured at 420 m and 900 m) | 1,003,718 and 111 (computed) |
| Lenox at 900 m, High | Frame 190,826 in 30 draws (measured) | 305,764 in 37 (computed) |
| Join camera, about 3.8 km from Lenox | 1,477,901 of 1.5M, 204 of 220 draws on Low (earlier strip measurement) | **0 cars, 0 draws**: all are past the 2 km reach. Without that cut, Lenox alone would break the cap |
| Phipps | Ledger 716,099 Low, 743,235 High, 98 draws (measured) | No stalls laid out yet: allow 12,500 triangles per 100 cars |
| Atlantic Station north-east, Low | 1,436,090 of 1,440,000. Both come from the unmerged Atlantic deck branch; this branch's budget file has no such row | 3,910 triangles: at most 31 cars, baked. No parked cars there now |
| Midtown Christmas, Low | 1,527,253 of 1,528,000, about 190 of 192 calls (budget file) | 747 triangles: at most 5 cars, baked. No parked cars there now, so **leave it empty** |
| Full board, High night | 495 of 495 calls, in the Atlantic deck branch's first timing, taken before its later cut | 0 draws, past the reach |
| Programs | Low 82 of 86. High 96 of 100, already inside the reserve that starts at 90 (measured) | None added, so the shared material above is required |

One mall is one set of draws, so every car within reach is submitted at 150 m as well as at 900 m.

- **Charge a lot to the strip ledger** when it is wired in. Otherwise its cars sit outside the 1.5M and 220 caps. The mock-up did not charge it.
- **Call `place(eye)` as the camera moves.** It drops cars more than 2 km away. There a car is under 2 px wide in a view 800 px high. A lot out of view costs no draw.
- **Bake cars into the building downtown.** `appendLightCar` writes a car into the building's own mesh: no draw, but about 22 KB a car over CPU and GPU (computed). Instancing suits the malls, where one draw covers hundreds.

## Places to replace, box by box

Counted by building each deck offline. The 266 sedans match the count from the running City. "After" uses the light bodies in Low's mix, 125 triangles on average.

| Place | Centre (x, z) | Cars now | Triangles now | After | How |
| --- | --- | ---: | ---: | ---: | --- |
| `landmark-deck.ts`, The Landmark's deck | in file | 16 boxes | 192 | 2,000 | Baked |
| `international-garage.ts` | 471, -614 | 10 boxes | 120 | 1,250 | Baked |
| `peachtree-international-deck.ts` | 333, -667 | 8 boxes | 96 | 1,000 | Baked |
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
| `kroger-725.ts`, Atlantic deck, Dillard's | | None found | | | Nothing to replace |

The eight `parking-deck.ts` decks were not in the issue. The added 9,428 triangles have not been split by view.

## Lots

- **Who parks where.** Four cars in five take the best stalls: near an entrance, then in clumps about 11 m across, then by chance. The fifth ignores the entrances, so a far lot is thin and not bare. One stall in eleven stays empty even in a full row, always singly.
- **Which way.** Three cars in ten stand nose out.
- **Paint.** Red is aimed at 1 in 12: 1 in 11 on Low's Lenox, 1 in 15 on High's. No two reds are within about 6 m. The rest is mostly white, silver, grey and black.
- **Obstacles.** No car stands on a lamp base or trunk. The caller passes them as circles; Lenox's come from the strip bake's own lists and the deck's lamp spacing.
- **Slope.** Given the ground, a car rests on its four wheels and tilts along and across.
- **Fit.** No car goes in a stall more than 40 cm too short for it, and a long one stands out into the aisle. Neighbours never match in both shape and paint.

The caller must not pass stalls that cross each other, as painted aisles do at their corners.

**The committed mock-ups are the first shoot.** They still show too many reds, some back-to-back cars up to 60 cm into each other, cars on lamps, level cars on slopes and empty front lots. They also use the old mall paving (`626b6c584`), not the corrected one merged in #1391. All of that is changed in the kit or the layout and waits for a reshoot.

Truth tier: `illustrative`. Key and About need that line when the first place is wired in. There is no on-screen label.

## Not checked

- Frame rate, load time, heap and the phone. Nothing here was timed.
- The strip-off scan and the full test suite. Both wait for the Studio lock.
- Phipps, Atlantic Station and Midtown with cars in them. Those rows are arithmetic.
- Snow, rain, and dawn or dusk.
- The R3 and Telluride, named in the issue, have no light body.
- The new layout has been checked in plan and by tests, not on screen.
- Entrances and surface-lot stalls are estimates laid over the painted lot, not surveyed.

## How the stills were made

A throwaway merge of `samsolomon/lenox-square-city`, `samsolomon/mall-paving` and this branch, with the strip on and Lenox's own box cars hidden. It was not pushed. Clock: Friday 8 January 2027, 14:04 and 21:11, clear. 1280 × 800.

| Still | `cam` |
| --- | --- |
| Garage roof | `2804,-10324,195,60,150` and `…,195,56,330` |
| Surface lot | `2618,-10524,150,60,150` and `…,150,56,330` |
| Whole mall | `2684,-10281,150,52,900` |
| Sheet | Lenox's empty east roof, bearing 170, 30° above level |
