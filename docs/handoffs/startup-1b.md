# Start-up 1b: downtown off the main thread

Owner: start-up 1b agent (Studio). Branch `startup-1b-offthread`. Spec: docs/scaling-plan-v3.md §6
increment 1b and §3.6.

What moved off the boot task, per layer:

- **Terrain (first ground):** a Worker (`terrain/surface-prebuild.ts`, already in main and now used at
  boot). It builds the same triangles while the landmarks build on the main thread.
- **Landmark creators, terrain assembly and batching:** still on the main thread, but in tasks of
  about 40 ms (`core/slice.ts` `runInTasks`). Each landmark group ends with a `stage:terrain/...` mark.
- **Streets and freight:** baked by `pnpm data:bake` (`city/downtown-bake.ts`, `.node.ts`,
  `scripts/downtown.bake.ts`) into `scene/downtown/transport-bake-{low,high}.bin.gz` (1,351 / 2,195 KiB).
  The page replays it instead of drawing. A print of the inputs ties the bake to the page (the code
  hash, the vignette, the grid sha256, and the openings, joins, yields, plans, cut walls and cut to
  0.1 mm). Anything else falls back to the in-browser build. Use `?bake=0` to turn it off, and
  `__perf.downtownBake` or `summary.downtownBake` to see whether it was adopted.
- **Downtown arterial cars:** built once colour shows, in 40 ms tasks (as the coordinator approved:
  cars may join a moment after the city appears). Their streetcar blocks read the rail's heights once
  per build, not once per course.
- **Frames while building:** every yield waits for a painted frame once 200 ms have passed without one
  (`core/slice.ts` `breathe`). Message tasks alone ran back to back on the A16.

Two lessons:

1. **Node and Chrome differ in the last bit of some Math results.** That made the first print, over
   the drawn ground, never match in a browser. Never print derived geometry.
2. **Sliced stages change who finishes first.** Bridge piers now draw downtown's first, explicitly
   (`setPiers(..., lead)`), as main always did.

Deploy: needs `pnpm data:bake` (after `pnpm data`), a rebuild of `web/dist`, and a redeploy. Without the
bake files the page builds the streets itself, as before, and `vite build` warns.

Evidence:

- **6x A/B (Studio, 384x692, Low):** first frame 6.54 → 5.26 s, ready 6.83 → 5.58 s, longest boot
  task 2.9 s → 535 ms.
- **Desktop stills:** 16 views (Low and High, day and night, three openers and the full board) against main, at main's own noise floor. The exception is low night Centennial: max 12/255 on 0.003% of pixels. Picture: `docs/log/startup-1b/board-low-day.png`.
- **Browser parity:** baked against `?bake=0`, every mesh exact.
- **A16 (coordinator, 93cc5b60a against release 37, Low, interleaved):** the bake was adopted on 7 of 7 runs.
  - First frame, default opener: median 10.1 → 8.3 s. Ready went from 9.8–12.0 s to 8.0–10.0 s.
  - Longest task before ready: 0.6–0.8 s (board: 1.3 s, after first frame, as on main).
  - Worst gap after ready: equal to main.
  - Raw data: `studio:~/Developer/ref/device-gate/s1bb*`.

Known remainder (carried into 1c): one gap of 1.1–1.4 s just before first frame. It is the rest of
City's setup after the lights stage (ending at `city:built`) and the first render, run back to back
with no painted frame between them. It is no worse than main. (An earlier version of this note
called it upload then compile.)

Correction (2026-12-08, 1c): this note first said the A16's ground Worker takes ~2.7 s and that the
main thread waits ~0.76 s for it, and proposed starting the Worker earlier (option A). Both were
inferences from a window with few long tasks. That window, landmarks 3 → terrain/ground, is mostly
the terrain build's 40 ms slices, which the long-task list does not show. A also cannot start
earlier: the Worker needs the terrain openings, which come from the MARTA alignments. A is dropped.
1c adds a `surface:ready` phase and `summary.surfaceWorkerMs` to measure the wait instead.
