# R60 Low yard-light candidate

Candidate branch `samsolomon/low-no-yards` starts at `5eb770f37`. The Low A16 investigation worker owns the candidate and the Studio coordinator owns the next device gate. The candidate keeps the #1110 near-house index and upload release, and keeps the full Christmas treatment on High.

| Low view | R60 extra house triangles vs R59, Dec 14 at 14:00 and 22:00 | Candidate house triangles vs R59 |
| --- | ---: | ---: |
| Default | 0 | 0 |
| Midtown | 1,696 | 0 |
| East walk endpoint | 19,318 | 0 |
| Seams endpoint | 9,154 | 0 |
| MLK junction | 90 | 0 |

Draw calls matched between R59 and R60 in all views, as did November draw and triangle counts. The yard geometry is merged into existing house meshes. The visual check used the same Ansley Park camera on both tiers at [daylight](../log/low-no-yards/low-day.jpg) and [full night](../log/low-no-yards/low-night.jpg), with the corresponding [High daylight](../log/low-no-yards/high-day.jpg) and [High night](../log/low-no-yards/high-night.jpg) frames.

The matched Low night pairs show the [R60](../log/low-no-yards/ansley-r60-night.jpg) and [candidate](../log/low-no-yards/ansley-roof-only-night.jpg) frames at Ansley Park, and the [R60](../log/low-no-yards/east-r60-night.jpg) and [candidate](../log/low-no-yards/east-roof-only-night.jpg) frames at the east-walk endpoint.

The focused holiday and house tests and the Vite production app build passed with staged R61 data and regenerated downtown transport bakes. The branch includes the frozen December Midtown budget. The snapshots measure scene counts on desktop Chrome at the A16 viewport. The A16 run remains the frame-time gate, and the full timed performance-budget run needs a Studio window.
