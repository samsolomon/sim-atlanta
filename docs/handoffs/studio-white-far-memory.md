# Studio white far form (memory) handoff (2026-11-28)

Owner: the memory agent on the Mac Studio (worktree `white-far-memory`, branch
`samsolomon/white-far-memory`). Coordinator: the Air City-view Claude. The PR is open and is not for merge
until the coordinator gives the go.

## Done

- Option B (Sam, 2026-11-28): beyond 15 km, Low draws each loaded area's generic buildings and houses as the
  white study model. Coloured far boxes are never built. Landmarks keep their coloured far forms. The design is in
  `docs/white-placeholder.md` § "White as the far form".
- Same-build `test:perf` (head 44ad90fb):
  - Low geometry: 164.2 → 155.7 MB. That is out of the reserve, which ends at 165.
  - Calls, programs and High night calls: unchanged.
  - Ready medians over 5 runs: 1548 ms with the change, 1555 ms without.
- Stills: `docs/log/white-far/`.
- Codex review: 2 rounds, 5 findings, all fixed.

## Next

1. Sam: look at the phone's default view. It frames the full board at 21–25 km, so it is all far form, and the
   default look changes (the night lit windows are gone). If that isn't wanted, 2c is the alternative, at about
   −18 MB with no look change.
2. A16 run on the frozen build, served on port 4655 from `~/Developer/sim-atlanta-whitefar-frozen-44ad90fb`.
   The URLs are in the PR.
3. Possible follow-ups, not started:
   - On Low, the `houses (far-far)` mesh (3.2 MB) is hidden whenever the far form shows. Check whether
     VERY_FAR_M < 15 km still needs it.
   - 2c.

## State

Data came from `road-kit-bridges`'s staged data, plus `pnpm data:bake` on this branch. The frozen preview on
:4655 is the only service still running. Stop it after the A16 run; it times out after 2 h. The perf lock is
released.
