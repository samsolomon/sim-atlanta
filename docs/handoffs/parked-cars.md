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

### Lenox, roofs and surface lots together (measured)

| | Low | High |
| --- | ---: | ---: |
| Stalls | 1,752 roof + 1,271 lot | the same |
| Cars | 210 + 127 = 337 | 736 + 572 = 1,308 |
| Added triangles | 42,108 | 166,150 |
| Added draws | 3 | 7 |
| Added programs, textures | 0 | 0 |
| Added shadow draws | 0 (cars cast none) | 0 |
| Memory, CPU and GPU copies (computed) | about 85 KB | about 280 KB |

The shares used were 12% of roof and 10% of lot stalls on Low, 42% and 45% on High. A car averages 125 triangles on Low and 127 on High, plus 80 bytes in each of the CPU and GPU buffers. The memory row counts buffers only. `ParkedCars` also keeps a matrix, a colour and a record per car in JavaScript, which was not measured.

These figures are from the first shoot. Placement has changed since (see Lots), so the reshoot may move the counts slightly.

### Each view against its spare

| View | Spare | What fits |
| --- | --- | --- |
| Lenox, Low, 420 m | Strip ledger 776,905 of 1.5M triangles, 100 of 220 draws (measured) | All 337 cars: 819,013 triangles, 103 draws (computed: the mock-up did not charge the ledger) |
| Programs | Low 82 of 86. High 96 of 100, already inside the reserve that starts at 90 (measured) | None, so the shared material above is required |
| Strip at its heaviest, Low | 1,477,901 of 1.5M, 204 of 220 draws (earlier strip measurement) | **Not all of Lenox.** 22,099 triangles is about 176 cars |
| Phipps | Ledger 716,099 Low, 743,235 High, 98 draws (measured) | Room for cars. No stalls laid out, so no count: allow 12,500 triangles per 100 |
| Atlantic Station, `low-atlantic-ne` | 1,436,090 of 1,440,000. Both come from the unmerged Atlantic deck branch; this branch's budget file has no such row | 3,910 triangles, about 31 cars |
| Midtown, `low-christmas-midtown` | 1,527,253 of 1,528,000, about 190 of 192 calls (budget file) | 747 triangles: about 5 new cars, or 35 swaps of existing sedans. Two draws, fewer than Low's three shapes |
| High night, full board | 495 of 495 calls, in the Atlantic deck branch's first timing, taken before its later cut | Probably no spare draw, so hide the lots at that range |

Three rules follow:

- **Charge a lot to the strip ledger** when it is wired in. Otherwise its cars sit outside the 1.5M and 220 caps.

- **Hide a lot when it is far away or out of view.** The kit's meshes are never frustum culled, so every shape is a draw while it is mounted. Lenox's cars must be off at the strip's heaviest view and on the full board.
- **Bake cars into the building downtown and in Midtown.** `appendLightCar` writes a car into the building's own mesh: no draw, but about 22 KB a car over CPU and GPU (computed). Instancing suits the malls, where one draw covers hundreds.

## Places to replace

| Place | Now | With the kit |
| --- | --- | --- |
| Lenox and Phipps roofs | Boxes, High only | Instanced |
| `landmark-deck.ts` | 16 boxes, 12 triangles each | Baked |
| `international-garage.ts` | 10 boxes | Baked |
| `peachtree-international-deck.ts` | 8 boxes | Baked |
| `marchon-parking.ts`, `peachtree-260-parking.ts` | Old sedan, 104 triangles | Baked |
| `vignette/parking-deck.ts`, **not in the issue** | The same old sedan on ordinary mapped decks | Baked |
| `kroger-725.ts` | No parked cars found | Nothing to replace |
| East Portal | Shaped road models since #1352 | Already done; could take the light form |
| Atlantic deck, Dillard's | A search found no parked cars | New cars only |

City builds 266 old sedans and 34 boxes. Swapping all of them adds about 9,400 triangles across the whole map (computed) and no draws. It has not been split by view, so check Midtown first.

## Lots

Four cars in five take the best stalls: near an entrance, then in clumps about 11 m across, then by chance. The fifth ignores the entrances, so a far lot is thin and not bare. Three in ten cars back in. No car goes in a stall more than 40 cm too short for it, and a long one stands out into the aisle. Neighbours never match in both shape and paint. About 11% of cars are red, 56% are light and 18% dark by weight.

The first shoot parked 5% to 7% of back-to-back pairs up to 60 cm into each other. That is fixed and tested. **The committed mock-ups still show it** until they are reshot.

The caller must not pass stalls that cross each other, as painted aisles do at their corners.

Truth tier: `illustrative`. Key and About need that line when the first place is wired in. There is no on-screen label.

## Not checked

- Frame rate, load time, heap and the phone. Nothing here was timed.
- The strip-off scan and the full test suite. Both wait for the Studio lock.
- Phipps, Atlantic Station and Midtown with cars in them. Those rows are arithmetic.
- Snow, rain, and dawn or dusk.
- The R3 and Telluride, named in the issue, have no light body.
- Cars do not avoid lamp posts or trees. They stand level on sloping ground.
- Entrances and surface-lot stalls are estimates laid over the painted lot, not surveyed.

## How the stills were made

A throwaway merge of `samsolomon/lenox-square-city`, `samsolomon/mall-paving` and this branch, with the strip on and Lenox's own box cars hidden. It was not pushed. Clock: Friday 8 January 2027, 14:04 and 21:11, clear. 1280 × 800.

| Still | `cam` |
| --- | --- |
| Garage roof | `2804,-10324,195,60,150` and `…,195,56,330` |
| Surface lot | `2618,-10524,150,60,150` and `…,150,56,330` |
| Whole mall | `2684,-10281,150,52,900` |
| Sheet | Lenox's empty east roof, bearing 170, 30° above level |
