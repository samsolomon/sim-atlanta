# Studio landmark opener handoff (2026-11-28)

Owner: the memory agent on the Mac Studio (worktree `white-far-memory`, branch `samsolomon/landmark-opening`,
stacked on #742). Coordinator: the Air City-view Claude. Not for merge until the coordinator says go,
and not before the A16 gate.

## Done

- City opens on one of three curated landmark shots (`web/src/city/opening-shots.ts`), picked at random
  per fresh visit and kept on reload. Shots back off on narrow windows (3711 m on the A16), and Ansley opens
  no nearer than 2400 m (High geometry). A link with a camera, a share URL, profile cameras and drive win.
  `?open=board` keeps the full board, and `?open=<id>` pins a shot.
- The opening aims at the shot from the first frame. An unloaded row draws as the white placeholder and
  dissolves into colour when it mounts.
- The default-view budget is re-based on the opener (Sam). The full board is still measured (`*-board`
  entries). The numbers are in `docs/perf.md`.
- Two Low dusk/night shadow-depth compiles are allow-listed (`_lateCompiles`). They are the prewarm gap the
  opener exposes; see Next, item 2.
- The frozen build for the A16 gate is
  `~/Developer/releases/sim-atlanta-opener-whitefar-6c34f0f5.tar.gz`. Its `.sha256` sits beside it:
  a4a6ba7c54761dcb1bdd9bbb4f8ae39f4aa42e912ffaab5c20bed19e00bc4b4b.

## Next

1. Sam: the Ansley phone framing at 3711 m (it reads as a skyline, and is dim at night). Left as it is
   until he answers.
2. Done: the shadow-depth prewarm is PR #750, stacked on #748. It empties `_lateCompiles` again. Retarget
   it to `main` once #748 merges.
3. 2c (free near houses when hidden, pack buildings). Then try Ansley at 1287 m on High.

## State

No services are running. The perf lock is released.
