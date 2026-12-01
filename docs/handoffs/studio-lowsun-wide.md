# Studio low sun on wide views, handoff (2026-11-30)

Owner: a follow-up lighting agent on the Mac Studio (worktree `weather-light`). Coordinator: the Air
City-view Claude. Branch `samsolomon/lowsun-wide`, code head `114ef2164`, one PR to main.

## What changed

`web/src/city/sky-look.ts`: at low sun, from 4 km of camera distance (full at 6.5 km), the sky fill
and its ground bounce gain 0.8 intensity and lean 30% toward the golden-hour peach, and the table is
8% darker. It scales with the open sky like the amber, and fades out between 3° above and 3° below
the horizon. `city.ts` passes the orbit distance. Values only: no new shader programs. Web only: a
release needs a `web/dist` rebuild, no `pnpm data`.

## Next

1. Coordinator: show Sam `docs/log/ui/lowsun-wide/golden-hour-wide.jpg`, then give the merge go.
2. Open for Sam:
   - Sam's Midtown view (2,973 m) is under the 4 km start, so it does not change. Starting the lift
     lower would reach it, and also the openers on a phone held upright (up to 3.86 km).
   - At sunrise +30 the lifted board is now much warmer than its rosy table.
   - The board's mean brightness is still below the table's (full board, sunset -30: 127 against 159
     on High, 149 against 159 on Low).

## Evidence

- Checks on `114ef2164`, base `bb35e981a`: `pnpm test` (web 1,890 passed, 1 skipped; worker 10),
  `pnpm build`, and `pnpm test:perf` on both, with the same calls and programs in every scenario.
- Stills: base `7d58778ff` against the change before its rebase onto `bb35e981a`; the two rebased
  commits after it only changed wording, a comment and tests.
- Sheets: `docs/log/ui/lowsun-wide/`. Cameras: `&open=board`, `&open=bofa`,
  `&cam=500,-2357,-39,45,6500` (the 6.5 km view) and `&cam=500,-2357,-39,57,2973` (Sam's Midtown),
  with `t=2026-11-30T10:00:00-05:00&speed=0.001&perf=silent&hide=vehicles` and weather and time set
  through `__scene`.
- `pnpm test` needs a fresh `pnpm data:bake` after #783, or two `ground-bake` tests fail as stale.
- Capture, comparison and sheet scripts lived in the session scratchpad and are not kept.
- No dev server or browser is left running, and the perf lock is released.
