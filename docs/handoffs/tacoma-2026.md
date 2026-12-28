# Tacoma, 2026 shape: silhouette sheet (step 1)

Refs #1071. Study, photo links, stills and cost: [road-tacoma.md](../road-tacoma.md).

- **Modelled:** 2026 Toyota Tacoma TRD Sport, Double Cab, 5 ft bed, 4x4.
- **Price:** City adds 0 triangles, 0 draws, 0 programs, 0 textures and 0 heap on both tiers, in every view. Lab geometry: High 1,942 triangles, Low 670, City form 386.
- **Price of the finished truck (projected, not built):** about 730 Low and 430 City triangles with lamps and grille, over the 700 and 390 test caps. Planned cuts: draw only the two visible faces of each wheel housing (saves about 16) and drop Low's cab-to-bed line and door pillar, plus more trimming in City.
- **Visitors:** the Model Lab's `midsizePickup` entry shows the new silhouette once merged, so it should not merge before the detail pass. City, East Portal and the art-map atlas are unchanged.
- **Waiting on:** the lead's reply to the sheet. No paint, lamps, grille or City work before it.
- **Still to do:** lamps, grille, door handles and shut lines, rear step bumper, hood scoop, wheel face, paint list check, night view, add the truck to the shared tests in `road-cars.test.ts`.

**Checks:** `tsc` clean; vitest for `road-tacoma`, `road-cars` and `src/models` passed (285 tests); the `CHECK_STRIP_OFF=1` app build passed. `road-tacoma.test.ts` covers size, bed depth, side gaps and budgets.

**Not checked:** the browser tests in `web/tests/`, night, a phone.

**Perf lock:** untimed jobs: `tacoma-stills` twice (9 s of work each, about 18:22 and 18:37, -05:00) and `tacoma-checks` once (about 18:56). Earlier `tsc` and vitest runs, up to 18:22, ran outside the lock.
