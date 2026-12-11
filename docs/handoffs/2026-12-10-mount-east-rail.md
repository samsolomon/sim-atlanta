# mount-east-rail: slice the east rail attach (release 46)

## What changed

- `city/east-rail.ts`: `eastRailSteps` is the builder as a generator; `buildEastRail` runs it in one
  go (tests and the square-board preview). `at()` finds its segment by binary search.
- `city/city.ts`: `attachEastRail` spreads `martaAlignmentSteps` and `eastRailSteps` over frames
  (`runBudgeted`, the section builds' budget), computes the berths, waits for a painted frame, then
  attaches mesh, picking, tracks, berths and bounds in one task. `?slice=0` still does it all at once.

The track now appears about 1.1 s after the attach starts (0.3 s before), longer while the camera
moves, because it takes the 2 ms moving budget. Until then trains keep the downtown tracks, as they
did before the attach. `SHARE.idleMaxMs` and `city/stream/` are untouched. No data, contract or
terrain change; a release bakes and builds as usual.

## Evidence

- Rail and light geometry byte-identical to main (both seams, both detail levels), and a test holds
  the sliced build to the one-task build.
- Studio, headless, 6× CPU throttle, 3 cold Low loads each (**not phone numbers**; GPU compile reads
  about 3× low): worst gap in the first 6 s after ready 283/300/300 ms before, 183/183/167 after;
  longest `buildEastRail` step 86–90 → 5–6 ms; longest `martaAlignments` step 45–50 → 8–9 ms.
  `setTracks` (13–17 ms) and the berths (6–10 ms) were not sliced.
- Fill time, same runs: last area 24.0/24.3/24.4 s after ready before, 24.5/24.6/25.2 after.
- Low east walk: heap peak 350 MiB, geometry 173.6 MB (peak 174.6). High night board 478 draws;
  programs 95 default High, 93 board.

- Matched stills, [before and after](../log/mount-east-rail/before-after.jpg): the two Low views are
  pixel-identical outside the perf overlay and a toolbar icon. The two High views differ by at most 32
  of 255 levels, as edge speckle on buildings and trees as much as on the station. Draws and triangles
  match. Train picking was not click-tested; its code is unchanged.

## Left

- **A16 before and after** is not run yet. Package and run sheet:
  `~/Developer/ref/codex-batch/mt-mp/mount-east-rail/` on the Studio (part A the gap, part B the
  default opening view's fps). The builds are main 8b7e17f4d and 28a0b5a98, each with the
  mount-profile marks.
- The coordinator's merge go.
