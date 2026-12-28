# Strip switch-off scan · 27 December 2026

Refs #1341 and #1309. Codex prepared `samsolomon/strip-leftovers` on `7494fb3d2`. The lead owns review and publication before subsequent strip work.

## Reproduce

Run `CHECK_STRIP_OFF=1 pnpm --filter web build:app` from the repository root. CI uses this flag on its existing type check and build. The scan refuses a strip-enabled configuration. Run a candidate build without this environment variable. As with other source changes, refresh downtown transport with `pnpm data:bake` before a release build.

The page build checks every rendered module under `src/city/tiles/` and the strip camera. The worker build supplies the same metadata before Vite turns the worker into an asset. The final pass checks JavaScript chunks and standalone JavaScript assets for strip-specific names, messages and URLs. A module imported only for types or fully removed by Rollup contributes zero rendered characters and passes. Ordinary words such as “bridge” occur in the live map too.

Vite recognises a worker constructor before Rollup drops an unused function. Keeping the constructor directly behind the compile-time condition prevents emission. The three eager initializers are guarded at their definitions. Test mode still exercises the real tables and worker lifecycle.

## What the scan caught

The baseline loaded all five original tile modules from `7494fb3d2` into the same audited build. The switch-off build failed on nine findings in 44 outputs. The unreferenced decoder appeared five times because the scan saw both its 3,543-byte JavaScript asset and four worker modules. The other four findings were rendered characters in City.

| Module | Rendered characters before |
| --- | ---: |
| north-track.ts | 451 |
| north-crossings.ts | 622 |
| paint.ts | 150 |
| near-trees.ts | 14 |
| expand.ts (worker) | 2,650 |
| packets.ts (worker) | 919 |
| decode.ts (worker) | 1,745 |
| worker.ts (worker) | 298 |

The first pass after removing the four known leftovers still failed. The near trees introduced a scratch vector in #1339. Marking that constructor pure lets Rollup omit the allocation when all its consumers are absent.

## Results

```text
Before   [strip-off] 44 outputs, 9 leaks in 10.1 ms
After    [strip-off] 43 outputs, 0 leaks in 10.0 ms
```

City fell from 558,604 to 557,699 bytes. The separate 3,543-byte worker disappeared. The strip-enabled production candidate built and retained its decoder. Both the app type check and a strict check of the scanner and its tests passed. The focused tiles, route, camera, build flags and scanner run passed 142 tests in 19 files. The optional external tile index test was skipped.

The final scan took 0.00017 minutes locally. Budget less than 0.01 additional CI minutes for the scan, excluding runner noise. There is no additional CI build or job. The local measurement covers inspection of the combined outputs, excluding Vite setup and collection of worker metadata. GitHub runner time remains unmeasured.
