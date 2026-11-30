# Handoff: road kit (studio-road-kit-bridges)

Updated 2026-11-28. **Owner:** the road-kit agent (Claude, Mac Studio). Coordinator: the Air city-view Claude. Worktree: `road-kit-bridges`. This replaces `studio-connector-repairs.md` for the road kit.

## Step 1: road kit part 1, PR #710 (ready, waiting for the coordinator's go)

- **Branch:** `samsolomon/road-kit-1-overlaps`, rebased on main 1bb33244. The lint and `test:perf` A/B ran on main 2dd5711e. The 34 commits between are buildings, ghosts and UI, with no road, terrain or data change.
- **Since the 2026-11-26 draft:**
  - A push stops 6 m from opposing traffic: the HOV ramp under North Avenue had cost Midtown South every pier.
  - A car on a covered option lane rides the owner's deck (Brookwood).
  - A parapet opens only for lanes at the deck's own drawn level, which fixes the +284 m open-edge regression.
  - `--write` never raises a ceiling.
- **Lint, High, against main 2dd5711e (Low matches within 15 units):**

  | Count | Main | Part 1 |
  |---|---|---|
  | Stacked road tread | 3,658 m² | 2,614 m² |
  | Open elevated edge | 43,406 m | 41,599 m |
  | Walled edge | 10,461 m | 12,733 m |
  | Steps | 2,510 m | 2,115 m |
  | Paint overlap | 4,498 m² | 89 m² |
  | Gores missing | 71 | 20 |

- **Perf (Low):**
  - geometry 164.2 → 164.9 MB, inside the 165 reserve;
  - no new calls or programs;
  - High heap 557 → 559 MB.
- **Evidence:** `docs/log/ui/road-kit/part1/` (contact sheet, plus A5, J3, K1, S2, S3, E1, E2, G1, F1 and F2 at both tiers).
- **Packaging:** needs `pnpm data:bake`, because the Connector paint changes the Midtown ground bake.

## Step 2: road kit part 2. PR #747 is ready for review (head 49dfa021), on main 30fb60f8

- **Lint and checks:** `lint:roads` passes on both tiers, with the two coordinator-approved taper-joint exceptions in `_exceptions`. Tests and `pnpm build` pass. Codex reviewed two rounds; the plausible findings are listed in the PR.
- **Perf, against #710's head:**
  - Low geometry −1.4 MB;
  - +1 call, +0 programs;
  - ready at Low 6× −130 ms.
- **Evidence:** `docs/log/ui/road-kit/part2/` (contact sheet; Sam's five views plus J3; the worst 8 wide and close, day and night).
- **Not done:** F2's saw-tooth terrain edge. It needs a terrain breakline; a bounded graded strip was tried and reverted.
- **Follow-ups:**
  - the City-wide intersection pass (`docs/intersections-sizing.md`);
  - the lint's walls checked by height;
  - unsupported-span gaps;
  - taper dividers on decks.
- **Merge go** for #747 given by the coordinator (2026-11-28); the integrator merges it.
- **Next session, step 3 (the I-20/Connector junction), confirmed:**
  - Start from main after #747.
  - Contact sheet: before/after of the junction from Sam's views, plus the worst spots.
  - F2's terrain breakline is in scope if it's the same cut problem.

## Traps
- `origin/main` is shared across worktrees and moves under you. Rebase onto a pinned SHA when you mean the tested base.
- The lint starts its own vite in this worktree. Stop your own dev servers first, and don't edit `web/src` while it runs.
- Rebake (`pnpm data:bake`) after any Connector or transport change, or `ground-bake.test.ts` fails as stale.

## Part 2b: Sam's review of #747 (2026-11-29)

- **Branch:** `samsolomon/road-kit-a5-f2`, head 3399d6ab7. Evidence in `docs/log/ui/road-kit/part2b/` (`contact-sheet.jpg`, plus before/after composites; before = main 304d2bbd, cams in each caption).
- **A5, no barrier upstream of the nose:**
  - Shared edges are open on both decks. The owner side opens beside any joined sibling, unless the sibling is a grade separation of 1.5 m or more.
  - The edge is walled for 80 m past the nose.
  - In a zone the branch deck follows its owner's drawn tread 4 cm under it. Owners draw first, so the branch reads the real tread. The lift is per station, fades over 40 m past the zone's end, and carries across ribbon pieces.
  - Zones that climb away by more than 0.5 m are not followed. They stay open by decision: six pieces, cams in `_exceptions`.
  - On an open shared edge the side face is left out only where the decks are flush (within 0.3 m), which removes the seam.
  - The Leonard Tate walls are battered retaining walls with coping, kept under the decks.
  - `zoneBarrierM` is 0 everywhere except Sweet Auburn, 28 m at three diverges: a ratchet, to come down.
- **F2 (a):**
  - The cut is graded to one bank (`terrain/bank-breaklines.ts`): shelves, end fades, toe and top stopping short of lanes and streets, and cut-only near streets (their pavement is draped before the carve).
  - The carve's skirt probe is now square to the edge (`surface-build.ts`). This changed Midtown's bake, so the deploy needs `pnpm data:bake`.
- **F2 (b):** `streetMerges`, on at F2's node only.
- **Checks:**
  - Lint passes on both tiers, with ceilings at the measured result and reasons in `_exceptions`.
  - `pnpm test` is green after the rebake.
  - `test:perf` passes; against main 304d2bbd, calls and programs are unchanged, geometry within ±0.1 MB, heap +1–2 MB.
  - Codex: two rounds; four findings, all fixed.
- **Open:**
  - Sam's F2 lower-left stroke. The coordinator is asking whether it is the ground-paint stair-step; not sized yet.
  - The City-wide street-merge rule needs a level check.
- **Next:** step 3, the I-20/Connector junction.

## Road kit 3: the I-20/Connector junction (2026-11-29, in progress)

- **Branch:** `samsolomon/road-kit-i20`, from main 9c5afec59. Evidence in `docs/log/ui/road-kit/part3/`.

**Done**
- **Stage 0, F2's bank:** carved before streets drape (model options.yields); landing gap 75–86 m.
- **Stage 1, I-20 as ribbons:**
  - `add-i20-ways.py` adds 52 ways from the south-band archive.
  - `way.road` keeps the Connector's surveyed edges off I-20.
  - `limitRelease` stops pushes releasing too fast; `OWNER_VERSION` 2.
  - Tapers near I-20 restored, using an I-20-only level exemption.
- **Stage 2, merges:** the zoneBarrierM lint skips taper-covered rows.
  - South-band zoneBarrier 39 was reviewed: the far walls at merge ends, and a ramp rising beside at-grade I-20.
  - Gores missing 3 is a residual.
- **Stage 3, clearance:** the clearance lint no longer reads under an overhead deck; it reports where it reads.
  - Washington St 0.99 m is a data limit (the DEM under the bridge). Exception now; the lidar survey (`underpass-floors.py`) is the next follow-up.
  - Kinks 3 are exceptions, pending Sam.
- **Stage 4, shared bents:** stepped bents with a pedestal, on in the south band only.
- **Stage 5, the edge:** decks are cut at z 1100 by the same path as every board edge; no change.

**Done since (2026-11-29)**
- **M3 corner-aim (Sam):** `taperBranch` in `connector-corridor.ts`. At a deck merge or diverge whose pair carries more lanes than the single carriageway (decks only, branch ≥ 40 m, single ≥ 36 m), the ramp abuts the mainline along the shoulder and the single carriageway tapers the extra lane out over 30 m, eased, with its shoulder easing from the ramp's 0.7 m to 1.8 m so the walls run as one line. It fires at M3 (-16,961) and J168 (-168,888) only; `OWNER_VERSION` 4.
  - At grade it was tried and left off: the ground paint keeps the edge line on the unwidened section, so a widened ribbon showed a shoulder patch past it (383,1091; Midtown verges).
  - Traffic: a ramp lane that ends in the added space drives it and eases into its lane (`connector-traffic-routes.ts`). City-wide exactly two routes change, the two ramp lanes that used to dead-end at M3 and J168.
  - Lint: `zoneBarrier` reads a wall face's own footprint, not its bounding box (south band 101 → 5, Sweet Auburn 25 → 24).
  - Low geometry +214 triangles, all deck.
  - Residual corner-aim, not tapered: deck merges too short (1246,-493; -164,-4677, as on main) and the at-grade I-20 joints (-462,999; -724,1038; -728,1019).
- **`approachDips` lint:** measuring only, no budget yet. Its `ends` need the board-wide joint rule before any count is quoted.

**PR #756 (2026-11-29), head as reported to the coordinator.** Taper paint fixed (whole dashes, lane lines on their lanes). Ceilings set by hand with `_exceptions`. Codex ran two rounds, 4 findings, all fixed. Both tiers lint clean; pnpm test green. test:perf against 9c5afec59: 0 programs, calls ±1, Low +1.3 MB (I-20, a budget exception for the coordinator). Awaiting the coordinator's check and merge go.

**Next PR (coordinator chose (a)): the combined carve.**
- F2's level pad: the cut-side corner twist. Parked attempt: `landing-yields.ts` in scratch, centre-line only, the wrong shape.
- The Sweet Auburn ramp bench, at Sam's cam 1202,-556,25,70,396.
- The City-wide bank carve and the saw-tooth lint, at Sam's cam 800,-1139,76,70,396.
- A cross-slope lint.
- Also in scope: `approachDips` ends need the board-wide joint rule; the I-20 landing under grass at (259,1031), same on main; the north-corner deck-end corner (ground audit 2.24 m).
- After that: the Washington St lidar underpass floor.

## Build cost after #755/#756 (2026-11-29)

Release 24's gate found section build work up at 6x CPU (Low, full board): south +26%, north +17% against release 23 (df3207dda). The fix PR (samsolomon/build-cost) brings them to south +19% and north +8%. Ready time is unchanged and transport geometry is byte-identical.
- Gate medians, sectionWorkMs: south 1907 / 2409 / 2270; north 2258 / 2643 / 2440 (r23 / main / fix).
- What changed:
  - Parapet lane probes memoized per deck and allocation-free (`someConnectorLane`).
  - Lane quads indexed in 16 m cells instead of 64.
  - `alongOn` skips far segments.
  - Zone following reads its owner's treads through a cell index.
  - A ribbon deck projects each station once.
  - F2's bank carves as 81 quad yields instead of 162 triangles.

**Follow-up (coordinator, 2026-11-29): pre-build motorway deck geometry in the pipeline.**
- The south band's remaining +363 ms at 6x (+19%) is I-20's content: its ribbon-matched decks, their normals, height queries over more motorway decks and lanes, and I-20 traffic.
- The coordinator accepts it for now. This task joins the bake work after the carve rollout.
- North's remaining +182 ms is mostly F2's runtime carve, which the pipeline grading (road kit 4, step (a)) removes.

## Road kit 4: cut-site bank patches (2026-11-29, PR #769)

**Owner:** the road-kit agent (Studio). **Branch:** `samsolomon/local-carve`, rebased on main 1e26b5c67. Option A, approved by the coordinator: Sam's three sites only.

**What it is**
- `bank-breaklines.ts`: `boardCutYields` builds every cut's yields (surveyed `BANKS`, automatic banks, benches and deck-landing pads from `auto-banks.ts`). `siteCutYields` keeps those inside `CUT_SITES`:
  - north-corner: F2, plus the Sweet Auburn ramp's north half;
  - sweet-auburn: the ramp;
  - downtown: the Connector cut at 800,-1139.
  Other areas carve nothing new. It only works from ribbons, pavement, decks and walls within reach + 120 m of a site. That took boot from 13/9/22 ms to ~5/3/4 ms at 1x; `site-cut-yields.test.ts` checks the yields are identical.
- The local carve (`surface-build.ts` `localCarveBlocks`): a carve rebuilds only the blocks its new yields touch, plus their ring. It falls back to a full rebuild for special boards, conformEdges, landing yields and bake record/replay. A yield floor must not read the surface it carves (documented on `GroundYield.floor`).
- Ground patches (`ground-patch.ts`): `pnpm data:grade` (inside `pnpm data`, before `data:bake`) clips the site yields in Node and writes `ground-patch-{low,high}.bin.gz` beside each area's ground. The browser splices the pre-clipped faces of each block whose fingerprint matches, and clips the rest. A file made for other yields is ignored. `groundPatch` {adopted, fallbacks} is in the perf summary.

**Results** (reported to the coordinator 2026-11-29)
- **Bytes, gz:** 141.6 KiB Low / 144.9 KiB High in total (north-corner 96/100, downtown 39/39, sweet-auburn 6/6). Budget ~200 KB.
- **6x Low gate (r23 / main 289d25247 / patched):**
  - City ready 6942 / 6989 / 6936 ms;
  - north sectionWorkMs 2288 / 2471 / 2419;
  - downtown boot ready 6770 / 6835 / 6737.
  - sectionWorkMs counts overlapping north/south slices (#768), so use ready time.
- **Prod perf summary:** groundPatch 250 adopted, 8 fallbacks.
- **Saw-tooth lint, High, seam-aware (before = `?nocut`):** total 7108 → 7022 m (north-corner 442 → 380, downtown 1276 → 1254, auburn 160 → 158). Cross-slope 11644 → 11448 m.
- **Stills:** `docs/log/ui/road-kit/part4/patch-{SD,F2,SA,F2low}-{day,night}.jpg` (live r23 | patched).
- **Packaging:** needs `pnpm data` (data:grade writes the patches) and `pnpm data:bake`, then a rebuild and deploy.

**Open, next (coordinator's order)**
1. One follow-up on the teeth along the Connector bank's top: a top-of-bank breakline to match the toe. The same follow-up takes the Sweet Auburn ramp bench (the ramp still rides the wall) and F2's notch left of the deck end.
2. City-wide is ~3.0 MiB Low / 3.1 MiB High across 11 boards, and yields at runtime add ~4–19 ms per board at 1x. The coordinator takes that to Sam with stills after (1).
3. Then: the ribbon sidewalk edge (OSM 1047515161 beside link 9236719, cam 199,-1540,-15,70,396), the motorway deck pre-build, and the Washington St lidar.
- The grading attempt (5 m grid) is parked on `samsolomon/road-kit-grade-parked`; it can't make straight breaklines.
- **Streaming's hold/keep work:** any GroundSurface snapshot must cover `carveState`. Whoever lands second rebases surface.ts hold()/revert().

**Ground patch API (for any ground breaklines, not only cut banks; gulch-undercroft's walls and deck edges next)**
- **Input:** any `GroundYield[]` for a board: a plan ring plus `floor(x, z, original?)`. A 3D breakline or polygon is a set of yields whose floors are planes (`cutting.ts` `plane`). `grade: true` lets a floor fill as well as cut. The floor must not read the surface being carved.
- **Producer (Node, `pnpm data:grade` → `web/scripts/grade-ground.grade.ts` → `ground-patch.node.ts` `writePatches`):**
  - `new GroundSurface(grid, quality).capturePatch(yields)`, then `encodePatch(capture, yields)`, gzipped to `<area dir>/ground-patch-{low,high}.bin.gz`.
  - Yields come from `siteCutYields(area, …)` today. To add another set, concatenate it into the same per-area list in **both** the producer and the browser (one file per area and tier).
- **Consumer (browser):**
  - `readGroundPatch(dir, quality, signal)` reads the bytes, and `decodePatch(bytes, yields)` returns the patch, or null.
  - Then pass `{ yields, patch }` to the area's terrain build (`model.ts` options → `surface.carveSteps(yields, patch)`); see `sections.ts` readPatch, `sweet-auburn-board.ts` and `city.ts`.
  - The browser must compute the identical yields: the file is refused when `PATCH_VERSION`, the terrain-code fingerprint (`bake-code.ts`) or `patchPrint(yields)` differ. A block is clipped live when its 3x3 heights, detail or slots fingerprint differs, or a non-patch yield reaches its neighbourhood.
- **Cost:** see `perf summary groundPatch {adopted, fallbacks}`. Yields built at boot are not free: keep their producers local to the sites (as `boardCutYields`'s focus does).

## The 150 m cut-site regression (#769) and its fix (2026-11-30)

**What happened.** Release 25's gate found #769's cut sites drawing worse than release 24 at City's 150 m orbit: folds and a grey sliver across the at-grade lanes at Ellis, a notch and slits at F2, and facets and creases on the Connector bank. My stills were at 396 m, where it barely showed. From now on every terrain or carve PR carries 150 m and 396 m stills, day and night, at each touched site.

**Release 25:** #772 turns the sites off. Every area carves release 24's yields, and the pixel compare at 26 cameras differs by at most 0.005% from release 24.

**Causes,** found against controls (release 24's F2 bank and downtown's transport cuttings, both fine at 150 m):
1. At-grade Connector lanes are painted on the ground (`connector-paint.ts`), so the terrain is their road surface. Benches and pads regraded the ground under ramps by design, and moved the ground under the lanes at 697 samples in north-corner (+2.6 m) and 112 in Sweet Auburn (−4.4 m). The controls move 8 and 0.
2. Skirts (vertical walls) up to 4.8 m: banks cut off mid-band at a site's reach, shelves stepping at their outer edge, and runs of segments ending without a fade.
3. Black dotted lines along facet edges on the banks: the ink pass. `&perf&nopass=ink` removes them, and GTAO plays no part. Every clip piece has its own vertices, so at a seam between pieces on different planes each side took only its own faces' normal, and the ink's normal-edge term fired along the seam. #769's slits were the same effect, made larger by causes 1 and 2.
Ruled out against controls or renders: slivers (the controls have as many), overlapping banks (a blend made no visible difference; dropped), and mesh crumbs.

**Fix** (branch `samsolomon/cut-sites-fix`, stacked on #772):
- No benches or pads (coordinator: no yield moves the road surface).
- Whole banks only.
- Floors ease back to the original within 0.5 m of lane pavement, over 4 m.
- Shelves meet the original at their outer edge.
- Every run of segments fades at both ends.
- `weldNormals` (surface-build): vertices of clipped blocks at one position average their normals within 35°, so real creases keep their ink. This is City-wide wherever ground is clipped, so it needs a pixel compare.
- Tests: `cut-site-ground.test.ts` (no lane moves by more than 6 cm; no skirt over 0.55 m; both fail on #769's head) and `weld-normals.test.ts` (no weld across a crease over 35°; welds happen).
- Dev flags: `?cutsites`, `?cutclass=`, `?noease`.
- Patches: about 110 KiB Low / 113 KiB High gzipped.

**Open task for Sam (coordinator, 2026-11-30): the Sweet Auburn ramp riding the cut wall.**
- The ramp (9235919 and its neighbours, cam 1202,-556,25,70,150) is painted on the cut's ground, so it can only be levelled by moving the ground under it, which is now ruled out.
- The fix is to draw at-grade ramps as their own surface: a ribbon mesh on a smoothed profile (like a deck at grade), the ground cut a few centimetres below its footprint (as transport cuttings are), and their paint taken out of the ground texture.
- It touches the paint, the road lint's at-grade checks, traffic heights and the ground audit.
- **Estimate:** 1 to 1.5 days for the Sweet Auburn ramps, more if it becomes the rule for all at-grade ramps.

**Parked (2026-11-30, coordinator's rule: land only if better than r24 at 150 m and at Sam's 396 m cams).** Production compare at `samsolomon/cut-sites-fix` (weld included) against #772's build, sites off, at 79 cameras:
- Every release and plaza camera outside the sites is unchanged (at most 0.01%), so the weld and ease have no visible effect elsewhere.
- At 396 m the Connector's toe win holds.
- At 150 m it is still not better than r24:
  - the Connector bank keeps dark diagonal slits, and the building on the cut's top shifts outline (ground under it moved);
  - Sweet Auburn keeps a few specks, and its trees shift.
- Ink is confirmed as the specks' source (`&perf&nopass=ink`), but welding normals within 35° didn't remove them, so the remaining seams must differ by more than 35°, or by something other than normals.
- Release 25 and main stay on #772 (sites off). The branch is pushed and unmerged.

Next attempt, if Sam wants the banks:
1. Find what the ink reads at a remaining slit (its normal and depth buffers at 1218,-560 and at the Connector's slits; a crease over 35° there would be a real fold to smooth in the floors).
2. Stop the bank top under building footprints: the walls stop the top today, but the shelf still moves the ground under the building.
3. Then re-run this compare.
