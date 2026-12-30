# I-85 support audit · 30 December 2026

Branch `samsolomon/i85-straddle-bents` from `572e8a19c`. The coordinator owns integration and the PR. Claude review deferred until after Wednesday 11:00 Eastern. Rebuild City and regenerate transport bakes for deployment. No change to the strip packs or lane table.

## Architect review · 30 December

The near East S1 row schedules support placement at idle. Its far form calls `farI85` and copies tread and deck triangles into the existing mass mesh. No pier instances come from that function. Treat an absent row, a far row and a populated near row separately. Check both sides of z −6500. Strip packets have their own inventories and late joint supports. Inspect these before adding any station.

## Product design review · 30 December

Use the requested 500 m view and a low view along the travelling lanes. Match daylight and night cameras and show the lower road and the outline of the top slab. Pay particular attention to the transition between the far and near rows. A cap must both carry its deck and clear the traffic below.

## Reference check

[Armour Drive looking north, February 2026](https://www.google.com/maps/@?api=1&map_action=pano&pano=I_njTGzw3AgHmLPbQ_Thxg&heading=0&pitch=7&fov=85) shows round concrete columns on the islands and verges, long transverse beams and parallel girders above the road. The [side view from GA 13, February 2026](https://www.google.com/maps/@?api=1&map_action=pano&pano=-a1A3TwY_ZGYp35MVZMfew&heading=317&pitch=7&fov=85) shows the spacing of the transverse beam ends and the columns set back behind the guardrail. The [southbound ramp, February 2026](https://www.google.com/maps/@?api=1&map_action=pano&pano=d-GfkG1Is0bVUW4dyARX8g&heading=257&pitch=7&fov=85) runs beneath the edge of the deck, separated from the columns by a barrier. Where a lane occupies the centre, the cap spans it. Exact column locations are inferred. Use the existing kit approximations of 1.2 × 1.6 m columns and 0.9 m deep caps. Curved lamp arms and paired high lights are visible in overcast daylight. No reliable site-specific night photo was found. Light output and operating hours are unknown.

## East S1 stations and result

Frozen R84 cafa2cc26 contains the same East S1 deck, far code and pier placement as 572e8a19c. Its far deck contains zero bents. This is old behaviour. All four R84 images were inspected at 1280 × 800. They show the far form east of the x 1800 seam. The upper deck hides most of the underside from this angle.

| Deck | Nominal s (m) | x, z | Rejection | Actual outcome |
|---|---:|---|---|---|
| NB | 80 | 1874, −6393 | Centre and left foot blocked by lower traffic | Added at −11 and +9.175 m |
| NB | 120 | 1911, −6408 | Centre blocked, both outer feet clear | Added at ±9.175 m |
| NB | 160 | 1947, −6424 | Centre and right foot blocked | Slid to s 169 at x 1956 |
| NB | 320 | 2093, −6491 | Cap crosses board boundary | Slid to s 318 at x 2091 |
| SB | 240 | 1844, −6406 | All three footprints blocked | Slid to s 235 at x 1849, subsequent s 275. Zero extra triangles |

Both tiers now have eight of eight NB bents and seven of seven SB bents. No station remains unsupported on either near deck. The two additions split the 129 m gap into 40, 40 and 49 m. Run the ordinary metre-by-metre station search first so the additions leave the three slides intact. The new caps are 23.2 and 20.35 m wide. Reject a pair if either foot fails. The six SB bents at x 1849, 1881, 1918, 1955, 1992 and 2029 retain their caps and outside columns. Each loses one central column. The separate distant model still omits all eight NB and seven SB bents. The coordinator deferred the 90-triangle distant portals.

## Geometry and price

For each tier, the regression rebuilds the near row and checks all 32 column rectangles against roads, lanes and ground rail. It samples nine points per base on the carved City surface with 0.08 m centre embed. Largest exposed corner 0.092 m, deepest corner 0.252 m, rounded outwards. The 0.08 m embed applies to all 32 posts on these 15 bents. On the same sloping bases a uniform 0.30 m embed would bury the deepest corner by about 0.47 m. Keep the shallower embed and check exposure below 0.10 m separately from burial below 0.30 m. The test honours the CI timeout override and defaults to 15 seconds locally. The cap test samples 97 points in each of three rows across every beam against the higher of terrain plus 0.12 m and any lower tread. Minimum sampled vertical space under the two new caps is 10.94 m on both tiers. Across all 15 caps it is 6.342 m High and 6.351 m Low. These measurements concern East S1 only.

| Both tiers, each | Before | After | Difference |
|---|---:|---:|---:|
| Caps | 13 | 15 | +2 |
| Columns | 34 | 32 | −2 |
| Triangles | 564 | 564 | 0 |
| Instance matrices in bytes | 3,008 | 3,008 | 0 |

The six added boxes cost 72 triangles and 384 matrix bytes. Removing six posts saves exactly that. No new draws, programs or textures. The High strip remains at 12,351 triangles and 10,257 for the worst pair. The Low plain pack retains 472 triangles. No change to ceilings. The joined Low camera build with the same strip overlay measured 312,356 triangles before and after at `1916,-6420,337,70,153` (42 draws) and 315,624 before and after at `1800,-6370,60,55,500` (37 draws). Both used 82 programs. These are frame counts. Applying the zero delta to the coordinator’s 1,499,747 planning total leaves 1,499,747, three below the stop line. No independent whole-board peak measured here.

## Visual checks and tests

[Sixteen matched WebPs](../log/i85-straddle-bents/) at 1120 × 700, 1,576,326 bytes combined. Inspected all at full size on Low and High. Day and night use `1800,-6370,60,55,500` at 14:00 and 22:00 Eastern on 29 December 2026. The far deck at this distance is unchanged. In dev with the tilt limit relaxed, the south view `1881,-6422,62,87,50` shows [the old posts](../log/i85-straddle-bents/before-high-span.webp) and [the open spans](../log/i85-straddle-bents/after-high-span.webp). The oblique view `1886,-6405,55,86,47` shows [the gap](../log/i85-straddle-bents/before-high-angle.webp) and [the added bents](../log/i85-straddle-bents/after-high-angle.webp). These close views use a development orbit below the production minimum.

Run the three focused suites for piers, I-85 viaduct and I-85 bents (16 passed with local area data). The 349-lane equality test passed with digest `41ef2476` and the file SHA-256 still begins `96c476cf`. Bake passed with seven tests and one skipped. The strip-off build scanned 44 outputs with zero leaks. Run the complete web suite and `CHECK_STRIP_OFF=1 pnpm build` on the submitted commit.

## Strip station census

I used the real kit inputs and traced the unmodified selection rules, at 40 m mainline and 30 m link intervals or the shorter approach step shown. The tables give nominal distances in metres from the start of each directed run. A range includes both ends in increments of the step. Placed counts the actual accepted supports after the metre-by-metre slide, including any beyond the first span. The rejected stations are probes, and several can correspond to the same physical gap. A dot means none.

Blocked means a centre footprint failed lane, road, rail or lower-deck clearance. Low means no more than 2.5 m between underside and drawn ground. No tread means the deck sampler had no height there. End is within 6 m of an abutment. None of these road decks uses the optional rail two-foot rule. No centre probe lacked ground. The corrected survey grid reaches z −6505, with the City grid beyond it. South of the strip boundary, use the separate East S1 table above.

The I-85 kit has seven traffic conflicts. Four have no free side or only one at the nominal location away from existing supports. The existing joint pass carries short bridge 38985087 on the neighbouring merge support and treats the southbound joint near (3205, −7695). GA 400 and its links have 26 traffic conflicts. Three nominal stations beyond 15 m from the nearest kit support have two potential feet, on 197131456 at 120 m, 493157850 at 60 m and 38985094 at 300 m. Their candidate offsets would require wider caps. Lower-deck clearance still needs a full footprint check. The two-column scan does not establish that a single approach column can be safely replaced by a wider cap.

For follow-up, count nominal traffic conflicts more than 15 m from a placed support on their own run before the joint pass. I-85 has one each on 38985086, 484018488, 38985087 and 637254521. GA 400 and links have three each on 274792332 and 38985094, two on 493157850 and one each on 40010300, 197131456 and 40010291. Other runs have zero by that screen. These are inspection candidates, since nearby joints can already carry a deck. No free replacement was demonstrated. No strip supports changed.

The 12 earlier strip foot ends buried up to 4.184 m at distance are below coarse ground. The buried ends are hidden, shortening the visible shafts. The coarse paint transition at end 10 is visible at `2146,-10938,270,15,200`. Both conditions belong to the opening strip and are absent from R84.

### I-85 kit

| Way | Step | Placed | Blocked | Low | No tread | End |
|---|---:|---:|---|---|---|---|
| 369529892 | 40 | 21 | 560 | · | · | · |
| 1416316129 | 40 | 2 | · | · | · | · |
| 38982155 | 10.67 | 0 | · | 10.67 | · | · |
| 369529903 | 40 | 0 | · | 40–280 | · | · |
| 38985105 | 40 | 0 | · | 40–80 | · | · |
| 38985104 | 40 | 0 | · | 40–200 | · | · |
| 38985091 | 40 | 1 | 40 | · | · | · |
| 38985092 | 40 | 0 | · | 40–160 | · | · |
| 38985086 | 40 | 2 | 80–120 | · | · | · |
| 38985084 | 40 | 0 | · | 40–120 | · | · |
| 1416316128 | 40 | 4 | · | · | · | · |
| 119686441 | 40 | 3 | · | · | · | 160 |
| 38985096 | 40 | 1 | · | 40–80 | · | 120 |
| 484018488 | 40 | 1 | 40 | · | · | · |
| 369529909 | 40 | 0 | · | 40–200 | · | · |
| 959171128 | 40 | 0 | · | 40–120 | · | 160 |
| 38985107 | 40 | 0 | · | 40 | · | · |
| 38985108 | 40 | 1 | · | 40–200 | · | · |
| 1342092853 | 40 | 1 | · | · | · | · |
| 38985103 | 40 | 0 | · | 40–120 | · | · |
| 1416301716 | 40 | 0 | · | 40–80 | · | · |
| 1049518476 | 40 | 2 | · | · | · | · |
| 38982156 | 40 | 21 | · | · | · | · |
| 38985087 | 30 | 2 | 90 | · | · | 120 |
| 543459736 | 22.5 | 1 | · | 22.5 | · | · |
| 637254521 | 30 | 2 | 60 | 120 | 30 | · |

### GA 400 and links kit

| Way | Step | Placed | Blocked | Low | No tread | End |
|---|---:|---:|---|---|---|---|
| 678209707 | 40 | 0 | · | 80–920 | 40 | · |
| 1030568104 | 7.58 | 0 | · | 7.58 | · | · |
| 38987117 | 31.71 | 0 | · | 31.71 | · | · |
| 1030568105 | 28.1 | 0 | · | 28.1 | · | · |
| 197122533 | 40 | 0 | · | 40–160 | · | · |
| 197122543 | 40 | 0 | · | 40–1840 | · | · |
| 123355333 | 40 | 0 | · | 40–320 | · | · |
| 484029154 | 40 | 0 | · | 40–200 | · | · |
| 40010300 | 40 | 1 | 40 | 80 | · | · |
| 38985109 | 40 | 0 | · | 40–440 | · | · |
| 197131504 | 40 | 1 | · | · | · | · |
| 197131503 | 40 | 0 | · | 40–200 | · | · |
| 9273145 | 40 | 0 | · | 40–280 | · | · |
| 38985106 | 40 | 2 | · | · | · | 80 |
| 38985097 | 40 | 5 | · | · | · | 200 |
| 197131456 | 40 | 6 | 40, 120–240 | · | · | 280 |
| 38985093 | 40 | 0 | · | 40–80 | · | · |
| 123355341 | 40 | 0 | · | 40–80 | · | · |
| 40010291 | 40 | 2 | 40 | 80 | · | · |
| 493157849 | 40 | 0 | · | 40–80 | · | 120 |
| 40010290 | 40 | 0 | · | 40–2360 | · | · |
| 38987108 | 40 | 0 | · | 40–120 | · | 160 |
| 197122537 | 26.74 | 0 | · | 26.74 | · | · |
| 1030568106 | 22.77 | 0 | · | 22.77 | · | · |
| 90113474 | 40 | 0 | · | 40–880 | 920–1040 | · |
| 963910199 | 30 | 0 | · | 30–360 | 390 | · |
| 963910198 | 11.06 | 0 | · | 11.06 | · | · |
| 29346974 | 30 | 0 | · | 30–210 | · | · |
| 885011444 | 30 | 0 | · | 30–60 | · | · |
| 885011445 | 30 | 0 | · | 30–90 | · | · |
| 678209709 | 30 | 0 | · | 30–180 | · | · |
| 187141950 | 30 | 0 | · | 30–150 | · | · |
| 884708288 | 30 | 0 | · | 30–150 | · | · |
| 9236295 | 30 | 0 | · | 30–360 | · | · |
| 1016564628 | 30 | 0 | · | 30–150 | · | · |
| 975651169 | 30 | 0 | · | 30–150 | · | · |
| 975651170 | 30 | 0 | · | 30–510 | 540–570 | · |
| 274792331 | 30 | 0 | · | 30–210 | · | · |
| 274792332 | 30 | 23 | 30, 180, 270, 390–450, 540 | · | · | · |
| 274792333 | 30 | 1 | · | · | · | · |
| 274792330 | 30 | 0 | · | 30–120 | · | · |
| 493157850 | 30 | 2 | 60–90 | · | · | · |
| 493157851 | 30 | 0 | · | 30–150 | · | · |
| 274792329 | 30 | 2 | 30 | · | · | · |
| 369529883 | 30 | 0 | · | 30–90 | · | · |
| 274792328 | 30 | 4 | · | · | · | 120 |
| 46868871 | 30 | 0 | · | 30–90 | · | · |
| 38985094 | 30 | 13 | 30–60, 180–330, 480 | · | · | 510 |
| 96024372 | 15.0 | 0 | · | 15 | · | · |
| 9234700 | 13.0 | 0 | · | 13 | · | · |
| 96024373 | 30 | 6 | · | · | · | · |

### Traffic conflicts at nominal stations

The side scan checks every 0.5 m from 2 to 21.5 m each way. An empty side means there is no clear foot on that side in this scan. A candidate still needs cap and deck clearance checks. Nearest is the plan distance to the closest successful kit support on the same run, before the separate I-85 joint pass.

| Way | s | x, z | Nearest (m) | Left, right clear offset (m) |
|---|---:|---|---:|---|
| 369529892 | 560 | 2300, -6611 | 13.0 | —, — |
| 38985091 | 40 | 2918, -7434 | 5.0 | -7.5, — |
| 38985086 | 80 | 3122, -7633 | 9.0 | -4, — |
| 38985086 | 120 | 3158, -7650 | 48.9 | —, 13.5 |
| 484018488 | 40 | 3181, -7690 | 23.0 | —, 18.5 |
| 38985087 | 90 | 3158, -7661 | 30.0 | —, — |
| 637254521 | 60 | 3165, -7675 | 21.0 | —, — |
| 40010300 | 40 | 2931, -7931 | 25.0 | —, — |
| 197131456 | 40 | 2937, -7433 | 7.0 | —, — |
| 197131456 | 120 | 2973, -7504 | 33.0 | -18, 4.5 |
| 197131456 | 160 | 2985, -7543 | 1.0 | -2, — |
| 197131456 | 200 | 2994, -7581 | 11.0 | -6, 8.5 |
| 197131456 | 240 | 2999, -7621 | 14.0 | -9.5, — |
| 40010291 | 40 | 2956, -7914 | 16.0 | —, — |
| 274792332 | 30 | 2887, -7949 | 29.0 | —, 20 |
| 274792332 | 180 | 2938, -7809 | 2.0 | -15.5, 2 |
| 274792332 | 270 | 2994, -7738 | 8.0 | -12.5, 6 |
| 274792332 | 390 | 3090, -7667 | 11.0 | -13, — |
| 274792332 | 420 | 3117, -7654 | 41.0 | —, — |
| 274792332 | 450 | 3145, -7644 | 20.0 | —, — |
| 274792332 | 540 | 3233, -7626 | 14.0 | -9, 7.5 |
| 493157850 | 60 | 3015, -7890 | 30.0 | -10, 14 |
| 493157850 | 90 | 2997, -7913 | 27.0 | —, 11 |
| 274792329 | 30 | 3250, -7758 | 11.0 | —, — |
| 38985094 | 30 | 3239, -7737 | 4.0 | -3.5, — |
| 38985094 | 60 | 3209, -7732 | 17.0 | —, 12.5 |
| 38985094 | 180 | 3104, -7677 | 13.0 | —, 5 |
| 38985094 | 210 | 3084, -7655 | 17.0 | —, 19.5 |
| 38985094 | 240 | 3066, -7631 | 13.0 | -16.5, 5.5 |
| 38985094 | 270 | 3050, -7606 | 5.0 | -2.5, 20.5 |
| 38985094 | 300 | 3035, -7580 | 25.0 | -15, 8 |
| 38985094 | 330 | 3021, -7553 | 12.0 | -4, 18.5 |
| 38985094 | 480 | 2950, -7421 | 14.0 | —, — |

## Build log

30 December 2026. The missing supports on I-85 came from two separate places. Near Armour Drive the road kit found seven southbound bents but only six northbound. It rejected the centre of two northbound bents where the lower road ran beneath them, leaving 129 m between supports. At the same camera the distant East S1 model carried the full deck without any columns. Four frozen R84 views confirmed that this was already visible before the next strip bake. Two new spans now stand astride the lower road. Six southbound beams could each lose their middle post and keep both outside supports, so the near model still draws 47 boxes. The lowest new beam clears the road by 10.94 m. The distant model remains a separate job.
