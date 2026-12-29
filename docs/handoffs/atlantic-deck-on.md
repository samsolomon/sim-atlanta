# Atlantic Station for R84 · 29 December 2026 · Refs #1370

The Atlantic deck builder owns `samsolomon/atlantic-deck-on` from `deab445a4`. The coordinator owns review, push and deployment. The [original survey, sources and dimensions](atlantic-deck.md) still apply. Microsoft at Atlantic Yards keeps its two temporary shells.

## Deployment and rollback

Run `pnpm data:bake` and rebuild with `CHECK_STRIP_OFF=1 pnpm --filter web build:app`. Deploy the matching data and site together. For rollback set `CITY_ATLANTIC_DECK=0` for **both** commands and tests. Unset or `1` enables the deck. Buckhead stays off. The scan rejects strip code in either build, requires the two named parking meshes in the default bundle and rejects deck modules and literals in rollback.

The enabled ground and downtown transport fingerprints include `atlantic-deck-on` before the source bytes. Rollback omits the salt. At `b55a02286` the ground codes were `e9a7b927b2efd721` and `1698873b763f6743` respectively. The white board placeholder also changes. Ground bakes are for replay tests, while the site ships the transport bakes and placeholders. A change to the performance JSON also changes the transport fingerprint.

Both staged grids match the survey and checked-in bytes. Brookwood South starts with SHA-256 `4f399cfaea7173aa` and Midtown Upper with `4b81a2b22668e3a4`. No regeneration was needed. The bake mounts both rows and requires the surface and frame in each. Changing one Midtown Upper sample and recomputing its manifest in an isolated copy passed the normal checksum but failed the bake, naming Midtown Upper and its manifest. The rollback bake passed on the restored copy.

## City checks

TypeScript and 128 focused tests passed, including replay, tile replacement and the strip checks. Rollback passed 19 focused tests. Both scans reported zero leaks across 44 outputs.

At 0.5 m spacing `pnpm audit:ground` cleared all 3,073,904 deck surface samples per tier. The 150 m repeat cleared 3,210,999 including the frame and store platform. The combined bridge and ramp mesh has the same 620 contacts per tier as the previous deck audit, worst near (−175, −4331). Isolating the 17th Street landing from x −650 to −150 and z −4170 to −4125 and expanding the solver’s terrain distance to 40 m gave 3,504 samples and zero penetrations per tier.

At each tier a temporary Node probe mounted the City rows and cast rays against the drawn slab. It sampled the 17th Street arterial lanes at metre intervals, placed test bus fixes at six-metre intervals along the mapped streets and placed walkers every two metres along mapped footways and crossings. All 640 lane heights, 156 CityBuses instance origins and 68 StreetFigures coat origins agreed with the slab at 276.25 m NAVD88 within 1 mm. The placements exercise the real renderers with test inputs. The live bus index covers downtown and the pinned clock shows no live buses. These checks establish contact, without claiming bus or pedestrian service on 17th.

## Performance

The release build at `b55a02286` passed the northeast row’s main-pass draw check for `Atlantic parking frame`. The Low count fell by 160,836 triangles from #1402’s 1,436,090 after the intervening culls. The standard `low-atlantic-ne` ceiling drops from 1,440,000 to 1,280,000. The separate `low-atlantic-ne-off` rollback limit remains 1,435,000. High visit reached 98 of 100 programs and High night used every one of its 495 allowed calls.

| Row | Triangles | Calls | Programs | Geometry MiB | Heap after GC MiB | Peak heap MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| low-christmas-midtown | 839,007 | 48 | 82 | 163.4 | 299 | — |
| low-atlantic-ne | 1,275,254 | 70 | 82 | 154.3 | 299 | 299 |
| low-board | 1,549,902 | 358 | 81 | 118.9 | 289 | — |
| high-visit | 6,274,909 | 510 | 98 | 248 | 409 | — |
| high-board-april | 6,254,719 | 445 | 94 | 215.5 | 356 | — |
| high-night-board | 5,820,959 | 495 | 95 | 215.6 | 357 | — |
| low-north | 797,069 | 60 | 82 | 153.6 | 331 | — |
| low-zoomout | 1,562,562 | 79 | 82 | 122.1 | 291 | — |
| low-east-walk | 410,132 | 31 | 82 | 187.2 | 340 | 346 |
| high-east-walk | 3,151,031 | 85 | 97 | 283.4 | 430 | 436 |

All ten entries passed without retries. The clock and weather sweeps held at 82 programs on Low and 97 on High with zero compiles after ready. High visit and April remain within the existing program reserve.

The focused run used `pnpm test:perf --no-build` with these ten entries in `PERF_ONLY`. The script checks its normal ceilings. A Python process used one core at launch and three Python workers used about one core each during the east walk, so this report uses counts and memory only.

Registered on 29 December, Eastern time. Default checks ran 09:28–09:29, captures and audits 09:30–09:33, rollback and the negative bake 09:33–09:34, contact checks 09:34 and settled production corners 09:34–09:35. The timed slot ran 09:39:23–09:50:06.

## Review views

Clear weather, 28 December 2026 at 14:00 and 22:00 Eastern, clock stopped. The four 150 m corner views use the production preview after the Atlantic Station title and coloured buildings appeared. The others use the same revision in City’s dev camera. All 48 WebPs were inspected at published size and total 1,872,312 bytes. The 1,287 m view uses the normal desktop opening distance. The department store and apartment switch to their simpler distant forms there.

| View and camera | Low day | Low night | High day | High night |
| --- | --- | --- | --- | --- |
| 150 m corner `-341,-4465,-154,82,150` | [low-14](../log/atlantic-deck-on/low-14-corner.webp) | [low-22](../log/atlantic-deck-on/low-22-corner.webp) | [high-14](../log/atlantic-deck-on/high-14-corner.webp) | [high-22](../log/atlantic-deck-on/high-22-corner.webp) |
| 20th and Fowler `-287,-4425,-138,79,700` | [low-14](../log/atlantic-deck-on/low-14-northeast.webp) | [low-22](../log/atlantic-deck-on/low-22-northeast.webp) | [high-14](../log/atlantic-deck-on/high-14-northeast.webp) | [high-22](../log/atlantic-deck-on/high-22-northeast.webp) |
| North `-397,-4438,-175,80,620` | [low-14](../log/atlantic-deck-on/low-14-north.webp) | [low-22](../log/atlantic-deck-on/low-22-north.webp) | [high-14](../log/atlantic-deck-on/high-14-north.webp) | [high-22](../log/atlantic-deck-on/high-22-north.webp) |
| Connector `-205,-4297,-84,78,820` | [low-14](../log/atlantic-deck-on/low-14-connector.webp) | [low-22](../log/atlantic-deck-on/low-22-connector.webp) | [high-14](../log/atlantic-deck-on/high-14-connector.webp) | [high-22](../log/atlantic-deck-on/high-22-connector.webp) |
| Opening height `-345,-4318,-138,67,1287` | [low-14](../log/atlantic-deck-on/low-14-opening.webp) | [low-22](../log/atlantic-deck-on/low-22-opening.webp) | [high-14](../log/atlantic-deck-on/high-14-opening.webp) | [high-22](../log/atlantic-deck-on/high-22-opening.webp) |
| 17th landing `-172,-4146,-95,78,230` | [low-14](../log/atlantic-deck-on/low-14-landing.webp) | [low-22](../log/atlantic-deck-on/low-22-landing.webp) | [high-14](../log/atlantic-deck-on/high-14-landing.webp) | [high-22](../log/atlantic-deck-on/high-22-landing.webp) |
| Yards `-219,-4094,-67,68,410` | [low-14](../log/atlantic-deck-on/low-14-yards.webp) | [low-22](../log/atlantic-deck-on/low-22-yards.webp) | [high-14](../log/atlantic-deck-on/high-14-yards.webp) | [high-22](../log/atlantic-deck-on/high-22-yards.webp) |
| Market `-327,-4075,8,74,180` | [low-14](../log/atlantic-deck-on/low-14-market.webp) | [low-22](../log/atlantic-deck-on/low-22-market.webp) | [high-14](../log/atlantic-deck-on/high-14-market.webp) | [high-22](../log/atlantic-deck-on/high-22-market.webp) |
| Drive `-201,-4283,-80,82,150` | [low-14](../log/atlantic-deck-on/low-14-drive.webp) | [low-22](../log/atlantic-deck-on/low-22-drive.webp) | [high-14](../log/atlantic-deck-on/high-14-drive.webp) | [high-22](../log/atlantic-deck-on/high-22-drive.webp) |
| Fowler `-223,-4329,-91,74,190` | [low-14](../log/atlantic-deck-on/low-14-fowler.webp) | [low-22](../log/atlantic-deck-on/low-22-fowler.webp) | [high-14](../log/atlantic-deck-on/high-14-fowler.webp) | [high-22](../log/atlantic-deck-on/high-22-fowler.webp) |
| Apron `-194,-4248,-115,80,185` | [low-14](../log/atlantic-deck-on/low-14-platform.webp) | [low-22](../log/atlantic-deck-on/low-22-platform.webp) | [high-14](../log/atlantic-deck-on/high-14-platform.webp) | [high-22](../log/atlantic-deck-on/high-22-platform.webp) |
| Cinema `-430,-4390,0,70,160` | [low-14](../log/atlantic-deck-on/low-14-regal.webp) | [low-22](../log/atlantic-deck-on/low-22-regal.webp) | [high-14](../log/atlantic-deck-on/high-14-regal.webp) | [high-22](../log/atlantic-deck-on/high-22-regal.webp) |
