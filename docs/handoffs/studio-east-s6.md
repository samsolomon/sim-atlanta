# Studio east row S6 handoff (2026-12-05)

Owner: the east-s6 agent on the Mac Studio (worktree `east-s6`, branch `east-s6`). Coordinator:
the Air City-view Claude, who approves the merge.

## Done (PR 1, #841, merged as cc76242b)

- S6 (x 1800..3500, z −2500..−1700) mounts behind `?east=1` (needs streaming) as a white-floor
  row whose parent is `midtown-south`. Its pack, ground, crowns and white file
  (`scene/placeholder/east.bin.gz`) are new files.
- Flag off: no new fetch, and pixel diffs against main sit inside the main-against-main noise.
  The one changed existing data file is `scene/boards.json` (new `east-s6` record and neighbour).
- Measurements: `docs/east-extension-plan.md` §4. Report-only entries `{low,high}-east-{stay,visit}`.
- Road lint: `node scripts/road-lint.mjs --east`.
- Stills: `docs/log/east-s6/`.

## Next: PR 2 (branch `east-s6-look`)

The coordinator deferred these to PR 2. Show each with before and after stills.

- [ ] Trees and two roof edges on the old x 1800 boundary north of S6 are no longer trimmed once
      S6 mounts: the shared east clip plane moves to x 3500
      (`/?view=city&east=1&cam=1790,-2670,90,55,350`, `docs/log/east-s6/edge-overhang.jpg`).
- [ ] Ground paint and one road step at the x 1800 seam (`joinGroundMaps` only joins north to
      south; `cam=1800,-2100,0,45,600`).
- [ ] The Eastside Trail, and a note that Ponce City Market is generic massing.
- [ ] Measure, with S6 mounted and its white on, Low and High, after #840: the 900 m view after a
      visit at z −4500, and the street view near z −3300. These decide whether phones need 1a or D1.

Also open: `stage-canopy.mjs`'s tree source string names NAIP, which the east crowns didn't use.
The other ten rows' white and the resident cap are later PRs. PR 1's raw readings and pixel frames
are in `~/Archive/sim-atlanta-east-s6-evidence-2026-12-05` on the Studio.

## Deploy

`pnpm data`, `pnpm data:bake`, rebuild `web/dist`, redeploy.
