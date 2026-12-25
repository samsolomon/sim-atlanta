# Rail kit · Lindbergh Center

Astra owns `samsolomon/rail-kit-lindbergh` from main 7c88ccd95. Studio lead owns integration. Refs #1157, #1228. Code 78a63ce15, integrated with 43659e3f8.

* From web run `pnpm exec vite --config scripts/rail-kit/config.ts --host 127.0.0.1 --port 5532 --strictPort`. Open `/?view=models&dev&kit=lindbergh&whole&clean&q=low`. Try `&section`, `&night=1` or `&before`.
* [Station](../log/rail-kit-lindbergh/hall-day.jpg), [night](../log/rail-kit-lindbergh/hall-night.jpg), [pocket](../log/rail-kit-lindbergh/pocket-day.jpg), [switches](../log/rail-kit-lindbergh/throat-day.jpg), [cameras](../log/rail-kit-lindbergh/cameras.json), [controls](../log/rail-kit-lindbergh/controls.json) and [references](../../web/scripts/rail-kit/references.md). Studio rail-kit-lindbergh retains the originals.
* Type check and 102 tests in each configuration. Low station 1,720 at night plus 1,048 for the pocket over the main tracks. No production imports, deployment, data rebuild, placement or face assignment.
* B1 owns the short-turn adapter and edge handoff tests in the Studio rail-kit-low-plan report. Recheck switch clearances, route ownership and Low draw capacity before integration. A nearby live point alone cannot choose NX.

# Rail kit · Lenox

Astra owns `samsolomon/rail-kit-lenox` from main 7c88ccd95. Studio lead owns integration. Refs #1157, #1228. Code bb8bba753, integrated with 43659e3f8.

* From web run `pnpm exec vite --config scripts/rail-kit/config.ts --host 127.0.0.1 --port 5532 --strictPort`. Open `/?view=models&dev&kit=lenox&whole&clean&q=low`. Try `&section`, `&before` and `&night=1`.
* [Approach](../log/rail-kit-lenox/hall-day.jpg), [night](../log/rail-kit-lenox/hall-night.jpg), [second entrance](../log/rail-kit-lenox/south-day.jpg), [cut](../log/rail-kit-lenox/cut-day.jpg), [portal](../log/rail-kit-lenox/portal-day.jpg), [poses](../log/rail-kit-lenox/cameras.json) and [controls](../log/rail-kit-lenox/controls.json). The Studio retains PNGs and controls under rail-kit-lenox.
* Type check and 101 kit tests in both configurations. Low 1,512 day and 1,704 night. No production imports, deployment, data rebuild, placement or boarding assignment. Review the second roof and [inferred lighting](../../web/scripts/rail-kit/references.md). Reconcile street, walls and rail heights before any placement.
