# Rail kit · Lindbergh Center

Astra owns `samsolomon/rail-kit-lindbergh` from main 7c88ccd95. Studio lead owns integration. Refs #1157, #1228. Code 78a63ce15, integrated with 43659e3f8.

* From web run `pnpm exec vite --config scripts/rail-kit/config.ts --host 127.0.0.1 --port 5532 --strictPort`. Open `/?view=models&dev&kit=lindbergh&whole&clean&q=low`. Try `&section`, `&night=1` or `&before`.
* [Station](../log/rail-kit-lindbergh/hall-day.jpg), [night](../log/rail-kit-lindbergh/hall-night.jpg), [pocket](../log/rail-kit-lindbergh/pocket-day.jpg), [switches](../log/rail-kit-lindbergh/throat-day.jpg), [cameras](../log/rail-kit-lindbergh/cameras.json), [controls](../log/rail-kit-lindbergh/controls.json) and [references](../../web/scripts/rail-kit/references.md). Studio rail-kit-lindbergh retains the originals.
* Type check and 102 tests in each configuration. Low station 1,720 at night plus 1,048 for the pocket over the main tracks. No production imports, deployment, data rebuild, placement or face assignment.
* B1 owns the short-turn adapter and edge handoff tests in the Studio rail-kit-low-plan report. Recheck switch clearances, route ownership and Low draw capacity before integration. A nearby live point alone cannot choose NX.

# Rail kit · Lenox

**Replaced 28 December 2026.** `kit=lenox` and `kit=buckhead` now draw City's survey layouts. See [the station handoff](buckhead-stations.md). The record below describes the old model.

Astra owns `samsolomon/rail-kit-lenox` from main 7c88ccd95. Studio lead owns integration. Refs #1157, #1228. Code bb8bba753, integrated with 43659e3f8.

* From web run `pnpm exec vite --config scripts/rail-kit/config.ts --host 127.0.0.1 --port 5532 --strictPort`. Open `/?view=models&dev&kit=lenox&whole&clean&q=low`. Try `&section`, `&before` and `&night=1`.
* [Approach](../log/rail-kit-lenox/hall-day.jpg), [night](../log/rail-kit-lenox/hall-night.jpg), [second entrance](../log/rail-kit-lenox/south-day.jpg), [cut](../log/rail-kit-lenox/cut-day.jpg), [portal](../log/rail-kit-lenox/portal-day.jpg), [poses](../log/rail-kit-lenox/cameras.json) and [controls](../log/rail-kit-lenox/controls.json). The Studio retains PNGs and controls under rail-kit-lenox.
* Type check and 101 kit tests in both configurations. Low 1,512 day and 1,704 night. No production imports, deployment, data rebuild, placement or boarding assignment. Review the second roof and [inferred lighting](../../web/scripts/rail-kit/references.md). Reconcile street, walls and rail heights before any placement.

# Rail kit · Canterbury Junction

Superseded on 25 December by [Canterbury Junction heights](canterbury-heights.md): surveyed heights and no brown block. The flat comparison (`&before`) is retired with the approved split. The notes below describe the earlier flat model.

Astra owns `samsolomon/rail-kit-canterbury` from 43659e3f8. Studio lead owns integration. Refs #1157, #1228. Code b7dbdb9ed.

* From web serve `pnpm exec vite --config scripts/rail-kit/config.ts --host 127.0.0.1 --port 5532 --strictPort`. Open `/?view=models&dev&kit=canterbury&whole&q=low&clean`. `&night=1` shows night. `&before` is retired here.
* [Bend](../log/rail-kit-canterbury/bend-day.jpg), [night](../log/rail-kit-canterbury/bend-night.jpg), [side](../log/rail-kit-canterbury/span-day.jpg), [points](../log/rail-kit-canterbury/points-day.jpg), [cameras](../log/rail-kit-canterbury/cameras.json), [controls](../log/rail-kit-canterbury/controls.json) and [evidence](../../web/scripts/rail-kit/references.md). Studio rail-kit-canterbury retains originals.
* 101 tests in each configuration plus kit type check. K3 with K7 costs 1,186 Low triangles. Keep the study block out of the strip. Recheck every span, track profile and road contact in B1 before Sam’s on-map review. North Line height and boarding faces are open. No production imports, data rebuild or deployment.
