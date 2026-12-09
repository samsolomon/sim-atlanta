# New Realm Brewing · 2026-12-08

Owner: New Realm worker. Integration lead: City coordinator. Final colour head: `6220a8146`. Measured geometry: `8b20cd1e3` on `new-realm`, based on `f04f6fdeb`. State: updated PR awaiting visual acceptance. [PR #901](https://github.com/samsolomon/sim-atlanta/pull/901)

## Integration

The brewery, two grain silos and raised beer garden draw in the existing S7 building mesh. `breweryBuildings` owns the 396.51 m² notch in the 8 m host. The factory follow-up owns the remaining warehouse geometry, including the exposed faces and its green roof. Integrate New Realm first. The S7 finish marks warm reflected faces separately from the lamps, while the shared facade shader consumes the same style attribute and night uniform. The default City emits no faces with this style.

[Elevated trail, garden and silos](../log/new-realm-brewing/roof-comparison.jpg) · [Entrance and rooftop lighting](../log/new-realm-brewing/trail-comparison.jpg) · [Photos, lighting estimates and four pinned camera links](../landmarks/new-realm-brewing.md)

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

The final palette commit `6220a8146` changes colours and which existing faces emit light. A geometry audit against `8b20cd1e3` hashed all oriented triangles after sorting their positions, including duplicates. Both yielded 6,400 triangles and SHA-256 `2a7466e03876f548faa729077faa5da7d6c7a8c44a9c65c5b37aceb0422cf8d3`. Both use the same single S7 building draw, vertex attributes and shader variant. The table reports the measured revision. The final palette did not require a repeat performance run.

## Next action

Review the lit deck and entrance from the trail and the two grain silos from the elevated approach. The factory can build on the pushed geometry while the coordinator decides on the visual go.
