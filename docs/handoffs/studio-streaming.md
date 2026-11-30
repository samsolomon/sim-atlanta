# Studio streaming handoff (2026-11-29)

Owner: the streaming agent on the Mac Studio (worktree `streaming`, branch
`samsolomon/streaming-0-plan`). Coordinator: the Air City-view Claude.

## Done

- Increment 0: the design note, [`docs/streaming-plan.md`](../streaming-plan.md). It defines three
  tiers (full, far, white), residency rules tied to today's far switch and live fog, demotion
  triggered by the budget, the unmount undo paths, the scheduler and frame budget, the board
  manifest, and increments 1a, 1b, 2, 3 and 4. No code changed.

## Next

1. Coordinator: review the note (architect-plan-review). Sam: decisions D1 to D5 in §9. None of
   them blocks 1a.
2. Increment 1a (full ↔ far, behind `?stream=1`) on a new branch from main. It starts with the
   audit of references into building layers (§10).

## State

Head: the latest commit on `samsolomon/streaming-0-plan`. No dev servers, Chrome or perf lock held.
`orca orchestration send --on air` is still rejected (a stale pairing), so reports go by `reply`
to the coordinator's latest message.
