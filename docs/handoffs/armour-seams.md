# Row joins at Hulsey and Brookwood

Owner is `armour-seams`. The branch was rebased on `82d96fef6` after Armour MARTA PR #935. It also includes main through `4cf4d5840` as a clean integration with the later BeltLine frontage work. The release suite, staged bake and production build passed. The fix covers joins between built rows. The east residency and ground-detail decision stays with the coordinator.

The first marked view is Hulsey Yard, where the King Memorial and Sweet Auburn boards meet at z = 280 and the east strip starts at x = 1800. The modelled rail gap in that view is across an unloaded East S10 and its coloured far form. The independent break at the west end of S10 occurs with both King and S10 mounted. It is a break in the drawn rail and deck sections.

- Rejoined three single-part OSM footprints across pinned rows from the pinned clips. The first-loading row owns each whole footprint, so the building is already present if the next row has not mounted. Its original clipped ring still places the foundation on its own drawn ground. The window and roof meshes use the existing batches. The other 31 candidates keep their original detailed pieces and finishes, including all 23 that cross an optional east row. The narrower set also preserves the finishes on the nearby pinned blocks that had different treatments on each side.
- Aligned the five continuing ground ways at King / S10 and the five at S10 / S9. The shared end section uses the two archived directions and registered DEM samples. King supplies a textured tread with a flush railhead. Hulsey tapers its raised rail to that tread at the join.
- The MARTA decks and four rail strips share the original King Memorial terminal cross-section at x ≈ 1785. Its top is 322.204 m NAVD88, using the interpolated lidar bed and the existing deck rise. S10 draws the extension from that section and the two renderers share ballast, sleeper and rail finishes. Both viaduct sections also share their drawn cut across z = 280. The simulated train path is unchanged.
- Regenerate the footprint fixture from the pinned OSM context packets with `.venv/bin/python pipeline/scripts/row_seam_buildings.py`. Run `pnpm data:bake` before building and redeploying. The placeholder bake still uses the published row-local footprints.

## Camera checks

Use `?view=city&q=high&speed=0&t=2026-11-20T14:00:00-05:00` with the following camera options. Full night uses 22:00.

| Camera parameters | What to look for |
| --- | --- |
| `east=1&cam=1890,273,42,58,495` | Hulsey marked scene. The two roof cuts west of the tracks are gone. The detailed-to-far boundary remains visible while S10 is unloaded. |
| `east=1&cam=1807,325,-71,65,150` | King / S10. Five joined ground tracks and the shared MARTA deck. The underpass to the east is separate work. |
| `cam=500,-4900,19,62,370` | Brookwood Station / Brookwood South. The WSB-TV building has one continuous roof. |
| `cam=-535,-1700,12,55,430` | North Band / Midtown South. The two warehouses retain their original per-row finishes. |
| `cam=-330,-3300,16,55,420` | Midtown Central / Midtown Upper. The generic parking deck retains its original per-row finishes. The fitted towers and multipart masses keep their separate models. |
| `cam=730,-5700,22,57,530` | Brookwood Station / R16. The existing fitted rail and seam building mount still cover the south edge. |
| `east=1&cam=1750,-6170,26,58,550` | R16 / S1. With R16 loaded, S1 appears as coloured far on High and white on Low. The Armour Yard rails terminate separately at the north board perimeter, z = -6500. |
| `cam=650,1100,165,58,520` | South Band / Summerhill North. The freeway continues in the existing geometry. Split buildings here are outside the selected ownership changes. |

Matched day and night stills are available for the [marked Hulsey view](../log/armour-seams/marked.jpg), the [King Memorial rail join](../log/armour-seams/west.jpg) and the [WSB-TV roof](../log/armour-seams/wsb.jpg).

The [matched S9/S10 stills at Sam’s camera](../log/armour-seams/resident.jpg) use the development residency override to hold both rows, moving from `cam=1820,337,-71,65,180` through S9 and ending at `cam=1890,273,42,58,495`. Both named rows were mounted for all four captures. The view held at 93 draws in daylight and 107 at night in both builds. The two-tier geometry tests also pin the two bridge sections and the five ground-track grades at z=280.

The full-board ground-contact audit completed on High and Low at 0.5 m spacing. It found zero High King ballast penetrations. The worst Low King ballast sample was 4.8 cm at x=1585, z=415, about 215 m west of the edited join.

## Performance

Initial matched production builds against `45a3d9cf9`, on the untimed Studio queue.

| View | Calls, base → head | Programs, base → head | Triangles, base → head | Geometry MiB, base → head |
| --- | ---: | ---: | ---: | ---: |
| High default, day | 150 → 150 | 95 → 95 | 4,736,137 → 4,735,391 | 213.9 → 213.9 |
| High full board, night | 478 → 478 | 93 → 93 | 7,029,417 → 7,028,549 | 208.6 → 208.6 |

All six Low east walks mounted East S1, S2 and S3, unmounted R16, S1 and S2, and finished with S3 resident. Peak geometry was 175.2 MiB and final collected heap was 324 MB in every run. Individual heap peaks were 351, 351, 351 MB on base and 351, 351, 355 MB on head. The median held at 351 MB. The highest head reading reached the 355 MB ceiling.

After narrowing ownership to the three verified roofs, the matched High default view still used 150 draws and 95 programs. The High night board still used 478 draws and 93 programs. The three corrected day and night pairs above preserve the finished façades and lit windows.

The corrected Low east-walk pair peaked at 352 MB on base and 351 MB on head. Peak geometry held at 175.2 MiB and collected heap at 324 MB. Both runs finished with S3 resident after the same mounts and unmounts. The corrected build, clean bake, type check and targeted seam tests passed.

On the Armour MARTA base `82d96fef6`, the first-loading-owner pair held at 350 MB peak heap and 174.6 MiB peak geometry on both Low east walks. Collected heap was 324 → 325 MB. High held at 478 night-board draws and 93 programs, with 95 programs on the default daytime view.
