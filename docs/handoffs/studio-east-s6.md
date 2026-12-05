# Studio east row S6 handoff (2026-12-05)

Owner: the east-s6 agent on the Mac Studio (worktree `east-s6`, branch `east-s6`). Coordinator:
the Air City-view Claude, who approves the merge.

## Done (PR 1)

- S6 (x 1800..3500, z −2500..−1700) mounts behind `?east=1` (needs streaming) as a white-floor
  row whose parent is `midtown-south`. Its pack, ground, crowns and white file
  (`scene/placeholder/east.bin.gz`) are new files.
- Flag off: no new fetch, and pixel diffs against main sit inside the main-against-main noise.
  The one changed existing data file is `scene/boards.json` (new `east-s6` record and neighbour).
- Measurements: `docs/east-extension-plan.md` §4. Report-only entries `{low,high}-east-{stay,visit}`.
- Road lint: `node scripts/road-lint.mjs --east`.
- Stills: `docs/log/east-s6/`.

## Next

1. PR 2, the row's look: blend the ground paint and mend the road step at the x 1800 seam (`joinGroundMaps` only joins
   north to south), the Eastside Trail, and a note that Ponce City Market is generic massing.
2. Known, flag on only: with S6 mounted the shared east clip plane moves to x 3500, so a crown
   near x 1798 north of S6 overhangs its board edge by a few metres
   (`/?view=city&east=1&cam=1790,-2670,90,55,350`, seen in a matched pair).
3. Not measured: 900 m after a visit at z −4500, and the street view near z −3300.
4. The other ten rows' white and the resident cap are later PRs.

## Deploy

`pnpm data`, `pnpm data:bake`, rebuild `web/dist`, redeploy.
