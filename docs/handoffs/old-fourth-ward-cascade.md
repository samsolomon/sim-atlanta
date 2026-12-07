# Old Fourth Ward item 1 follow-up: the stone cascade (2026-12-06)

Owner: the east-s6 agent (worktree `east-s6`, branch `old-fourth-ward-cascade`). Coordinator: the Air
City-view agent. PR to main, not merged until the coordinator's go. Builds on #864 (merged, 0ba31b2e1).

## Done

- `web/src/city/fourth-ward-park-cascade.ts`: spiral and three falls between slabs (the drain is not drawn); walls and railings break there.
- `pipeline/scripts/fourth_ward_park.py` writes the drain, head, foot and fountain into `features.json`.

## Deploy

A rebuild of `web/dist`; no data change (the web imports `features.json`).

## Next

Item 2, the Eastside Trail (people and bikes held for a citywide parks project).
