# Park Tavern night lights (branch samsolomon/tavern-night)

- `web/src/city/park-tavern.ts`: warm gable panes (wall colour by day), lit tower round windows, belfry and
  door lanterns in the wash batch, a light-wood eave band, `parkTavernPools`.
- `World.spillSteps` (`vignette/world.ts`) and the `spill` build option (`terrain/model.ts`): a small night
  light map on the board alone, for a row with no street light map. S5 is such a row.
- Deploy: web only. It touches `web/src/terrain`, so rebuild with `pnpm data:bake` as usual.
- Stills: `docs/log/park-tavern-night/`. Sources and estimates: `docs/landmarks/park-tavern.md`.
- Open for Sam: the eave lights are seen in winter and holiday photos only, and City shows them all year.

## R71 rebase

- Owner: Studio lead. PR #1041 is based locally on main `cd37e4e0d` at code head
  `0548f5b95`. The coordinator makes the merge decision.
- `sections.ts` keeps main’s section list and nearby landmark imports. The rebase adds
  `parkTavernPools` to the existing Tavern import and supplies `spill` only on `east-s5`.
  The added and removed lines match the original diff. The rest of the source patch has
  stable patch ID `27bac9ea449f03180b097506ac73a79341778b1c` on both bases.
  Both sides’ build-log entries are present.
- On post-snow main, the bake, build, Rust and pipeline tests, and all four east-row
  mount tests passed. The web run passed 2,770 tests and skipped two. Its one
  north-follow timing failure passed in isolation. All 17 Worker tests passed.
- High and Low scene crops at both cameras and both clocks are pixel-identical to the
  original PR with post-processing off. The radio tile accounted for the only full-frame
  differences. Full-size night crops retain the gable and tower windows, pavilion eaves,
  and lawn spill. The committed stills are retained.
- The [PR](https://github.com/samsolomon/sim-atlanta/pull/1041) carries the paired gate
  table and CI. The R71 High east walk handoff threshold is 458 MiB.
- Matched cameras: `2045,-3145,100,58,150` from the park, then `2062,-3138,300,55,150`
  from the drive. Both tiers at 2 PM and 10 PM Eastern on December 14, 2026.
