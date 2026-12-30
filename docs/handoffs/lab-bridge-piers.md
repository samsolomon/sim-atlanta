# 17th Street Bridge piers, Lab study · 2026-12-30 · Refs #1458 #1370

**Changed since the first stills: the pier rows.** The stills approved earlier had City's five rows. Street View shows open span at two of them (x −22 and 62), so the Lab now has three rows with 7, 6 and 6 shafts, and every still was redone.

Branch `samsolomon/lab-bridge-piers`. Lab only: **not placed**. City, the strip and every bake are unchanged.

## What is in the Lab

- `/models.html?v=seventeenth-bridge-before` is City's own `drawSeventeenthStreet` output.
- `/models.html?v=seventeenth-bridge` is the same buffers with City's 450 pier triangles replaced. A test holds every vertex position after them equal to City's. The end rows stay at 276.25 m east and 276.30 / 276.33 m west (Atlantic Station).
- Add `&tier=low` for Low. High has octagons, arched caps and crossed yellow frames. Low has hexagons, a straight cap and a solid haunch at each springing.
- **Still City's in the Lab:** the girders still deepen at −22 and 62, and the night fill still has a light pool there. The patch changes both.
- Ground is the Brookwood south bare-earth grid resampled every 6 m (inferred). The asphalt strips are illustrative and not counted.

## Counts (the Lab's own counter)

| Tier | Before | After | Pier triangles | Draws |
| --- | ---: | ---: | ---: | ---: |
| Low | 10,080 | 10,244 | 450 → 614 (+164) | 1 → 1 |
| High | 10,080 | 10,614 | 450 → 984 (+534) | 1 → 1 |

"450 before" leaves out City's footing drape, so the placed difference will not be quite the same.

## Pier rows against the photos

| City row | Verdict | Shafts | Evidence (camera City x, z) |
| --- | --- | ---: | --- |
| −135 | Confirmed | 7 (was 4) | [Mar 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7911702,-84.3927724&heading=285&pitch=15&fov=100) (−108, −4144) |
| −75 | Confirmed, near −72 | 6 | [Sep 2026](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7912600,-84.3922000&heading=290&pitch=10&fov=100) (−55, −4154); freeway views from the south and north |
| −22 | **No pier** | none | [GA-403 Dec 2025, looking east](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7914815,-84.3920363&heading=90&fov=90) (−40, −4178): a row 18 m ahead would fill the frame. [From the south](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7906072,-84.3919787&heading=0&fov=75): one smooth arch from −72 to 28 |
| 26 | Confirmed, near 28 | 6 | [Nov 2026, from the east](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7916067,-84.3910866&heading=270&fov=90) (47, −4193) |
| 62 | **No pier** | none | [Nov 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7920309,-84.3907548&heading=240&fov=90) (78, −4240) and [Nov 2026](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7912899,-84.3907181&heading=300&fov=90) (82, −4157): both show the +26 row where it should be and open span where +62 shafts would stand |
| west of −135 | **No sixth row** | none | The square columns and beams behind the −135 row are the Atlantic Station parking structure. My first handoff mistook the camera for x −169; it was at −108. |

- The rows rest on the photos alone: the lane data leaves room for a shaft at all five of City's old rows.
- Positions are read by eye, about ±5 m, so −75 and 26 keep City's x. I did not measure the skew.
- **Shaft counts:** seven at −135 comes from one panorama at three headings. Six at −72 and 28 each come from close views.
- **Girder lines:** six over the freeway. At the west end seven show, one per shaft. City draws six throughout (not changed), so the Lab's seventh shaft has no girder of its own.
- **Girder width differs (not changed):** the real girders are wide tubs with narrow gaps; City draws strips about 1 m wide.
- **Cap height is an estimate for every row** (bottom of head 4.2 m, top 2.35 m below the tread). The photos show a similar head on all three, but I did not measure heights per row.
- **Fixtures:** small lamps on the cap faces in each bay ([Dec 2024](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7912600,-84.3924500&heading=90&pitch=10&fov=100)). Not modelled.

## Shafts against the lanes below

Distance from each shaft's foot (2.3 m across) to the nearest travel lane City draws (connector ribbons, or way width for Fowler Street):

| Row | Closest shaft | Farthest | Nearest lane |
| --- | ---: | ---: | --- |
| −135 | 5.7 m | 10.8 m | 2-lane ramp; Fowler Street (9 m) |
| −75 | 3.7 m | 8.9 m | 1-lane link; 3-lane carriageway |
| 26 | 7.5 m | 10.2 m | 1-lane link; 5-lane carriageways |

**No shaft stands in a lane, so no moves are proposed.** One mapped footway runs between x −158 and −171, more than 20 m west of the −135 row; I found no other under the span, and no lower road there named 17th. Distances do not include shoulders or barriers. The committed tests measure to each ribbon's cross-section lines, not to the filled lane, and leave out Fowler Street. The −135 row used six shafts for this table; its seven are covered by the Lab test (all over 3 m).

## Stills (BEFORE | AFTER)

Each still is the Lab at the URL below with the named camera button. For BEFORE, use `v=seventeenth-bridge-before`; for night add `&night=1` (or press Night).

| View | Camera | URL (after) | Day | Night |
| --- | --- | --- | --- | --- |
| High, under the west bays | `¾ front` | `/models.html?v=seventeenth-bridge&tier=high&clean` | [day](../log/lab-bridge-piers/under-day.webp) | [night](../log/lab-bridge-piers/under-night.webp) |
| High, Connector side, whole bridge | `Side` | `/models.html?v=seventeenth-bridge&tier=high&clean` | [day](../log/lab-bridge-piers/connector-day.webp) | [night](../log/lab-bridge-piers/connector-night.webp) |
| High, from the Connector, close | `Rear` | `/models.html?v=seventeenth-bridge&tier=high&clean` | [day](../log/lab-bridge-piers/connector-near-day.webp) | [night](../log/lab-bridge-piers/connector-near-night.webp) |
| High, facing a row | `Front` | `/models.html?v=seventeenth-bridge&tier=high&clean` | [day](../log/lab-bridge-piers/west-day.webp) | [night](../log/lab-bridge-piers/west-night.webp) |
| Low, under the west bays | `¾ front` | `/models.html?v=seventeenth-bridge&tier=low&clean` | [day](../log/lab-bridge-piers/under-low-day.webp) | [night](../log/lab-bridge-piers/under-low-night.webp) |

## Sources (look only; nothing third-party is committed)

Street View, viewed 2026-12-30:

- [Mar 2025, under the west bays, looking west](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7911702,-84.3927724&heading=270&pitch=25&fov=90): round shafts with joint lines, flared heads, arches, yellow box girders with access holes, crossed frames.
- [Mar 2025, same spot, south-west](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7911702,-84.3927724&heading=244&pitch=10&fov=100) and [east](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7911702,-84.3927724&heading=90&pitch=20&fov=100).
- [Sep 2026, from the carriageway, looking west](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7912600,-84.3922000&heading=270&pitch=8&fov=80): the clearest head and arch shape.
- [Sep 2026, Connector looking north](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7906000,-84.3920500&heading=345&pitch=6&fov=70): haunched girders and three of the pier rows.

[Contractor gallery](https://cwmatthews.com/projects/17th-street-bridge/), undated (construction era, about 2003):

- [Evening, completed bridge](https://cwmatthews.com/wp-content/uploads/2022/07/02-17-9999_0.jpeg): warm lit pier faces and girders against a dark sky.
- [Shafts and head forms](https://cwmatthews.com/wp-content/uploads/2022/07/03-17-1001_0.jpeg), [girders going on](https://cwmatthews.com/wp-content/uploads/2022/07/04-17-1020_0.jpeg), [night erection](https://cwmatthews.com/wp-content/uploads/2022/07/05-17-1027_0.jpeg) (floodlit, so not the finished lighting).

**Night gap:** I found no night photo taken from under the finished bridge and no recent one. The Lab copies City's existing night fill for this batch unchanged; its aim and strength remain estimates.

## Estimates

Shaft 2.3 m across at the foot and 2.0 m at the neck; head 3.0 m across; cap bottom 2.75 m and arch crown about 3.2 m below the tread; cap 1.6 m wide; frames 1.75 m tall in one plane. All read by eye. The outer shafts sit at 4% and 96% of deck width.

## Tier cost options

| Option (pier triangles added) | Low | High |
| --- | ---: | ---: |
| As built: three rows | +164 | +534 |
| High without arch soffits | +164 | +438 |
| High without frames | +164 | +470 |
| High without both | +164 | +374 |
| Four shafts per row (12 in all) | −60 | +156 |
| Four rows (the three plus 62), six or seven shafts | +358 | +844 |
| City's five rows, six shafts each (not what the photos show) | +520 | +1,100 |

**Recommendation: drop nothing.** The overshoot came from two rows that are not there; High is now 366 under the 900 estimate. Keep soffits and frames, and do not use four shafts, which the photos contradict. The patch threads the tier so Low gets the Low form (+164). If you keep City's five rows instead, drop both soffits and frames on High (+850; soffits alone give +950, frames alone +1,000). The row totals are counted from the geometry.

## City patch

[`lab-bridge-piers-city.patch`](lab-bridge-piers-city.patch), made against this branch; **not applied**. `git apply docs/handoffs/lab-bridge-piers-city.patch`.

- `web/src/city/seventeenth-piers.ts` (new): the rows and the drawing, with the footing drape.
- `seventeenth-street.ts`: calls it in place of the pier loop, takes `low`, takes the girder `seats` from the three rows, and drops the now-unused drape in `beam()`.
- `terrain/transport.ts`: takes `low`; night light pools at the three rows.
- `square-board/sections.ts` and `city/city.ts`: pass the tier.
- `seventeenth-street.test.ts`: new test for lane clearance and triangle budget on both tiers. The existing roof ray at x 12.3 is unchanged and passes.
- `docs/seventeenth-street.md`: the pier sentence.
- With it applied, `seventeenth-street.test.ts` (4 tests) and `tsc` pass, as did the other bridge and transport test files (25 passed, 2 skipped, 1 file skipped; run before the Low haunch soffit was added). The Lab splice test fails, as expected.
- **The same PR must remove the Lab study** (`seventeenth-bridge*.ts`, its ground JSON, both entries in `landmark-scene.ts` and the two ids in its test): it splices City's old 450-triangle loop and its test fails once that changes.
- Deploy needs **data:bake + rebuild**.

**Footing drape:** for each of a shaft's six or eight sides, the triangle from the axis to that edge is draped on `footingTerrain`; every piece of the outer edge carries a wall up to the neck collar. Without `footingTerrain` it falls back to corners 0.15 m under `ground`.

## Ground audit plan (not run)

1. Apply the patch, run `pnpm data:midtown` if the scene is not staged, then `pnpm --filter web dev --port <free> --strictPort`; check the listener's folder.
2. Under the lock, untimed: `python3 -I <codex-batch>/perf-lock.py run --name bridge-ground-audit -- pnpm audit:ground --url http://localhost:<port>`. It audits the full board at both tiers.
3. Compare with the same run on the merge base; only new contacts at x −135, −75 and 26 count.
4. Close views at 150 m for each row, both tiers: `/?view=city&q=high&cam=-135,-4152,90,70,150` (then `q=low`, and x −75 at z −4170, x 26 at z −4201), day and `t=2026-11-20T23:30:00-05:00`. Look for floating or buried feet and shafts showing through the deck.
5. Check `test:perf`'s Low northeast row in a granted window.

## Build log

The 17th Street Bridge stood on the wrong legs, and on too many of them. City drew five rows of four square columns. Street View shows three rows of round shafts over the same stretch, seven at the west end and six in the other two, joined by arched caps. Two of the old rows stood where the real girders cross open freeway. The new piers cost 164 more triangles on Low and 534 on High than the old ones in the Lab, with no extra draw, and the nearest shaft is 3.7 m from a drawn lane.
