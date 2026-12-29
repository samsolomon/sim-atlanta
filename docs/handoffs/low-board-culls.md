# Low board culls · 29 December 2026 · Refs #1390

The 3,328-view sweep found 26 cached medians above 2,060,000 after the garages fix. From `400,-2200,45,70,540`, a single office building nearly fills the frame. The renderer was still submitting whole neighbourhoods.

## What was in the count

The original 2,794,709 included 673,126 without an owner. The profiler remembered the first draw, sometimes before a section was registered. A repeat resolved ancestry on every draw. All named totals matched. The missing group came back at 677,758, a difference of 4,632 that the aggregate log cannot explain.

- East S4 contributed 258,400 and S5 another 228,837. Together these included 239,248 trees (89,264 ink), 183,795 terrain, 2,626 skirts, 49,484 yards, 10,842 buildings and 1,242 decks.
- The other 190,521 came from embedded rails and decks 59,571, east far forms 50,060, lamp posts and heads 52,160, freight 13,548, piers 7,392, signals 6,168, cars 1,516 and miscellaneous draws 106.

On Low, fixed boards, skirts, building batches, yards, trees and lamp batches now use both tests. A draw can fall beyond a camera plane, or the camera volume can lie entirely beyond a face of the row. A metre of padding protects edges. Restore the range after each colour or ink submission. Leave shadows, picking, moving actors, host admission and High alone. Recompute instance bounds on count changes, published matrix edits or an explicitly discarded box. The regression test exercises all three states of a tree moving into view, disappearing and returning.

## Verification

Use an untimed Studio ticket for `pnpm data:bake` then `node web/scripts/low-grid.mjs OUTPUT.json` from the repo root with a new output file. The script makes a disposable visitor build with a camera hook, then sweeps 104 targets at 384 × 692 on Low, 8 January 2027 at 14:00 Atlanta, clear. Eight headings 45° apart, tilts 45° and 70°, orbits 150 and 540 m. Each sample takes the median triangle count of three frames with the shadow map held fixed. The output includes all counts and draw groups. This samples a grid, not every point or heading. Compare [the original 26](../log/low-board-culls/overages.csv).

[189 same-frame pairs](../log/low-board-culls/pairs.csv) changed zero pixels. They include the original 26 on Low day and night and a High day control, fast turns, two approach poses and shadow refreshes. For each pair a private build switched between the previous and new hooks without moving actors. At the original worst pose Low daytime went from 2,301,938 to 1,370,997 and 106 to 77 calls. The same cut saved 930,941 triangles during a shadow refresh. The night pair went from 2,326,587 to 1,388,794. High held at 4,001,178. The approach changes which sections are resident, so compare within each pair. The matching PNGs were byte-identical. One copy of each view follows. The High framebuffer includes the blurred panel backgrounds before the labels are composited.

| Low afternoon | Low night | High control |
|---|---|---|
| ![Low day](../log/low-board-culls/low-winter.png) | ![Low night](../log/low-board-culls/low-night.png) | ![High](../log/low-board-culls/high-winter.png) |

TypeScript and 17 focused tests passed. No phone run. Keep the same before and after at `400,-2200,45,70,540` on the device list. The [strip opening comparison](strip-low-opening.md) used the older pre-garage builds. The current change affects live Low submissions and does not lower the fixed shared-host allowance.

## Final counts

All 3,328 requests landed. None exceeded 2,060,000. The old worst came back at 1,371,093. The new largest median was 2,004,479 at `400,-5700,135,70,540`. No grid pose needs a cheaper distant form for this ceiling.

The separate untimed `test:perf` run passed with zero retries. The new southeast guard measured 2,001,124 against 2,010,000, with 85 calls, 166.9 MB geometry, 335 MB heap after collection and 336 MB peak. International garages measured 1,020,388 and The Landmark 1,002,201. Both shader sweeps compiled zero programs after ready. No frame-time claim.
