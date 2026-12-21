# Garden Lights in Storza Woods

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
