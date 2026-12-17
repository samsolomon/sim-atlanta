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
