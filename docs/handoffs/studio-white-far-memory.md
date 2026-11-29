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
- Codex review: 2 rounds, 5 findings, all fixed. After round 2, the downtown white also waits for the
  placeholder to join the scene, not just for its file to load.

## Next

1. Sam: look at the phone's default view. It frames the full board at 21–25 km, so it is all far form, and the
   default look changes (the night lit windows are gone). If that isn't wanted, 2c is the alternative, at about
   −18 MB with no look change.
2. A16 run on the frozen build of de889627, served on 0.0.0.0:4656 from
   `~/Developer/sim-atlanta-whitefar-frozen-de889627`. The URLs are in the PR. The server stops at about 15:50
   on 2026-11-28 (its 2 h limit) or when this session ends. To restart it, from `web/`:
   `./node_modules/.bin/vite preview --outDir ~/Developer/sim-atlanta-whitefar-frozen-de889627 --host 0.0.0.0 --port 4656 --strictPort`.
3. Possible follow-ups, not started:
   - On Low, the `houses (far-far)` mesh (3.2 MB) is hidden whenever the far form shows. Check whether
     VERY_FAR_M < 15 km still needs it.
   - 2c.

## State

Data came from the `road-kit-bridges` worktree's staged `web/public/data`, plus `pnpm data:bake` on this
branch. The frozen preview on :4656 is the only service still running. I left it up on purpose for the
phone run; stop it afterwards. The perf lock is released.
