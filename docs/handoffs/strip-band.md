# A consistent join in both directions

Refs #1259 and #1255. The strip remains disabled in ordinary builds. The observer enters at z −6520 and exits at −6500 on both tiers. The bridge waits for R16 to yield before requesting sharp ground. Removing the runtime's second exclusion west of x 2100 lets those same rules apply everywhere. No change to the R16 scheduler, camera motion, atlas, data or limits. Rebuild the candidate for this change.

## Winter comparison

[Peachtree Hills by day](../log/strip-band/1000-day.webp) · [Night](../log/strip-band/1000-night.webp) · [x 0 by day](../log/strip-band/0-day.webp) · [Night](../log/strip-band/0-night.webp)

Low, 384 × 692 at DPR 2.8125. From R16 move to (1000, −6700) and then (0, −6700), bearing 0, tilt 53°, 540 and 150 m, 4 January 2027 at 14:00 and 23:00 Atlanta, speed 0.001. Wait at least 3.2 seconds after reaching the target with R16 gone. Before uses 2f4701c52. The 150 m shot at x 0 fills the frame with the same facade. The close view at x 1000 changes from blurred spots to individual trees and a house. January still has autumn colours on the strip.

[High by day](../log/strip-band/high-1000-day.webp) · [High at night](../log/strip-band/high-1000-night.webp)

The High pair repeats the x 1000 approach from R16 at both distances and clocks. High shows more individual crowns, with the same seasonal mismatch.

## Studio verification

The runtime fixture failed at the first western position on Low and High before the change. After the change 173 tests passed and one optional input test skipped across the tiles, stream, strip camera, square mosaic and materials checks. Type check and fresh data bake passed.

For the camera-test build use the [port camera procedure](port-camera.md). These were scripted lookAt stops at 540 m, sampled every frame using the same packed-ground projection. Start on R16 at z −6400. For x −900, 0 and 1000 move to −6519, then −6520. For x 2000 start on R16 at x 1000 and go via (2000, −6510) because the southern neighbour is S1. At each x wobble four times between −6519 and −6521. Continue to −6600, −6700, −6850, −6700, −6520, −6501, −6500 and remount R16. No new R16 reservation during the wobble. Four releases and four child publications per tier. No R16 charge overlapped an incoming child.

| x | Low release → child reservation, ms | High release → child reservation, ms |
|---|---:|---:|
| −900 | 8798 → 8936 | 10632 → 10696 |
| 0 | 15104 → 15233 | 17614 → 17633 |
| 1000 | 21266 → 21322 | 24581 → 24715 |
| 2000 | 27048 → 27201 | 31633 → 31768 |

| Tier | Frames | Bare, holes, lost | Peak selection bytes | Triangles | Draws | Programs |
|---|---:|---|---:|---:|---:|---:|
| Low | 1569 | 0, 0, 0 | 101,695,266 | 1,438,976 | 212 | 83 |
| High | 1788 | 0, 0, 0 | 212,571,819 | 2,419,813 | 212 | 98 |

The peaks are independent maxima across the walk, including east admission. R16 alone with the shared selection reached 101,695,266 / 190,678,050 bytes and 212 draws. These are ledger measurements. Device latency and heap qualification remain separate.
