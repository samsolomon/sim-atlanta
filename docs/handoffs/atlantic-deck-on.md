# Atlantic Station for R84 · 29 December 2026 · Refs #1370

The Atlantic deck builder owns `samsolomon/atlantic-deck-on` from `deab445a4`. The coordinator owns review, push and deployment. The [original survey, sources and dimensions](atlantic-deck.md) still apply. Microsoft at Atlantic Yards keeps its two temporary shells.

## Deployment and rollback

Run `pnpm data:grade && pnpm data:bake`, then `CHECK_STRIP_OFF=1 pnpm --filter web build:app`. Deploy the matching data and site together. For rollback run `export CITY_ATLANTIC_DECK=0` before grading and keep it exported through the bake, build and tests. Unset or `1` enables the deck. Buckhead stays off. The scan rejects strip code in either build, requires the two named parking meshes in the default bundle and rejects deck modules and literals in rollback.

Only `data:grade` writes cut-site patches. They carry the same ground code as the bake, so a change of state requires both steps. Rollback performance runs grade and bake a private copy of the data. The earlier measurements skipped grading. At this revision `CUT_SITES` is empty, so grading writes zero patches and City requests none.

The enabled ground and downtown transport fingerprints include `atlantic-deck-on` before the source bytes. Rollback omits the salt. The `830f002f7` review builds produced ground codes `84c2be338707f0d9` (default) and `6c3e469e70001cbf` (rollback). Both tiers shipped downtown transport codes `15d81d245780d98c` and `b8ad802add579bbc` respectively. The default staged files retained their codes after rollback. The subsequent far facade fix changed the default ground code to `87679b64d6fd219a` and transport to `063561c476bcd7bb`. The white board placeholder also changes. Ground bakes are for replay tests, while the site ships the transport bakes and placeholders. A change to the performance JSON also changes the transport fingerprint.

Both staged grids match the survey and checked-in bytes. Brookwood South starts with SHA-256 `4f399cfaea7173aa` and Midtown Upper with `4b81a2b22668e3a4`. No regeneration was needed. The bake mounts both rows and requires the surface and frame in each. Changing one Midtown Upper sample and recomputing its manifest in an isolated copy passed the normal checksum but failed the bake, naming Midtown Upper and its manifest. The rollback bake passed on the restored copy.

## City checks

TypeScript and 128 focused tests passed, including replay, tile replacement and the strip checks. Rollback passed 19 focused tests. Both scans reported zero leaks across 44 outputs. After the grade change, TypeScript and 23 focused tests passed and both scans repeated cleanly.

At 0.5 m spacing `pnpm audit:ground` cleared all 3,073,904 deck surface samples per tier. The 150 m repeat cleared 3,210,999 including the frame and store platform. The combined bridge and ramp mesh has the same 620 contacts per tier as the previous deck audit, worst near (−175, −4331). Isolating the 17th Street landing from x −650 to −150 and z −4170 to −4125 and expanding the solver’s terrain distance to 40 m gave 3,504 samples and zero penetrations per tier.

At each tier a temporary Node probe mounted the City rows and cast rays against the drawn slab. It sampled the 17th Street arterial lanes at metre intervals, placed test bus fixes at six-metre intervals along the mapped streets and placed walkers every two metres along mapped footways and crossings. All 640 lane heights, 156 CityBuses instance origins and 68 StreetFigures coat origins agreed with the slab at 276.25 m NAVD88 within 1 mm. The placements exercise the real renderers with test inputs. The live bus index covers downtown and the pinned clock shows no live buses. These checks establish contact, without claiming bus or pedestrian service on 17th.

## Performance

The graded release build passed the northeast row’s main-pass draw check for `Atlantic parking frame`. The Low count fell by 160,836 triangles from #1402’s 1,436,090 after the intervening culls. The standard `low-atlantic-ne` ceiling drops from 1,440,000 to 1,280,000. The separate `low-atlantic-ne-off` rollback limit remains 1,435,000. High visit reached 98 of 100 programs and High night used every one of its 495 allowed calls.

At 22:00 `high-night-board` used 489 calls with the deck off and 495 with it on at the same revision. The six additional calls use the remaining room under 495. The four calls held for [future BeltLine rail](../future-features.md#beltline-rail-mod) are **not** in either count. Preserving that reserve would require 491 calls or fewer, so four calls need to be recovered before adding rail. No ceiling was raised.

| Row | Triangles | Calls | Programs | Geometry MiB | Heap after GC MiB | Peak heap MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| low-christmas-midtown | 839,007 | 48 | 82 | 163.4 | 299 | — |
| low-atlantic-ne | 1,275,254 | 70 | 82 | 154.3 | 299 | 299 |
| low-board | 1,549,902 | 358 | 81 | 118.9 | 289 | — |
| high-visit | 6,274,909 | 509 | 98 | 248 | 409 | — |
| high-board-april | 6,254,719 | 445 | 94 | 215.5 | 356 | — |
| high-night-board | 5,820,959 | 495 | 95 | 215.6 | 357 | — |
| low-north | 798,056 | 165 | 82 | 153.6 | 335 | — |
| low-zoomout | 1,562,562 | 79 | 82 | 122.1 | 291 | — |
| low-east-walk | 410,132 | 31 | 82 | 187.2 | 340 | 345 |
| high-east-walk | 3,151,031 | 85 | 97 | 283.4 | 430 | 441 |

The rollback preview used the same cameras, clocks and viewports. High night submitted 5,819,493 triangles, 489 calls and 95 programs with 214.2 MiB of geometry and 355 MiB of heap after GC. Low northeast submitted 1,270,096 triangles, 64 calls and 82 programs with 153.9 MiB of geometry and 298 MiB of heap after GC and at peak. Neither rollback draw capture contained a parking frame.

After grading, all ten rows passed again. High visit went from 510 to 509 calls. The moving `low-north` sample went from 797,069 to 798,056 triangles, 60 to 165 calls and 331 to 335 MiB after GC. The east walks peaked at 345 MiB on Low and 441 MiB on High, previously 346 and 436. All other values in the table held. With no active cut sites, these differences cannot come from loading patches. There were no retries. The clock and weather sweeps held at 82 programs on Low and 97 on High with zero compiles after ready. High visit and April remain within the existing program reserve.

The focused run used `pnpm test:perf --no-build` with these ten entries in `PERF_ONLY`. The script checks its normal ceilings. Virtualization, Python and system media analysis were active at the start of the repeat, so this report uses counts and memory only.

Registered on 29 December, Eastern time. Default checks ran 09:28–09:29, captures and audits 09:30–09:33, rollback and the negative bake 09:33–09:34, contact checks 09:34 and settled production corners 09:34–09:35. The first timed slot ran 09:39:23–09:50:06. Both grades, bakes, builds and focused checks ran 10:00:30–10:01:35. The timed repeat ran 10:03:36–10:15:18, starting with the two rollback rows.

## Distant windows

The apartments now share City’s facade shader. The five terraces use the near model’s footprint and floor heights. Punched windows and the Fowler ribbons follow its 3.1 m upper storeys. Distant rooms use an estimated 35% of the kit’s night intensity because the kit lights more rooms than the near model. The store keeps the plain brick at Fowler and lights the raised bays and north wing. Both distant meshes stay at one draw each, with 188 and 98 triangles respectively. TypeScript, 60 focused tests and the 44-output strip scan passed.

The switch pairs are native-size crops at `-266.9,-4342.25,-97.6,67` with orbit distances 1,143 and 1,155 m. Moving out from 965 m resets hysteresis. Both model origins measured 1,145 m then 1,157 m from the camera, on opposite sides of the 1,150 m switch. Roof equipment and individual lit rooms still change at the switch.

| Tier and hour | Opening | Inside | Outside |
| --- | --- | --- | --- |
| low 14 | [opening](../log/atlantic-deck-on/low-14-opening.webp) | [near](../log/atlantic-deck-on/low-14-near.webp) | [far](../log/atlantic-deck-on/low-14-far.webp) |
| low 22 | [opening](../log/atlantic-deck-on/low-22-opening.webp) | [near](../log/atlantic-deck-on/low-22-near.webp) | [far](../log/atlantic-deck-on/low-22-far.webp) |
| high 14 | [opening](../log/atlantic-deck-on/high-14-opening.webp) | [near](../log/atlantic-deck-on/high-14-near.webp) | [far](../log/atlantic-deck-on/high-14-far.webp) |
| high 22 | [opening](../log/atlantic-deck-on/high-22-opening.webp) | [near](../log/atlantic-deck-on/high-22-near.webp) | [far](../log/atlantic-deck-on/high-22-far.webp) |

## Review views

Clear weather, 28 December 2026 at 14:00 and 22:00 Eastern, clock stopped. The four 150 m corner views use the production preview after the Atlantic Station title and coloured buildings appeared. The others use the same revision in City’s dev camera. All 56 WebPs were inspected at published size and total 1,982,966 bytes. The 1,287 m view uses the normal desktop opening distance. The department store and apartment switch to their simpler distant forms there.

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
