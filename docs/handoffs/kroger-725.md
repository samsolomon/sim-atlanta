# Kroger at 725 Ponce

The Ford Factory worker owns branch `kroger-725`. Model head `46d6d5b3c` was measured against `c617bd7ed` from main. The coordinator owns the photo check and merge decision. [Branch pull request](https://github.com/samsolomon/sim-atlanta/pulls?q=is%3Apr+head%3Akroger-725) · [References, estimates, night lighting and cameras](../landmarks/kroger-725.md)

The S6 grocery now has a 10.8 m retail mass at both tiers. High adds the storefront, garage and its descending slab, loading shutters, roof plant and a trail porch attached to the office. The paved forecourt and porch walk use existing ground colours. The existing building draw carries both unlettered blue-and-white signs. Finished floor, glass subdivisions, roof units, ramp length, service doors and sign brightness are estimated. The aerial did not establish cart corrals. The owner's night photograph resolves lower glazing and plaza lights, but not individual garage fixtures.

[Parking approach, matched at 150 m](../log/kroger-725/ponce-lot.jpg) · [Trail porch and North Avenue end wall, matched at 150 m](../log/kroger-725/trail-porch.jpg)

| View | Programs, base → head | Draws, base → head | Triangles, base → head | Added triangles | Geometry MB, base → head |
|---|---:|---:|---:|---:|---:|
| High default | 99 → 99 | 193 → 193 | 3,787,870 → 3,787,870 | +0 | 208.4 → 208.4 |
| High night default | 99 → 99 | 222 → 222 | 3,797,647 → 3,797,647 | +0 | 208.4 → 208.4 |
| High board | 94 → 94 | 431 → 431 | 6,605,540 → 6,605,540 | +0 | 208.2 → 208.2 |
| High night board | 94 → 94 | 482 → 482 | 7,007,204 → 7,007,596 | +392 | 208.2 → 208.2 |
| Low S6 close | 83 → 83 | 64 → 64 | 1,014,110 → 1,014,100 | -10 | 156.2 → 156.2 |
| High night S6 close | 95 → 95 | 87 → 87 | 2,472,895 → 2,473,431 | +536 | 230.5 → 230.5 |

Low S6 close added +0.0 MB of geometry. Low east-walk peak heap was [348, 348, 348] MB on base and [348, 348, 348] MB on head. The medians were 348 → 348 MB (+0 MB).

The board views mounted 12 areas including downtown and did not mount S6. The two close views mounted S6. The +392 median night-board triangles are sample variation outside the modeled row. Calls and programs stayed level. Each of the three phone walks per revision started on the full board and finished with S3 resident.

The garage carve stays inside the grocery and clears both lanes on the real S6 terrain. The first image comparison with the opening-day photo exposed an unpaved gap between the storefront and lot, since corrected. At full night, the white stroke and blue field remain distinct at the normal orbit. The landing and skirt meet the trail-side ground.

The worktree used a release data copy and locally restaged east and Midtown row packs with `node scripts/stage-square-board.mjs` and its `--midtown` option. The base and head had separate `data:bake` runs and production builds. For deployment, run `pnpm data:bake`, rebuild `web/dist`, and deploy. The existing data sources suffice without a full `pnpm data` run.
