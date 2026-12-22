# Season fade (2026-12-17)

Branch `samsolomon/season-fade-build`. A picked season crossfades from a copy of City's last old frame
(`web/src/city/season-fade.ts`), on the weather's ease. Plan and baseline numbers:
`~/Developer/ref/codex-batch/reports/season-fade/report.md`.

## What it does
- Snaps on boot, `?season=` links, a resume from Models, a followed vehicle and calendar day steps.
- Drops the copy on a camera move, resize, clock jump, or leaving the present (so a live frame never
  covers a timetable scene). A second pick bakes into the same canvas. A flash frame waits.
- Cuts changed glass panels out of the copy, or a closed panel's blur would linger.
- Rain and snow frozen in the copy read fine, so precipitation is not hidden. Reduced motion keeps the fade.
- The late High program was the ink mask for the bare limbs (`foliageMask1:solid`, instanced). It now
  compiles one frame after the boot prewarm (`FoliageMaskPass.warm`), about 1 s after ready. Summer
  boots now hold 97 High programs at idle, as winter boots already did. That is one more on the July
  board entry, which is inside the program reserve: Sam's call if test:perf marks it.

## Measured (Studio)
- Switches link no shader on High or Low; the sweep fails (1 late program) with the warm-up removed.
- Low east walk with a mid-walk switch: 343 to 344 MiB after GC, the same as without (ceiling 345).
  A moving camera drops the copy at once, and the copy is not JS heap (1.1 MB at the A16 viewport,
  19.8 MB at 2880x1800).
- No slicing was built. It is for later if the A16 switch stall is over 200 ms.

## A16 (before any merge)
`~/Developer/ref/codex-batch/reports/season-fade/a16/`: `dist` is R54 `fb206fe7e` plus this change
(cherry-picked in `src`, one conflict in the lightning lines), `measure.js` is the console snippet.

## Watch
The snow-anchor work changes rain and snow in `city.ts`; merge it in if it lands first.

## 2026-12-22 · R71 phase 2

The Studio lead owns the merge of [#1043](https://github.com/samsolomon/sim-atlanta/pull/1043).
The six patches were first rebased on `cd37e4e0d` and then on `385461988`
when Park Tavern merged. Weather anchoring matches main. The one City
conflict kept the garden-light date update with holiday and scenery inside
the existing season callback. The build log retains both December 17 entries.
Claude reviewed the rebase as MERGEABLE with zero code findings.

| Pair | Main peak / after GC MiB | Head peak / after GC MiB |
| --- | ---: | ---: |
| 1 | 451 / 426 | 448 / 426 |
| 2 | 455 / 426 | 451 / 425 |
| 3 | 444 / 426 | 447 / 426 |
| Median | 451 / 426 | 448 / 426 |

All six runs recorded 85 calls and 97 programs. The 448 MiB median passed the
458 MiB release hold threshold. The updated program sweep exercised the
season picks at 97 High and 82 Low programs with zero late compiles. It
found the existing solid foliage-mask late link on main's first winter pick.

Low draw counts, median triangles, geometry and retained JS heap matched.
Christmas Midtown matched at 1,525,981 triangles and 82 programs. The
original warm-up increased resident programs from 81 to 82 at the Low
opening and east walk and from 93 to 94 on the High July board. The latter
is inside the High program reserve. The lead owns the merge decision on the
per-view program counts. The season pass and its stall are unchanged.

Run `pnpm data:bake` and rebuild for release. The transport bake fingerprint
changed with the web source, and both street mesh payloads match main.

The [park](../log/2026-12-17-season-fade/park.jpg), [rain](../log/2026-12-17-season-fade/park-rain.jpg),
[snow](../log/2026-12-17-season-fade/park-snow.jpg) and [Low phone](../log/2026-12-17-season-fade/low.jpg)
stills show the post-Tavern baseline and the rebased fade at the original
cameras, in daylight and at night. The PR records the final head, test
results and CI state.
