# Rail kit · K7 massing · 24 December

Astra owns `samsolomon/rail-kit-k7`, stacked on [K6 at 5bda530da](https://github.com/samsolomon/sim-atlanta/commit/5bda530da8766c1be6e55cf3e3d5ca4de28f8809). Studio lead owns integration. Refs #1157, #1228.

* [Lindbergh Center](../log/rail-kit-k7/lindbergh-massing.jpg), [Buckhead](../log/rail-kit-k6/buckhead-massing.jpg) and [Lenox](../log/rail-kit-k6/lenox-massing.jpg). Two daylight angles per site with camera positions and a scale CQ400. [Evidence and measurement notes](../../web/scripts/rail-kit/references.md). Original sheets and camera records in the Studio rail-kit-k6 and rail-kit-k7 reports.
* From web run `pnpm exec vite --config scripts/rail-kit/config.ts --host 127.0.0.1 --port 5532 --strictPort`. Visit `/?view=models&dev&clean&kit=lindbergh&whole` or replace lindbergh with buckhead or lenox. Add `&section` for the second study.
* Kit TypeScript and 91 tests in both runners. Study volumes only. No world placement, boarding assignments or junction at Lindbergh.

Wait for shape feedback before detailing any of the three stations. The north hall is truncated to the reservation. Detailed night and Low studies, review and full PR checks remain pending.
