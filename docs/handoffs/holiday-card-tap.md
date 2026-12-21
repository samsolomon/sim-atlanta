# Holiday lights card on tap

Refs #1206. The holiday-card worker owns the draft. The Studio lead owns
integration for R69.

City's existing tap handler picks vehicles first. Otherwise it projects the
tap onto the terrain using City's orbit height sampler and asks the existing
holiday note query. Tree radii are 250 m at Colony Square and 180 m at
Woodruff Park. The query also checks within 75 m of decorated homes with
street frontage. This is a ground projection, so a tap on a raised object
can land slightly behind it. The periodic UI refresh only closes an open
holiday note when the season ends.

## Phone check

At 390 × 844, open
`/?view=city&q=high&t=2026-12-24T22:00:00-05:00&speed=0&cam=844,-3733,65,12,1580&clean`.
The sheet starts closed, opens from a touch on the roof tree, and remains
dismissed after Escape or close until another tap. The Low check repeats
the same camera and interactions. The High tree tap also passed at 55°
tilt and 500 m from the same target and bearing.

[High night](../log/holiday-card-tap/01-high-night.jpg) ·
[Low night](../log/holiday-card-tap/02-low-night.jpg) ·
[High daylight](../log/holiday-card-tap/03-high-day.jpg)

The focused picker and season suites passed 14 tests. Both browser cases
passed with the pinned clock and staged timetable.

Run `pnpm data:bake` and rebuild `web/dist` for release. The downtown
transport fingerprint covers the City selection code.

## Studio gate

Measured main `25a7d9ab8` against app commit `40984e65a` in three
interleaved pairs. Main advanced to `0e8142442` during the session.

| Pair | Main peak MiB | Draft peak MiB | Main after GC MiB | Draft after GC MiB |
| --- | ---: | ---: | ---: | ---: |
| 1 | 447 | 456 | 426 | 426 |
| 2 | 445 | 454 | 426 | 426 |
| 3 | 448 | 441 | 426 | 426 |
| Median | 447 | 454 | 426 | 426 |

Both High walks held at 85 calls and 97 programs in all three pairs. Low
Christmas Midtown held at 1,525,981 triangles, 77 calls, 82 programs and
296 MiB after GC across both builds. The final draft PR carries the full
Studio tables and review results.
