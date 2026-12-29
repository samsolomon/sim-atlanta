# Brookwood Station at the 20th Street camera · #1390

The Atlantic Station deck builder owns this separate R84 change on `samsolomon/brookwood-row-cull`. The original proof used `5f34893eb` on `172d14837`. The 29 December integration merges main `2cf9dee5f` into `b3e43dc37`. Brookwood Station now installs one Low callback per eligible mesh in either build. Only the deck build applies the same helper to the two building batches on Midtown Upper and Brookwood South.

## What the existing comparisons cover

The 44 unobstructed pairs and two opening pairs below compare the hook disabled and enabled within a single visitor scene. The merge only exports the existing mesh helper. The Low row, board, direct instance selection and callback bodies are unchanged. High still installs no hook. The two functions also match the former deck implementation exactly after renaming. With both feature switches off, City still uses the joined buildings, original grades and regular far terrain. The tile replacement and alternate far index only affect the strip. None of these changes alters the paired visitor comparison, including the −93° return and 3,000 m pullback.

The old hashes are evidence for the original pairs. A new run can change the performance overlay, streaming order and object IDs. Switching the deck on can change the scene, counts and shadow casters in views that include Atlantic Station, particularly the south-facing opener and wide pullbacks. The visitor hashes do not establish deck-on parity. No new browser capture or timing was taken during phone testing.

TypeScript and 58 visitor tests passed, including both sections suites, winter trees, the cull, the deck and all five tile replacement tests. Another 19 checks passed with the deck enabled. Eight offline budget selections checked both switches and explicit row requests. Use `PERF_ONLY=low-atlantic-ne` for visitors and `CITY_ATLANTIC_DECK=1 PERF_ONLY=low-atlantic-ne-deck` for the garage with `pnpm test:perf`. Only the latter requires the parking draw and allows 1,440,000 triangles. Refresh `pnpm data:bake` before the next build because the terrain source fingerprint changed.

## Cost at the corner

In City at `/?view=city&perf&clean&speed=0&q=low&t=2026-12-28T14:00:00-05:00&cam=-341,-4465,-154,82,150`, 384 × 692 at pixel ratio 1 with touch emulation. These are settled colour-frame counts, including ink and four post triangles, outside a timed run. The separate original checkout and the before frame in the same-session pair gave identical Low counts. The Low row `low-atlantic-ne` allows 1,435,000 triangles. High does not install the callbacks.

| Tier | Triangles before → after | Draws | Programs |
| --- | ---: | ---: | ---: |
| Low | 1,793,440 → 1,430,932 | 83 → 75 | 82 → 82 |
| High | 3,565,947 → 3,565,947 | 103 → 103 | 97 → 97 |

| At the 150 m corner | Before | After |
| --- | --- | --- |
| Low | ![Before](../log/brookwood-cull/low-before.jpg) | ![After](../log/brookwood-cull/low-after.jpg) |
| High control | ![Before](../log/brookwood-cull/high-before.jpg) | ![After](../log/brookwood-cull/high-after.jpg) |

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

Hashes give the first 16 hexadecimal digits of SHA-256 on each original PNG before JPEG compression. A single hash means both complete digests matched. The opening pair retains the changing performance overlay.

| Bearing / tilt / m | Low before → after | High before → after | Matched shadow draws Low / High | Low hashes | High hashes |
| --- | ---: | ---: | ---: | --- | --- |
| -154 / 82 / 150 | 1,793,440 → 1,430,932 | 3,565,947 → 3,565,947 | 94 / 110 | e04f0a81a16f1ebf → bd2dd5c934b108c5 | 036ff6771afa18ed → 2737b1ec2b78cf3e |
| -135 / 82 / 150 | 1,313,820 → 951,312 | 2,566,759 → 2,566,759 | 94 / 110 | cdc6e0f9612b0faa | 408349a8652afeff |
| -115 / 82 / 150 | 1,305,570 → 943,062 | 2,506,508 → 2,506,508 | 94 / 110 | f347094ad59b3722 | 5aafa958abf96ac3 |
| -106 / 82 / 150 | 1,218,257 → 855,749 | 2,411,473 → 2,411,473 | 94 / 110 | ff88b878e5788746 | 38e0c6f97490abb7 |
| -101 / 82 / 150 | 1,218,257 → 855,749 | 2,411,473 → 2,411,473 | 94 / 110 | 7a45c22752f5ae93 | f5965f56b6831b14 |
| -97 / 82 / 150 | 1,218,147 → 855,639 | 2,409,675 → 2,409,675 | 94 / 110 | 683c6f7953a17db0 | d19382fd2272d11f |
| -93 / 82 / 150 | 1,217,987 → 1,217,987 | 2,409,356 → 2,409,356 | 94 / 110 | 348ef050f804815a | 837b524341b11181 |
| -87 / 82 / 150 | 1,226,522 → 1,226,522 | 2,425,116 → 2,425,116 | 94 / 110 | 8a473b2626c854e9 | 5280c9ae78c309c7 |
| -80 / 82 / 150 | 1,245,693 → 1,245,693 | 2,465,814 → 2,465,814 | 94 / 110 | 9b1aef05575edac9 | ea0547f39a68bf9a |
| -65 / 82 / 150 | 1,565,534 → 1,565,534 | 3,135,251 → 3,135,251 | 94 / 110 | 3ecb6451a56d1e4f | fbb3fc730def1870 |
| -40 / 82 / 150 | 1,495,810 → 1,495,810 | 2,795,447 → 2,795,447 | 94 / 110 | 25c8c4a87b9da125 | bd3c5fa645501cce |
| 0 / 82 / 150 | 1,587,880 → 1,587,880 | 3,139,777 → 3,139,777 | 94 / 110 | 76c18458c9b26dc6 | 8922a4cc93515a78 |
| 0 / 65 / 150 | 1,596,148 → 1,596,148 | 3,175,345 → 3,175,345 | 94 / 110 | 4fcd5249b3118d85 | a6fe2bdc9be275ea |
| 0 / 50 / 150 | 1,594,883 → 1,594,883 | 3,174,080 → 3,174,080 | 94 / 110 | ed3e76d9b42309d3 | d59335434ef7f99d |
| 0 / 32 / 150 | 1,538,123 → 1,538,123 | 2,967,200 → 2,967,200 | 94 / 110 | 7840407b3b2e092a | 3addfd8e6767f40c |
| 0 / 17 / 150 | 1,240,682 → 1,240,682 | 2,447,779 → 2,447,779 | 94 / 110 | 2d3a747de94a4413 | 48f16bb860541181 |
| 0 / 17 / 350 | 1,240,682 → 1,240,682 | 2,447,779 → 2,447,779 | 94 / 110 | a19e7cbae7e9fd9c | b842ec5419c158de |
| 0 / 35 / 700 | 1,594,087 → 1,594,087 | 3,194,708 → 3,194,708 | 90 / 110 | 5f32d5971865ef92 | 1dc287e969c0d1d6 |
| 0 / 50 / 1450 | 1,226,622 → 1,226,622 | 3,557,472 → 3,557,472 | 71 / 113 | ec1e1a5835d59b96 | f3ef0d588828e303 |
| 0 / 50 / 3000 | 1,237,192 → 1,237,192 | 4,667,244 → 4,667,244 | 93 / 155 | d644d0d8fa2ac7c1 | 7a57bbb10572e558 |
| -95 / 57 / 3000 | 1,586,928 → 1,586,928 | 4,203,949 → 4,203,949 | 93 / 155 | 0d3abc86597ee3ff | 7544c85c18020786 |
| -154 / 77 / 1100 | 1,650,564 → 1,650,564 | 4,763,951 → 4,763,951 | 96 / 127 | 14e7f7c927284d0b | d2c655313864a9c8 |
| -154 / 82 / 150 | 1,790,718 → 1,428,210 | 3,562,550 → 3,562,550 | 108 / 130 | 9a86447d57cbf0c1 | 6bfd4a31c8c1c76e |

| View | Low | High |
| --- | --- | --- |
| Turn −93° | ![Turn −93° low](../log/brookwood-cull/low-6.jpg) | ![Turn −93° high](../log/brookwood-cull/high-6.jpg) |
| 3,000 m | ![3,000 m low](../log/brookwood-cull/low-19.jpg) | ![3,000 m high](../log/brookwood-cull/high-19.jpg) |

Registered on 28 December 2026, Eastern. The first run at 20:28:34–20:30:21 passed TypeScript, 22 focused tests, data bake and a 45-output visitor build with zero leaks. The second ran at 20:31:27–20:33:39. Gallery compression ran at 23:32:16–23:32:18 and produced eight JPEGs totalling 982,902 bytes. Rebuild the site and refresh the normal bakes before release. No pipeline input changed.
