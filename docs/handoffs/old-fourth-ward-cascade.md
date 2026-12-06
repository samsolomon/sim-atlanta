# Old Fourth Ward item 1 follow-up: the stone cascade (2026-12-06)

Owner: the east-s6 agent (worktree `east-s6`, branch `old-fourth-ward-cascade`). Coordinator: the Air
City-view agent. PR to main, not merged until the coordinator's go. Builds on #864 (merged, 0ba31b2e1).

## Done

- `web/src/city/fourth-ward-park-cascade.ts`: rill, spiral, three falls between slabs; walls and railings break there.
- `pipeline/scripts/fourth_ward_park.py` writes the drain, head, foot and fountain into `features.json`.
- `pipeline/scripts/expanded_canopy.py` keeps trees off the amphitheatre and cascade; S7's crowns rebaked (972 to 971).

## Deploy

S7's crown pack changed: restage (`node scripts/stage-square-board.mjs`, which embeds the crowns), `pnpm data:bake`, rebuild `web/dist`.

## Next

Item 2, the Eastside Trail (people and bikes held for a citywide parks project).
