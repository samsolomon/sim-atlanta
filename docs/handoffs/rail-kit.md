# Rail kit · K6 massing · 24 December

Astra owns `samsolomon/rail-kit-k6`, stacked on [K5 #1243](https://github.com/samsolomon/sim-atlanta/pull/1243) at d0945f784. Studio lead owns integration. Refs #1157, #1228.

* [Buckhead](../log/rail-kit-k6/buckhead-massing.jpg) and [Lenox](../log/rail-kit-k6/lenox-massing.jpg). Two daylight study angles each with a scale CQ400. See [reference and measurement notes](../../web/scripts/rail-kit/references.md).
* From web run `pnpm exec vite --config scripts/rail-kit/config.ts --host 127.0.0.1 --port 5532 --strictPort`. Use `/?view=models&dev&clean&kit=buckhead&whole` or `kit=lenox`. Add `&section` for the second study. Camera positions are on the sheets.
* Kit TypeScript and 90 tests in each runner. These are unplaced volumes. No route or platform assignments. Original sheets and camera records in the Studio rail-kit-k6 report.

Wait for shape feedback before detail. Check the second Lenox entrance and Peachtree cover limits. Full PR checks, night and Low comparisons remain for the detailed pass.
