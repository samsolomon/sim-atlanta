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

- **Branch:** `samsolomon/road-kit-a5-f2`. Evidence in `docs/log/ui/road-kit/part2b/` (before = main 304d2bbd, after = branch head; cams in each caption).
- **A5 (no barrier upstream of the gore nose):**
  - Shared edges open on both decks: the branch deck's own joined rows, and the owner deck beside any joined sibling.
  - The edge is walled for 80 m past the nose.
  - Lint `zoneBarrierM`: 0 on every board except Sweet Auburn, 28 m at three sites (1204,-423), (1204,-433), (1250,-494). The dev wall trace (`__wallRuns`) names their decks.
  - Snapping the branch deck to its owner's level was tried twice and z-fought at A5 both times, so it is not in. Open shared edges at different levels show as lint steps (Auburn stepM 15 to 96, Brookwood South 1 to 29): this needs a decision.
- **F2 (a) breakline:**
  - The cut is graded to one bank (`terrain/bank-breaklines.ts`), with shelves, end fades, a 72–96 m gap at the landing, and toe and top stopping short of lanes and streets.
  - The carve's skirt probe is now square to the edge (`surface-build.ts`). This needs `pnpm data:bake`; the Midtown bake changed.
  - Low +0.18 MB on north-corner. Ground audit: north-corner 325 samples (worst 145 cm) against 314 (141 cm) on base; every other board is unchanged.
- **F2 (b) overlap:** `streetMerges`, on at F2's node only. Inner parapets open, the ramp's lines drop inside the overpass, and the ramp deck sits 4 cm under. Ellis Street's pair parts in height, so the City-wide rule needs a level check first.
- **Not done:**
  - Sam's "curved road edge lower left" was not identified from the cams I tried.
  - About 24 m of staircase remains beside the landing (the gap).
  - Codex/Grok review and a PR.
