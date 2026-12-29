# Downtown Low views · 29 December 2026 · Refs #1390

Codex owns `samsolomon/downtown-row-cull`. The Studio lead owns integration. The live City board changes on Low. Rebuild with `pnpm data:bake` and a fresh web build. No strip or admission changes.

## Where the work went

A 2.8 km row can touch the box around the eight camera corners while sitting wholly above the picture. Low now tests the six camera planes against padded local mesh bounds on North Band, South Band and Midtown South, Central and Upper. Whole batches skip colour and ink. Shadow depth, picking, visibility and the active draw range survive. The existing Brookwood rows keep their cheaper box test. An Atlantic Station building can already own a hook, so registration is idempotent.

At 384 × 692 on 14 December 2026 at 14:00 Atlanta, the three cached comparisons gave these counts. The staged feed had no trains on this date.

| Camera | Before triangles / calls | After triangles / calls |
|---|---:|---:|
| International garages 400,−640,0,55,300 | 2,155,990 / 117 | 1,043,122 / 63 |
| The Landmark 950,−705,0,50,150 | 2,107,921 / 113 | 1,028,145 / 62 |
| West 400,−645,270,38,300 | 1,074,554 / 58 | 745,030 / 44 |

The first camera sits against a wall. Keep it as a cost check. The views below show the surrounding blocks from farther out.

## Verification

A private camera build rendered each view twice in the same frame with just the five new row hooks switched off and on. [All 226 original pairs](../log/downtown-row-cull/pairs.csv) matched byte for byte, including High controls. Each tier included three cached stills, six shadow refreshes, a 24-frame turn in 15° steps and 16 fast turns in 135° steps at each site, then a 24-frame drag. The fast turns also varied the tilt. Frame readback slows playback. This checks coverage during motion. No phone test.

TypeScript and 61 tests in seven suites passed. The two timed test:perf entries use 28 December at 14:00 with 25 scheduled trains and all 12 areas. The garages measured 1,021,474 triangles, 64 calls, 138.3 MB geometry and 286 MB heap after GC and peak. The Landmark measured 1,002,201 triangles, 61 calls, 139 MB geometry and 287 MB after GC and peak. The ceilings are 1,070,000 and 1,050,000. These runs exclude the proposed parked cars.

## Matched cameras

Both use the same targets as the gates, with bearing 290°, tilt 60° and a 760 m orbit. Counts are from this wider view. The four uncompressed frame pairs matched before WebP encoding.

| Site and tier | Before | After | Triangles before → after |
|---|---|---|---:|
| Garage Low | ![garage low before](../log/downtown-row-cull/garage-low-before.webp) | ![garage low after](../log/downtown-row-cull/garage-low-after.webp) | 1,345,506 → 1,054,196 |
| Landmark Low | ![landmark low before](../log/downtown-row-cull/landmark-low-before.webp) | ![landmark low after](../log/downtown-row-cull/landmark-low-after.webp) | 1,316,587 → 1,316,587 |
| Garage High | ![garage high before](../log/downtown-row-cull/garage-high-before.webp) | ![garage high after](../log/downtown-row-cull/garage-high-after.webp) | 2,219,611 → 2,219,611 |
| Landmark High | ![landmark high before](../log/downtown-row-cull/landmark-high-before.webp) | ![landmark high after](../log/downtown-row-cull/landmark-high-after.webp) | 2,393,839 → 2,393,839 |
