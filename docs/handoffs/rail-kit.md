# Rail kit · Buckhead · 24 December

Astra owns `samsolomon/rail-kit-buckhead` from main 7cdeb32e3. Studio lead owns integration. Refs #1157, #1228. Code checked at 08993425e.

* [North](../log/rail-kit-buckhead/north-day.jpg), [night](../log/rail-kit-buckhead/north-night.jpg), [platform](../log/rail-kit-buckhead/platform-day.jpg), [Peachtree](../log/rail-kit-buckhead/south-day.jpg) and [poses](../log/rail-kit-buckhead/cameras.json). Studio rail-kit-buckhead reports retain PNGs and controls.
* From web run `pnpm exec vite --config scripts/rail-kit/config.ts --host 127.0.0.1 --port 5532 --strictPort`. Open `/?view=models&dev&clean&kit=buckhead&whole&section&q=low`. Try `&before`, `&night=1` and `q=high`. Omit `&section` to move the scale car south.
* Kit type check, 97 tests in each configuration, [City controls](../log/rail-kit-buckhead/controls.json) and [build manifests](../log/rail-kit-buckhead/manifests.json). No map, data or deployment change.
* [Reference notes](../../web/scripts/rail-kit/references.md#k6--buckhead-exterior-study). Recheck the transparent lamp rims in the [platform night view](../log/rail-kit-buckhead/platform-night.jpg). The 141.9 m six-car Red consist fits the centred island with 14.49 m to the nearest doorway edge. For #1244 remove the temporary section and supply both edge offsets, road heights, landing offsets and levels, deck and rail datum. Retest clearance and contact before placement. Keep boarding faces unassigned. Low at night uses 1,780 triangles in two study draws. Check batching and [R16 residency](../../web/scripts/rail-kit/low-budget.md) before integration.

Lenox, Lindbergh and Canterbury detail stay on hold.
