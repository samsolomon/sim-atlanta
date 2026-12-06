# Old Fourth Ward item 1: Historic Fourth Ward Park (2026-12-06)

Owner: the east-s6 agent (worktree `east-s6`, branch `old-fourth-ward-park`). Coordinator: the Air
City-view agent. PR to main, not merged until the coordinator's go.

## Done

- Pond as ground-map paint (`water` kind for east rows; `king_memorial_context.py`, `square_board.py`), with a curb at the 1 m DEM's water line (`waterY`).
  Six east rows' contexts and four crown packs rebaked so no tree stands in the water.
- `pipeline/scripts/fourth_ward_park.py` extracts the basin and ten walls from `source-east/east-s7`
  and samples the 1 m DEM two metres either side of each wall (low and high side, scene y) into
  `pipeline/prototypes/fourth-ward-park/features.json`. Needs the two tiles in `data/raw/terrain`.
- `web/src/city/fourth-ward-park.ts`: thick granite walls at their DEM heights, the pond curb, the stage
  and six level terraces, in the shared structures mesh. No ground cuts (tried and dropped, see the build log).
  Called from `terrain/transport.ts`. Tests in `fourth-ward-park.test.ts`.
- Cost at the park, Low: +0.1 MB geometry, 0 programs, +1 draw at the 150 m south view (a chunk that frustum-culled before); High +2.3k triangles. Headroom against 9.4 MB: 9.3 left.

## Not done

- The cascade (no photo evidence of its position), and any park lighting at night (no night photo found).
- Rain-driven pond level: proposal only, sent to the coordinator as text.

## Deploy

Terrain edit: run `pnpm data:bake` and rebuild `web/dist`. The east rows' contexts changed, so restage
(`node scripts/stage-square-board.mjs`, `node scripts/stage-canopy.mjs`).

## State

My dev server and headless Chromes are stopped; the perf lock is released.
