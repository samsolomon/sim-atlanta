# Studio heap handoff (#765, 2026-11-30)

Owner: the heap agent on the Mac Studio (worktree `heap-765`, branch `samsolomon/heap-765`, from main
991b7dd7, after #770). Coordinator: the Air City-view Claude. PR #771 is open; it merges only on the
coordinator's go.

## Done

- `Builder.geometry()` (`web/src/vignette/geom.ts`) releases `pos` and `col` once the geometry has them.
  489 builders, held by closures, kept about 157 MB of number arrays alive after boot.
- No opening distance changed, so nothing looks different.
- `heapAfterGcMB` ceilings on every High opener and on Low's `low`, `low-ansley` and `low-board`
  (High 570 → 460, Low 460 → 340). `opening-shots.test.ts` fails if a shot has no desktop High entry at or under 460 MB.
- Numbers: `docs/perf.md` § "Heap after GC". Still: `docs/log/heap-765/`.

## The rule for new builder code

Read `pos` and `col`, and finish drawing, **before** `geometry()`. Afterwards both are empty and frozen:
a push throws, a second `geometry()` throws, and a length read returns 0 without complaint. Use
`vertices` for counts. A branch written before this change can still read late; check any open PR that
touches a `Builder` after merging main.

To check a branch, temporarily replace `RELEASED` in `geom.ts` with a `Proxy` that logs every property
read with a stack, then run the web tests and load City on both tiers. That is how the late readers here
were checked (none left outside `builder-release.test.ts`).

## Next (not started; each needs a coordinator decision)

- **R16.** The `high-r16` target (now 460, matching the default view) reads 483 MB, and `low-r16` 373
  against 340. Both are targets, not ceilings.
- **Other retained build data** (from the same snapshot, much smaller): `ExternalStringData` 13 MB of
  script source, and about 1.9 MB of arrays held by the street-figure lighting closure.
- The remaining High heap is mostly typed arrays (about 337 MB of backing stores, 284 MB of it
  geometry). The next saving there means dropping CPU copies after upload, which `perf.ts`,
  the ground audit and picking all read today.
- Low's Ansley 2400 m minimum, the far-far house mesh and High's zero program headroom at Centennial
  are unchanged from [studio-memory-2c.md](studio-memory-2c.md).

## Deploy

Needs `pnpm data:grade` (the ground patches carry the terrain code's fingerprint, and `transport.ts`
and `underpass.ts` changed) and `pnpm data:bake`, then a `web/dist` rebuild and a redeploy. No server
cost.

## State

No services are running and no lock is held. `web/public/data` was copied from the `road-kit-bridges`
worktree, then regraded and rebaked here.
