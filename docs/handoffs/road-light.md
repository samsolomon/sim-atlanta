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
road light. `strip_road.py` takes a lit GA 400 off again, so with the overlay on, GA 400 is unlit.

**Where lamps stand.** A street lamp over a drawn deck or a GA 400 wall bank now carries that
surface's height in `street-spots.json`. 24 lamps do, all on banks; until now their posts stood on
the cut terrain under the bank, up to 16 m down. [Previous head and now](../log/road-light/lamps-seated.webp).
Signal heads still stand on the terrain, so those on the Lenox deck and banks are still low.

`tile_strip_audit.py` now holds every lamp the pack draws to its surface: each post read from the
strip meshes and each street lamp must stand on the terrain, on a bank the pack itself carries, or on a deck. It runs
on a pack, not in CI; with the previous lamp list it fails on 24 lamps.

## Cost

One world on main 859dba34a, packed with and without the light. Join peaks: two runs of each arm.

| | Without | With |
|---|---:|---:|
| Triangles added by splitting, all High squares | 0 | 12,762 |
| High decoded bytes, all squares | 52,333,524 | 52,560,046 (+0.23 MB) |
| Join peak, High, R16: triangles, draws, programs | 2,424,245, 207, 98 | the same |
| Join peak, High, S1/S2, 2027-03-30: triangles, draws | 1,860,405, 149 | 1,860,978, 149 |
| Join peak, High, S1/S2, 2026-12-25: triangles, draws | 1,829,325, 149 | the same |

No new program, draw or texture. One earlier run peaked at 2,215,481 triangles and 165 draws. That is
City's `children` detail job (386,156 triangles, 16 draws) still staging while both east squares are
resident: 1,829,325 + 386,156. It is timing, not the light: it did not recur in eight runs, and the
resident list is the same with and without.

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

## State (bake 3, no GO yet)

**Code head:** `c1bfaf5cf`; only docs changed after it. Local: the coordinator pushes; PR #1442 is still at
`bdd445d4d`.

**Not yet written up:** the cost table is from main 859dba34a. Join peaks on `c1bfaf5cf`: run 1 matched
it except R16 High on 2026-12-25 (2,279,325 triangles, 207 draws, both arms); run 2 is in the check
folder (`probe-off4.jsonl`, `probe-on4.jsonl`), still to be read and compared with the resident list.

**Left:** read run 2 into the cost table; one full Codex review of the whole lighting function, not of a delta, before any GO. After any
code change, rerun the checks above, the join peaks (two runs of each arm, both dates) and the stills.

**For the PR body:** the two known items below, the unseated lamp as plausible, and the build-log entry
under a "Build log" heading (never edit `docs/build-log.md`). Traffic work also touches
`street-lamps.ts` (signal heads only); whoever opens a PR second rebases.

## Deploy

`pnpm data:bake`, a web rebuild and a new strip pack. An older pack still works and shows no road
light.
