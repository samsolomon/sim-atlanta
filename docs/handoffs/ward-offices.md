# Fourth Ward Offices

The ward-offices worker owns both towers and the glazed bridge on branch `ward-offices`. Final verification head `dc3a86002`. Only the east-s7 office finish emits the new night-window style. The shared facade shader consumes it. The two towers and the connector reuse City’s existing wall and lit-window batches. [Reference photographs and dimension estimates](../landmarks/ward-offices.md)

The revised model updates glazing, night occupancy and the ground floors. The 166 occupied bays form contiguous suites behind the screens. An exact triangle-position audit against PR head `9de85afb1` retained 280 Low and 1,258 High triangles across the upper skins, bridge and rooftop plant. The full bridge body and roof fixture arrays matched. After the final reflection-colour adjustment, all 424 Low and 2,450 High triangles matched the first revised geometry, including glazing and ground floors. The tower lobby walls, ground-level detail and lit-window faces are revised.

| Close camera at 190 m | Base geometry | Head geometry | Draws, base → head | Programs, base → head | Triangles, base → head |
| --- | ---: | ---: | ---: | ---: | ---: |
| Low, day | 150.7 MB | 150.7 MB | 80 → 80 | 83 → 83 | 1,447,011 → 1,447,267 |
| High, night | 227.0 MB | 227.1 MB | 112 → 112 | 99 → 99 | 3,412,571 → 3,414,651 |

The close run mounted 13 areas at 384 × 692 and DPR 1 with `cam=2666,-1620,-108,62,190`. Low geometry changed by +0.0 MB against current main at the reported precision. The previous PR head measured 150.6 MB against an older base.

| Desktop entry | Programs, base → head | Draws, base → head | Triangles, base → head | Triangle delta |
| --- | ---: | ---: | ---: | ---: |
| High default | 99 → 99 | 193 → 193 | 3,787,644 → 3,787,644 | +0 |
| High night | 99 → 99 | 222 → 222 | 3,797,421 → 3,797,421 | +0 |
| High board | 94 → 94 | 431 → 430 | 6,612,625 → 6,612,625 | +0 |
| High night board | 94 → 94 | 482 → 482 | 7,013,075 → 7,013,467 | +392 |
| High board with east enabled | 94 → 94 | 435 → 435 | 6,738,024 → 6,738,014 | -10 |
| High night board with east enabled | 94 → 94 | 486 → 486 | 7,138,866 → 7,138,856 | -10 |

Production desktop measurements use the default Centennial and full-board entries at 1440 × 900 and DPR 2, via `scripts/perf-run.mjs`. The last two rows repeat the board entries with `east=1`. Triangle counts are the sampled peaks used by the budget. Full-board streaming uses the far east strip at this distance, while the close cameras mount S7. Base is `3a5c552ae`, the current origin/main used for staging. The revised model head is `dc3a86002`.

[Park day and night](../log/ward-offices/ward-head-park.jpg) · [BeltLine day and night](../log/ward-offices/ward-head-trail.jpg) · [Previous and revised park approach](../log/ward-offices/ward-before-after.jpg).

Grok round two marked the revision MERGEABLE after the wet-weather brightness fix. Claude found no blocking or significant issue. The mapped bridge has four corners and its two short edges meet the towers. The park view exposes the tall columns, while the rising trail-side grade shortens the visible supports. The local venv symlink was excluded. The local bake, full test suite and web build passed.

For deployment, use the staged scene packs, run `pnpm data:bake`, rebuild the web bundle and redeploy the Worker with its assets. The downtown transport fingerprint includes site source changes. The existing production data covers these footprints. No upstream data refresh or secret change is needed.
