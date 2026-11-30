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

Review: two Codex rounds (6.2 Sol, medium), and all 10 findings were fixed (head 59322d711). One
is bounded and stays open: after revert, the Station's replaced carved buffers stay in three.js's
binding cache until its near ground draws again (one copy).

Growth check: `low-r16-stay` (same route, no streaming) and `low-r16-visit` (`?stream=1`, which
must unmount R16 and end ≥ 20 MB geometry and ≥ 8 MB heap below the pair). `PERF_ONLY=` runs just
those entries. It's queued behind the perf lock (scratchpad `b1/growth.sh`).

Next:
1. Growth-check numbers, then open the PR (behind `?stream=1`).
2. Heap snapshot across cycles for the 0.8 MB/cycle drift.

## State

No dev servers, Chrome or perf lock held. `web/public/data` was copied from the
road-kit-bridges worktree (b5b4b04e4) for the Node tests.
