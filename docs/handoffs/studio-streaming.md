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

Next:
1. Unmount in City behind `?stream=1`: remove from `mosaic.areas` and `mosaic.patches`,
   `closeJoin` on neighbours, North Line retract, `mountNorthFreight` restore, tree, traffic
   and arterial unregistration, Brookwood, fragments and ghost, plinth and perimeter,
   `placeholder.show`/`appear`.
2. Wire `Residency` into City, using the session budget estimate (geometry plus per-board heap
   constants).
3. A growth-check perf entry that asserts R16 mounts, unmounts and frees its cost.

## State

No dev servers, Chrome or perf lock held. `web/public/data` was copied from the
road-kit-bridges worktree (b5b4b04e4) for the Node tests.
