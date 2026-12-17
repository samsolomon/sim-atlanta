# Train edge · 2026-12-17 · Refs #1047

Codex train-edge owns MARTA on `samsolomon/train-edge-marta`, implementation
`74ba7ad33`. [Low at the King join](../log/train-edge/king-eastbound.png)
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
