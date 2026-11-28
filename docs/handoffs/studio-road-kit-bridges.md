# Handoff: road kit (studio-road-kit-bridges)

Updated 2026-11-28. **Owner:** the road-kit agent (Claude, Mac Studio). Coordinator: the Air city-view Claude. Worktree: `road-kit-bridges`. This replaces `studio-connector-repairs.md` for the road kit.

## Step 1: road kit part 1, PR #710 (ready, waiting for the coordinator's go)

- **Branch:** `samsolomon/road-kit-1-overlaps`, rebased on main 1bb33244. The lint and `test:perf` A/B ran on main 2dd5711e. The 34 commits between are buildings, ghosts and UI, with no road, terrain or data change.
- **Since the 2026-11-26 draft:**
  - A push stops 6 m from opposing traffic: the HOV ramp under North Avenue had cost Midtown South every pier.
  - A car on a covered option lane rides the owner's deck (Brookwood).
  - A parapet opens only for lanes at the deck's own drawn level, which fixes the +284 m open-edge regression.
  - `--write` never raises a ceiling.
- **Lint, High, against main 2dd5711e (Low matches within 8 m²):**

  | Count | Main | Part 1 |
  |---|---|---|
  | Stacked road tread | 3,658 m² | 2,614 m² |
  | Open elevated edge | 43,406 m² | 41,599 m² |
  | Walled edge | 10,461 m² | 12,733 m² |
  | Steps | 2,510 m² | 2,115 m² |
  | Paint overlap | 4,498 m² | 89 m² |
  | Gores missing | 71 | 20 |

- **Perf (Low):**
  - geometry 164.2 → 164.9 MB, inside the 165 reserve;
  - no new calls or programs;
  - High heap 557 → 559 MB.
- **Evidence:** `docs/log/ui/road-kit/part1/` (contact sheet, plus A5, J3, K1, S2, S3, E1, E2, G1, F1 and F2 at both tiers).
- **Packaging:** needs `pnpm data:bake`, because the Connector paint changes the Midtown ground bake.

## Step 2: bridge and overpass rules (next, stacked on #710)

Brief from the coordinator, 2026-11-28:
1. Inventory every bridge over the Connector and I-20.
2. Write the rules as code.
3. Count the defects in `lint:roads`.
4. Apply the rules.
5. Take stills of the 8 worst bridges, day and night.

The code map is in this handoff's PR notes: the generic deck path draws parapets only on profiled Connector ribbon decks, I-20 isn't in `ribbons`, and the downtown runs aren't exposed on `window`.

## Traps
- `origin/main` is shared across worktrees and moves under you. Rebase onto a pinned SHA when you mean the tested base.
- The lint starts its own vite in this worktree. Stop your own dev servers first, and don't edit `web/src` while it runs.
- Rebake (`pnpm data:bake`) after any Connector or transport change, or `ground-bake.test.ts` fails as stale.
