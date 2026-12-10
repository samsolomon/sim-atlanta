# East far rail cost report

Owner: far-rail. Main inspected: `4cf4d5840`. Measurement spike only. The implementation decision belongs to the City coordinator.

Paint the ground runs from the existing east row context onto the far atlas. Append the elevated track ribbons, each with a deck top and two fascia quads per span, to the existing Lambert mass batch. Use the measured deck samples in S1 and the same Hulsey profile, approach tie, and seam cross-sections as the full guideway in S9/S10. The throwaway spike used the staged centreline geometry and a copy of the main Hulsey height profile. Its seam and abutment were approximate. For the implementation derive these from the full renderer's section inputs, including PR #939's x=1800 and z=280 joins when integrated.

| East row | Ground runs | Elevated spans | Added draws and programs | Added shipped row bytes | Added triangles | Added active merged geometry |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| S1 | 1 | 1 | 0 / 0 | 0 | 6 | 288 B |
| S9 | 15 | 38 | 0 / 0 | 0 | 228 | 10,944 B |
| S10 | 7 | 7 | 0 / 0 | 0 | 42 | 2,016 B |
| Total | 23 | 46 | 0 / 0 | 0 | 276 | 13,248 B |

The remaining eight east rows have no rail and add zero to every column. S10 includes two extra spans to reach the existing mounted King Memorial deck at x≈1785 on main. Recount after adopting the x=1800 seam from #939. Mesh bytes use 12 vertices at 18 bytes each and 18 indices at four bytes each per span. Held row arrays add up to another 13,248 B before merging. Ground paint reuses the existing texture dimensions and adds no triangles. The shared bundle adds 1,339 minified JS bytes and 670 gzip bytes across all JS chunks in the spike, including the A/B switch. There is no bundle addendum per row. No pipeline restaging or change to the far files is needed. Run `pnpm data:bake` for a release because the existing downtown street fingerprint includes all of `web/src`; the spike build and bake passed.

A row's far deck and painted land enter and leave the two meshes together via the existing `shown` gate. City runs the far tick before drawing, so it excludes mounted rows in the same frame the built area is visible. The existing synchronous cover call swaps in a held far row before unloading; cancellation uncovers it. Do not add a second layer to fade or a rail-specific residency decision. At the seam, share the mounted deck end profile and cross-section and clip the atlas paint to the row, including at oblique joins.

A cheaper version keeps the painted ground tracks and renders just the deck tops, for 2 / 76 / 14 triangles (92 total) and 4,416 B active merged geometry. The top-only form loses the depth cue from the fascia at Sam's oblique camera.

One matched Low east-walk pair used the same freshly baked production artifact with far rail switched off and on. Peak heap was 350 → 350 MiB, collected heap at finish was 324 → 324 MiB, and peak geometry was 174.6 → 174.6 MiB. Both runs started on the full board, mounted S1/S2/S3, unmounted R16/S1/S2, and finished with S3 alone in the east. At finish they used 58 draws and 80 programs, with 1,196,878 → 1,196,884 triangles. This route measures S1 only. The all-three-row bound for active and held rail mesh buffers is 26,496 B, excluding short-lived construction allocations.

Sam’s High daylight camera held at 78 draws and 95 programs, with 1,939,590 → 1,939,632 triangles. The rail corridor continues through far S10, with the ground strokes softer than the mounted tracks and both guideway decks readable. Matched stills and raw measurements are under `~/Developer/ref/codex-batch/far-rail/`. The spike source was reverted and the preview and Chrome sessions closed.

## Release 44 implementation

The implementation is based on `751179c3a` (#939). The original cost spike is retained above for comparison. The production decks use the same Hulsey section generator as the full renderer, including the terminal cross-section at King, the S10 alignment through x = 1800, and the shared cut at z = 280. The blended S9 deck approach uses the drawn far terrain at the abutment. The first implementation used the mounted track's grey-brown ballast and a rust centre. The final finish below replaces the rust. It uses the full track's angled seam sections where the published ground runs leave a row.

The triangle counts and row data cost are unchanged from the table. The finished shared bundle adds 2,161 minified JavaScript bytes and 957 gzip bytes across the JS chunks. The affected row contexts and far files are byte-identical in both production builds. Run `pnpm data:bake` before the release build. The release can reuse its staged pipeline inputs.

| Sam's fixed camera | Draws | Programs | Triangles |
| --- | ---: | ---: | ---: |
| Day, S10 far | 78 → 78 | 95 → 95 | 1,940,098 → 1,940,140 |
| 22:00, S10 far | 92 → 92 | 95 → 95 | 1,940,115 → 1,940,157 |

[Day before](../log/east-far-rail/day-before.jpg) · [Day after](../log/east-far-rail/day-after.jpg) · [22:00 before](../log/east-far-rail/night-before.jpg) · [22:00 after](../log/east-far-rail/night-after.jpg)

The unit test mounts a rail row while its neighbour stays far. On the first tick after mounting, both the painted land and the deck's indices are absent from the submitted meshes, even before the 250 ms loading interval expires. That is the same tick City runs before drawing.

The standard High night board held at 478 draws, 93 programs and 7,029,746 triangles on both production builds. The staged bake and Vite build passed on both builds. TypeScript and 56 targeted tests passed on the implementation.

The production Low east walk held at 350 MiB peak heap, 325 MiB collected heap at the finish, and 174.6 MiB peak geometry on both builds. Both walks started on the full board, mounted S1/S2/S3, and unmounted R16/S1/S2. The finish drew 58 times with 80 programs on both builds, with six additional triangles for S1’s far deck.

[Day with S10 mounted](../log/east-far-rail/day-loaded.jpg). The same camera shows the full sleepers and rails with no rust paint under them. The developer probe confirmed that the far draw contains no S10 row.

## Residency diagnosis only

At Sam's marker (x = 1890, z = 273, orbit 495 m), the target is on S9, seven metres north of the S10 seam. The desktop screen rays land 46.25% on S9 and 37.50% on S10. The Low phone viewport lands 53.125% on S9 and 40.625% on S10. Both rows clear the 8% entry threshold. S9 is both under the target and the larger share, so S10 never wins the view choice. Once S9 is resident, the 1.5× takeover threshold and the 150 m target hysteresis favour keeping it. The 5 km orbit ceiling is irrelevant to this frame.

A local developer probe held S9, stepped into S10 to request it, and returned to Sam's camera. Adding S10 on High changed 78 → 88 draws, 1,940,140 → 2,419,635 triangles, and 239.4 → 262.0 MiB resident geometry. Programs held at 95. Time from the nearby view request to observed mount was about 1.3 s on the Studio desktop. It includes scheduling and frame observation. This estimates the extra visible High cost at the specified camera, and does not change any residency rule.

With Low's one-row cap, the production probe swapped S9 out before building S10. At the marked camera, the two resident sets measured 53 → 48 draws, 615,833 → 523,463 triangles, and 149.5 → 152.3 MiB resident geometry. The measured swap took about 1.2 s from request to mount, with approximately 1.0 s from S9 unmount to S10 mount. On the same page, collected heap was 300.5 MiB before the move and 304.7 MiB after the swap, with a 316.1 MiB peak sampled during the move. The Low heap measurement after the swap is from the nearby camera that requested S10. The matching-camera draw and geometry readings use a separate held-row view. These are local Studio proxies and do not measure two Low rows held together.

Review: Sonnet read the renderer at `e7785e9af` plus the loaded still and then-current handoff and reported no findings. The two initial attempts stalled in the configured advisor and were stopped. A read-only Sonnet run without user settings completed.

## Boulevard integration on #940

The initial measurements above were taken before the Boulevard merge. On `00a26fede`, the far atlas paint clips around the same roof footprint as the full Boulevard renderer. S10 owns the far roof and its track at the shared formation height. The restored road stays visible underneath. On mount the existing row gate removes the roof and treads with the other far geometry.

Before the finish correction, the integrated counts were 6, 228 and 77 triangles for S1, S9 and S10, respectively. The extra 35 in S10 are the roof, fascia and rust strips over the bore. The updated total is 311 triangles and 15,378 B of active merged geometry, with zero added draws, programs or row data bytes. The ground and deck seam tests passed after the rebase, including a test that pins the rust strips to the roof elevation.

At the same marked camera after #940, the [day](../log/east-far-rail/boulevard-day.jpg) and [22:00](../log/east-far-rail/boulevard-night.jpg) captures show the restored Boulevard road continuing beneath the roof and the freight strips on top. They held at 78 and 92 draws, respectively, with 95 programs.

## Final track finish after #941

The far tread uses the loaded track's 2.96 m ballast top, with paired dark rails at 1.435 m gauge and 0.15 m per rail. The clipped Boulevard roof treads use the same outline and finish. The boundary crop shows the two materials meeting at the S9/S10 edge. The loaded still was recaptured after the Boulevard and Extra Space roof merges, with both S9 and S10 mounted and neither in the far draw. The final counts are 6, 228 and 124 triangles for S1, S9 and S10, or 358 total with 18,480 B of active merged geometry.

[Boundary crop](../log/east-far-rail/boulevard-seam.jpg) · [Day, S10 far](../log/east-far-rail/boulevard-day.jpg) · [22:00, S10 far](../log/east-far-rail/boulevard-night.jpg) · [Day, S10 mounted](../log/east-far-rail/day-loaded.jpg)
