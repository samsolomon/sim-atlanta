# Road cars under 1 px (2026-12-15)

Branch `perf/traffic-under-a-pixel`, rebased onto main `7149ae8d1` (#990). Code was measured and
`test:perf`-ed at `1318bc403` on main `946052fb0`; the rebase only merged `eastFarAll` beside
`trafficAllSizes` in `core/perf.ts`. Grok read the same change at `734540c84`. Item 1 of the zoomed-out audit (`~/Developer/ref/codex-batch/small-things-audit/answer.md`).

## What changed

- `web/src/city/road-traffic.ts`: a car under `MIN_CAR_PX` (1 CSS px) end to end is not posed or drawn.
  Trucks (`box`, `semi`) stay. A lane with no truck and nothing within the longest car's reach is not
  stepped, except moving-queue lanes, which always replay.
- `web/src/city/city.ts` passes the camera position and pixels per metre to the three traffic layers.
- `&traffic=allsizes` (perf switch, `core/perf.ts`) turns the rule off for A/B shots. Documented in `docs/perf.md`.

## Evidence

- 6x CPU, two alternated reps, High / Low: full-board traffic 6.07 to 1.12 ms / 2.48 to 0.71 ms; cars posed
  207 to 7 / 83 to 2; update p50 8.6 to 3.3 / 3.7 to 1.95 ms. Close, 1500 m, opener and downtown unchanged.
- `test:perf` on `1318bc403`: only `low-east-walk-april` and `low-east-walk-july` fail, as on main (#968).
  Programs unchanged (94 on High board).
- Web tests: 2 `ground-bake` tests fail here and on the base, from a stale locally staged Midtown bake that
  nothing loads without `?bake=1`. CI regenerates data.
- Zoom from the full board to the street, 6x: no long task on either tier.
- Stills and the figures: `docs/log/traffic-under-a-pixel/`, raw data in `~/Developer/ref/codex-batch/small-things-audit/pr-timed/`.

## Not covered

- Road cars cannot be selected or followed, so no pick or follow path changes. `stats().roadVehicles` falls at wide views and has no UI reader.
- `camera.zoom` is ignored, as the figures' own rule ignores it: dev `__setView` close-ups with zoom above 1 can hide a car the lens would show.
- No A16 run. That is the coordinator's gate.

## Next

Coordinator check, then the A16, then the merge go. It merges cleanly with `perf/walkers-and-hour-share`
(`git merge-tree` shows no conflict).
