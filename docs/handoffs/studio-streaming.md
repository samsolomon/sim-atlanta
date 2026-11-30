# Studio streaming handoff (2026-11-29)

Owner: the streaming agent on the Mac Studio (worktree `streaming`). Coordinator: the Air
City-view Claude. Plan of record: `docs/streaming-plan.md` (PR #763, docs only). Order:
1b → 4 → 2 → 3 → 1a.

## Increment 1b (branch `samsolomon/streaming-1b-unmount`, in progress)

Done:
- `web/src/city/stream/residency.ts` and its tests: tiers, the fog edge with the frustum-corner
  margin, far-floor and white-floor rules, hysteresis and dwell, budget-driven demotion
  (least recently visible first), `eager`, and the D5 in-view unmount behind a config flag.
- Seam snapshot (cleared by the coordinator with road-kit, 2026-11-29): `holdGround().keep()`
  in `terrain/model.ts`, `hold().keep()` in `terrain/surface.ts` (CPU arrays only), and the
  seam layer keeps at commit and reverts on dispose. `station-hold.test.ts` checks that
  unmount restores the never-cut Station and that a stale snapshot is refused. It fails with
  the fix reverted. Contract with road-kit: a GroundSurface snapshot or restore covers {geometry
  attributes, yields, starts, blockCols, carveState}. `carveState` landed with #769; the rebase on main restores it in both revert paths.

Also done (2026-11-30, head after 6c8522cac):
- `closeJoin`, `disconnect` (refuses while a dependant row is mounted) and `SquareMosaic.unmount`.
- North Line `retract()` (tested: extend → retract restores bounds and heights; extend again
  works) and Brookwood `unmountNorthFreight()`, both run from R16's dispose.
- `city/stream/stream-city.ts`: the driver (4 ticks a second), wired into City behind `?stream=1`
  or `=eager`. Only white-floor boards (R16) unmount; today's 12 are pinned. In view past 5 km it
  dissolves (`placeholder.appear(id, done)`). A board with no white stays mounted.
- Verified in headless dev on both tiers: R16 unmounts about 5.5 s after the camera leaves,
  draws white, and remounts on return. Low geometry 191.5 → 162.1 MB and High 294 → 256.9 MB.
  Geometry count is flat over 3 cycles; heap drifts about 0.8 MB a cycle (open). Numbers are in
  the build log.

Next:
1. Heap snapshot across cycles for the 0.8 MB drift.
2. A growth-check perf entry: a route that asserts R16 mounts, unmounts and frees its cost, plus
   `tiers` in the perf summary. It needs the perf lock.
3. `pnpm review` (6.2 Sol), then the PR.

## State

No dev servers, Chrome or perf lock held. `web/public/data` was copied from the
road-kit-bridges worktree (b5b4b04e4) for the Node tests.
