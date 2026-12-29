# Brookwood Station at the 20th Street camera · #1390

The Atlantic Station deck builder owns this separate R84 change on `samsolomon/brookwood-row-cull`. Code `5f34893eb` builds on `172d14837`. This branch has no deck dependency. The matching change in the deck branch must be removed when the two meet.

## Cost at the corner

In City at `/?view=city&perf&clean&speed=0&q=low&t=2026-12-28T14:00:00-05:00&cam=-341,-4465,-154,82,150`, 384 × 692 at pixel ratio 1 with touch emulation. These are settled colour-frame counts, including ink and four post triangles, outside a timed run. The separate original checkout and the before frame in the same-session pair gave identical Low counts. The Low row `low-atlantic-ne` allows 1,435,000 triangles. High does not install the callbacks.

| Tier | Triangles before → after | Draws | Programs |
| --- | ---: | ---: | ---: |
| Low | 1,793,440 → 1,430,932 | 83 → 75 | 82 → 82 |
| High | 3,565,947 → 3,565,947 | 103 → 103 | 97 → 97 |

| At the 150 m corner | Before | After |
| --- | --- | --- |
| Low | ![Before](../log/brookwood-cull/low-before.png) | ![After](../log/brookwood-cull/low-after.png) |
| High control | ![Before](../log/brookwood-cull/high-before.png) | ![After](../log/brookwood-cull/high-after.png) |

The Brookwood Station terrain spans 2,800 m east to west. Its normal bounding sphere overlaps the view even though the viewer faces south from z −4592 and the ground ends at −4900. Transforming the eight camera frustum corners to mesh space gives a conservative box. Only disjoint boxes skip drawing. A metre of padding errs toward drawing sooner. The board uses the geometry being drawn, including a swapped far surface. The instances use the boxes invalidated by season changes. The existing ink registration still runs, and each draw restores its previous range immediately. No new mesh, texture or program.

| Low draw avoided | Triangles | Calls |
| --- | ---: | ---: |
| Ground | 166,916 | 1 |
| 1,207 sets of winter limbs and their ink | 135,184 | 2 |
| Winter canopy veil | 14,484 | 1 |
| Trunks | 29,580 | 1 |
| Three other instance draws | 16,344 | 3 |
| Total | 362,508 | 8 |

## Turn, tilt and pullback

With the target at (−341, −4465), turn from −154° to 0° at tilt 82° and distance 150 m. Tilt to 17°, pull back to 3,000 m and return to the same corner. At each stop turn just the new hooks off and on, keeping the City scene, weather and clock fixed. Record the actual submitted triangles for the terrain. Force a separate shadow refresh on each side of the comparison and compare the ordered lists of caster IDs, triangle counts, draw ranges and instance counts.

Across 23 stops on each tier the shadow lists matched in all 46 pairs. The initial images differ inside the performance overlay only. With the overlay hidden the other 44 pairs are RGB identical across the full frame. At −97° the ground is outside the view. At −93° it draws all 166,916 triangles again. Looking north and pulling back to 3,000 m draws 17,422 triangles in the far terrain on Low, the same as before the change.

The first sweep waited 450 ms per stop. Three pulls changed a shadow caster between comparison frames, two on unchanged High. These were still streaming. The repeat waited 880 ms on the turn and 3.8 s at the wide stops. The table records the settled repeat. Counts include the whole view, so a return to the same position after streaming may differ from the opening count.

| Bearing / tilt / m | Low before → after | High before → after | Matched shadow draws Low / High |
| --- | ---: | ---: | ---: |
| -154 / 82 / 150 | 1,793,440 → 1,430,932 | 3,565,947 → 3,565,947 | 94 / 110 |
| -135 / 82 / 150 | 1,313,820 → 951,312 | 2,566,759 → 2,566,759 | 94 / 110 |
| -115 / 82 / 150 | 1,305,570 → 943,062 | 2,506,508 → 2,506,508 | 94 / 110 |
| -106 / 82 / 150 | 1,218,257 → 855,749 | 2,411,473 → 2,411,473 | 94 / 110 |
| -101 / 82 / 150 | 1,218,257 → 855,749 | 2,411,473 → 2,411,473 | 94 / 110 |
| -97 / 82 / 150 | 1,218,147 → 855,639 | 2,409,675 → 2,409,675 | 94 / 110 |
| -93 / 82 / 150 | 1,217,987 → 1,217,987 | 2,409,356 → 2,409,356 | 94 / 110 |
| -87 / 82 / 150 | 1,226,522 → 1,226,522 | 2,425,116 → 2,425,116 | 94 / 110 |
| -80 / 82 / 150 | 1,245,693 → 1,245,693 | 2,465,814 → 2,465,814 | 94 / 110 |
| -65 / 82 / 150 | 1,565,534 → 1,565,534 | 3,135,251 → 3,135,251 | 94 / 110 |
| -40 / 82 / 150 | 1,495,810 → 1,495,810 | 2,795,447 → 2,795,447 | 94 / 110 |
| 0 / 82 / 150 | 1,587,880 → 1,587,880 | 3,139,777 → 3,139,777 | 94 / 110 |
| 0 / 65 / 150 | 1,596,148 → 1,596,148 | 3,175,345 → 3,175,345 | 94 / 110 |
| 0 / 50 / 150 | 1,594,883 → 1,594,883 | 3,174,080 → 3,174,080 | 94 / 110 |
| 0 / 32 / 150 | 1,538,123 → 1,538,123 | 2,967,200 → 2,967,200 | 94 / 110 |
| 0 / 17 / 150 | 1,240,682 → 1,240,682 | 2,447,779 → 2,447,779 | 94 / 110 |
| 0 / 17 / 350 | 1,240,682 → 1,240,682 | 2,447,779 → 2,447,779 | 94 / 110 |
| 0 / 35 / 700 | 1,594,087 → 1,594,087 | 3,194,708 → 3,194,708 | 90 / 110 |
| 0 / 50 / 1450 | 1,226,622 → 1,226,622 | 3,557,472 → 3,557,472 | 71 / 113 |
| 0 / 50 / 3000 | 1,237,192 → 1,237,192 | 4,667,244 → 4,667,244 | 93 / 155 |
| -95 / 57 / 3000 | 1,586,928 → 1,586,928 | 4,203,949 → 4,203,949 | 93 / 155 |
| -154 / 77 / 1100 | 1,650,564 → 1,650,564 | 4,763,951 → 4,763,951 | 96 / 127 |
| -154 / 82 / 150 | 1,790,718 → 1,428,210 | 3,562,550 → 3,562,550 | 108 / 130 |

| View | Low | High |
| --- | --- | --- |
| Turn −97° | ![Turn −97° low](../log/brookwood-cull/low-5.png) | ![Turn −97° high](../log/brookwood-cull/high-5.png) |
| Turn −93° | ![Turn −93° low](../log/brookwood-cull/low-6.png) | ![Turn −93° high](../log/brookwood-cull/high-6.png) |
| North | ![North low](../log/brookwood-cull/low-11.png) | ![North high](../log/brookwood-cull/high-11.png) |
| Tilt 17° | ![Tilt 17° low](../log/brookwood-cull/low-15.png) | ![Tilt 17° high](../log/brookwood-cull/high-15.png) |
| 3,000 m | ![3,000 m low](../log/brookwood-cull/low-19.png) | ![3,000 m high](../log/brookwood-cull/high-19.png) |
| Return | ![Return low](../log/brookwood-cull/low-22.png) | ![Return high](../log/brookwood-cull/high-22.png) |

Registered on 28 December 2026, Eastern. The first run at 20:28:34–20:30:21 passed TypeScript, 22 focused tests, data bake and a 45-output visitor build with zero leaks. The second ran at 20:31:27–20:33:39. Rebuild the site and refresh the normal bakes before release. No pipeline input changed.
