# Telephone factory on Ralph McGill

The telephone-factory worker owns [PR #899](https://github.com/samsolomon/sim-atlanta/pull/899) on `two-urban-licks`, stacked on `new-realm`. The combined City build and measurements use `aaaa54960186cc8bde6e103f5520f36baee28bb8`, including New Realm at `6220a81461f3571415adcadfcde6085354561c7d`. Final stills show the later garden-light change at `5ec36ea38`, stacked on the New Realm review head `a0df4dd7f`. That colour-only change was excluded from the performance run at the coordinator’s direction. The coordinator owns merge approval and retargeting after New Realm lands.

S7 draws the four-storey factory and stair tower, the trail frontage and the loading wing. The brewery owns its cutout and the factory follows that boundary at the 8 m warehouse roofline. Sam’s decision to omit the former restaurant at every date is implemented. The [landmark record](../landmarks/telephone-factory.md) links the field references and lists the estimated heights, roof equipment and lighting.

## Review images

The [Ralph McGill entrance](../log/telephone-factory/entrance-day-comparison.jpg) shows the stair tower at the 150 m minimum orbit. The [trail](../log/telephone-factory/trail-lighting.jpg) and [loading](../log/telephone-factory/loading-lighting.jpg) pairs include both landmarks. Each pair uses the same daylight and full-night camera.

- [trail-day still](../log/telephone-factory/trail-day.jpg) · [City camera](http://localhost:5303/?view=city&east=1&q=high&slice=0&speed=0&cam=2792,-1624,50,48,350&t=2026-11-20T14:00:00-05:00)
- [trail-night still](../log/telephone-factory/trail-night.jpg) · [City camera](http://localhost:5303/?view=city&east=1&q=high&slice=0&speed=0&cam=2792,-1624,50,48,350&t=2026-11-20T23:00:00-05:00)
- [loading-day still](../log/telephone-factory/loading-day.jpg) · [City camera](http://localhost:5303/?view=city&east=1&q=high&slice=0&speed=0&cam=2796,-1620,-118,47,350&t=2026-11-20T14:00:00-05:00)
- [loading-night still](../log/telephone-factory/loading-night.jpg) · [City camera](http://localhost:5303/?view=city&east=1&q=high&slice=0&speed=0&cam=2796,-1620,-118,47,350&t=2026-11-20T23:00:00-05:00)
- [entrance-day still](../log/telephone-factory/entrance-day.jpg) · [City camera](http://localhost:5303/?view=city&east=1&q=high&slice=0&speed=0&cam=2859,-1553,10,60,150&t=2026-11-20T14:00:00-05:00)
- [entrance-night still](../log/telephone-factory/entrance-night.jpg) · [City camera](http://localhost:5303/?view=city&east=1&q=high&slice=0&speed=0&cam=2859,-1553,10,60,150&t=2026-11-20T23:00:00-05:00)
- [seam-day still](../log/telephone-factory/seam-day.jpg) · [City camera](http://localhost:5303/?view=city&east=1&q=high&slice=0&speed=0&cam=2840,-1600,200,55,250&t=2026-11-20T14:00:00-05:00)
- [seam-night still](../log/telephone-factory/seam-night.jpg) · [City camera](http://localhost:5303/?view=city&east=1&q=high&slice=0&speed=0&cam=2840,-1600,200,55,250&t=2026-11-20T23:00:00-05:00)
- [elevated-day still](../log/telephone-factory/elevated-day.jpg) · [City camera](http://localhost:5303/?view=city&east=1&q=high&slice=0&speed=0&cam=2722,-1688,106,66,150&t=2026-11-20T14:00:00-05:00)
- [elevated-night still](../log/telephone-factory/elevated-night.jpg) · [City camera](http://localhost:5303/?view=city&east=1&q=high&slice=0&speed=0&cam=2722,-1688,106,66,150&t=2026-11-20T22:00:00-05:00)
- [trail-low-day still](../log/telephone-factory/trail-low-day.jpg) · [City camera](http://localhost:5303/?view=city&east=1&q=low&slice=0&speed=0&cam=2792,-1624,50,48,350&t=2026-11-20T14:00:00-05:00)
- [trail-low-night still](../log/telephone-factory/trail-low-night.jpg) · [City camera](http://localhost:5303/?view=city&east=1&q=low&slice=0&speed=0&cam=2792,-1624,50,48,350&t=2026-11-20T23:00:00-05:00)
- [loading-low-day still](../log/telephone-factory/loading-low-day.jpg) · [City camera](http://localhost:5303/?view=city&east=1&q=low&slice=0&speed=0&cam=2796,-1620,-118,47,350&t=2026-11-20T14:00:00-05:00)
- [loading-low-night still](../log/telephone-factory/loading-low-night.jpg) · [City camera](http://localhost:5303/?view=city&east=1&q=low&slice=0&speed=0&cam=2796,-1620,-118,47,350&t=2026-11-20T23:00:00-05:00)

The [elevated daylight](../log/telephone-factory/elevated-day-comparison.jpg) and [22:00 comparisons](../log/telephone-factory/elevated-night-comparison.jpg) isolate the warehouse roof change against New Realm alone. The before frames were captured on `a0df4dd7f`.

## Performance

Measurements compare `f04f6fdeb065cbd34773effe6cbe398728f875b1` (both landmarks absent) and the combined build on the same Studio. The targeted night board and Low walk both used `east=1`. The [Low close camera](http://localhost:5303/?view=city&q=low&east=1&cam=2797,-1612,54,69,150&perf=run&t=2026-11-20T14:00:00-05:00) recorded 29 draws and 80 programs before, and 29 draws and 80 programs after.

| Metric | Before either landmark | Combined head | Limit |
| --- | ---: | ---: | ---: |
| Low east walk, peak heap | 347 MB | 347 MB | 355 MB |
| Low east walk, peak geometry | 173 MB | 173 MB | 190 MB |
| Low close view, geometry | 151.8 MB | 152.4 MB | 190 MB |
| High full-board night, draw calls | 486 | 486 | 495 |
| High full-board night, programs | 94 | 94 | 100 |
| High full-board night, peak triangles | 7,130,984 | 7,130,996 | 7,500,000 |

All 26 entries passed their hard ceilings on the first attempt. The Low and High shader sweeps each compiled zero programs after ready.

| Full-suite entry | Result | Soft target or reserve |
| --- | --- | --- |
| `low` | Pass | programs 81 versus 80 target, textureMB 108.7 versus 100 target |
| `low-ansley` | Pass | — |
| `low-board` | Pass | textureMB 108.7 versus 100 target, trafficMean 0.63 versus 0.6 target |
| `high` | Pass | textureMB 772 versus 500 target |
| `high-bofa` | Pass | — |
| `high-ansley` | Pass | — |
| `high-board` | Pass | triangles 6604775 versus 6500000 target, programs 94 inside reserve, textureMB 772 versus 500 target |
| `high-night` | Pass | — |
| `high-night-board` | Pass | calls 482 versus 480 target |
| `low-north` | Pass | loadLongestTaskMs 184 versus 150 target |
| `low-r16` | Pass | heapAfterGcMB 342 versus 340 target |
| `high-r16` | Pass | — |
| `low-zoomout` | Pass | — |
| `low-r16-stay` | Pass | — |
| `low-r16-visit` | Pass | — |
| `low-row1-stay` | Pass | — |
| `low-row1-visit` | Pass | — |
| `low-row1-return` | Pass | — |
| `low-dolly-stream` | Pass | — |
| `high-dolly-stream` | Pass | — |
| `low-east-stay` | Pass | — |
| `low-east-visit` | Pass | — |
| `high-east-stay` | Pass | — |
| `high-east-visit` | Pass | — |
| `low-east-walk` | Pass | — |
| `high-east-walk` | Pass | — |

## Deployment

Run `pnpm data:bake` to regenerate the east placeholder and distant masses, then `pnpm build` to rebuild `web/dist`. Use the existing context packs. The change requires no upstream `pnpm data` download.
