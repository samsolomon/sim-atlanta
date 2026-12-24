# Rail kit · K2b · 24 December

Astra owns `samsolomon/rail-kit-k2b`, based on the [K2 squash](https://github.com/samsolomon/sim-atlanta/pull/1240) at 9ff1d709a with main refreshed to 4b4f585d8. Code checked at 2cb25bd85. Studio lead owns integration. Refs #1157, #1228.

* [150 m day](../log/rail-kit-k2b/150-day.jpg), [150 m night](../log/rail-kit-k2b/150-night.jpg), [900 m day](../log/rail-kit-k2b/900-day.jpg), [900 m night](../log/rail-kit-k2b/900-night.jpg), [camera poses](../log/rail-kit-k2b/cameras.json). Original PNGs and controls.json are in the Studio rail-kit-k2b reports directory.
* From web run `pnpm exec vite --config scripts/rail-kit/config.ts --host 127.0.0.1 --port 5532 --strictPort`. Open `/?view=models&dev&clean&kit=median&whole&q=low`. Orbit for automatic switching or pin `&form=low`, `&form=legacy` or `&form=far`. Add `&night=1` or `&case=curved`.
* Kit type check and 52 tests in both runners. [City comparisons](../log/rail-kit-k2b/controls.json) use 960 × 600, seed 814, slice=0, paused timetable, fixed animation time after settling and no UI. [Manifest checks](../log/rail-kit-k2b/manifests.json) exclude animated social JPEGs. No production imports, rebake or deploy.
* [Low admission estimate](../../web/scripts/rail-kit/low-budget.md). The 600 m study costs 1,744 triangles near, 796 far by day or 808 at night. Reserving every strip part at the R16 peak would exceed the memory target by 4,886,208 bytes. Before B1, verify staging, carry and shared train pools, plus measured packet costs and draws. The station, yard and turnout allocations remain estimates.

Next on approval, study the two Canterbury switches in K3. North Line height and station boarding faces remain unassigned.
