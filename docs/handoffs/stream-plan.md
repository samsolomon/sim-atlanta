# Scaling planner handoff (2026-12-07)

Owner: the City scaling planner (worktree `stream-plan`, branch `samsolomon/stream-plan`).
Coordinator: the Air City-view Claude (Run `run_348717205e38`).

## Delivered

- [`docs/scaling-plan-v3.md`](../scaling-plan-v3.md): the plan. No product code.
- [`docs/log/scaling-plan-v3/rungs.py`](../log/scaling-plan-v3/rungs.py): the script behind the
  tile counts and pixel sizes in §3.3 and §3.5. `python3 docs/log/scaling-plan-v3/rungs.py`.
- Review: `pnpm review` with Codex (`gpt-6.2-sol`, medium), two rounds (`596430d48`, then
  `80b077d00`). Ten findings in all, nine folded in and one answered. The second round's fixes
  are unreviewed (two rounds is the charter's limit). The plan's last section records them.

- Real A16 readings from the coordinator (release 35, `msg_2bac12e24bc0`) are folded into §1,
  §3.5, §3.6, §6 and §7: 78–86 fps on the east walk, about 10 s to ready, stalls of 0.6–1.5 s
  while rows swap, and people at no measurable cost. Added after the two review rounds.

- The coordinator's A16 phase trail for release 35's start (`msg_6e7302cc9317`) is in §3.6:
  terrain 3.0 s and streets and freight 1.35 s of the phone's 9.4 s to a first frame. It added
  increment 1b (start-up: those two stages leave the main thread), which can run beside 1–3.
  Passed to the spike agent (`tile-spike-da`) on 2026-12-08.

- The spike agent's early readings (2026-12-08) are noted in §3.1 of the plan: the geometry
  caps hold once quantized, the per-tile triangle and draw caps do not, and level 0 packs are
  too big to bake as planned. The spike's report (`docs/handoffs/tile-spike.md`) is where
  §3.1's caps and §3.3's tables get redone; this plan only flags them.

## Next action

1. Sam's answers to §8 of the plan. The first one decides everything else: run the spike, and
   pause new work on the row system until it reports.
2. If yes: the spike (§6, increment 0). Its owner should be whoever will own the tile run time.
   It needs the perf lock for its timed runs and the coordinator's A16.

## Open

- **The measurement report is in and final** (`docs/handoffs/stream-measure.md` at `edfcdfe8d`
  on `samsolomon/stream-measure`). The plan's figures are checked against it, including the
  cold-link timings (a linked row colours at 19–23 s at 6×, R16 at 41 s: the queue behind the
  pinned areas is Sam's "most of a minute") and the heap snapshots. No measurement slot is
  left open in the plan.
- **The three extra readings** the plan asked the measurement agent for (the floor with boards
  left out, the timing split for one row, and the peak during a row swap) were run and are in
  the plan.
- **Messaging.** This session could not open a message to the coordinator: the Run isn't known
  to the Studio's Orca, and `--on air` is refused ("Remote Orca runtime rejected the pairing
  token"). Only `reply --id` to a message that has reached this session works. The first one arrived
  at 23:50 on 2026-12-07 (the A16 readings), and the reply to it carries the plan's head.

## Checks

Docs only, so no build or test run. The review is the check. The script's numbers were
re-run after each review round: 3,000 samples per rung, an exact tile test, and a whole-square
orbit fitted to the square's corners.
