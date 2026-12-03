# Handoff: road kit (studio-road-kit-bridges)

Updated 2026-11-28. **Owner:** the road-kit agent (Claude, Mac Studio). Coordinator: the Air city-view Claude. Worktree: `road-kit-bridges`. This replaces `studio-connector-repairs.md` for the road kit.


## CURRENT STATE: row 1 gores (2026-12-01, 10:35 EST)

- **#789 merged** (050795afa). Deploy: `data:grade` + `data:bake` + rebuild + redeploy.
- **Gores branch** `samsolomon/i20-row1-gores`, main merged. `summerhill-north` added to `isConnectorCity`, junction boxes at Hill Street (two) and Capitol at Pollard, chevron test. Row 1 only (`?stream=1`).
  - Checks (against #789's head `ee3e5cf7e`, before main's #792): row 1 lint changes only goresMissing 12 to 2 (both open east of the edge); High ground audit identical; 53-camera compare, today's boards: single flickering pixels (at most 0.017%); perf at 6x Low, row 1 mounted, 3 runs each: geometry 161.8 to 161.9 MB, +1,068 triangles, ready unchanged, row 1 section work about 1393 to 1443 ms (median). Codex one round, 2 findings fixed (the junction boxes and test are unreviewed).
  - Open: the z 1100 seam blend (streaming's) now covers matching paint and could be dropped; the Shirley Clarke Franklin ramp joins along its street (no box); south-band's own ramp still paints across Hill Street (today's board, unchanged).
- **From #789, on today's board:** the speckled strip, the seam kink and the south band's Hill Street paint are addressed in #800 (merged; see `studio-road-kit-followups.md`). Shirley Clarke Franklin's junction stays parked.
- Main's downtown lint is over budget since #744 (reported to the coordinator for gulch).
## CURRENT STATE: Spring Techwood landing, Sam's live-site fix (2026-12-01, 13:00 EST)

Read this section first. **PR #796**, branch `samsolomon/spring-techwood-landing` (main through #795
merged in). It goes before the row 1 gores (#793, `samsolomon/i20-row1-gores`, CI green, waiting).
Coordinator (2026-12-01): the walls past the split stay (each deck needs its own parapet); a third
Codex round, then main merged, lint passing everywhere, then the merge request. Done: round three's
one finding (cars on the covered 10 m of the link had no height) is fixed in `867e888f0` with a test;
`lint:roads` passes both tiers on the merged head. That fix is itself unreviewed.

- **Sidewalk.** The band stops where the mapped bridge way ends (256.4,-1555). The footway beyond it
  is a 36 m deck to grade (`330.22,-1493.45/…` in connector-ground.ts, tied at the landing), with a
  rail across the band's end. At z -1443 the footway beside the link's next deck is that deck's band.
  `ribbon-sidewalks.ts`: `handsTo`, a band ends where a footway bridge carries the walk on.
- **Divider.** The link follows the Connector's profile (15 mm under) to z -1503, where their edges
  part, and stops at the Connector's edge (`TransportRun.coveredBeyond`); `sharedEdges` opens its
  west wall to there and `linesFrom` starts its lines. Its east wall runs along the Connector's edge
  from the node. Past z -1503 both decks keep their walls: two structures with a growing gap.
- **Reverses #784** (band to the deck's end). Its north-band lint exception is retired.
- Deploy: `pnpm data:grade` + `pnpm data:bake` + rebuild + redeploy.
- Stills: `docs/log/ui/road-kit/spring-techwood-landing/`.
- Window scripts: session scratchpad `tools/winST1-4.sh`, cameras `st-*.md`.
- Also open, not here: downtown road lint is over budget on `main` since #744 (gulch's sweep).

## CURRENT STATE (2026-12-01, road-kit on Sonnet)

Read this section first. The 22:20 section below is the one this session started from.

- **#784** merged (release 26). The coordinator agreed the mitre widen is a later PR with a still per node.
- **Row 1 B** is on `samsolomon/i20-row1-decks`, stacked on streaming's #786 (`e157939df`). Retarget the PR to main after #786 merges.
  - Fulton's three ramp mouths (`rampMouthCuts`, `?nomouth` in dev); 39160321's span; Capitol's 3 + 3 lanes and approach taper; Cherokee's south-east landing; 38964506 across z 1100 (`STEEP_SEAMS`: one grade, one plane within 10 m of the node), which is also the coordinator's "jog" at cam 41.8,1100; #784's lint exception.
- **Checks** (before = #786's head): road lint on today's boards passes both tiers, only south-band moves (open edge 161 to 156 m). Row 1 lint: open edge 121 to 106 m, stacked walk 90 to 0 m², stacked road 331 to 455 m² (ramps now 4 cm under Fulton, as planned, plus the seam row). Ground audit (High; the Low tier hangs headless): no named layer changes. 53-camera compare: Capitol and the seam, and single aliasing pixels elsewhere (at most 0.011%). 13 close stills and 74 stills in `docs/log/ui/road-kit/i20-row1/b/`.
- **Not done / open:**
  - **Row 1 is not at zero on the lint**, before or after. **Gores are unpainted** (12 missing on row 1 both sides): the gores and tapers step is still to build.
  - Perf A/B done (2026-12-01, `be906546a` against `e157939df`): `test:perf` passes both sides, today's boards unchanged in geometry (±0.1 MB), calls, programs and textures; low-r16 longest task 363 to 394 ms (one run each, ceiling 500). Row 1 mounted at Low, three runs each: geometry 159.1 to 159.4 MB, +1,370 triangles, calls, programs, textures and ready unchanged.
  - Codex: a third round (coordinator's) covered the seam rework, mouth cleanups, lint exception and narrowed drop: three findings, all fixed in `be906546a`; that fix commit itself is unreviewed.
  - Row 1 lint, ground audit and the 74 sheets ran before the last three mouth-only changes (band edge, narrower drop, per-edge faces); the narrowed drop has its own stills.
  - A 0.3 m kink in the upper edge of 38964506 at the seam; a thin deck-edge line across each mouth close in.
  - At-grade I-20 at the seam: untouched; streaming's 8 m blend reads as a smear close in.
- **Coordinator, 2026-12-01:** merge #789 behind `?stream=1` after #786, then build gores and tapers; before the merge request, a perf A/B and one more Codex round. Fulton's sidewalk drop is narrowed to the slab plus a 1.5 m kerb return (done; it was the 24 m mapped crossing). Today's board changes accepted. On today's board 38964506's south-band half now ends in a long point along z 1100.
- Deploy: `pnpm data:grade` + `pnpm data:bake` + rebuild + redeploy.
- Lock-window scripts live in this session's scratchpad `tools/` (`winA/B2/C.sh`, `road-lint-row1.mjs`, `ground-audit-row1.mjs`); camera lists in `docs/log/ui/road-kit/i20-row1/cameras/`.

## CURRENT STATE: handoff to the next session (2026-11-30, 22:20 EST)

Read this section first. Older sections below are history. The coordinator relaunches this worktree on Sonnet.

**In flight**
1. **PR #784, Spring Techwood joints** (release 26). Branch `samsolomon/spring-techwood-joints`, worktree at the scratch path `.../scratchpad/jointwt`; recreate it with `git worktree add` if it is gone.
   - Has: mitred deck ends at `MITRE_NODES`, a 3 m tie row for the lower bridge, and no block under the band's south end.
   - When CI is green: send the merge go to **merge-batches**, not the coordinator, and don't `gh pr merge` yourself. Include the head, CI, `pnpm build` and the Deploy line (`pnpm data:grade` + `pnpm data:bake` + rebuild + redeploy).
   - Then send the coordinator `mitre-candidates.tsv` (30 City-wide joints) as the proposal to widen `MITRE_NODES`.
2. **Row 1 B** (I-20/Connector south of z 1100). PR #783 (survey data) is merged. The remaining work goes on a fresh branch off main, rendered on top of streaming's `samsolomon/streaming-4-row1-mount` (now fad8460c3, the seam colour fix). Row 1 shows only under `?stream=1&dev`, and B merges after streaming's PR. In order:
   1. **Fulton's three ramp mouths** (x -59 from the north; x 41 from north and south). Fulton's sidewalk band and parapet cross each mouth, and each ramp's slab, parapets and lines run into Fulton's roadway. Still: `docs/log/ui/road-kit/i20-row1/fulton-ramp-mouth-west-close.jpg`.
      - Plan, approved:
        - (a) drop Fulton's band to road level and open its parapet across each ramp slab's width, at the mapped crossings (x 34–58, -72 to -50);
        - (b) keep each ramp's slab so cars keep their tread, but sink it under Fulton's pavement (+0.12; bands +0.27), open its parapets and drop its lines inside the outline (the street-merge `onMate`/`mateLift` pattern in transport.ts).
      - Gate on height (within ~1.5 m of the deck), not plan position: the ramps 11 m below also end inside Fulton's outline.
      - List the runs the gate matches on every board first; any hit on today's boards is a visible change.
      - Street-bridge decks are drawn in `street-bridges.ts` `drawStreetBridges` (rows 0–8: edge xyz, curb, centre, curb).
   2. **Ramp 437099818 ends 8 m in the air** at 44.10,1283.28: its continuation 39160321 has no measured profile (Codex). Add 39160321 to `ramp-decks.py` STEPS `row1` (it is in `ramp-register.json`), regenerate, and check the landing.
   3. **Capitol Avenue lane markings:** paint lanes from OSM's lanes tag (1451206620: 6 lanes, 3+3, turn lanes), plus the approach transition. The width is real (lidar, accepted).
   4. Cherokee's SE corner at 150 m: a possible zero-length landing quad (outward() fallback in street-bridge-survey.py).
   5. A possible tread gap on 38964506 at the seam (41.8,1100): verify with `&dev&mindist=20&cam=41.8,1100,0,60,100`.
   6. Check the at-grade I-20 lanes at the z 1100 seam in the stills (streaming now fades them over 8 m).
   7. Then gores and tapers at the 8 diverges and 6 merges, lint, the ground audit and a perf A/B.
   8. Stills: Sam's three spots at 150 and 396 m, day and night, before (mount only) and after; Sam's view `400,1300,0,55,1200`.
   - Deploy: data:grade + data:bake + rebuild + redeploy.

**Parked (Sam decides):** grade decks (`samsolomon/ramp-grade-decks`) and the cut sites (`samsolomon/cut-sites-fix`) wait on the ink-seam root fix.

**Gotchas**
- **Studio lock:** take `~/Developer/perf.lock` (mkdir) for lint, captures, builds and bakes, with trap-release. Never pkill by pattern; kill only your own PIDs.
- **Lint:** main's Low-tier lint can hang ("1/13 areas loaded"). Wrap each step in `timeout`.
- **Python:** `studio-connector-repairs` is gone. Use `../gulch-undercroft/.venv/bin/python` (numpy, laspy) for the surveys; the lidar cache is in this worktree's `data/raw/ept`.
- **Joint checks:** a joint check over transport runs misses ways drawn as board roads (both the 44,1283 step and the 271,-1568 landing were found that way). Sample the ground too.
- **Reviews:** Grok (opencode) is out of credits. Use Codex: `REVIEW_CODEX_MODEL=gpt-6.2-sol REVIEW_CODEX_EFFORT=medium pnpm review --reviewer codex --base origin/main`.
- **Rendering row 1:** use a stacked worktree, your branch merged with origin/samsolomon/streaming-4-row1-mount, with symlinked node_modules and web/public/data. Scratch tools that existed: fixcap.mjs (one Chrome, cams from md), compose.mjs (before/after composites), and frames-all.mjs at `~/Developer/releases/sim-atlanta-release-acf8d078-evidence/scripts/`.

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

## Row 1 road prep (I-20/Connector junction south of z 1100), 2026-11-30

**A, #777 (merged):**
- Row 1's OSM snapshot: `pipeline/prototypes/square-board/source/summerhill-north.json.gz`. `row1-data` reads it.
- The 36 motorway and link ways touching row 1 are in `ways.json`. `add-i20-ways.py` makes two passes: the City square from the south band's archive alone, then row 1.
- A taper's inserted start row takes its neighbours' push.

**Sidewalk band ends, #778:** merge go given for release 26.

**B, branch `samsolomon/i20-row1-decks` (in progress, no PR):**
- Survey:
  - `ramp-register.py` area `i20-row1`, with the south-band and row 1 grids for the drawn ground.
  - `ramp-decks.py` step `row1` spans R2 (38964506, 39160881) and R3 (181273020, 39160316, 39160317, 358753574, 316454390, 437099818, 39160320).
  - Plots: `docs/log/ui/road-kit/i20-row1/deck-survey-profiles.svg` (accepted by the coordinator).
- `street-bridge-survey.py`:
  - Fulton Street (R4): synthetic outline and sidewalks from its mapped bridge sidewalks (`FULTON = -1135695874`). It sits 11.2 m above 39160316 and 10.4 m above 39160317.
  - Capitol Avenue (R5): re-baked from both boards' sources, so it has both approaches. `--source` takes several archives.
- Node check (row 1 transport by `southConnectorTransport`): 33 bridge runs, including all 9 ramps, Fulton, Hill, Cherokee and Capitol.
- Seam deck heights at z 1100, row 1 vs south band: 39160881 2.7 cm, 39160316 2.0 cm, 39160317 0.9 cm, 181273020 0.4 cm. For 38964506 the probe at x 41.8 hit no tread.
- **Lidar cache:** this worktree's `data/raw/ept` was copied from studio-connector-repairs and south-band-prep. Run the surveys with `../studio-connector-repairs/.venv/bin/python` (it has laspy).

**Next:**
1. Row 1 stills: City doesn't mount row 1 until streaming's increment 4. Don't wire it here. Ask the coordinator for a `?stream=1` build from streaming.
2. Seam stills on today's south band for the five seam-crossing ways go to the coordinator before merge.
3. Then gores and tapers at the 8 diverges and 6 merges (owners already resolve), lint, the ground audit, and a perf A/B.
4. Deploy needs `pnpm data:bake`, a rebuild and a redeploy.

**Parked:**
- The grade decks (`samsolomon/ramp-grade-decks`) wait on Sam's call on the ink-seam root fix.
- The cut-site fix (`samsolomon/cut-sites-fix`) is parked.
## Spring Techwood joints (release 26, 2026-11-30)

- Branch `samsolomon/spring-techwood-joints`. Owner: road-kit-bridges.
- Mitred deck ends at `MITRE_NODES` (transport.ts `deckMitres`). The straightest pair at each node shares one end section; a branch end keeps its square end. Dev A/B: `?nomitre`.
- The lower bridge's tie row (connector-ground `tie`). No abutment block where a ribbon band runs to its deck's end and that deck joins another deck.
- Stills: `docs/log/ui/road-kit/spring-techwood-joints/`.
- Widen proposal (coordinator): `mitre-candidates.tsv` lists 30 joints City-wide with a 2–39° turn. Excluded: downtown, king and auburn; ribbon decks ignore the mitre.
- Next: the same joint primitive at Fulton's three ramp mouths in row 1 B (branch `samsolomon/i20-row1-decks` follow-up).
