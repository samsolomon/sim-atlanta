# Hulsey Yard kit

The yard-kit worker owns the branch. The coordinator owns the merge decision on [PR #927](https://github.com/samsolomon/sim-atlanta/pull/927). The yard integrates the merged rail rollout at `608f707d3`. The matched production captures compare Krog Market main `ccd98a941` with container revision `efea1b8f3`. [Survey, counts, assumptions and reuse plan](../landmarks/hulsey-yard.md)

The February aerial puts the 1,052 m string on spur `osm:way:9260640`. The fixture places 37 illustrative cars and 329 illustrative boxes across 179 occupied positions. Nine slots stand open. One crosswise loose box is visible on the east apron. The references do not establish additional loose boxes or a row of loaded chassis at the gate. It also restores the roof over the mapped western truck inspection lanes, two paired-head masts and the Wylie panel fence. PR #924 keeps this spur in the #921 physical rail fixture. R16 and Brookwood use the new row-pack path. The freight simulation and timetable keep their existing paths.

| Frame | Camera and clock |
|---|---|
| Day | [Sam’s camera at 14:00](http://127.0.0.1:5319/?view=city&east=1&q=high&cam=2554,116,-71,67,928&t=2026-11-20T14:00:00-05:00&speed=0) |
| Full night | [Same camera at 22:00](http://127.0.0.1:5319/?view=city&east=1&q=high&cam=2554,116,-71,67,928&t=2026-11-20T22:00:00-05:00&speed=0) |
| East apron | [Stack rows and parked string](http://127.0.0.1:5319/?view=city&east=1&q=high&cam=3210,84,-50,55,380&t=2026-11-20T14:00:00-05:00&speed=0) |

The matched comparisons show the concrete and curved siding from Sam’s camera and the gaps, recessed lower rails and uneven stack heights from the east apron. The ballast shoulders remain visible where they meet the hardstand. Full night leaves the yard dim. [Day comparison](../log/yard-kit/day.jpg) · [Night comparison](../log/yard-kit/night.jpg) · [East apron comparison](../log/yard-kit/close.jpg)

The coordinator’s Orca tab holds the revised east-apron comparison. The interactive preview there stalled on its opening frame. The production Chrome captures supplied all three comparisons.

Both tiers retain all 37 cars. The terrain test samples both truck centres on every car against the actual S9 surface. The maximum difference was 1.9 mm Low and 2.3 mm High.

On the revised branch, the full local `pnpm test` passed 20 Rust, 41 pipeline, 2,336 web and 10 Worker tests, with two existing web skips. The production build and type check passed and generated 253 static share entries. Claude Sonnet reviewed the original kit. Codex gpt-6.2-astra at low effort reviewed the container revision. The initial review requested a current close comparison and flagged a local Python environment symlink. The still has been refreshed and the symlink was never in git. The second review found that the cross-tier test assumed a unit-height template. It now measures both geometry bounds before comparing the roofs. A future source refresh that shortens the spur below 1,335 m would require updating the placement. The fixture test checks that all 37 cars fit the staged source.

The fresh worktree copied staged static data, regenerated east and Midtown packs using this checkout’s square-board staging script, and ran `pnpm data:bake`. For release, run `node scripts/stage-square-board.mjs` and its `--midtown` variant on the staged data, followed by `pnpm data:bake`, `pnpm build` and `pnpm deploy` to publish the Worker assets. No new feed, credential or upstream request is needed.

## Production measurements

| High view | Draws, main → kit | Programs, main → kit | Median triangles, main → kit |
|---|---:|---:|---:|
| Default day | 193 → 193 | 95 → 95 | 3,800,301 → 3,800,301 |
| Default night | 222 → 222 | 95 → 95 | 3,810,078 → 3,810,078 |
| East board day | 435 → 435 | 93 → 93 | 6,741,380 → 6,741,380 |
| East board night | 486 → 486 | 93 → 93 | 7,143,044 → 7,143,044 |
| Sam’s view, day | 159 → 160 | 95 → 95 | 4,434,350 → 4,476,760 |
| Sam’s view, night | 176 → 177 | 95 → 95 | 4,472,207 → 4,514,617 |
| Stack rows, day | 81 → 83 | 95 → 95 | 3,327,117 → 3,377,423 |
| Stack rows, night | 97 → 99 | 95 → 95 | 3,361,738 → 3,412,044 |

At the Low stacked-container camera, draws were 49 → 51, programs 79 → 79 and geometry 144.1 → 144.2 MiB (+0.1 MiB).
The first paired Low east walk peaked at 173.4 → 173.4 MiB of geometry and 349 → 348 MiB of post-GC heap. The Low camera kept one envelope per occupied slot with the same roof paint and height as the top High box.
