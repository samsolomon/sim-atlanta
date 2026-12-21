# Garden Lights in Storza Woods

## Canopy Walk only, R69

Owner: Garden Canopy worker. Integration and merge decision: Studio lead.
Refs #1205. Measured source `c2d981d52` against dispatch base `c3ba45e49`.
The same staged inputs were used on both sides, and the interleaved High
east walk runs all adopted matched bakes. The later Colony Square change
on main was outside this comparison.

[Sam’s camera](../log/garden-lights-canopy/sam.jpg) ·
[600 m](../log/garden-lights-canopy/wide.jpg) ·
[1.5 km](../log/garden-lights-canopy/far.jpg) ·
[Formal Garden](../log/garden-lights-canopy/formal.jpg) ·
[Low woods](../log/garden-lights-canopy/low.jpg) ·
[Daylight](../log/garden-lights-canopy/day.jpg)

The 25 m limit from the surveyed deck retains 15 of 34 woods spans, seven
of which render on Low. The whole Formal Garden row is gone. At the night
camera the denser, brighter woods layout draws 2,604 High or 536 Low
triangles, down from 3,760 or 924. At distance, High draws 61 points
instead of 123 through the existing emitter. The raw daylight comparison
at Sam’s camera is pixel-identical. In the close trial, the Formal Garden
bulb sizes blurred neighbouring strands. The final half-sizes are 0.36 m
High and 0.44 m Low, with the 1.5× density and 40% white tint mix retained.

| High east walk | Main peak MiB | Head peak MiB | Main after GC MiB | Head after GC MiB |
| --- | --- | --- | --- | --- |
| Pair 1 | 456 | 453 | 425 | 426 |
| Pair 2 | 442 | 452 | 425 | 425 |
| Pair 3 | 455 | 442 | 425 | 425 |
| Median | 455 | 452 | 425 | 425 |

All six measured 85 calls, 97 programs and 281.9 MiB peak geometry.
Low Christmas Midtown stayed at 1,525,981 triangles, 77 calls and
82 programs. Garden and Low east walk comparisons are in the draft PR.
Run `pnpm data:bake` and rebuild `web/dist` for release.

R70 decor candidates include Great Lawn orbs and cones, lit trunks and shrubs
near Twinkling Terrace, and the Skyline Garden dragon. See the
[photo references and placement notes](../landmarks/atlanta-botanical-garden.md#curtains-at-the-canopy-walk).

## Storza Woods reach

Owner: Garden reach worker. Merge decision: Studio lead. Refs #1058.
Measured source `2a9909bae` against main `25a7d9ab8`.

[150 m cold camera](../log/garden-lights-reach/sam.jpg) ·
[600 m](../log/garden-lights-reach/wide.jpg) ·
[1.5 km](../log/garden-lights-reach/far.jpg) ·
[Low woods](../log/garden-lights-reach/low.jpg) ·
[Formal Garden night](../log/garden-lights-reach/formal.jpg) ·
[Woods daylight](../log/garden-lights-reach/day.jpg)

Fresh Chrome at 1440 × 900 showed the original lights on the exact live R67
cold URL and after zooming out past the cutoff and back. The diagnostic load
submitted all 372 original triangles at 97 programs. The coloured bulbs
confirm the Christmas Eve date and night branch. The mounted row and visible
fragments rule out bounds, residency, clipping, facade and fog as total
culls in that capture. The reported wholly dark 150 m frame did not
reproduce. The documented #1199 still used the same camera. The deterministic
reach limit was 380 m on entry and 420 m on exit.

On the staged board the woods now draw 34 spans on High and 19 on Low,
compared with 12 on each tier. At the exact close camera the eye sits 136 m
from the Woods range centre. At the 600 m and 1.5 km cameras, 123 High points
share the existing facade material in one draw. The Garden's November 27 to
January 10 illustrative window stays distinct from the residential roof-dot
calendar. No facade or streaming code changed.

At the matched 350 m Formal Garden night and 150 m Woods daytime cameras,
both raw comparisons had 0 of 1,296,000 pixels changed and a maximum channel
delta of 0. The Formal Garden curtains draw 1,966 triangles on High. The
renderer also submits the new distant Woods batch at that camera, outside
the visible frame.

| High east walk | Main peak MiB | Head peak MiB | Main after GC MiB | Head after GC MiB |
| --- | --- | --- | --- | --- |
| Pair 1 | 464 | 450 | 425 | 426 |
| Pair 2 | 445 | 450 | 426 | 426 |
| Pair 3 | 449 | 446 | 426 | 425 |
| Median | 449 | 450 | 426 | 426 |

All six interleaved legs adopted matching downtown bakes and measured 85
calls, 97 programs and 281.9 MiB peak geometry. Low Christmas Midtown was
1,525,981 triangles, 77 calls and 82 programs on both builds. Low east walk
held at 1,292,199 triangles, 68 calls, 81 programs and 336 MiB after GC.

Across the 150 m, 600 m, 1.5 km and Formal Garden cameras, all eight
clock and weather sweeps had zero late compiles. High held at 97 programs.
Low held at 82, with 81 at 1.5 km on both builds. At 1.5 km on Low the
single after-GC spot reading was 308 → 309 MiB and both peaks were 309 MiB.
That view adds 71 point triangles, or 4,899 bytes of packed attributes.

Run `pnpm data:bake` and rebuild `web/dist` for the release code fingerprint.

## Path extension

Owner: Garden Lights path worker. Merge decision: Studio lead. Measured code
`4ed8180c3` against `bf38cb228`.

[Woods night](../log/garden-lights-paths/woods-night.jpg) ·
[Woods daylight](../log/garden-lights-paths/woods-day.jpg) ·
[Formal Garden night](../log/garden-lights-paths/formal-night.jpg) ·
[Formal Garden daylight](../log/garden-lights-paths/formal-day.jpg) ·
[Path layout and reference photographs](../landmarks/atlanta-botanical-garden.md#curtains-along-the-garden-paths)

| High east walk | Main heap peak MiB | Head heap peak MiB | Main end after GC MiB | Head end after GC MiB |
| --- | --- | --- | --- | --- |
| Pair 1 | 447 | 445 | 426 | 426 |
| Pair 2 | 451 | 455 | 426 | 426 |
| Pair 3 | 451 | 450 | 426 | 425 |
| Median | 451 | 450 | 426 | 426 |

All six ran with 85 calls, 97 programs and 281.9 MiB peak geometry.
Low Midtown held at 1,525,981 triangles. The staged Garden draws 25 curtains
on High and 23 on Low, adding 0.179 MiB and 0.069 MiB of packed geometry and
daytime colour storage respectively. High Garden night spot checks ended
after GC at 406 MiB on both builds in the formal Garden and 400 MiB in the
woods. The formal Garden on Low read 328 → 329 MiB after GC, and the woods
read 329 MiB on both builds. Both camera sweeps held 97 High and 82 Low
programs with zero late compiles. Run `pnpm data:bake` and rebuild `web/dist`
for release.

## Original three curtains

Owner: Garden Lights worker. Integration and merge decision: Studio lead.
Refs #1058. Measured code `ca8e1cb88`, main `f1083a478` with Christmas part 2 included.

[Christmas Eve night](../log/garden-lights/night.jpg) ·
[Christmas Eve daylight](../log/garden-lights/day.jpg) ·
[Reference photos, estimated dimensions and camera](../landmarks/atlanta-botanical-garden.md#storza-woods-holiday-curtains)

| High east walk pair | Main peak heap MiB | Head peak heap MiB | Main after GC MiB | Head after GC MiB |
| --- | --- | --- | --- | --- |
| 1 | 460 | 448 | 426 | 426 |
| 2 | 445 | 450 | 426 | 426 |
| 3 | 457 | 449 | 426 | 426 |
| Median | 457 | 449 | 426 | 426 |

All six runs drew 85 calls and 97 programs and peaked at 281.9 MiB of geometry. Both builds
adopted their own downtown street bakes from the same inputs. Low Christmas Midtown stayed at
1,525,981 triangles, 77 calls and 82 programs.

The curtains draw once at the Garden with 372 triangles and 0.024 MiB of packed geometry on High,
or 156 triangles and 0.010 MiB on Low. Browser draw captures show them on January 10 at 11:59:59 p.m.
and off at the January 11, 12:00:05 a.m. URL and in July. The window follows the Atlanta calendar,
November 27 through January 10 inclusive, in Auto or Winter. The display is illustrative.

Run `pnpm data:bake` and rebuild `web/dist` for release. The downtown transport fingerprint
includes site code, so a build from this branch needs its own matching bake.

The daylight revision switches the shared colour attribute to dark glass using City's existing
night factor. The [revised daylight comparison](../log/garden-lights/day.jpg) uses the original
camera. [PR #1199](https://github.com/samsolomon/sim-atlanta/pull/1199) carries the repeat gates.
