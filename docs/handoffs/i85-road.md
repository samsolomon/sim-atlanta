# I-85 in the Buckhead strip · 29 December 2026 · Refs #1244, #1309

Branch `samsolomon/i85-road`, on top of `samsolomon/ga400-decks`. Strip only, so visitors see no change.

**What it is.** Both directions of I-85 through the strip, 3.9 km, from the same road kit as GA 400. Levels come from the lidar archive (`i85.py`, `i85.csv`): 401 of the 415 rows in the strip are measured, the rest interpolated. The packed road is within 5 cm of them.

**High only.** Low keeps I-85 as paint. See `ga400-ramps.md`, "Which tier draws what".

**Price.** 11,707 triangles on High, no draws. Approved on a count of 9,730, or about 12,650 with 30% added.

| Square | Triangles |
|---|---:|
| 0/40/31 | 929 |
| 0/41/30 | 1,274 |
| 0/41/31 | 5,957 |
| 0/42/30 | 3,547 |

The worst pair of squares has 9,504, against about 10,300 approved.

**Full since #1589: 10,299 of 10,300.** The table above is from the first version. The worst pair is now 0/41/31 (5,893) and 0/42/30 (4,406). One triangle is free, and `test_its_price` fails past it. The whole road has 12,399 of 12,500. Save first, then add. Where savings could come from, counted or estimated on the pack, none of it built:

| Where | In 0/41/31 | In 0/42/30 | Could free |
|---|---:|---:|---|
| Deck sides and undersides | 2,197 | 1,551 | **Not yet.** #1077 may bring the camera almost to the ground, and then they show. Wait for that decision. About 480 and 330, where two faces in line could be one within 1 cm. Estimated. Check that no gap opens along the barriers, and that the piers still meet the deck. |
| Barriers and columns | 1,342 | 1,150 | About 8 and 32 in the same way. |
| White and yellow lines | 1,562 | 929 | About 42 and 18 in the same way. Look here first. |
| Asphalt | 782 | 610 | Not counted. The levels are read from it, so leave it for last. |

Waiting for room: the solid line at the northbound split near (2597, −6890), about 10 triangles, and the shorter cracks in `i85-merge-marks.md`.

**Room left in 0/41/31 on High: about 5,700 points when last counted, before the ground change.** The ramps of step (d) need at most about 2,500. GA 13 as a real road would need about 6,000 and would not fit; it is painted for launch, like 774 m of freight track and 1.2 km of trails. The track owner's work adds nothing to this square. If the ramps overflow it, that one square may use 32-bit indexes, on High only: about 0.15 MB and no draw. The bake stops with an error at the limit.

**Midtown edge.** The strip stops at z −6500 on the section in `i85-join.json`. South of it Midtown draws both viaduct ways on their deck, from x 1800 to z −6500 (`i85Viaduct`, issue #1394). `test_ga400_i85.py` holds the strip to that file.

**Supports.** The kit's, plus four that `i85_bents.py` adds where two mapped bridge pieces meet and the kit leaves a long gap. GA 400 clears I-85 by at least 4.9 m.

**Rebuild**
1. `python pipeline/prototypes/ga400/i85.py ARCHIVE`, only if the levels change.
2. `python pipeline/prototypes/ga400/mainline.py WORLD OUT.json i85`
3. In `web/`, twice, with `ROAD_STUDY=OUT.json` and then `OUT.supports.json`: `GA400_MAINLINE=i85 GA400_OUT=KIT pnpm exec vitest run --config scripts/tiles/roads/config.ts`
4. `python pipeline/prototypes/ga400/i85_bents.py OUT.supports.json KIT-piers.json`, once per KIT-piers.json.
5. `python pipeline/prototypes/ga400/mainline_pack.py KIT-low.json KIT-piers.json OUT.json i85`

**Ground.** The strip bake never lowered the ground under I-85. It stood up to 0.9 m over the outer lanes and cut bites and steps into the road's edge. `ground.py` now adds nine runs to `tile_ground.json`, one for each mapped piece on the ground. They only cut. Of 179,000 points sampled on the road, the ground covers 5, by at most 2 cm; it covered 7,022. Three squares change: 0/41/30, 0/41/31 and 0/42/30. City pins the ground of 0/40/30 and 0/40/31, which stay the same byte for byte.

**Lane changes.** Both lane drops (369529903 and 959171128) ease out over 90 m, like GA 400's.

**Pictures.** with the ramps: [day](../log/ga400-ramps/day.jpg) and [night](../log/ga400-ramps/night.jpg).

**Not done**
- Black lines on the ground beside the road are ink on folds in the 5 m ground. They need the ground smoothed there.
- GA 13 is still paint.
- No comparison with photos. A phone, a moving approach and draw counts in City are not checked.

**Old paint.** `tile_drawn.py` leaves the painted GA 400 and street decks out of the 512 px and larger ground images, and I-85 out of the images High wears, only where the raised road is really drawn. The 192 px image and the stand-in mesh keep them. Over the archived world the changed images are 175 KB smaller together. It takes effect at the shared rebake. The swap from far to near has not been seen in City yet. If a road moves, run `python pipeline/prototypes/ga400/drawn.py`.

**Deploy:** needs a new strip bake (the ground changed), pack, pin and a `web/dist` rebuild.
