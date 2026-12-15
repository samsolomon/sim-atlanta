# Walkers under 1.5 px, and the traffic hour share (2026-12-15)

Branch `perf/walkers-and-hour-share`, rebased onto main `7149ae8d1` (#990). Code was measured and
`test:perf`-ed at `a155b3f01` (same change before the rebase); Grok read it at that head too. Items 2 and 5
of the zoomed-out audit (`~/Developer/ref/codex-batch/small-things-audit/answer.md`).

## What changed

- `web/src/city/park-people.ts` exports `figureReach(focalPixels)`, the park people's own rule (`1.7 * focal / 1.5`).
- `web/src/city/street-figures.ts`: a walker or rider farther than that reach is not posed or drawn, and the
  ground is not sampled for it. Seated museum figures follow the same rule.
- `web/src/city/road-traffic.ts`: `shareAt()` works out the hour share once per clock second instead of per lane per frame.
- Tests: `street-figures.test.ts` (nothing drawn or sampled past reach), `walkways.test.ts` (0 batches at 3000 m, 1 at 700 m).

## Evidence

- Street walkers exist only inside the downtown vignette, so only downtown and full-board views change; Midtown has none.
- 6x CPU, two alternated reps, High / Low: figures ms/frame at the full board 0.56 to 0.18 / 0.20 to 0.09; at a 3 km downtown orbit 0.57 to 0.42 / 0.21 to 0.13;
  close view 0.54 to 0.28 / 0.14 to 0.06. Hour share about 0.1 to 0.2 ms per frame; full-board traffic 6.07 to 5.76 ms on High.
- `test:perf` on `a155b3f01`: only `low-east-walk-april` and `low-east-walk-july` fail, as on main (#968). Programs unchanged (High 94/97, Low 80-82).
  No separate base `test:perf` run.
- Stills: downtown 1.5 km orbit has identical draw calls and triangles; at 3 km 5,926,049 to 5,887,505 triangles, 36 pixels differ by more than 40 levels. `docs/log/walkers-and-hour-share/`.
- Web tests: 2 `ground-bake` tests fail here and on the base (stale local bake); CI regenerates data.

## Not covered

- No A16 run. That is the coordinator's gate. Visual risk only: a walker past 2.6 km (at 900 px) is under 1.5 px.
- Appends to `docs/build-log.md` at the same place as #996, so the second to merge needs a keep-both resolution.

## Next

Coordinator check, then the A16, then the merge go. Otherwise it merges cleanly with `perf/traffic-under-a-pixel` (#996).
