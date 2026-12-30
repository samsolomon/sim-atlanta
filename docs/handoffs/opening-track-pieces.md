# Buckhead rail review stack · 30 December 2026

Refs #1309. The rail owner split 77b6567d7 in opening-track. The coordinator owns the draft PRs and merge approval. Target 8c1dd3f3b first, then the preceding branch for each subsequent draft. After a squash merge, transplant only the next single commit onto updated main before retargeting. Do not merge the original 50 commits or the two ancestor heads.

**Architect review, 30 December.** I replaced the three large proposed PRs in the status report with six single-commit reviews. The first five isolate geometry, data and pose helpers. Mounting before the freight support test could read released road positions. The sixth stages High before upload, and charges the retained Low index including its hidden suffix and 390 far triangles exactly once. The opening still needs northern Red and consumers for the other helpers. No branch enables the visitor switch.

## Draft notes

Every branch is under `samsolomon/`. Line counts are against each immediate parent. The first five apply without conflicts. All six retain the strip-off default. Terrain, grade and crossing structure are inferred. Passenger timetable checks are scheduled, freight activity stays illustrative, and there is no new moving freight or live data. No new server calls. Deployment of the extension requires matching bake 3 ground, freight atlas, roads, lanes, pinned strip and look, a fresh downtown transport bake and a rebuilt web/dist. Test output is not a release bundle.

## Build log

1. **Bores and Canterbury.** The shared section at z −9372 fixes four end rings. Fitting the switch feet to sharp terrain had added 242 near triangles on bake 2. Far costs 390 triangles across both approaches. No runtime mount yet. Verify the lips, fitted feet and near/far transitions after admission. Allow 1–2 h.
2. **Gold.** The directed edges meet after float32 rounding. The last 20 cm of extra ballast at southwest Lenox hides an exposed corner. No runtime allocation yet. Wire both forms and prove support exclusions, lid coverage, admission failure and x 3500 exits. Allow 3–4 h.
3. **Freight.** The west R16 diagonal changed the inherited crest by 35.89 mm. Keep the isolated crossing study out of the continuous draw. Low emits 290 triangles against 294 budgeted, High reserves 9,000 when mounted. Paint defaults off. Run bake 3 with `--ns-freight-paint`, mount the Low surface, check all banks and atlas on the final paired pin. Allow 4–5 h.
4. **Graded cars.** Two staggered hood backs require separate visibility intervals. The helpers add no geometry. Wire graded bogies and clipped bodies into both directions, outline, pick and Follow. Verify tails and short turns. Allow 7–9 h.
5. **Stations.** Both platform directions use the same signed rail sampler as the yield floors. The two proof sheets are model renders. The adapter does not allocate a City batch yet. Wire berths, cuts, walks, ghost and 800/900 m swaps, then check weather and lighting on the mounted boards. Allow 4–6 h.
6. **North Line.** The 390-triangle ribbon adds 37,440 retained bytes and High freight reserves 864,000 bytes. Both reuse the indexed draw and material. No new program budget. Check mounted returns, peak allocations, day/night, eviction and denial on the combined build. Allow 2–3 h for the remaining admission work.

## Merge resolution

I used the three-way tree with main, retaining automatic merges in City, runtime and the route sweep. Only piece 6 has textual conflicts. In `web/src/city/tiles/bridge.ts` I kept the #1447 full-index charge and combined it with pre-upload High staging and the approach ledger. The initial allowance and the later replacement must include the same far reservation. I updated `runtime.test.ts` and `web/scripts/low-way.bake.ts` to cover the mounted form without lowering the 466-triangle savings requirement. In `web/src/city/tiles/strip-road.ts` I kept both the Low lane fade tags and the new footing intersection check.

## Verified heads and checks

All six pushes created new remote branches. I verified their tips with git ls-remote. Piece 1 was pushed before 13:39 EST, ahead of 17:00. No PR opened here. Each build ran under the Studio lock with `CHECK_STRIP_OFF=1 pnpm --filter web build:app` including `tsc --noEmit`. All passed, **38 scanned outputs and zero leaks per build**. I used the same staged route and board inputs for the main baseline and six local builds. Timetable SHA-256 starts 007d62061e45. Focused web tests ran under strict rail input checks.

| Order and branch under samsolomon/ | Head | Files | + / − | Focused verification |
|---|---|---:|---:|---|
| 1 rail-1-bores | 9383bca06 | 6 | 608 / 1 | 19 passed, Canterbury and track |
| 2 rail-2-gold | de4245d0c | 6 | 408 / 1 | 25 passed, Gold, directed join and staged route intervals |
| 3 rail-3-freight | cc62094bf | 9 | 688 / 4 | 8 passed, NS crossings and through line. Python test_tile_strip 30 passed, 4 skipped. Two paint probes passed |
| 4 rail-4-cars | c69664af7 | 3 | 251 / 0 | 25 passed, graded cars and staged route intervals |
| 5 rail-5-stations | 22275383e | 5 | 251 / 0 | 22 passed, station forms and adapter including timetable. Two JPEGs total 123,659 B |
| 6 rail-6-north-line | 3d6059d17 | 14 | 565 / 30 | 157 passed in 16 suites including all preceding web suites, North Line detail, freight joins, batches, way, strip road and runtime. Separate Low bake guard passed |
| Combined | 3d6059d17 | 43 | 2,771 / 36 | git diff --check clean against 8c1dd3f3b |

**Output differs from main on all six.** Each local dist manifest matched 88 of 101 path and SHA-256 pairs. Do not claim byte identity. The transport fingerprint in `web/ground-bake-code.ts` includes non-test TypeScript and JSON anywhere in web/src, including unmounted helpers. I did not attribute every differing byte. These local builds lack the art map and both downtown transport bakes. Do not deploy them.

The freight probes found paint on the R16 approach and none under the raised NS crossing. Three Python checks require STRIP_WORLD and one requires I285_STRIP with TILE_INDEX. No paired release or raw world was supplied to that run. Route tests emitted the Lake Clara Meer pipeline warning and known #1152/#1153 diagnostics. At bake 2 pin 9972984e, the mounted geometry test counted 4,382 Low and 12,200 High approach triangles with 1,875,822 and 4,785,402 replacement bytes. The High R16 freight test found zero height gap and 64,165 vertices. These are geometry tests. No browser, phone, combined admission, full release suite, cross-model review or bake 3 claim.

## Opening decision

**Require all six pieces.** The isolated NS study, extra sleeper detail and moving freight can wait. No route, station, through freight ribbon, hood, board clip or required road continuity can wait. The final stack still stops at Canterbury on the passenger side. It cannot open alone. Retain the earlier [edge checklist and owner dependencies](opening-track-status.md). Next, settle Low headroom with the road owner and build northern Red on top of 3d6059d17. Require the matched road ends, plain I-85, lanes, freeway handover and a decision on #1442 before final pinning.

Remaining active work is **33–45 h** for one owner. The six rows above total 21–29 h, plus 7–9 h for the missing Red deck, taper and north edge and 5–7 h for combined acceptance, fixes and review. The split saved about one integration hour. At eight hours per day starting 31 December, allow 4–5 January for candidate completion and 5–6 January for a full phone day. Target **6 January after the gate**, assuming daily access, timely bake 3 and no failed gate. Hold 3 January.
