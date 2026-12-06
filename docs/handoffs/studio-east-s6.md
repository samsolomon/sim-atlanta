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
- [ ] Road ink at the x 1800 seam (`cam=1800,-2100,0,45,600`). The deferred "paint step" is not a
      colour step (edge columns match): each board paints only its own runs, so a road at the seam
      loses the part of its stroke on the other side. Fix `midtown-south` at run time under the flag
      only, restored on unmount; its pack and `web/src/terrain` don't change.
- [ ] The Eastside Trail, and a note that Ponce City Market is generic massing.
- [x] The 900 m view after a visit and the street view near z −3300 with S6 mounted: in
      `docs/east-extension-plan.md` §4. Low: 178.8 / 325 and 190.5 / 332 MB.

- [ ] After the deck packing merges (coordinator): re-run the street view near z −3300 and the
      900 m view with S6 and white mounted, and confirm under 190 MB geometry and 340 MB heap.
      Build from a clean main commit in a temporary worktree (the tour script builds the tree it
      is given). Report the measured figure and the white strip's estimated +2 MB separately: only
      S6's white exists, so "under 190" needs about 187.5 measured. Scripts are in the evidence
      folder below (`hw-east.mjs`, `hw-run.sh`).

Also open: `stage-canopy.mjs`'s tree source string names NAIP, which the east crowns didn't use.
The other ten rows' white and the resident cap are later PRs. PR 1's raw readings and pixel frames
are in `~/Archive/sim-atlanta-east-s6-evidence-2026-12-05` on the Studio.

## Deploy

`pnpm data`, `pnpm data:bake`, rebuild `web/dist`, redeploy.
