# Row seams: two rows on the phone, or a better far row

2026-12-12. Written as a plan only; nothing here went into release 48.

**Approved by Sam, 2026-12-12:** route A on Low plus the far bridge decks, behind `?east=1`, with
east-strip ceilings of 210 geometry, 400 peak heap and 370 settled. Openers stay at 190 and 340.
Keeping R16 (about 225 geometry) is **not** approved.

**Scope:** the east strip, which is still behind `?east=1`, so visitors without it see no change.
The 12 older areas are always built, so they have no built/far seams.

Tags: **M** measured, **D** derived, **E** estimated. Memory is MiB (the repo's "MB"). New readings
are on the release 47 bundle (`3a818972`), Low, 384×692, Studio headless, one run each. They are
not phone readings.

## Recommendation

**Build route A, but smaller than proposed: two east rows on Low, chosen as the pair either side of
the nearest row edge.** It does not need a 450–500 heap ceiling. About 400 is enough, and
**geometry is the limit that matters**. Then draw bridge decks in the far rows (cheap part of B2).

| | A: two rows built | B1: 150 m full-detail strip each side | B2: complete far rows |
| --- | --- | --- | --- |
| Extra geometry | +8 to +18 (M) | +3 to +9 for both (E) | about 1 (D) |
| Extra heap | +12 to +22 (M) | +4 to +12 (E) | about 1; +13 texture if the ground is also sharpened (D) |
| Extra draw calls | +9 to +13 (M) | about the same as A (E) | 0 (M, parkway decks) |
| Build work | small rule change | large: a new partial-row build | moderate |
| Seam you stand at | gone | pushed 150 m away | still there, but roads and bridges join |
| Still different | the far edges of the pair; two seams (below) | full detail stops in view | flat masses, painted-dot trees, no night windows |

B1 is the cheaper memory route: two 150 m strips are 36–52% of a row by area (E), so it would fit
under today's ceilings. I still wouldn't build it. It doesn't hide the edge: at a 495 m orbit, tilt
50, the frame reaches about 195 m past the target, and at 368 m, tilt 72, about 575 m (D, 22° lens,
flat ground). City also has no way to build part of a row (ground, decks, trees, carves and joins are
all per board), and draws don't shrink with area. If Sam rules out more memory, take B2, not B1.

## Route A in numbers

Standard east walk (`low-east-walk`: full board, then S1 → S3), one run each (M):

| Rules | Peak heap | Settled heap | Peak geometry | Draws |
| --- | ---: | ---: | ---: | ---: |
| Today (one row) | 350 | 325 | 174.6 | 58 |
| Two rows (ends S2 + S3) | 353 | 341 | **187.6** | 63 |
| Two rows, R16 also kept | 384 | 383 | **211.9** | 64 |
| Suite ceiling today | 355 | 340 | 190 | 435 |

("351" is this walk's working peak gate; the suite's peak ceiling is 355.)

**Cost of keeping the neighbour row**, two rows minus one at the same stop (M). The camera jumped
between row centres, with R16 not loaded and `&eastfree=1`, which switches off the heavy-row rule,
the R16 hold and the zoomed-out rule. Only the walk above ran under the real rules.

| Row kept | S2, S3 | S4 | S5 | S6, S7 | S8 | S9 |
| --- | --- | --- | --- | --- | --- | --- |
| Heap | +17 | +22 (dear) | +20 (dear) | +12 (cheap) | +15 | +17 |
| Geometry | +14 | +18 | +16 | +8 to +10 | +11 | +14 |

- S1 beside R16 costs +11 heap (M). S10 as the kept row and S11 alone were not separated.
- A third row would add +7 to +11 heap and +5 to +7 geometry (M). It reached 189.7 geometry at
  S3 + S4 + S5 (M). It isn't needed for this.
- A heavy pair from a full-board start could reach about 200 geometry (D: walk 187.6 plus the S4 +
  S5 excess over S2 + S3).

**Proposed ceilings, east-strip entries only:** geometry 190 → 210, peak heap 355 → 400, settled
340 → 370. Openers stay at 190 and 340, since no east row is built at open. Going to 450–500 heap
would add nothing by itself: what it could buy is keeping R16 or row 1 too, and there geometry
(about 225) is the limit.

### Which seams it fixes

The strip has 10 edges between east rows and 11 edges along x = 1800.

- **Fixed:** whichever of the 10 row-to-row edges you are near. At x = 1800, S2–S10 already have a
  built board to the west; a second east row covers both sides of a row corner.
- **Stay:** the outer edges of the built pair, one row (570–820 m) along. The rest of x = 1800 past
  the pair. S1/R16 and S11/row 1, because Low sends R16 and row 1 to white. Zoomed out past 5 km,
  one row only.
- **The two dear ones:** keeping R16 costs +42 settled heap and +24 geometry on the walk (M). Building row 1
  with R16 and east rows also held peaked at 368–384 heap (M, two static runs). **Leave these two**
  unless Sam wants geometry at 225.
- Two built rows are not joined to each other, only to their western board. Small edge faults
  remain, such as the MARTA deck step at S9/S10.
- R16 and row 1 also have white (not coloured) edges to the west boards until loaded. Not covered.

### What it needs from the residency owner (`city/stream/`)

Raising `eastCap` alone **does not fix it**. The cap keeps the most recently viewed rows, and
`mayBuildEast` lets only the chosen row build. Walking S6 → S7, you reach the S7/S8 edge holding
S6 + S7, and S8 builds only after you cross.

1. When the target is within 300 m (`rowReachM`) of a row edge, permit and keep the row across it.
2. Don't let `heavyRowMB` (20) evict that partner. This bites mainly on High; on Low the measured
   rows added at most 18.4, with S4 closest to the line.
3. Set Low's cap to 2 (in `city.ts`). This also turns on the zoomed-out rules that only High uses.
4. Tests in `stream-city.test.ts`.

Coordinate first: `origin/samsolomon/east-large` (3 unmerged commits, 12-09) edits the same file.
The tile-tree plan intends to delete this stopgap, so keep the change small.

### Other costs

- **Textures:** +3.7 per row on Low (M). About 29 on High (M, `desktop-headroom.md`).
- **Load time:** none at open. Rows build only when wanted.
- **Hitches:** a swap took about 1.0–1.3 s on the Studio (M, `far-rail-cost.md`). Phone build time
  for an east row is unknown. Building ahead at 300 m hides more of it, but pacing along an edge
  may rebuild; keep a hysteresis band. On desktop, more rows meant fewer rebuilds (M).
- **A16:** the 12-09 sweep (`ref/device-gate/a16-768.jsonl`) hit its nearest cliff at geometry
  +128 MiB (stated safe +64). JS heap ran to +704 and the tab died at +768 (M). The two-row walk
  is about 20 geometry over the roughly 170 opener that sweep started from, a heavy pair about 30
  (D), both inside +64. Keeping R16 as well (about 40) eats most of it.
- **iOS/Safari:** we have no tab limit, published or measured. Unknown on the iPhone 15 Pro.
- **Lower-end Android:** no device and no data. If wanted, keep one row where
  `navigator.deviceMemory` is low (`core/device-tier.ts`; Chrome only).

### High (the parked S10 question)

High already keeps two rows, by the same recency rule, so it has the same seam. At x 1890, z 273
it builds S9 and leaves S10 far, 7 m away. Holding S10 too: +10 draws, +0.48M triangles, +23
geometry (M, `far-rail-cost.md`). Change 1 above fixes it. The heavy-row line also sends S2–S5 and
S10 away before a neighbour builds, so 7 of the 10 row edges show a seam from the heavy side.
Removing that needs heap 460 → about 500 (pairs peaked 462–471, M, build log) and geometry 300 →
about 330 (308 seen while moving, M). The full-board draw budget is unaffected.

## Route B2, the part worth doing next

The far rows already draw rail, and Freedom Parkway's decks in S7 and S8. Extend those decks to
every east bridge: 83 road-bridge ways, about 4.6 km (M, row `context.json`). S8's decks are
150 KB, so all rows are about 0.5–1 (D), merged into the existing draw, with 30–60 ms of sliced
build per row on the Studio (M, S8). Only about ten way-ends touch a row edge; start there. Expect
some to need their own ground work, as Freedom Parkway did twice. This helps every seam, including
the ones A leaves. It does not make a far row look built.

**Corrected 2026-12-12 (PR 3):** most of the 83 ways are footways and paths, which far decks skip, or
stand under 2 m and read as paving. The real gap was 8 road bridges in S1, S3 and S8, dropped by the
bake's seam gate. No row-to-row edge gains a deck, so this does not help the seams themselves.

## What to do first, and how to measure

1. **Switch only:** let `&eastcap` and `&eastfree` apply on Low under `?perf`, and add a perf route
   that crosses the S4/S5 and S7/S8 edges. The current walk stops at S3.
2. **iPhone 15 Pro** (docs/perf.md, manual device gate over Tailscale, timed lock). Alternate
   `…&east=1&perf=run&motion=route:eastwalk` with and without `&eastcap=2`, twice each, then the
   new route. Run five times in one tab and check for a reload (the sheet's check; "prev run died" only
   covers a tab killed before `ready`).
   **Pass:** no reload, worst frame gaps and FPS no worse, rows mount before the edge.
   **It can't measure** heap, long tasks or process memory: Safari exposes none of them.
3. If it passes, make the rule change. Check `test:perf` with the new ceilings, and matched stills
   at both Parkway cameras, S9/S10 and S4/S5. No seam stills were taken for this plan.
4. **A16 when it is back:** the same URLs with `--mode android`. It gates the geometry rise.

## Sources for borrowed numbers

| Numbers | Source | Base commit |
| --- | --- | --- |
| New heap, geometry and draw readings | this plan | `3a818972` |
| Opener geometry (BofA 168.5) | `docs/perf.md`, Budgets | `2695332f` |
| High row textures, rebuild counts | `handoffs/desktop-headroom.md` | off `7fdfe9931` |
| Swap time, S9/S10 camera | `handoffs/far-rail-cost.md`, "Residency diagnosis" | added in `4c5f1b887` |
| High pair peaks 462–471, 308 moving | `build-log.md` 12-08, `handoffs/desktop-headroom.md` | #896 `62c9e660`; `7fdfe9931` |
| S8 far decks | `handoffs/far-parkway-bridge.md` | `33165fde4` |
| A16 cliffs | `ref/device-gate/a16-768.jsonl`, 2026-12-09 | build not recorded |

Raw readings and the measuring script: `~/Developer/ref/codex-batch/seams-plan/`. The script ran a
copy of the release bundle patched to allow a Low cap (`bundle-patch.diff`).
