# Garden Lights in Storza Woods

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
