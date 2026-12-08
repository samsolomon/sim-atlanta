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

## After the spike (2026-12-08)

The spike (`docs/handoffs/tile-spike.md` at `ec556112f` on `samsolomon/tile-spike`) tripped four
stop rows and the gap row. At the coordinator's request the plan was revised, docs only:

- §0 opens with a status note: what held (memory, on the Studio), what tripped, and why none
  of the trips is yet a verdict on the design.
- §3.3 puts the cuts the spike drew beside the planned ones, and adopts its nine rules. The
  memory gates passed for the cuts drawn; from 3 km out those were coarser than the plan's.
- §6 has the spike's outcome, a table of what Sam would be waiving if building started now,
  the open question of how level 0 tiles reach a phone, a new increment 0b (20–30 h on the
  throwaway branch) and a new order: 0b with 1b beside it, then 1, 2, 3, 4. The rows 0b can't
  read are written into the gates of increments 1 and 2, each with a stop.
- §8 says which of Sam's decisions are ready.

One thing from reading the spike's code that the coordinator's summary did not have: its
Worker downloaded baked packs and only unpacked, merged and painted them
(`web/src/city/tile-spike/worker.ts`). Baked packs are this plan's own route for everything
that exists today (hand-built areas in §4, the east rows in increment 3), so the size row and
the timing rows bear on increments 3 and 4 directly, and the download is a cost of the plan as
written: 31 MB at the phone tier's start in the spike, against 5.6 MB for all of today's
boards. Building from source in a Worker, which the plan keeps for ordinary ground outside
today's board, has never been timed on the A16. 0b benches both.

Also changed by the spike's per-tile draw cost (about 20 for a level 0 tile): the desktop's
3 km view no longer fits its draw ceiling as first tabled, and is held to about 12 level 0
tiles with the rest at level 1 (§3.3).

This revision is not reviewed by Codex (the two rounds are used).

## Next action

1. Sam's answer to §8 item 1: run 0b and start 1b (recommended), build now and waive the rows
   in §6's table, or stop.
2. If 0b: whoever ran the spike owns it; it needs the perf lock, the coordinator's A16 and,
   for Safari, the coordinator's iPhone 15 Pro or a Mac.
3. If 1b: it is product code on today's start-up path (`data:bake`, terrain and streets) and
   needs an owner and an A16 gate run.

## Open

- **The measurement report is in and final** (`docs/handoffs/stream-measure.md` at `bf749d319`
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
