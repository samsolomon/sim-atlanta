# Build cap 25 ms

Integration owner `r47-cap-bridge`. Branch `build-cap-25`, a release 47 candidate. Do not merge without the coordinator's go.

`SHARE.idleMaxMs` (`web/src/core/slice.ts`) goes from 50 to 25 ms: an untouched map gives background builds at most 25 ms of a frame. Sam chose it from the Galaxy A16 comparison: on a cold load, frame gaps of 100 ms or more fall from 52 to 38.5 and the time in them from 6.7 to 4.9 s, while the last area lands at 32.8 s instead of 31.8 (medians of 8 runs each, [docs/perf.md](../perf.md)). No new phone run: the phone is away and that table covers the change.

## Release

Needs `pnpm data:bake` and a rebuild of `web/dist`. No restage and no map packet change.

## Checks

`slice.test.ts` pins the cap at 25 and fails at 50. `pnpm data:bake`, `pnpm build` and `pnpm test:release` (CI) pass.

Studio `test:perf` on `0ac2e986c`, exclusive, passed with 0 retries and every ceiling held. Against release 46's run: Low north longest load task 126 ms (was 141), Low R16 heap after GC 344 MiB (was 345), High night board 478 draws, programs 95 / 93, Low east walk peak heap 350 MiB and geometry 174.6 MiB. **Low north last area 33.4 s, was 30.6 s (target 30 s)**: one run on each side, and the same direction as the A16's +1.1 s but larger. It is a target, not a ceiling.

The Studio fill figures in `docs/perf.md` were taken at cap 50 and are not re-measured.
