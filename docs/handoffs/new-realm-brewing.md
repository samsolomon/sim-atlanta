# New Realm Brewing · 2026-12-08

Owner: New Realm worker. Integration lead: City coordinator. Garden lighting head: `5ec36ea38`. Measured geometry: `8b20cd1e3` on `new-realm`, based on `f04f6fdeb`. State: approved brewery look with the requested garden adjustment. [PR #901](https://github.com/samsolomon/sim-atlanta/pull/901)

## Integration

The brewery, two grain silos and raised beer garden draw in the existing S7 building mesh. `breweryBuildings` owns the 396.51 m² notch in the 8 m host. The factory follow-up owns the remaining warehouse geometry, including the exposed faces and its green roof. Integrate New Realm first. The S7 finish marks warm reflected faces separately from the lamps, while the shared facade shader consumes the same style attribute and night uniform. The default City emits no faces with this style.

[Updated elevated garden comparison](../log/new-realm-brewing/roof-comparison.jpg) · [Garden at 14:00](../log/new-realm-brewing/roof-day.png) · [Garden at 22:00](../log/new-realm-brewing/roof-night.png) · [Entrance and rooftop lighting](../log/new-realm-brewing/trail-comparison.jpg) · [Photos, lighting estimates and four pinned camera links](../landmarks/new-realm-brewing.md)

## Validation and deployment

Seven checked-in tests and the temporary before/after geometry audit passed. A ray enters the recessed doorway and a separate ray from above hits the washed roof deck. Five positions across each of three depths check the porch on both terrain tiers. A vertex check keeps the yard and garden east of the mapped trail. The previous branch passed local `pnpm test`; release CI runs the full test and build on the revised branch. The measured revision passed a complete local `pnpm build` including 253 static share entries. An earlier preview render lost its camera hook; a full rerun passed.

Rebuild and deploy `web/dist`. Use the current S7 pack. The Studio copy had an older warehouse polygon during initial setup, so the initial comparison restaged the repository packs and regenerated local bakes. This PR introduces no pipeline or bake format change. The two matched City pairs were captured in Orca at High, at the 150 m orbit, at 14:00 and 22:00 EST.

| Studio measurement | Merge base `f04f6fdeb` | First model `cbace159c` | Revised model `8b20cd1e3` | Limit |
|---|---:|---:|---:|---:|
| Low east-walk peak heap | 351 MB | 348 MB | 348 MB | 355 MB |
| Low east-walk peak geometry | 173.6 MB | 173.6 MB | 173.6 MB | 190 MB |
| Low east-walk final geometry | 172.7 MB | 172.7 MB | 172.7 MB | 190 MB |
| Low S7 close geometry | 150.7 MB | 150.8 MB | 151.1 MB | 190 MB |
| Low S7 close draws / programs | 30 / 82 | 30 / 82 | 30 / 82 | Zero increase |
| High night full-board draws | 486 | 486 | 486 | 495 |
| High night full-board programs | 94 | 94 | 94 | 100, zero increase |

All three revisions used the same staged data, pinned clocks and viewports. The Low close case used `cam=2740,-1682,110,62,150` at 14:00 EST, 384 × 692 at DPR 1, and mounted 13 areas. It drew 445,918 triangles at the revised head and 439,430 at the merge base. Both targeted perf cases passed with zero retries. The commands were `PERF_ONLY=low-east-walk pnpm test:perf --no-build`, `PERF_ONLY=high-night-board PERF_QUERY='&east=1' pnpm test:perf --no-build` and the Low close camera through `scripts/perf-run.mjs`. The telephone factory owns the full suite on the combined head.

The garden lighting revision `5ec36ea38` removes emission from the existing turf faces. The repeated geometry audit matched all 6,400 oriented triangles, including duplicates, against the approved `b55009921` model. Both returned SHA-256 `2a7466e03876f548faa729077faa5da7d6c7a8c44a9c65c5b37aceb0422cf8d3`. The material batches into the same S7 draw and uses the same shader program. The performance table retains the measured results from `8b20cd1e3`.

## Next action

The factory can rebase on `5ec36ea38`. The elevated pair records the requested lighting adjustment. The coordinator owns the merge.
