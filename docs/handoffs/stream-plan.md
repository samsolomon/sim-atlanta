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

## Next action

1. Sam's answers to §8 of the plan. The first one decides everything else: run the spike, and
   pause new work on the row system until it reports.
2. If yes: the spike (§6, increment 0). Its owner should be whoever will own the tile run time.
   It needs the perf lock for its timed runs and the coordinator's A16.

## Open

- **The measurement report had not landed** when the plan was pushed
  (`docs/handoffs/stream-measure.md`, branch `samsolomon/stream-measure`). The plan marks the five
  places that wait for it (§9). Two interim figures from that agent's `wire.tsv` are used and
  labelled interim: bytes per row as served, and the `max-age=0` cache header.
- **Three extra readings the plan needs** from the measurement task, in order of value: the
  fixed floor with every unloadable board white; the white-to-colour time for one east row split
  into waiting, fetch, parse, build, upload, compile and dissolve; and the peak during a row
  swap against heap after GC. Sent to the measurement agent directly on 2026-12-07 (a
  local peer session, `stream-measure-19`), with a request to pass the coordinator one line
  saying the draft is up.
- **Messaging.** This session could not open a message to the coordinator: the Run isn't known
  to the Studio's Orca, and `--on air` is refused ("Remote Orca runtime rejected the pairing
  token"). Only `reply --id` to a message that has reached this session works. The first one arrived
  at 23:50 on 2026-12-07 (the A16 readings), and the reply to it carries the plan's head.

## Checks

Docs only, so no build or test run. The review is the check. The script's numbers were
re-run after each review round: 3,000 samples per rung, an exact tile test, and a whole-square
orbit fitted to the square's corners.
