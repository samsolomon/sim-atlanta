# East far rail cost report

Owner: far-rail. Main inspected: `4cf4d5840`. Measurement spike only. The implementation decision belongs to the City coordinator.

Paint the ground runs from the existing east row context onto the far atlas. Append the elevated track ribbons, each with a deck top and two fascia quads per span, to the existing Lambert mass batch. Use the measured deck samples in S1 and the same Hulsey profile, approach tie, and seam cross-sections as the full guideway in S9/S10. The throwaway spike used the staged centreline geometry and a copy of the main Hulsey height profile. Its seam and abutment were approximate. For the implementation derive these from the full renderer's section inputs, including PR #939's x=1800 and z=280 joins when integrated.

| East row | Ground runs | Elevated spans | Added draws and programs | Added shipped row bytes | Added triangles | Added active merged geometry |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| S1 | 1 | 1 | 0 / 0 | 0 | 6 | 240 B |
| S9 | 15 | 38 | 0 / 0 | 0 | 228 | 9,120 B |
| S10 | 7 | 7 | 0 / 0 | 0 | 42 | 1,680 B |
| Total | 23 | 46 | 0 / 0 | 0 | 276 | 11,040 B |

The remaining eight east rows have no rail and add zero to every column. S10 includes two extra spans to reach the existing mounted King Memorial deck at x≈1785 on main. Recount after adopting the x=1800 seam from #939. Mesh bytes use 12 vertices at 18 bytes each and 18 indices at four bytes each per span. Held row arrays add up to another 11,040 B before merging. Ground paint reuses the existing texture dimensions and adds no triangles. The shared bundle adds 1,339 minified JS bytes and 670 gzip bytes across all JS chunks in the spike, including the A/B switch. There is no bundle addendum per row. No pipeline restaging or change to the far files is needed. Run `pnpm data:bake` for a release because the existing downtown street fingerprint includes all of `web/src`; the spike build and bake passed.

A row's far deck and painted land enter and leave the two meshes together via the existing `shown` gate. City runs the far tick before drawing, so it excludes mounted rows in the same frame the built area is visible. The existing synchronous cover call swaps in a held far row before unloading; cancellation uncovers it. Do not add a second layer to fade or a rail-specific residency decision. At the seam, share the mounted deck end profile and cross-section and clip the atlas paint to the row, including at oblique joins.

A cheaper version keeps the painted ground tracks and renders just the deck tops, for 2 / 76 / 14 triangles (92 total) and 3,680 B active merged geometry. The top-only form loses the depth cue from the fascia at Sam's oblique camera.

One matched Low east-walk pair used the same freshly baked production artifact with far rail switched off and on. Peak heap was 350 → 350 MiB, collected heap at finish was 324 → 324 MiB, and peak geometry was 174.6 → 174.6 MiB. Both runs started on the full board, mounted S1/S2/S3, unmounted R16/S1/S2, and finished with S3 alone in the east. At finish they used 58 draws and 80 programs, with 1,196,878 → 1,196,884 triangles. This route measures S1 only. The all-three-row bound for active and held rail mesh buffers is 22,080 B, excluding short-lived construction allocations.

Sam’s High daylight camera held at 78 draws and 95 programs, with 1,939,590 → 1,939,632 triangles. The rail corridor continues through far S10, with the ground strokes softer than the mounted tracks and both guideway decks readable. Matched stills and raw measurements are under `~/Developer/ref/codex-batch/far-rail/`. The spike source was reverted and the preview and Chrome sessions closed.
