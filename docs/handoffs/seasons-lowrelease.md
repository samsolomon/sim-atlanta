# Low season replay and the R16 join · 27 December 2026

Refs #1308. Codex owns `samsolomon/seasons-lowrelease` on main `c0af4cd3b` (PR #1327). The lead publishes. The separate rail packing proposal follows this PR. No new strip data, no changed ceilings or train reservations. Shipping still compiles the strip out.

## Replay

Keep all thirty 96 px cells, six 192 px cells and the half-texel inset. Removing six empty slots takes the Low atlas from 1152 × 480 to 864 × 576. The RGBA canvas plus the mipmapped GPU copy saves 516,096 B. On Low the season pass skips the RGB capture entirely. It keeps the 85,176 B crown tail, 36,000 B index allowance and 147,456 B scratch. High keeps its existing atlas and RGB replay.

On a changed sample, fetch one immutable 192 px PNG at a time. Ordinary HTTP caching works. With an empty cache the 36 PNGs total 1,600,441 B. Each goes through the bounded length and SHA-256 checks. The largest reserves 121,742 B for the encoded array and Blob, plus the already reserved decoded scratch. Missing room, a network failure or bad content leaves the previous texture up. Retry the same hash quietly with a cache reload and backoff from 250 ms to five seconds. A 404 or 410 expires replay for the life of that atlas. Keep the last published circles even on a later date pick. For transient failures a later pick wins. Only the completed sheet requests an upload. The lighting, ground and near-tree updates can proceed while the circles catch up. The first paint and replay share `Atlas.drawBase`. When integrating the crossing paint, call `paintCut` just after its `drawImage` as well as on the sharp paint path.

## Required combined check for each strip PR

Start from a fresh `pnpm data:bake`. Use the [v2 package](seasons-strip.md) in an isolated directory that includes its `pin.json` and `strip/v1` assets. Build into that directory with `CITY_STRIP_ROOT` set to the same absolute path. Run under the Studio lock with a timeout. Do not ship this comparison build.

```sh
pnpm --filter web exec vite build --mode camera-test --config scripts/tiles/candidate.config.ts --outDir "$CITY_STRIP_ROOT" --no-emptyOutDir
node web/scripts/tiles/join-budget.mjs "$CITY_STRIP_ROOT" > combined.jsonl
```

Eight JSON lines report the route, admitted charges, validation measurements and maxima. The checker fails on missing admissions, a missing validation, a Low reversal that drops S2 before S1, a stuck camera on either route or an overrun. The return leg records its own event and validation offsets and must see S1 charged and mounted after a fresh validation. Use 1440 × 900, DPR 1, clear, 540 m, tilt 53°, speed .001. Approach R16 at x 1000 from z −6900 to −6400. For S1 and S2 pan at x 2000 to z −5300 and back. Spring is 30 March 2027 at 18:02:22 UTC and December is 25 December 2026 at 01:03:23 UTC. The maxima in different columns need not coincide.

| Low R16 variant | Peak bytes | Free against 98 MiB | x reached |
| --- | ---: | ---: | ---: |
| Stage 2 plus train fleet | 103,535,444 requested | −774,996 | 1800 |
| Pack only | 103,019,348 requested | −258,900 | 1800 |
| Pack and release RGB | 102,495,060 | 265,388 | 1000 |

The two refused totals are the resident cost plus the rejected request. Both seasons gave the same byte outcome. The complete runs below include all 95,240 train triangles.

| Tier and route | Spring bytes | December bytes | Spring triangles | December triangles | Spring / December draws |
| --- | ---: | ---: | ---: | ---: | ---: |
| Low R16 | 102,495,060 | 102,495,060 | 1,468,507 | 1,446,126 | 220 / 220 |
| Low S1/S2 | 85,731,328 | 85,697,584 | 1,478,068 | 1,435,804 | 199 / 198 |
| High R16 | 193,042,516 | 193,042,516 | 2,410,750 | 2,246,126 | 220 / 220 |
| High S1/S2 | 138,516,564 | 138,516,564 | 1,817,919 | 1,796,126 | 162 / 162 |

The train builder's earlier S1/S2 rows were 86,771,712 and 86,737,968 B on Low. Both fell by 1,040,384 B. High waited for S2 to yield. The earlier High spring trace included a concurrent staging charge at S1 completion, reaching **145,791,677 B**. Use that higher figure when budgeting. High December matched.

## Fifteen largest Low items while R16 mounts

This is the strip ledger, including explicit reserves. It is not total JS heap. R16 uses the second validation of the white-floor, generic-tree spring build. Within the row, count distinct arrays twice for CPU and GPU and each distinct canvas texture once with mipmaps, exactly as `Driver.measure` does. Across the rest of the board use the pinned manifest and `sharedCost`. Each suggested action is an opportunity to investigate, not a saving booked here.

| Item | Bytes | Needed by | Possible action |
| --- | ---: | --- | --- |
| R16 float positions | 17,072,160 | Terrain, transport and buildings at the second validation | Build in two halves |
| Separate placeholder geometry | 14,725,992 | City backing while rows arrive and leave | Release early after upload where no CPU reader remains |
| Shared 10 MiB allowance | 10,485,760 | Existing host, agents, shadows and post | Share after measuring overlapping ownership |
| R16 float normals | 10,402,944 | Ground and mesh lighting | Pack smaller on the two rail meshes |
| Four largest east parent forms, three copies | 6,944,124 | Eastern backing, staging and GPU | Build in two halves |
| R16 ground map, 2028 × 580 | 6,273,280 | Ground shading | Share across adjoining draws |
| R16 32-bit indices | 5,588,496 | Ground and structures | Build in two halves with local indices |
| R16 float colours | 5,197,824 | Rail, ties and other coloured meshes | Pack smaller on the two rail meshes |
| Low atlas canvas and mipmaps | 4,644,864 | All 36 backing tiles | Share one sheet through swaps |
| Low far map allowance | 4,533,334 | Eastern far forms and R16 | Share by coverage |
| R16 float UVs | 3,444,352 | Terrain sampling and seams | Pack smaller after checking seam precision |
| Strip skyline arrays | 1,688,612 | Backing buildings above the ground sheet | Release early after upload |
| R16 instance matrices | 1,680,512 | Trees and repeated meshes | Share across matching prototypes |
| R16 byte colours | 1,667,304 | Packed building meshes | Share palette entries |
| R16 signed byte normals | 1,667,304 | Packed building meshes | Share repeated face normals |

The rows sum to 96,016,862 B. Smaller items total 5,898,186 B and the unused R16 allowance is 580,012 B. Together they reproduce 102,495,060 B. In particular the fleet allowance stays intact.

## What is measured and what is margin

The old 103,535,444 B request was 47,960,916 B of other charges plus a 55,574,528 B R16 ticket. Other charges fall to 46,920,532 B. The ticket stays fixed. The row test mounts through Brookwood Station, builds R16 through the two validation calls and stops before committing its trees. It checks days 0 through 366 for generic, species and all-species trees with both far states. These are per-field maxima at validation, excluding loader scratch and browser heap.

| Low generic R16 | Before rail extension | After rail extension | Margin in 53 MiB |
| --- | ---: | ---: | ---: |
| White far forms enabled | 41,683,844 | 54,994,516 | 580,012 |
| White far forms disabled | 42,959,088 | 56,269,760 | −695,232 |

Before the winter update, the component maxima were 753,085 then 823,525 triangles, and 72 then 102 draws. The later [packed R16 proof](seasons-railpack.md) now uses 816,169 triangles with the phased veil. The driver grows its initial 800,000 triangle reservation during validation. With coloured far boxes it must also grow the byte reservation. The current combined budget is **429,844 B short** in that case. A failed validation unwinds the strip row. An ordinary City build has no strip ticket. On main `82759615d`, Low mounted R16 at `1000,-6400,0,53,540` with the board placeholder blocked, with `perf=silent&whitefar=off`, and with the normal white forms. R78 and R80 use the same ordinary stream path.

A separate trial of the existing compact colour and normal attributes on just the North Line extension and the Norcross rails saved 4,354,992 B. Its worst measured row was 51,914,768 B. A verified 50 MiB reservation would leave **3,411,116 B** at the join. That proposal needs a proof against the shipped inputs and a close visual check before integration. This PR leaves the 53 MiB reservation in place.

## Verification

At `6cbd3b405` the camera-test build reached R16 from the strip in both tiers. The timed run used Chrome at 1440 × 900, an empty HTTP cache, 4 January 2027 14:00 EST and a switch to day 93. Low finished in 95 ms with 36 reads and zero retained RGB bytes. High took 123 ms with zero reads and 931,815 B retained. The timings are local end-to-end pick to replay completion, excluding the next GPU upload. Remote links add latency. Low's largest observed charge while reading was 102,000,310 B with R16 mounted. Simulated offline and corrupt responses left the texture version unchanged. After three reload retries and a superseded pick both tiers returned to the exact original winter pixel hash. The first probe mistakenly intercepted the window's fetch after the runtime had captured it and started on the spring sample. The rerun intercepted the injected reader and started in winter.

TypeScript, 98 tile tests (one skipped), fresh bakes, the ordinary Vite build and exclusion scan passed. The revision makes no intended visual change. The first review produced no verdict in five minutes and was interrupted to free the exclusive test queue. A separate review found an incomplete return check, a possible atlas edge artefact and a permanent retry on missing files. Elapsed time for replay was 0.27 builder-hours from 17:54 to 18:10 EST including about five minutes queued for Studio. The lead owns publication.

### Review round one

The [matched Low comparisons](../log/seasons-lowrelease/atlas-join.webp) show the existing change in sharpness along the join in both builds. I saw no additional colour from nearby atlas cells in the full-size crops. The reservation stays unchanged. Cameras were `1000,-6800,0,30,3600` and `1800,-9050,0,30,3000`, clear at 14:00 local time on 4 January and 15 July 2027. The first baseline load timed out. The repeat captured both positions on each build. The baseline rebuilt stale downtown streets at runtime.

A fresh bake, TypeScript, 100 tile tests (one skipped), the refused-return fixture and all eight camera rows passed. All four S1 returns validated and mounted after reversing and settled at (2000, −6900). Keep the larger prior High reservation even where this run staged less. Both 404 and 410 tests verify one fetch and no new publication on a later pick. The round took another 0.10 builder-hours including the wait for the separate rail measurement. All replay checks this round were untimed.
