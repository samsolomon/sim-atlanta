# Rail 6 proof · 30 December 2026

Refs #1309, #1483. Rail owner in opening-track. Tested fb4b4ba48 against main 2bf3d3016. The head includes #1479–#1482. The runtime assessment isolates the #1483 diff from 4387363a5.

## Visitor builds

**Raw bytes differ.** Both independent default Vite builds passed TypeScript and the strip-off scan with 46 outputs and zero leaks each. I used identical staged public data without the optional art map, rendered 35 JPEGs once on main and ran the share-page writer separately on each build with no video. Main’s preview tab initially returned to Map and completed after reopening the same pinned City URL. As in the Lab comparison, both builds warned that the staged downtown transport bakes were stale. These are comparison builds only.

| Recursive SHA-256 | App | Share HTML | Fixed JPEGs |
|---|---:|---:|---:|
| Main `b3ed1bbb9f03dc1bd16ea6c44b69396702f838cdf458353b00f9f9d2f194d6f1` | 204 | 253 | 35 |
| Head `d0ec2338c0012e8650ffe7591780e68b50597e694870d219676c02083c2a08f6` | 204 | 253 | 35 |
| Same path and bytes | 188 | 0 | 35 |

Hash input in sorted order was each relative path, NUL and the raw file SHA-256. The only content change after matching asset references was the engine's downtown transport fingerprint, `e175f96edec742c2` → `b006f9b3a3fdb970`. [The fingerprint](../../web/ground-bake-code.ts) includes non-test TS and JSON throughout web/src even when the strip is disabled. Replacing just that value and the asset names below reproduced every head byte. All `s/*/index.html` files and `index.html` changed only the small main script name. `square-board.html` changed script and preload names. No other HTML changed.

Changed files under `assets/` use `<name>-<suffix>.js`. Each row gives main then head.

| Name | Main | Head |
|---|---|---|
| city | `sPtJQ_77` | `zCcLPfN9` |
| east-far-parkway | `M15RqAC2` | `CwQ4K83c` |
| east-rail | `B5pLToRQ` | `DWhIx2BN` |
| engine | `B-EW2Kh1` | `BIxGQbqv` |
| i85-viaduct | `NS17uJJ-` | `Dgi1ysic` |
| king-memorial-board | `B1XSyLlb` | `CGanE7gM` |
| main | `HOayu4Xo` | `Ck8JWU2F` |
| main | `kEC9ERjq` | `B0w2do57` |
| midtown-arterial-traffic | `CzP5fII1` | `H2Y0ovGF` |
| placeholder | `D3u6t0B-` | `tArPjTUd` |
| sections | `BOKVY9j7` | `BnzMaw35` |
| square-mosaic | `B5rwtGcs` | `Dcr0MNN2` |
| squareBoard | `Dc1LEJ-U` | `CJ8AWjkY` |
| sweet-auburn-board | `BKKsR7mQ` | `C-z499-7` |

## Runtime exposure

- **Off:** no changed train or Follow logic for any service. An old transport fingerprint causes a client-side street rebuild. Run `pnpm data:bake` and rebuild web/dist together before deployment.
- **On:** `north-way.ts` shares the R16 backing, Lindbergh trunk, hood seam and Armour stock with the new approaches and High NS track. A bad range or failed admission could hide track beneath live or scheduled Red and Gold in either direction, including the Lindbergh short turn, or disturb the illustrative Armour shunt and four stored pairs. Follow uses drawn cars and yard matrices. The route sampler, live/timetable handoff and Follow algorithm are unchanged. The solid clip remains z −7761 and the existing path ends under cover at −8040.
- `bridge.ts` and `runtime.ts` reserve the shared mesh and stage High before road upload. `strip-road.ts` sizes Low indices and checks footprints with `freight-clearance.ts`. `city.ts` updates detail and sleepers. Failed strip preparation or R16 handover can affect Follow coverage for a vehicle entering that area. NS adds static geometry only. No new freight Follow path, no change to existing moving freight, Blue, Green, streetcar or intercity routes, feeds or truth tiers.

## Studio browser suite

On fb4b4ba48 under `perf-lock.py run --name rail6-web`, I ran `pnpm data:bake`, built a camera-test app against road pin 9972984e, set CITY_STRIP_APP for the context test, then ran `pnpm --filter web exec vitest run tests/ --maxWorkers=2` with verbose and JSON reporters. **24 files, 73 passed, zero failed or skipped** in 91.14 s. I matched the report to all 24 test files and read each result. The separate optional I285_TILES bake was skipped. The local API proxy had no worker, so this provides no live-feed evidence.

Gold Follow across loading R16, camera inputs, Brookwood link retention and Auto downgrade, both plinth cases and the MARTA/freight edge test passed on the normal board. The strip-enabled Low road context-loss test passed on 99,640 road pixels, with mean difference 9.4 after restore versus 239.0 hidden. This covers recovery, not mounted train continuity north of Lindbergh.

## Still open at mounting

- **#1479** — Gold support clearance, both portal transitions, east cut and retained detail through a failed request.
- **#1480** — Low ribbon and painted approaches on bake 3, deck transitions, both banks and R16 continuity in City.
- **#1481** — actual graded cars, clipped tails, outline, picking and Follow in both directions.
- **#1482** — both stations' berths, ground cuts, walks, Lenox outline and weather through the 800/900 m swap.
- **#1483** — [matched day and night views](buckhead-rail-integration.md#review-offset-and-open-city-checks--30-december), ballast contact, sleepers, R16 handover, combined Low returns and phone performance. Northern Red and branch wiring remain separate.

- **#1480 paint gate** — Before enabling `--ns-freight-paint`, list every road crossing above either NS main and verify each road deck stays free of ballast, rails and ties on both tiers. Any paint across a road bridge blocks launch.
