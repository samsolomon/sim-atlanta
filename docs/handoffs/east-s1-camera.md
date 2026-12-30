# East S1 camera timing · 30 December 2026

Refs #1460. Startup worker on `samsolomon/east-s1-prefetch`. Coordinator to share the [free movement plan](camera-free-move.md) with Sam. No Claude review until after Wednesday 11:00. Documentation only, no deployment.

**No prefetch change.** R84 minus R83 medians were −35.95 and −56.55 ms on High, −47.25 and −10.20 ms on Low (cold then warm). None exceeded +100 ms. The far path already fetched the viaduct in all 32 R84 S1 runs. Its response ended 254–456 ms before the move. No conditional startup rerun needed. The control varied more on Low, with +128.6 ms warm overall but −22.3 ms from ground request. This loopback result cannot predict a slow cellular fetch.

## Protocol

Frozen production trees in `reports/r84/kit-c/kit-e6c8e5e8-c/serve/{r83,r84}`, R83 `172d14837` and live R84 `e6c8e5e8a`. Exclusive Studio ticket `east-s1-camera`. Static loopback with one-hour browser caching, no network throttle. Eight rotations, alternating build order each time. Each pair used a fresh private headless Chrome, then a second navigation via about:blank in the same profile. DPR 1, desktop High 1440 × 900 unthrottled and mobile emulation Low 384 × 692 at 6× CPU slowdown. Checked actual quality and network versus cache transfer sizes. No phone or live API.

- Start at `/?view=city&cam=1800,-6370,60,55,500&t=2026-12-29T14:00:00-05:00` with `&clean&q=high` or `&clean&q=low`. At this inclusive boundary R16 can stay resident indefinitely. A stationary R83 High probe fetched the far model but never mounted near S1 in 90 s. In the timed runs, use the perf context's view function 500 ms after the R16 mount phase to move to x = 1950 with other fields unchanged. This gives both builds the same crossing. Pilot runs excluded before measurement, including a failed instrumentation check. All 128 timed navigations included.
- Control East S9 at Sweet Auburn, outside the I-85 deck work, opens directly at `1950,-120,60,55,500` on both builds. Its parent and startup overlap differ from S1. Compare versions within each row.
- Start at the minimum navigation-relative Resource Timing `startTime` of that row's far binary, context, ground files or S1 viaduct chunk. Shared boot bundles are excluded. End at the first `__perf.phases` entry `area:east-s1` or `area:east-s9` in City's mount callback, rounded to ms by the app. The last column starts instead at the first row-specific ground request to isolate the near build. These intervals include scheduling and the first can include part of the programmed pause. Neither directly measures a blocked pan.

## Every load in ms

| East row | Tier | Cache | Release | First request to mount in rotation order | Median | Near median |
|---|---|---|---|---|---:|---:|
| 1 | high | cold | 83 | 1238.5, 1312.4, 1306.0, 1074.6, 1127.0, 1176.4, 1308.5, 1318.0 | 1272.25 | 749.95 |
| 1 | high | cold | 84 | 1290.1, 1262.4, 1210.2, 1049.3, 1165.8, 1305.2, 1145.9, 1355.0 | 1236.30 | 722.85 |
| 1 | high | warm | 83 | 1268.8, 1336.6, 1342.4, 1294.8, 1051.4, 1331.0, 855.2, 1089.3 | 1281.80 | 775.15 |
| 1 | high | warm | 84 | 1254.8, 1345.0, 1305.8, 1038.1, 1285.4, 1079.0, 1077.3, 1195.7 | 1225.25 | 754.70 |
| 1 | low | cold | 83 | 2079.1, 2097.1, 2292.1, 2219.3, 1953.4, 2151.0, 2065.8, 2037.0 | 2088.10 | 1577.15 |
| 1 | low | cold | 84 | 2087.9, 2021.4, 2060.3, 1971.4, 2071.0, 2012.9, 1999.0, 2082.1 | 2040.85 | 1529.35 |
| 1 | low | warm | 83 | 2077.0, 2256.4, 2114.3, 2181.6, 1979.4, 2170.4, 2030.9, 2069.0 | 2095.65 | 1612.20 |
| 1 | low | warm | 84 | 2070.4, 2039.5, 2096.3, 2213.7, 2095.7, 2256.8, 2047.7, 2075.2 | 2085.45 | 1562.60 |
| 9 | high | cold | 83 | 2172.9, 2044.1, 2077.1, 2218.3, 2096.6, 2167.6, 2095.4, 2072.0 | 2096.00 | 837.95 |
| 9 | high | cold | 84 | 2064.8, 2122.1, 2056.5, 2069.7, 2170.1, 2098.2, 2088.9, 2072.3 | 2080.60 | 841.25 |
| 9 | high | warm | 83 | 2108.0, 2053.8, 2055.5, 2217.4, 2098.6, 2072.0, 2062.0, 2020.6 | 2067.00 | 854.30 |
| 9 | high | warm | 84 | 2016.8, 2054.9, 2077.1, 2052.6, 2170.4, 2160.3, 2041.9, 2028.9 | 2053.75 | 834.10 |
| 9 | low | cold | 83 | 10116.1, 10233.6, 16715.6, 11276.4, 10421.4, 10379.0, 10387.4, 10087.4 | 10383.20 | 3688.45 |
| 9 | low | cold | 84 | 10174.8, 10242.9, 12016.7, 11064.2, 10453.0, 10669.9, 10218.5, 10121.5 | 10347.95 | 3787.85 |
| 9 | low | warm | 83 | 10019.7, 10241.1, 16221.8, 10947.1, 10358.8, 10318.6, 10290.4, 10210.4 | 10304.50 | 3746.65 |
| 9 | low | warm | 84 | 10152.5, 10225.4, 10892.0, 11112.8, 10373.6, 10492.6, 10634.3, 10077.8 | 10433.10 | 3724.35 |

## How long the camera stops

A hold starts when the requested target reaches an unloaded boundary and ends when it can cross. No archived R84 run found here logs both the blocked input and its first accepted frame. A dash means missing evidence. Only the R16 approach lets us reconstruct the requested crossing. The Studio archive used Low on desktop hardware. There is no corresponding High trace.

| Incoming row | Studio | A16 | Evidence |
|---|---:|---:|---|
| Downtown | Already present | Already present | Pinned at startup |
| King Memorial, Sweet Auburn | — | — | Mount phases only |
| North band and corner | — | — | No paired approach |
| Midtown South, Central, Upper | — | — | No paired approach |
| Brookwood South, Station | — | — | Fixed views or already mounted |
| R16 from Station, first approach | 0 estimated | ≈7.0 s | R16 fresh, initial |
| R16 from Station, after eviction | 0 estimated | ≈6.1 s | R16 fresh, fresh |
| South band and corner, Summerhill North | — | — | South Follow tests the northern strip |
| East S1 through S11 | — | — | White permits crossing once attached. Missing-white holds unmeasured |

**R16 fresh.** In kit C `r16.mjs`, the requested z goes from −5200 to −6100 over 20 s. It reaches −5700 at request + 11,111 ms. Estimate outstanding time as the positive part of `built − request − 11111.11`. The kit checks near membership then waits another frame for `end`. Neither timestamp captures exact input release. Studio `reports/r84/kit-trial-b-results/r16-fresh/summary.json`, candidate cafa2cc26, one R84 load, ended 9244 and 9056 ms after request, before the boundary. The Studio smoke in `kit-studio-results/r16-fresh` timed out. A16 `sim-atlanta-releases/r84/phone-c/out/r16-fresh/summary.json`, e6c8e5e8a, five R84 loads, first estimates 6449, 6982, 6909, 7613, 7308 ms and return 5755, 6079, 6004, 6371, 6357 ms. Median to the extra frame was 7082 and 6137 ms.

**Join and South.** These measure a different crossing on experimental strip backing. In `reports/r84/kit-studio-results/{join,south}/01-r84.json` the first back or Follow frame with z ≥ −6500 preceded near R16 by 4457 ms on Join and followed it by 5308 ms on South. In `sim-atlanta-releases/r84/phone/out/south/*-r84.json` the eight equivalent intervals were 5212, 5039, 5696, 5807, 6421, 6682, 6704 and 5800 ms. The camera had already crossed and moved on. These are waits for detail, not stops. All three samples used cafa2cc26. No R84 A16 Join result found. The stutter-kit rehearsal measures frame gaps. No phone was used for this analysis.
