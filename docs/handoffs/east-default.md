# R53 east default · 2026-12-16

East-default owns the switch and #1015. The coordinator owns merge approval after R52.2.
City enables all eleven eastern rows on a streaming Midtown board. Legacy `?east=1` works
and `?east=0` disables them for comparisons. The King Memorial study, other boards and
`?stream=0` retain their previous scope. The gate uses R52 (7c549ddc2) and the combined
build (89d5c4455, including the share cameras). No Galaxy A16 run was possible.

## Visual checks and road lint

At both tiers I opened Centennial and moved directly to `2450,-2200,0,50,1600` at ready.
I checked the opening shots, the full board and the strip in daylight on 14 December at 14:00 EST.
R16 mounted on both full-board runs. Key and About both contained the east confidence text
without a flag. Both board-exterior browser tests passed, including the withheld Brookwood row.
The 13-area road lint passed on both tiers with 395 m of steps at 21 sites each.

| Tier | After the pan | After load | Show full board |
| --- | --- | --- | --- |
| Low | [White cover](../log/east-on/low-early.jpg) | [Strip](../log/east-on/low-strip.jpg) | [Board](../log/east-on/low-board.jpg) |
| High | [White cover](../log/east-on/high-early.jpg) | [Strip](../log/east-on/high-strip.jpg) | [Board](../log/east-on/high-board.jpg) |

Sam accepted the mostly white strip at full board, dark east night rows and the
[4–26 s wait for S10 colour](east-default.md) in the earlier Studio probes.
Release builds need `pnpm data:bake` and `pnpm build` for current street fingerprints
and the share renderer. There is no new server work.

## Guarded default openings

Fresh headless Chrome per load, Low at 384 × 692 and DPR 1. Both builds used the same
December afternoon and a named opening, with no east parameter. R52 went first in odd pairs.
Each accepted pair kept the highest 30-second mean outside CPU below 5%. Entries are ready
in milliseconds, in pair order. The limit is +3% on the means.

| Opening | CPU | R52 | Combined | Change |
| --- | --- | --- | --- | ---: |
| Centennial | 1× | 1233, 1257 | 1219, 1209 | −2.49% |
| Centennial | 6× | 5710, 5659 | 5669, 5655 | −0.40% |
| Bank of America Plaza | 1× | 1131, 1117, 1147, 1134, 1140 | 1161, 1165, 1142, 1122, 1180 | +1.78% |
| Bank of America Plaza | 6× | 5524, 5515 | 5602, 5601 | +1.49% |

The first two Bank of America Plaza pairs at 1× read +3.47%. At the coordinator's request
we added three alternating pairs and judged all five. The means were 1133.8 and 1154.0 ms.
No loading code changed during these checks.

Separate [1×](../log/east-on/bofa-proof1.json) and [6×](../log/east-on/bofa-proof6.json)
probes recorded just one eastern request before ready at Bank of America Plaza,
`east.bin.gz` (207,335 bytes). Building its 71,396 and 53,987 white triangles took
14.0 and 80.5 ms respectively at the two speeds for both batches together. The southern
batch submitted six draws at each speed. The north submitted none. No east context,
far form or height file arrived before ready.

## Performance matrix

All 33 entries of `pnpm test:perf --no-build` passed with zero retries on the combined production build.
The Studio runner pinned the preview port to 5376 and retained the result JSON.
Both clock and weather sweeps compiled zero programs after ready. High visit stayed at 98
programs. The other three results inside the program reserve also stayed flat at 94, 93 and 93.
No ceilings changed.

Values run from R52’s archived `smoke/perf.log` to the combined build. Low R16 exceeded its
geometry and heap targets at 190.9 and 353 MB. The route gates on the longest task,
133 ms against 500 ms. High dolly gained the most memory, 7 MB geometry and 13 MB heap.
The original east entries still use `east=1`.

| Entry | Programs | Geometry MB | Heap after GC MB |
| --- | ---: | ---: | ---: |
| low | 81 → 81 | 139.1 → 143.4 | 278 → 286 |
| low-ansley | 81 → 81 | 127.5 → 131.5 | 278 → 285 |
| low-board | 80 → 80 | 116.9 → 120.4 | 279 → 285 |
| high | 97 → 97 | 209.6 → 213.6 | 345 → 351 |
| high-bofa | 97 → 97 | 214.7 → 218 | 350 → 355 |
| high-ansley | 97 → 97 | 234.8 → 238.1 | 371 → 376 |
| high-visit | 98 → 98 | 244.5 → 247.4 | 399 → 404 |
| high-board | 94 → 94 | 209.4 → 212.7 | 344 → 349 |
| high-board-april | 93 → 93 | 209.2 → 212.6 | 343 → 348 |
| high-board-july | 93 → 93 | 209.6 → 212.8 | 343 → 348 |
| high-night | 97 → 97 | 209.5 → 213.5 | 345 → 351 |
| high-night-board | 94 → 94 | 209.3 → 212.6 | 344 → 349 |
| low-north | 81 → 81 | 152.6 → 156.7 | 328 → 328 |
| low-r16 | 82 → 82 | 187.0 → 190.9 | 347 → 353 |
| high-r16 | 98 → 98 | 281.0 → 285.4 | 437 → 443 |
| low-zoomout | 81 → 81 | 120.6 → 124.6 | 282 → 288 |
| low-r16-stay | 82 → 82 | 152.9 → 156.8 | 326 → 332 |
| low-r16-visit | 81 → 81 | 137.0 → 140.9 | 285 → 291 |
| low-row1-stay | 81 → 81 | 165.2 → 168.7 | 311 → 316 |
| low-row1-visit | 81 → 81 | 161.2 → 164.7 | 302 → 308 |
| low-row1-return | 81 → 81 | 162.3 → 165.8 | 303 → 309 |
| low-dolly-stream | 82 → 82 | 124.2 → 127.6 | 291 → 296 |
| high-dolly-stream | 97 → 97 | 219.7 → 226.7 | 360 → 373 |
| low-east-stay | 81 → 81 | 131.6 → 131.6 | 300 → 300 |
| low-east-visit | 81 → 81 | 127.5 → 127.5 | 292 → 292 |
| high-east-stay | 97 → 97 | 228.4 → 228.5 | 372 → 372 |
| high-east-visit | 97 → 97 | 217.9 → 217.9 | 358 → 358 |
| low-east-walk | 81 → 81 | 189.2 → 189.2 | 345 → 345 |
| low-east-seams | 81 → 81 | 172.1 → 172.1 | 326 → 326 |
| low-east-far | 82 → 82 | 142.1 → 142.1 | 348 → 348 |
| low-east-walk-april | 80 → 80 | 185.2 → 185.2 | 341 → 341 |
| low-east-walk-july | 80 → 80 | 185.5 → 185.5 | 341 → 341 |
| high-east-walk | 97 → 97 | 276.6 → 276.6 | 426 → 427 |

## Earlier Centennial deferral · PR #1027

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
The default rollout checks are recorded above.
