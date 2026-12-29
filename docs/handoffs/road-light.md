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

Triangles and bytes: one world at main 2de7f0bfd, packed with and without the light. Join peaks:
before that merge.

| | Without | With |
|---|---:|---:|
| Triangles added by splitting, all High squares | 0 | 12,624 |
| High decoded bytes, all squares | 52,333,524 | 52,557,216 (+0.22 MB) |
| Join peak, High: triangles, draws, programs | 2,424,245, 207, 98 | the same |
| S1/S2 peak, High, one date: triangles | 1,860,155 | 1,860,870 |

Low's join numbers are unchanged. No new program, draw or texture.

## Checks

- `pnpm test`: web 4,022 passed, 22 skipped; worker 31.
- `tsc` and `CHECK_STRIP_OFF=1 build:app`: 44 outputs, 0 leaks.
- Fresh world and pack: `tile_strip_audit.py` and `test_tile_strip.py` pass, and `strip_road.py` builds the
  overlay from the lit pack (unstaged, with a stand-in `pin.json`).
- The join budget last ran and passed at 5a8b3db91, before the rim fix and the #1439 merge.
- [High, 9:11 PM, without and with](../log/road-light/high-night-before-after.webp): GA 400 at
  Peachtree Park, two bank lamps, the Lenox deck and Buckhead Village.
- The stills predate the seam and drawn-deck changes.
- No phone has run it.

## Open (bake 3 proposed)

- **Visit order.** `lightRoad`'s boundary pass walks the edge keys once, so a half edge it has
  already visited is skipped when a later split gives it a new triangle. With a face that has a
  corner at that midpoint, two squares can then shade a seam differently. Planned change: a worklist
  that every new triangle feeds, run until no lit boundary edge longer than 3 m is left.
- **Permutation test, to write with it.** For each of the 158 edges two GA 400 or I-85 squares share:
  a lamp on the edge, a thin wall on one side with its third corner at the midpoint, the half
  point and the quarter points (so a visited key can gain a triangle later). Bake both squares with
  the faces shuffled (seeded) and each triangle's indices rotated, over several seeds. Require the
  same boundary points and light from every order and from both sides, and no lit boundary edge
  longer than 3 m. It must fail on the one-pass loop.
- **Thin faces.** A half that rounds to no area is dropped: a wall sliver about 1 cm thick.
- **Join peak.** High S1/S2 on 2027-03-30 peaked higher with the light in one run; see the PR.
- Stills of the current head, with lamp ends and gaps captioned, and a phone run.

## Deploy

`pnpm data:bake`, a web rebuild and a new strip pack. An older pack still works and shows no road
light.
