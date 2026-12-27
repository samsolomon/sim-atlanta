# R16 build revert · 2026-12-27

Astra owns the local revert on `samsolomon/revert-1289`, based on `415e905d2`. The lead owns Claude review, push and PR. Refs [#1276](https://github.com/samsolomon/sim-atlanta/issues/1276). Phone checks for individual changes come later. The original work is preserved on `samsolomon/gc-1276-units-kept` at `d0174d57d`.

## Every hand-resolved hunk

- `docs/build-log.md`, single conflict starting at base line 7754, “The pauses that slowed it down” through the end of the file. Kept the main side in full to preserve the original experiment and subsequent entries. Appended the decision below them.
- No code conflicts. Git merged both traffic constructors in `web/src/city/city.ts` automatically. The following test edits were deliberate exceptions to the clean inverse of `2b5a7f999`.

## Test decisions

- `web/src/square-board/sliced-transport.test.ts`, last-yield hunk. Kept both added assertions. The north-band fixture still stops before registering anything, and completing the build must register meshes.
- `web/src/city/north-row-mount.test.ts`, support mock. Kept all three disposal cases and restored the synchronous `maysonSupports` mock to match its caller.
- `web/src/city/r16-build-units.test.ts`, original file-addition hunk. Removed the bitwise normals check: with `setFloatFaceNormals` gone it compared three's own normals with themselves and could not fail (review finding). Combined the two cutting fixtures to keep the cut count and coplanar quad checks. Kept landing depth coverage. Removed the ground-filter and formation step limits, stepped cutting comparisons, landing yield count and stepped carriageway comparison. Their generators or fine-grained pauses went away.
- `web/src/city/road-traffic-equivalence.test.ts`, deferred lane test. Removed it because lanes now build in the constructor and there is no `laneSteps`. Kept existing equivalence tests.
- `web/src/city/traffic-rejoin.test.ts`, final disposal test. Removed the new generator-finalization assertion. Restored traffic allocates no layer across a lane yield, and `LatestBuild` no longer calls `return()` on superseded iterators. Existing cancellation and replacement cases remain.

## Verification

- The non-test pipeline and web diff has the same stable Git patch ID as the inverse squash, `d211e4bf6665c06d67d3f6718219b21a63d94e65`. All terrain sources match R78.
- Ran full `pnpm data:bake` with the release data, then `pnpm --filter web exec tsc --noEmit` and `pnpm build`. All passed. Four bake tests ran and the optional tile bake skipped. The production build generated 253 share entries. Repeat the bake and rebuild before deploying because the terrain source hash changes.
- Rebuilt the original join comparison from R78 source `411fb277` with its packaged data and from this branch with the fresh bake. Each unseeded comparison differed only in random rain and snow positions. A second pair of test-only builds seeded those two random streams at 1289. All 744 Low and 783 High geometry records matched, including weather. No seed or instrumentation ships.
- SHA-256 of the sorted geometry records, one line per geometry with a trailing newline, using the original probe's 64-bit SHA-256 prefixes for attributes and indices, matched on both sides.

| Tier | Seeded record digest |
| --- | --- |
| Low | `b51a19a47e33edb966471d406e59c7466f29e9297c21328b74b84ae02873016d` |
| High | `ae6e2ce91a8c1a136efc99eaea2ec848f2db5d203994503a1d8365026a9dd9be` |

[Brookwood Hills production preview](../log/revert-1289-brookwood-hills.jpg). Local evidence in `reports/revert-1289/` includes `mesh-results.txt`, `bake.log`, `build.log`, `tsc.log`, `test.log` and `test-repeat.log`.

The first `pnpm test:release` run had one failure. Follow North counted one early R16 request while the train remained followed. The unchanged full rerun passed with 32 Rust tests, the pipeline checks, 3,244 web tests (three skipped) and 31 Worker tests.

Builder elapsed time was about 0.17 h (10 minutes including the lock queue and rerun) against the 3–5 h estimate. The release inputs and R78 control source were already available locally.
