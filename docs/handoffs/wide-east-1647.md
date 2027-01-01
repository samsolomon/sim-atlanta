# Wide Midtown opening · Refs #1647

The strip loading owner tested branch `samsolomon/wide-east-far-1647`, code `4a516c3c1` against `dd4685fdc`. A direct Midtown opening can fetch the visible unbuilt east rows once colour, the paper cover and the target are in place, even while the mosaic is busy. The window is 3,000–5,000 m. A touch, Follow or leaving the opening target stops new priority requests. Existing row limits, asset URLs, failure handling and Retry stay in place.

## What changed on screen

Desktop Low, 4 January 2027 at 14:00 Atlanta, clear. Camera `1000,-3600,20,55,3500`. Both 710 × 555 crops retain the original pixel scale. Each capture was requested just after 3.05 s in a separate cold load.

**Before.** The road network stops at the northeast edge of Piedmont Park. The first east row arrived at 4.397 s in this capture.

![Sparse winter cover beyond the lake](wide-east-1647/before.jpg)

**After.** The park paths and streets continue across the boundary. The four visible east rows finished at 2.499 s in this capture.

![Streets and ground detail beyond the lake during backfill](wide-east-1647/after.jpg)

## Verification

Both marked production builds use the same R96 data and road overlay with separate bakes. The desktop checks below are single observations with a shared performance ticket. Use the A16 comparison for the release decision.

| Low opening | Main | Branch |
|---|---:|---:|
| Wide Upper mounted | 1.638 s | 1.599 s |
| Wide last visible east row | 5.114 s | 2.724 s |
| Downtown Ready / first frame | 1.284 / 1.027 s | 1.387 / 1.013 s |
| Midtown Ready / South mounted | 1.196 / 1.362 s | 1.194 / 1.365 s |

The two focused suites passed 88 tests. Typecheck passed. The review found an uncovered condition in City. The mosaic test now exercises arrival, missing cover, input, Follow, R16 and displacement, alongside the dispatch test. The A16 check follows R97. Look for the last visible east row by 15 s and no more than 0.5 s delay to Ready or target in Downtown or Midtown.

## When R16 sorts first

At `1350,-4900,180,55,3500`, the desktop Low camera sorted R16 ahead of S1 through S5. The queue originally waited until 3.719 s to request R16 and 4.016 s to request S1. With `9bb3086d3`, S1 requested at 2.048 s and triggered its normal R16 backing at 2.049 s. R16 and S1 published at 2.213 and 2.234 s. This keeps the shared road dependency intact. A test with R16 followed by independent S2 failed before the change and now passes. Both suites pass 89 tests and typecheck passed.
