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

- On main 859dba34a: `tsc`, `CHECK_STRIP_OFF=1 build:app` (0 leaks), `pnpm test` (web 4,067 passed,
  22 skipped; worker 31), pipeline tests, `tile_strip_audit.py`, and the seam check on GA 400 and
  I-85 (0.000).
- Each lamp lights from the height it is drawn at: a baked post's stored height, a seat, or else the
  drawn ground's triangles. The numbers above and the stills predate this; rerun them.
- A test permutes face order and corner order on the 79 edges two GA 400 or I-85 squares share.
- [High, 9:11 PM, without and with](../log/road-light/high-night-before-after.webp): Peachtree Park,
  the Lenox bank lamp, the Lenox deck, a square seam, Buckhead Village. Lit pools end in a straight
  edge where the lit road surface stops (Lenox deck and bank). Deck tops with no lamp stay dark.
  Buckhead Village's streets are not road-kit roads and look unchanged.
- No phone has run it.

## Fixed on the way, and known

- A negative road light raised to a power was NaN in the facade shader: a black 7 by 7 pixel block
  on GA 400, day or night. It is clamped.
- Known: a face that halves to no area is dropped, a wall sliver about 1 cm thick.

## State for whoever picks this up (bake 3, no GO yet)

**Code head:** `851f9f088`; only this handoff changed after it. It is local: the coordinator pushes, and
PR #1442 is still at `bdd445d4d`. Main is merged up to `859dba34a`.

**Done:** the code and unit tests; `tsc` and the two affected test files at `851f9f088` (38 pass); a Codex
review of that last commit (no confirmed finding).

**Left, in order** (heavy runs go through the Studio performance lock, `docs/perf.md`):

1. Rerun on the final head: `pnpm data:bake`; one strip world (`tile_strip.py`) packed with and without
   the light (`strip-bake.mjs`, this branch's and `origin/main`'s); `tsc`; `CHECK_STRIP_OFF=1 pnpm
   --dir web build:app` (0 leaks); `tile_strip_audit.py <pack> <tile index>`; the seam check; join peaks,
   two runs of each arm on both dates, with the resident list; `pnpm test`; pipeline tests
   `test_tile_strip`, `test_strip_street_spots`, `test_strip_road` with `STRIP_WORLD` set.
2. Stills with and without, High, day and night: Peachtree Park, the bank lamp, the Lenox bank and
   deck, Buckhead 250 m, a square seam, Buckhead Village. Open and caption each.
3. Night, High and Low, of the unseated lamp at (2281.5, -10450.6), which is within 1 m of a GA 400 road
   vertex, so the drawn height could move its pool across the 4 m cut:
   `/?view=city&q=high&clean&speed=0&t=2026-12-29T21:11:00-05:00&cam=2281.5,-10450.6,0,65,150`. If it looks
   right, list it in the PR body as plausible.
4. Update the cost table, checks and the before/after image here; report the head to the coordinator.
5. One full Codex review of the whole lighting function, not of a delta, before any GO.

**For the PR body:** the thin-face sliver under "Fixed on the way, and known", and the build-log entry
under a "Build log" heading (never edit `docs/build-log.md`).

## Deploy

`pnpm data:bake`, a web rebuild and a new strip pack. An older pack still works and shows no road
light.
