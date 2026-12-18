# Train edge · 2026-12-17 · Refs #1047

Codex train-edge owns MARTA on `samsolomon/train-edge-marta`, implementation
`41343d785`. [Low at the King join](../log/train-edge/king-eastbound.png)
uses `?view=city&q=low&cam=1788,320,16,55,305&t=2026-12-18T19:02:54Z&speed=0&clean`.
The web build needs refreshing. No new data, worker or material is required.
Keep the King deck centreline in king-viaduct. Preserve the Hulsey end section,
the returned approach sampler and the estimated span in extendRail.

The two far grids retain 3,784 bytes of elevation data plus JS objects and two
short track lines. The current CQ400 pools and padded clip slots serve both
directions. Measure peak heap and draws before release. Freight is deferred,
as are other board edges (#1091).

Both tiers showed six cars at x 1788 and x 3180. With the train straddling
x 3500, tapping the westbound train offered Follow and kept its Scheduled
position label. Reproduce with `?view=city&cam=3495,-310,16,55,305&t=2026-12-18T19:05:33Z&speed=0&clean`.
Type checking and 85 focused tests passed. The web suite passed 2,643 tests
before one port conflict. That test passed alone on port 5522. Rust passed
26 and the worker passed 17. Pipeline checks skipped without the Python venv.

Review follow-up on Low at 1,500 m used the same rim camera and clock.
The four visible cars kept their horizontal poses through S9 handover.
Vertical placement followed the new surface by up to 0.98 m. With S10
absent, the slanted King deck end now clips the cab at x ≈ 1785.
TypeScript and all 86 focused checks passed after the fix, including
the real City browser regression in web/tests/train-edge.test.ts.

Round two found a 2.1 m lateral error on selected trains. The x-ray
pose now uses the mapped track offset at both ends of its heading sample.
The regression failed by 2.1 m in both directions before the fix. All 86
focused checks and TypeScript passed afterward. On Low at the rim camera,
picking and following the westbound train kept its Scheduled label.
