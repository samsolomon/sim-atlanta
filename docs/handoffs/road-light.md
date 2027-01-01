# Night light on the strip's roads, High · 29 December 2026 · Refs #1309

Branch `samsolomon/road-light-pr`, from `main`. Strip only.

**What it does.** `lightRoad` (`compact.mjs`) splits High's road triangles at strip bake, by
longest-edge bisection so no crack opens, only where straight shading between corners misses the
lamp pool by more than 0.1. Each vertex keeps its light in `aBase`; `facade.ts` adds it at night,
on strip builds only. Only upward faces take light, from lamps within 4 m of their height and on the
same deck level, or within 1 m of the lamp's height (a deck and the road running onto it).
An edge on a square's boundary with a lamp in reach is first cut to 3 m, from the edge and the lamps
alone, so both sides of a seam match; a test sweeps every edge two GA 400 or I-85 squares share. Decks are read as drawn
(`decks-drawn.json`; rerun `decks.py` after changing a deck). Asphalt is lifted to 0.4, or its pool is black.
GA 400 and I-85 go through the same code; I-85 has almost no lamp near it (6 triangles). Low has no
road light. High's third and fourth squares wear Low's detail, so every square with GA 400 or I-85 has an
`outer` mesh with High's road in it; the audit holds that mesh's road to High's, vertex for vertex.
`strip_road.py` takes a lit GA 400 off again, so with the overlay on, GA 400 is unlit.

**Where lamps stand.** A street lamp over a drawn deck or a GA 400 wall bank now carries that
surface's height in `street-spots.json`. 24 lamps do, all on banks; until now their posts stood on
the cut terrain under the bank, up to 16 m down. [Previous head and now](../log/road-light/lamps-seated.webp).
Signal heads still stand on the terrain, so those on the Lenox deck and banks are still low.

`tile_strip_audit.py` now holds every lamp the pack draws to its surface: each post read from the
strip meshes and each street lamp must stand on the terrain, on a bank the pack itself carries, or on a deck. It runs
on a pack, not in CI; with the previous lamp list it fails on 24 lamps.

## Cost

One world on `c1bfaf5cf` (main 9d474425a merged), packed with and without the light. Join peaks: two runs of each arm.

| | Without | With |
|---|---:|---:|
| Triangles added by splitting, all High squares | 0 | 12,762 |
| High decoded bytes, all squares | 52,333,524 | 52,560,046 (+0.23 MB) |
| Join peak, High, R16, 2027-03-30: triangles, draws, programs | 2,424,245, 207, 98 | the same |
| Join peak, High, R16, 2026-12-25: triangles, draws, programs | 2,279,325, 207, 98 | the same |
| Join peak, High, S1/S2, 2027-03-30: triangles, draws | 1,860,405, 149 | 1,860,978, 149 |
| Join peak, High, S1/S2, 2026-12-25: triangles, draws | 1,829,325, 149 | the same |

No new program, draw or texture. One earlier run peaked at 2,215,481 triangles and 165 draws. That is
City's `children` detail job (386,156 triangles, 16 draws) still staging while both east squares are
resident: 1,829,325 + 386,156. It is timing, not the light: it has not recurred. In the two runs of each
arm on `c1bfaf5cf`, peaks and resident lists repeat, the lists match with and without, and Low's peaks
are the same with and without.

## Checks

- Each lamp lights from the height it is drawn at: a baked post's stored height, a seat, or else the
  drawn ground's triangles.
- Rerun on `c1bfaf5cf` (main 9d474425a merged): `tsc`, strip-off (44 outputs, 0 leaks), `pnpm test` (web
  4,076 passed, 22 skipped; worker 31), pipeline tests (55, 1 skipped), `tile_strip_audit.py`, seam 0.000.
- A test permutes face order and corner order on the 79 edges two GA 400 or I-85 squares share.
- [High, 9:11 PM, without and with](../log/road-light/high-night-before-after.webp): Peachtree Park,
  the Lenox bank lamp, the Lenox deck, a square seam, Buckhead Village. Lit pools end in a straight
  edge where the lit road surface stops (Lenox deck and bank). Deck tops with no lamp stay dark.
  Buckhead Village's streets are not road-kit roads and look unchanged.
- The unseated lamp at (2281.5, -10450.6), High and Low: its pool is where the ground's is (plausible,
  checked from above and from the side; the `cam=…,0,65,150` view looks into a wall and shows nothing).
- No phone has run it.

## Fixed on the way, and known

- A negative road light raised to a power was NaN in the facade shader: a black 7 by 7 pixel block
  on GA 400, day or night. It is clamped.
- Known: lane lines and edge strips are long triangles (up to 18.7 m), lit about 0.15 at one end and 0 at
  the other, so a faint pale strip runs past a pool along the markings. It is within the 0.1 split
  threshold. Visible on GA 400 in the seam view.
- Known: a face that halves to no area is dropped, a wall sliver about 1 cm thick.

## Third and fourth squares (round 1 fix, `b6d033948`)

The review of `c7d61ae85` found those two slots drawing Low's unlit road. [Without, before and after](../log/road-light/third-square.webp),
High night, `cam=2150,-10450,0,45,300`.

| High, third or fourth place | Triangles | Mesh bytes |
|---|---:|---:|
| 0/40/26 | +1,846 | +29,562 |
| 0/40/27 | +298 | +4,908 |
| 0/41/26 | +28 | +450 |
| 0/41/27 | +2,349 | +38,262 |
| 0/41/28 | +3,652 | +58,512 |
| 0/41/29 | +2,475 | +39,802 |

Against Low's mesh, which those slots drew before. The High join peaks do not move: the measured routes hold
no GA 400 square there. Low's triangles and draws are the same; its index names six more meshes, +2,491 bytes
(+716 compressed), which shows as +12,656 bytes at the join peak. The pack is 3.3 MB larger on the server than
without the light.

Rerun on `b6d033948`: `tsc`, strip-off (0 leaks), `pnpm test` (web 4,076, worker 31), pipeline tests (56, 1
skipped), audit, seam 0.000, `strip_road.py` over the new pack, join peaks twice per arm on both dates. The
unlit arm is the merge-base's bake (main 9d474425a).

## State: held, not in the next strip rebuild (31 December 2026)

**The light does not show in a release build.** Releases build with the road overlay (`strip_road.py`,
`CITY_STRIP_ROAD=1`), which takes the lit GA 400 out of every near square and draws a corridor road with no light. On
the checked pack, lit road vertices go from 5,706 to 8 (I-85 only). Every join figure and still above was taken without
the overlay; running the overlay only showed that it completes.

**Decided:** keep #1442 out of the combined rebuild with #1542 and #1586. No GO. The 24 reseated lamps wait with it.

**To ship it:** light the corridor road. Not designed or priced. Its packet is shared by Low and High, so High needs a
packet of its own or Low pays the bytes. Then take the join peaks and stills on an overlay build.

## Deploy

`pnpm data:bake`, a web rebuild and a new strip pack. An older pack still works and shows no road
light.
