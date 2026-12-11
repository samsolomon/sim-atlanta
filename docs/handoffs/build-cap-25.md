# Build cap 25 ms

Integration owner `r47-cap-bridge`. Branch `build-cap-25`, a release 47 candidate. Do not merge without the coordinator's go.

`SHARE.idleMaxMs` (`web/src/core/slice.ts`) goes from 50 to 25 ms: an untouched map gives background builds at most 25 ms of a frame. Sam chose it from the Galaxy A16 comparison: on a cold load, frame gaps of 100 ms or more fall from 52 to 38.5 and the time in them from 6.7 to 4.9 s, while the last area lands at 32.8 s instead of 31.8 (medians of 8 runs each, [docs/perf.md](../perf.md)). No new phone run: the phone is away and that table covers the change.

## Release

Needs `pnpm data:bake` and a rebuild of `web/dist`. No restage and no map packet change.

## Checks

`slice.test.ts` pins the cap at 25 and fails at 50. `pnpm data:bake`, `pnpm test` and `pnpm build` on the Studio. The Studio fill figures in `docs/perf.md` were taken at cap 50 and are not re-measured; watch the Low north last area in the release's `test:perf` (30.6 s against a 30 s target on release 46), which a smaller share may move up.
