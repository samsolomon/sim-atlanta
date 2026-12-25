# Rail kit · Lindbergh Center

Astra owns `samsolomon/rail-kit-lindbergh` from main 7c88ccd95. Studio lead owns integration. Refs #1157, #1228. Code ac926a030.

* From web run `pnpm exec vite --config scripts/rail-kit/config.ts --host 127.0.0.1 --port 5532 --strictPort`. Open `/?view=models&dev&kit=lindbergh&whole&clean&q=low`. Try `&section`, `&night=1` or `&before`.
* [Station](../log/rail-kit-lindbergh/hall-day.jpg), [night](../log/rail-kit-lindbergh/hall-night.jpg), [pocket](../log/rail-kit-lindbergh/pocket-day.jpg), [switches](../log/rail-kit-lindbergh/throat-day.jpg), [cameras](../log/rail-kit-lindbergh/cameras.json), [controls](../log/rail-kit-lindbergh/controls.json) and [references](../../web/scripts/rail-kit/references.md). Studio rail-kit-lindbergh retains the originals.
* Type check and 93 tests in each configuration. Low station 1,720 at night plus 1,048 for the pocket over the main tracks. No production imports, deployment, data rebuild, placement or face assignment.
* B1 owns the short-turn adapter and edge handoff tests in the Studio rail-kit-low-plan report. Recheck switch clearances, route ownership and Low draw capacity before integration. A nearby live point alone cannot choose NX. Canterbury detail stays held.
