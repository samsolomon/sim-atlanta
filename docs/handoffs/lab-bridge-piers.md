# 17th Street Bridge piers, Lab study · 2026-12-30 · Refs #1458 #1370

Branch `samsolomon/lab-bridge-piers`. Lab only: **not placed**. City, the strip and every bake are unchanged, and `seventeenth-street.ts` is untouched.

## What is in the Lab

- `/models.html?v=seventeenth-bridge-before` is City's own `drawSeventeenthStreet` output.
- `/models.html?v=seventeenth-bridge` is the same buffers with the first 450 triangles (the piers) replaced. A test holds everything after them equal, so deck, girders, walks, landing and end walls are unchanged. The east end row stays at 276.25 m.
- Add `&tier=low` for Low. City does not draw the two access ramps or their bents in this study.
- Each of the five pier rows now has six round shafts, one under each girder, with a flared head. High uses octagons, arched caps and crossed yellow frames between the girders. Low uses hexagons, a straight cap and a small haunch at each springing.
- Ground is the Brookwood south bare-earth grid resampled every 6 m (inferred). The asphalt strips under the bridge are illustrative and not counted.

## Counts (the Lab's own counter)

| Tier | Before | After | Pier triangles | Draws |
| --- | ---: | ---: | ---: | ---: |
| Low | 10,080 | 10,500 | 450 → 870 (+420) | 1 → 1 |
| High | 10,080 | 11,290 | 450 → 1,660 (+1,210) | 1 → 1 |

The issue priced about 400 Low and 900 High. Low is close. **High is about 310 over that**, mainly because the photos show six shafts a row, not four. To cut it, drop the arch soffits (150) and the frames on one face (100), or build four shafts.

## Stills (BEFORE | AFTER)

| View (Lab preset) | Day | Night |
| --- | --- | --- |
| High, under the west bays (`¾ front`) | [day](../log/lab-bridge-piers/under-day.webp) | [night](../log/lab-bridge-piers/under-night.webp) |
| High, Connector side (`Side`) | [day](../log/lab-bridge-piers/connector-day.webp) | [night](../log/lab-bridge-piers/connector-night.webp) |
| High, facing a row (`Front`) | [day](../log/lab-bridge-piers/west-day.webp) | [night](../log/lab-bridge-piers/west-night.webp) |
| Low, under (`¾ front`) | [day](../log/lab-bridge-piers/under-low-day.webp) | [night](../log/lab-bridge-piers/under-low-night.webp) |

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

Shaft 2.3 m across at the foot and 2.0 m at the neck; head 3.0 m across from 4.2 m to 2.35 m below the tread; cap bottom 2.75 m and arch crown about 3.2 m below the tread; cap 0.8 m thick (High and Low); frames 1.5 m tall. All are read by eye from the views above. The outer shafts sit at 4% and 96% of deck width.

## Checks still open before placing

- **Pier rows.** I compared only the row at x −135 with a photo. The −75, −22, 26 and 62 rows keep City's positions and were not measured.
- **A possible sixth row.** The view from about x −169 looking west appears to show another row of shafts beyond the west end of the surveyed deck. Not added; worth checking against the Atlantic Station deck.
- **Lanes underneath.** The shafts are wider than today's columns and stand at new places across each row. I did not test them against the mapped roads below.
- Ground audit, `seventeenth-street.test.ts` and the Low northeast ceiling were not run against a placed version.

## Patch proposal

1. Move `drawBridgePiers` to `web/src/city/seventeenth-piers.ts`, taking City's `point` function instead of `deckPoint`.
2. In `drawSeventeenthStreet`, delete the body of `for (const x of seats)` (keep `seats`, which drives girder depth) and call `drawBridgePiers(mesh, ground, low)` once, before the deck loop.
3. Pass `low` from `transport.ts`; the function has no tier argument today.
4. Footings: each foot corner sits 0.15 m under `ground` at that corner, in place of the `footingTerrain` drape. If the ground audit shows gaps or show-through, drape the foot ring the way `beam(..., true)` does.
5. No new material, texture or draw: it stays in the `seventeenth` batch with its night fill. Deploy needs **data:bake + rebuild**.

## Build log

The 17th Street Bridge stood on the wrong legs. City drew four square flared columns under each pier row; March 2025 Street View from underneath shows round concrete shafts, one under each of the six yellow girders, joined by arched caps with steel cross frames above. The Lab study swaps only the 450 pier triangles in City's own buffers, for 870 on Low and 1,660 on High, with no extra draw. The photos also put six shafts in a row where the model had four, which is why High costs more than the first estimate.
