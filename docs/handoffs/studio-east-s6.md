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

## PR 2 (branch `east-s6-look`): the row's look

- [x] Scenery is clipped per area behind `?east=1` (`spanClip`), so trees and roofs north of S6
      are trimmed again.
- [x] Road ink at the x 1800 seam (`city/east-seam.ts`). The deferred "paint step" was never a
      colour step: each board painted only its own runs.
- [x] The Eastside Trail: the bake dropped ways tagged `railway=abandoned` (east rows keep them now).
- Ponce City Market is generic massing from the building kit. A model of it is its own PR, under
  the landmark photo and night rules.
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

## Ponce City Market, step 1 (branch `east-s6-pcm-day`, 2026-12-06)

- Day model `web/src/city/ponce-city-market.ts` for OSM `way/184803195`, dispatched in
  `terrain/model.ts`; exists only where row S6 mounts (`?east=1`). Plan and as-built notes:
  `docs/landmarks/ponce-city-market.md`. Stills with cameras: `docs/log/east-s6-pcm/`.
- Measured (clean main 950a7c508 -> this branch, row mounted): Low at S6 154.9/302 -> 155.2/302; street
  z -3300 after S6 175.0/316 -> 175.3/316; High 235.0/376 -> 235.3/377, 262.7/409 -> 263.0/409.
  Programs unchanged (81 Low, 96 High).
- A `web/src/terrain` edit: deploy needs `pnpm data:bake` and a rebuild.
- Left for later steps: night is illustrative (no facade night photo exists); shaped end parapets,
  sashes, BeltLine bridge gap, courtyard; the parking ramp height is an estimate.

### State after step 1 (2026-12-06)

- #844 (plan) and #845 (day model, merged as `336ef1574`, head `05a2a0e28`) are on main. Checks: `pnpm data:bake`, `pnpm test:release`, `pnpm build`, CI green. Deploy needs `pnpm data:bake` and a rebuild (`web/src/terrain` edit).
- Stopped here at the coordinator's word. Not done: night beyond the illustrative pass, shaped end parapets,
  sashes, BeltLine bridge gap, courtyard, rooftop (Skyline Park), the ramp height check.
- For a later pass: at eye level the copper pyramid barely shows above the cornice; if street photographs
  show more of the cap, raise the pyramid pitch (`apex` in `ponce-city-market.ts`).
- Still owed from the east row: the white-strip measurement for the other ten rows (estimate only).
