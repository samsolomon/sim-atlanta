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

## Step 2: bridge and overpass rules. Draft PR, branch `samsolomon/road-kit-bridges`, on main 30fb60f8 (#710 merged)

- **Built:**
  - the bridge inventory (44 bridges) and the per-bridge lint, scored at each deck's own level, with its baseline;
  - 2.6 MB of Low geometry banked;
  - piers (one instanced mesh, 0 programs);
  - smooth deck profiles and parapets on every elevated deck;
  - lane tapers;
  - the deck-joint blend;
  - the owner pass shipped precomputed (`connector-owners.json`, `pnpm data:owners`).
- **Perf, against #710's head:**
  - Low geometry −3.1 MB;
  - +1 call, +0 programs;
  - ready at Low 6× −130 ms (7,482 → 7,352). `city:open` is −217 ms; the downtown transport build is +115 ms.
- **Open:**
  - **Lint overages:** Sweet Auburn steps +4 m and stacked tread +25 m² (about 15 of it from deck tapers); Brookwood +1; south-band walks +1; north-corner lips +2.
  - **S3's height step:** the joint blend doesn't fire there, because the narrow deck ends at a span end, not the shared node.
  - Chevrons on elevated gores.
  - Taper lane lines on decks.
  - F2's at-grade intersection paint and saw-tooth terrain edge.
- **Evidence:** `docs/log/ui/road-kit/part2/` (contact sheet; Sam's five views plus J3; the worst 8, wide and close, day and night). The "befores" are from #710's head (scratch `base-wt`).

## Traps
- `origin/main` is shared across worktrees and moves under you. Rebase onto a pinned SHA when you mean the tested base.
- The lint starts its own vite in this worktree. Stop your own dev servers first, and don't edit `web/src` while it runs.
- Rebake (`pnpm data:bake`) after any Connector or transport change, or `ground-bake.test.ts` fails as stale.
