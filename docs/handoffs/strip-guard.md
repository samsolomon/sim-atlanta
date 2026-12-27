# Buckhead detail recovery and the High walk

[Low across the join](../log/strip-guard/low-day-join.webp) · [High](../log/strip-guard/high-day-join.webp) · [Low at night](../log/strip-guard/low-night-join.webp) · [High at night](../log/strip-guard/high-night-join.webp) · [Low 4000 m and full board](../log/strip-guard/low-day-overview.webp)

Refs #1259 #1255. The coordinator owns publication. Leave the public switch off. Run pnpm data:bake and rebuild for the source fingerprint. There is no packet or hosting change.

A return to R16 cancels Buckhead detail before reserving construction space. A refused reservation or failed build can leave the visitor stationary on the strip. The observer correctly emits no new move. Keep the latest eligible selection so the driver can resume it on refusal or release. A reversal, overview, disposal or a newer reader supersedes that work. In bridge.test.ts failure and refusal both saw one selection instead of two before the change. Both now see two and reversal and disposal still see one.

The join compares the textured study with the recovery candidate at (1000, −6450), bearing 0, tilt 53 and distance 540 m. The Low overview compares uniform 128 px with mixed 192/96 px. The 4000 m camera targets (1000, −8900) and Show full board lands at (1250, −4900) at 37,760 m. All are matched centre crops at 384 × 692 CSS, DPR 2.8125, 20 November 2026 Atlanta 13:20 or 23:00, speed zero. The second argument to groundMaterial in terrain/model.ts multiplies the 2 m contour lines. Passing the facade night value would turn contours on at night. Keep zero as in east-far.ts. Scene lights already shade the Lambert ground on both sides.

## The guard did not clear the heap gate

Studio timed high-east-walk, same baked inputs and 25 trains at 19:00 UTC on 28 December 2026. A used the merged paint code. B restored the High east prefetch exclusion in northBarred. Times below are seconds from navigation. Peak is the runner's maximum live heap sample after collection. All four runs failed the resident check before ceiling checks. Values come directly from each saved JSON.

| Run | R16 left | S1 mounted | S2 mounted | Peak time | Peak MiB | Final GC MiB |
|---|---:|---:|---:|---:|---:|---:|
| A | 45.912 | 46.772 | 58.987 | 59.564 | 487 | 442 |
| B | 45.536 | 46.661 | 58.601 | 60.691 | 474 | 442 |
| B | 45.620 | 46.678 | 58.588 | 60.692 | 475 | 443 |
| A | 45.686 | 46.822 | 58.487 | 60.698 | 473 | 442 |

All exceeded 460 MiB, with 97 programs and 296.5 MiB peak geometry. All evicted S1 instead of S2. R16 was gone more than 13 seconds before any peak. Check S1 and S2 retention around the second mount separately. The timing alone cannot identify the retained allocations.

A charged replacement reader used to look like a change of capacity. The regression reproduced six retry callbacks while no space had opened. R16 now rechecks whether it would actually fit after releasing held detail. A cancelled reader still counts until it drains. Repeated ticks and direct admission both wait, then one retry follows when room opens.
