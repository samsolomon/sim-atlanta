# Tacoma, 2026 shape: silhouette sheet (step 1)

Refs #1071. Study, photo links, stills and cost: [road-tacoma.md](../road-tacoma.md).

- **Modelled:** 2026 Toyota Tacoma TRD Sport, Double Cab, 5 ft bed, 4x4.
- **Price:** City adds 0 triangles, 0 draws, 0 programs, 0 textures and 0 heap on both tiers, in every view. Lab geometry: High 1,942 triangles, Low 670, City form 386.
- **Visitors:** the Model Lab's `midsizePickup` entry shows the new silhouette once merged, so it should not merge before the detail pass. City, East Portal and the art-map atlas are unchanged.
- **Waiting on:** the lead's reply to the sheet. No paint, lamps, grille or City work before it.
- **Still to do:** lamps, grille, door handles and shut lines, rear step bumper, hood scoop, wheel face, paint list check, night view, add the truck to the shared tests in `road-cars.test.ts`.

**Checks:** `tsc` clean; vitest for `road-tacoma`, `road-cars` and `src/models` passed (285 tests). `road-tacoma.test.ts` reruns size, bed depth, side gaps and budgets.

**Not checked:** the `CHECK_STRIP_OFF=1` build (no City code changed), the browser tests in `web/tests/`, night, a phone.

**Perf lock:** two untimed `tacoma-stills` captures, 9 s of work each, at about 18:22 and 18:37 (-05:00).
