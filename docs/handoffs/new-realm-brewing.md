# New Realm Brewing · 2026-12-08

Owner: New Realm worker. Integration lead: City coordinator. Source head: `cbace159c` on `new-realm`, based on `f04f6fdeb`.

## Integration

The New Realm bay and its lit signage draw in the existing S7 building mesh. `breweryBuildings` owns the 396.51 m² cut in the 8 m Common Ground warehouse. The factory follow-up owns the remaining warehouse geometry, including the exposed faces. Integrate this PR first. The source data and the factory's shared edge with Two Urban Licks remain intact.

[Landmark sources, estimates and review cameras](../landmarks/new-realm-brewing.md)

## Validation

`pnpm test` passed on the Studio at 31771384a (431 web test files, 2,259 web tests passed, one skipped). `pnpm build` passed and generated 253 static share entries. A dedicated raycast exercises the render path into the illuminated doorway through the warehouse cut.

Release requires rebuilding and deploying `web/dist`. The feature needs the existing S7 pack and uses the existing building shader. On the Studio, the copied S7 context contained an older, clipped warehouse polygon. I staged the repository's current packs using `node scripts/stage-square-board.mjs` and regenerated local ground bakes with `pnpm data:bake` before measuring both revisions. The change introduces no pipeline or bake format change.

The final code head passed the production build and all four landmark tests, including the Low and High terrain checks. The matched 150 m pairs and 40 m door checks were inspected in Orca. The PR runs release CI.

| Measurement | Merge base `f04f6fdeb` | Source head `cbace159c` | Limit |
|---|---:|---:|---:|
| Low east-walk peak heap | 351 MB | 348 MB | 355 MB |
| Low east-walk peak geometry | 173.6 MB | 173.6 MB | 190 MB |
| Low east-walk final geometry | 172.7 MB | 172.7 MB | 190 MB |
| Low close-view geometry | 150.7 MB | 150.8 MB | 190 MB |
| Low close-view draws / programs | 30 / 82 | 30 / 82 | Zero increase |
| High night full-board draws | 486 | 486 | 495 |
| High night full-board programs | 94 | 94 | 100, zero increase |

Both revisions used the same staged data, Chrome viewport and pinned clock. Low close used `cam=2740,-1682,110,62,150`, 384 × 692 at DPR 1 and 14:00 EST. Both runs mounted 13 areas. The head close view drew 440,614 triangles versus 439,430 at base. The targeted commands were `PERF_ONLY=low-east-walk pnpm test:perf --no-build`, `PERF_ONLY=high-night-board PERF_QUERY='&east=1' pnpm test:perf --no-build` and the Low close camera through `scripts/perf-run.mjs`. The telephone factory job owns the full performance suite on the combined head.

## State and next action

Ready for coordinator review. Merge this bay first, then measure the whole telephone factory on the combined head. [Trail composite](../log/new-realm-brewing/trail-comparison.jpg) · [Roof composite](../log/new-realm-brewing/roof-comparison.jpg)
