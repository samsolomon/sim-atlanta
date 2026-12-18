# #1110 · Near-house vertex memory

Integration owner is the house-cpu-free worker on `samsolomon/free-house-cpu`, based on 8dbe36201. Product head a4dc02bd4. Coordinator owns the merge decision. Rebuild with `pnpm data:bake` and a fresh web build. No stream, feed, worker or shader changes.

| Stage | High east peak / after GC, MiB | High R16 geometry / after GC | Low seams geometry peak |
| --- | --- | --- | --- |
| 8dbe36201, stock runner | 470, 473 / 440, 440 | 296.4 / 461 | 205.6 twice |
| 2d8b436d5, exact index | 451, 457 / 432, 433 | 288.6 / 453 twice | 199.2 twice |
| 6d1a44c7c, release | 448, 455 / 422, 422 | 288.6 / 442 | 199.2 |
| cf2159042, full High | 442, 457 / 425, 424 | | |
| b924f385f, Low yards and firs | | | 203.7 twice |
| a4dc02bd4, trail clearance and 460 ceiling | 446, 446 / 425, 425 | 288.6 / 442 | 203.7 |

Low April and July peaks were 367 and 359, both 329 after GC. High visit used 98 programs. High's margin is 14 MiB on the final targeted pair and 3 across all four full-light probes. Measurements used rebaked R58 data. The 473 was reproducible without snapshot capture. The 83.84 s CDP snapshot retained 46.17 MiB in 16 near meshes, 33.84 uploaded, 11.77 reclaimable shading. R16 retained 46.89, 16.32 reclaimable. GPU inventory counts the original uploaded bytes even after the array is released.

43 focused tests passed including actual Chrome clipping, picking and WEBGL_lose_context restoration. Type check and production build passed. Studio evidence lives in `reports/house-cpu-free/` including plan, raw results, snapshot analysis, and day/night pairs. Review the [High east](../log/house-cpu-free/seamA-high-22.jpg), [Low east](../log/house-cpu-free/seamA-low-22.jpg), [High yard](../log/house-cpu-free/yard-high-22.jpg) and [Low yard](../log/house-cpu-free/yard-low-22.jpg) pairs. Next check the full budget and cross-review record before merge.
