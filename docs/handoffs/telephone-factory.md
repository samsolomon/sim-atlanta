# Telephone factory on Ralph McGill

The telephone-factory worker owns [PR #899](https://github.com/samsolomon/sim-atlanta/pull/899) on `two-urban-licks`. New Realm [#901](https://github.com/samsolomon/sim-atlanta/pull/901) landed in main at `9200e81c1`. The updated factory code at `b0a54b2eb` includes that merge and #897 and #898. The coordinator owns merge approval for #899.

The Studio lead excused the first local full test and the performance rerun for New Realm’s colour-only garden change. For this revision the Studio lead requested a Mac test run including the GPU browser tests and a complete performance run on the merged head.

S7 draws the four-storey factory and stair tower, the trail frontage and the loading wing. The brewery owns its cutout and the factory follows that boundary at the 8 m warehouse roofline. Sam’s decision to omit the former restaurant at every date is implemented. The [landmark record](../landmarks/telephone-factory.md) links the field references and lists the estimated heights, roof equipment and lighting.

## Review images

Tower palette revision `437190818` lowers the three recesses’ mean shader emission by 37% while keeping the warm gradient at their heads. [Matched tower still](../log/telephone-factory/tower-lighting.jpg)

The [square-on entrance pair](../log/telephone-factory/tower-lighting.jpg) frames the three glass-block recesses, pale piers and doorway at 150 m. The [trail](../log/telephone-factory/trail-lighting.jpg) and [loading](../log/telephone-factory/loading-lighting.jpg) pairs show both landmarks. The [elevated night comparison](../log/telephone-factory/elevated-night-comparison.jpg) includes the warm occupied bays next to the brewery.

- [tower-day still](../log/telephone-factory/tower-day.jpg) · [City camera](http://localhost:5303/?view=city&east=1&q=high&slice=0&speed=0&cam=2882,-1553,-41,58,150&t=2026-11-20T14:00:00-05:00)
- [tower-night still](../log/telephone-factory/tower-night.jpg) · [City camera](http://localhost:5303/?view=city&east=1&q=high&slice=0&speed=0&cam=2882,-1553,-41,58,150&t=2026-11-20T23:00:00-05:00)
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

The lighting revision changed the vertex colours and which existing faces receive light. The merged code before and after the edit emitted 2,708 oriented triangles across the factory and both warehouse wings at each tier. Sorting the float32 position triples in triangle order, including duplicates, produced SHA-256 `ba6dfb50aa786d835fcc90d340df05479cb132a9dd5bc811861daa0c0e3f2e4d` on both revisions. The three buildings still use the same City mesh and shader.

### Final tower palette and board counters

Matched production builds of main `7fdfe9931` and head `b17f6d701` used the same High desktop cameras at 14:00 and 22:00 EST. The table uses the budget’s median triangle count and the renderer’s draw and program counters. The day and night board peaks also matched at 6,609,939 and 7,008,765 triangles respectively. With east enabled the peaks matched at 6,735,338 and 7,134,164.

| View | Programs (base → head) | Calls (base → head) | Triangles (base → head) | Triangle delta |
| --- | ---: | ---: | ---: | ---: |
| High default | 99 → 99 | 193 → 193 | 3,787,708 → 3,787,708 | 0 |
| High night | 99 → 99 | 222 → 222 | 3,797,485 → 3,797,485 | 0 |
| High board | 94 → 94 | 431 → 431 | 6,604,775 → 6,604,775 | 0 |
| High night board | 94 → 94 | 482 → 482 | 7,005,617 → 7,005,617 | 0 |
| High board, east=1 | 94 → 94 | 435 → 435 | 6,730,174 → 6,730,174 | 0 |
| High night board, east=1 | 94 → 94 | 486 → 485 | 7,131,016 → 7,131,016 | 0 |

All 10 targeted factory and brewery tests passed. The final Mac `pnpm test` passed at `b17f6d701`, including all six GPU browser tests (2,291 web tests passed, one staged-data placeholder skipped). The prior and revised colour palettes generated the same 2,708 oriented triangles at Low and High with SHA-256 `ba6dfb50aa786d835fcc90d340df05479cb132a9dd5bc811861daa0c0e3f2e4d`.

### Merged main verification

The merged revision tested on the Mac was `04ef5a9573f7fba034525e9866e0345e7e923346`. The data bake and `pnpm test` passed, including all six GPU browser tests. Rust passed 20 tests, the Python pipeline passed 39, the web suite passed 2,276, and the Worker passed 10. The one skipped web case is an empty placeholder for missing staged data; its real downtown foundation test ran.

**The full performance suite failed one hard ceiling.** All 26 cases ran in the exclusive Studio ticket with zero retries. In `low-north`, the longest load task was **331 ms** against a 300 ms ceiling and 150 ms target. This route uses the default board. The other 25 cases met their hard ceilings, and neither shader sweep compiled a program after ready. The Low east walk peaked at 348 MB heap and 173 MB geometry. The default High night board measured 481 draws and 94 programs. The earlier matched east-enabled night board measured 486 draws and 94 programs.

The coordinator accepted the Low north miss as the known #897 regression, reporting 304–322 ms on main and a fix in startup-1c.

| Entry | Soft target, reserve or failure |
| --- | --- |
| `low` | programs 81 vs target 80 / textureMB 108.7 vs target 100 |
| `low-ansley` | Within targets |
| `low-board` | textureMB 108.7 vs target 100 |
| `high` | textureMB 772 vs target 500 |
| `high-bofa` | Within targets |
| `high-ansley` | Within targets |
| `high-board` | triangles 6604775 vs target 6500000 / programs 94 in reserve (ceiling 100) / textureMB 772 vs target 500 |
| `high-night` | Within targets |
| `high-night-board` | calls 481 vs target 480 |
| `low-north` | **loadLongestTaskMs 331 exceeds ceiling 300** (target 150) |
| `low-r16` | heapAfterGcMB 342 vs target 340 |
| `high-r16` | Within targets |
| `low-zoomout` | Within targets |
| `low-r16-stay` | Within targets |
| `low-r16-visit` | Within targets |
| `low-row1-stay` | Within targets |
| `low-row1-visit` | Within targets |
| `low-row1-return` | Within targets |
| `low-dolly-stream` | Within targets |
| `high-dolly-stream` | Within targets |
| `low-east-stay` | Within targets |
| `low-east-visit` | Within targets |
| `high-east-stay` | Within targets |
| `high-east-visit` | Within targets |
| `low-east-walk` | Within targets |
| `high-east-walk` | Within targets |

LOW SWEEP     81 programs at ready, 81 max; 0 compiled after ready (0 known), worst step frame 50 ms
HIGH SWEEP     96 programs at ready, 96 max; 0 compiled after ready (0 known), worst step frame 50 ms

### Earlier combined measurement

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

Base comparisons for three earlier soft targets: Low programs (81 vs 80), **not compared**; Low R16 heap (342 MB vs 340 MB), **not compared**; Low north longest task (184 ms vs 150 ms), **not compared**.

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

## New Realm review risks

- **Stale warehouse ring skipping the notch — still open for independently changed data.** The shipped S7 footprint passes `cuts only the intersection with the brewery from the warehouse mass on S7`. The code anchors the notch to the mapped edge, so an upstream move of that edge requires rechecking placement.
- **Low far box taking the silo height — still open.** The generic distant box fits all body vertices in the brewery mass, including the silos. The close S7 views use the authored walls.
- **Seam faces and generic parapet — fixed.** `closes all three brewery cut faces at the eight-metre deck without a generic parapet` checks each closing wall and the zero parapet. `dresses the cut warehouse part while leaving the brewery roof opening clear` checks the adjacent roof height and the opening by raycast.

## Deployment

For #901 and #899 together, use the existing context packs, run `pnpm data:bake`, run `pnpm build`, then deploy the Worker with the rebuilt `web/dist` assets.
