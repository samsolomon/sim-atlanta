# Centennial east deferral · 2026-12-16

East-default owns PR A. The release coordinator owns the merge decision. East stays opt-in.
Hold the default switch and #1015 for Sam's decision about the full board and night views.

## Studio opening checks

Low, 384 × 692 at DPR 1, 14 December at 14:00 EST, fresh Chrome for each load.
R52 (7c549ddc2, east off) and 19cbb4749 (east=1) alternated A/B then B/A.
The guard rejected and repeated pairs when the 30-second mean outside CPU reached 5%.
Each cell gives both ready times in milliseconds. The limit was +3% on the means.

| Opening | CPU | R52 | East opt-in | Change |
| --- | --- | --- | --- | --- |
| Centennial | 1× | 1223, 1244 | 1232, 1223 | −0.49% |
| Centennial | 6× | 5736, 5721 | 5717, 5832 | +0.80% |
| Bank of America Plaza | 1× | 1162, 1162 | 1158, 1144 | −0.95% |
| Bank of America Plaza | 6× | 5691, 5669 | 5823, 5828 | +2.56% |

The later camera fix in 850cfeea2 restores white before a replacement pose is clamped.
The Galaxy A16 was unplugged. These checks cannot quantify a phone speedup.
Rebuild with `pnpm data:bake` then `pnpm build` because the street bake hashes the site sources.

## Centennial proof on 850cfeea2

Separate from timing, the production probe recorded mesh index counts when each white
batch returned and when each far form entered the cache. Chrome resource timing gave
request starts. All times below are milliseconds since navigation. The query was
`?view=city&q=low&t=2026-12-14T14:00:00-05:00&perf=run&open=centennial&east=1&clean`.

| Event | 1× | 6× |
| --- | ---: | ---: |
| White strip file requested | 230 | 1046 |
| S7–11 built, 53,987 triangles | 981 | 5484 |
| Ready | 1313 | 6299 |
| S1–6 built, 71,396 triangles | 1373 | 6423 |
| S10 far file requested | 5379 | 32243 |
| S10 context requested | 5379 | 32244 |
| S10 built, 2,184 land + 13,913 masses + 360 seam | 5391 | 32498 |
| S11 built, 860 land + 4,749 masses | 5638 | 32772 |

The shared white strip was the only east request before ready. S10 waits behind the
mosaic while it builds. White can therefore last about 4.1 s at 1× or 26.2 s at 6×
after ready before S10 colour is available. The far rows switch individually.
The raw [1×](../log/east-defer/forms-proof1.json) and [6×](../log/east-defer/forms-proof6.json)
captures include all east resources.

The dev camera moved on the first animation frame after ready to `2450,-2200,0,50,1600`
across the S6/S7 boundary. See the settled [Low](../log/east-defer/low-after.jpg) and
[High](../log/east-defer/high-after.jpg) views.

The [early Low](../log/east-defer/early-low-pan.jpg) and [early High](../log/east-defer/early-high-pan.jpg)
stills show white coverage during the transition. A separate dev check called
`lookAt(2500, -3700, { bearing: 0, tilt: 50, distanceM: 900 })` just before reveal.
The target read back exactly (2500, −3700) with [S4 white in place](../log/east-defer/carryproof-pan.jpg).

77 focused tests passed. The type check, bake and production app build passed.
Claude's second review marked 850cfeea2 MERGEABLE after the carried-camera fix.
The full performance matrix, road lint and share preview comparisons remain with the held default rollout.
