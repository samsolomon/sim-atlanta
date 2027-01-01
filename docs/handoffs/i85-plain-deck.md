# Plain I-85 through Buckhead · Refs #1309, #1244

Branch `samsolomon/i85-plain-deck`, based on `samsolomon/ga400-lanes-r2`. Status: **built. Not ready to merge: the last corrections have no pictures yet.** Off for visitors, with the rest of the strip.

## What it is
City's I-85 ended in the air at z −6500, and Low had no built I-85 north of it. One plain lined road now carries on from there to the area's east edge at x 3500: on bridges where the survey is off the ground, at grade elsewhere. Both tiers draw it. High hides a square's part while that square's sharp I-85 is drawn.

- `pipeline/prototypes/ga400/i85_plain.py` writes `i85-plain.json.gz` from the lane table and a strip bake's ground. `strip_road.py` adds it to the distant road's packet (`plain` in each run).
- The road's top carries lane marks in place of its colour. `strip-road.ts` reads them and the shared facade shader draws the lines, so lines take no triangles. `mark()` in `i85_plain.py` is the one place that writes them. Green 1 to 17 is three to seven lanes, 33 to 40 one to under three, plus 128 on the median side. 24 is ordinary asphalt.
- Barriers and piers only where the road is off the ground. No barrier where a ramp lies beside it at its level.

## Price
472 triangles, near and far, 0 draws. 490 was accepted. No new program in stills: Low 82, High 97 at most, before and after.

## Pier feet
`i85_feet.py … --seat` sets them on the ground drawn near by. The ground drawn far away is coarser and lies lower in places, so 18 of the 56 corners hung above it, by up to 6.3 m, mostly in 0/42/30. `strip_road.py` now lowers them under both grounds as it bakes, with the rule it uses for GA 400's columns (#1542): down only, 10 cm deep, no triangles. `seat_piers()` takes only this road's own piers; GA 13 and the ramps in the same squares are left as they are. The corners are seated, not the edges between them: one edge near (3426, −7726) still clears the far ground by up to 13 cm.

## Checked
- By calculation: no ground comes through the road; the edge at z −6500 meets the sharp deck; no barrier crosses a lane; a change of width at a ramp does not slant. The last two tests fail on the version before 2f6f46e08.
- In stills of a2aeb0726, day and night, both tiers: no square end at 1,200 m, and the deck no longer stops in the frame driving north 200 m before the seam on High.
- After ccb9f7692: small unit tests only.

## Left to do
1. Stills of the corrected joins with GA 400 near (2600, −6890) and (2720, −7150), and of the ramps at (3186, −7671) and (3222, −7688), both tiers, day and night.
2. The same drive on the version before this one. On Low the programs rose from 71 to 82 during the drive, and it is not known whether that is new.
3. Type check, full web tests and the strip-off build (`CHECK_STRIP_OFF=1`).
4. The count at the tight spots together with the road ends and GA 13.
5. The number of trees in `test_tile_strip.py` is out of date: 14,196 should be 14,201. The five are Lenox Road's median trees from #1426.

## Known, not part of this
- The two ramps in 1. are still painted on the ground below I-85. They need their short bridges before the area opens.
- South of x 1800 City's own I-85 can end square in the air while its western board is far. That has its own change.
- A phone has not been tried.

## Run it
From `pipeline/scripts`: `python -m unittest test_i85_plain test_strip_road`. From the root: `pnpm --dir web exec vitest run src/materials/facade-lanes src/city/tiles/strip-road`. To rebuild the pack: `python pipeline/prototypes/ga400/i85_plain.py WORLD`, then `strip_road.py ROOT OLD NEW WORLD` for the packet, as in `strip-road-release.md`.

Levels and widths are inferred.
