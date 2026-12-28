# Eight distant rows on the Buckhead strip

[Look south with the rows restored](../log/strip-masses.webp) at City camera `1000,-6900,180,53,8000`. The pictures use the same strip build with the extra visibility test bypassed on the left and active on the right. Both captures wait for the same settled areas and hold the film-grain phase. The clock runs at 0.001× on 30 March 2027 at 18:02:22 UTC.

## The horizon check

At Low, two settled bypass frames 3.41 seconds apart had a mean absolute channel difference of 2.0514 out of 255 in the top 160 rows of the 1280 × 800 image. One pixel changed by more than 25 in any channel. Comparing the first bypass to the enabled frame gave 2.0505 and two pixels. Both comparisons let grain animate. Across the full image the means were 2.4105 and 2.4095.

The first gallery had 10,589 such pixels at the horizon. An early bypass-only pair reproduced the change with 35,497 pixels as Midtown Central and Upper dissolved and Brookwood South mounted. All eight candidate rows remained enabled throughout that control. The original captures had no fade log. For the replacement pair we waited until the placeholder reported no active dissolve and held only the grade shader’s grain time constant. On each tier all 1,024,000 pixels of the two original PNGs then matched exactly before resizing and WebP encoding.

The strip bridge checks the actual mesh bounds of Summerhill North and east S5–S11, padded by one metre. A whole row can skip a frame only outside both the view and the upcoming sun box. The switch runs after the streaming changes and before the render passes. The placeholder still owns each fade and its index range. A reversal restores that exact state. The sun test leaves the cached shadow matrix alone.

## What the saving buys

`join-budget.mjs` reports both the original peak reservation and `frameTriangles`. Only ring walls and roofs count toward the difference. Ground, skirts, decks, all bytes and every draw stay charged. Three can already reject some or all of these rows by bounding sphere. This measures the available triangle allowance for work that can yield in the same frame. It does not measure a GPU speedup. Durable builds still need to fit the full reservation because the next frame can turn back. A future optional population would have to trim its visible count after the visibility test and before rendering.

## Reproduce

Run `pnpm data:bake` for the application proofs. Build the camera-test candidate with the existing paired strip and look files, copy the strip directory into the build, then run these from the repository root.

```sh
node web/scripts/tiles/distant-masses.mjs "$BUILD" "$EXISTING_PICTURE_DIRECTORY"
node web/scripts/tiles/join-budget.mjs "$BUILD"
```

The browser check projected actual vertices at 85 poses per tier, including opposite orbits, reversals and passes down the east rows. All eight rows reappeared. Three Low and seven High rows had a vertex in the light box while none projected into the main view. No required row disappeared. The unit tests also cover a glancing shadow, a partial dissolve, an already-hidden row and an attempted permanent spend.

Normal builds keep the strip off. No new strip bake, textures, shaders, data request or deployment is needed for this check.

## Untimed Studio joins

All eight rows removed 72,696 triangles from the frame allowance. Both Low reversals admitted S1 with S2 mounted. The peak figures below are independent maxima over each run. No phone timing claim follows from these runs.

| Tier | Season | Route | Reserved triangles | Frame triangles | Bytes | Draws | Programs |
|---|---|---|---:|---:|---:|---:|---:|
| Low | March | R16 | 1,466,010 | 1,393,314 | 99,415,032 | 220 | 83 |
| Low | March | S1/S2 | 1,471,643 | 1,398,947 | 92,661,161 | 199 | 82 |
| Low | December | R16 | 1,466,010 | 1,393,314 | 99,415,032 | 220 | 83 |
| Low | December | S1/S2 | 1,434,791 | 1,362,095 | 92,638,057 | 198 | 82 |
| High | March | R16 | 2,394,761 | 2,322,065 | 193,108,216 | 220 | 98 |
| High | March | S1/S2 | 1,806,430 | 1,733,734 | 178,395,557 | 162 | 97 |
| High | December | R16 | 2,249,841 | 2,177,145 | 193,108,216 | 220 | 98 |
| High | December | S1/S2 | 2,161,832 | 2,089,136 | 200,686,956 | 177 | 97 |
