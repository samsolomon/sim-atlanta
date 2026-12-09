# Greystone Oval-side approach

Owner is Codex on `samsolomon/piedmont-greystone-approach`. State is ready for review. The PR carries the current head. Studio measured `25ea7a3bb22f3ce78ba18f4c16ad5850afe295c7` against `9acfd0fea6076d7cad052502e5ed81b6d20dce4b`. The application, pipeline and performance harness trees remained identical after rebasing over the Android tooling in #912.

[Matched City stills and cameras](../log/piedmont-greystone-approach/README.md)

## Placement and evidence

The Conservancy’s straight-on and oblique photos show the west entry, a broad curved concrete forecourt, and the asphalt walk meeting it at grade. The forecourt is about 13 × 23 m in City, from x 1578.4 to 1591.3 and z −3553.8 to −3530.8. I traced the footprint from World Imagery and aligned it to the west face of way 182313892. The footprint and material tint are estimates. The staged 3DEP grid ranges from 271.0 to 271.2 m NAVD88 around the pad. The High mesh drapes the finish onto the drawn ground triangles with a 2 cm rendering clearance and shares Greystone’s existing stone batch. The work stays west of the reserved Eastside Trail strip. [Front photograph](https://piedmontpark.org/wp-content/uploads/2020/11/Greystone-Front-1.jpg) · [Oblique photograph](https://piedmontpark.org/wp-content/uploads/2019/03/Picture-1-Greystone.jpg) · [Archived building footprint](https://www.openstreetmap.org/way/182313892) · [World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9)

The connecting walk ways 182313908 and 182313926 pass the west approach. The granite steps photographed farther uphill are distinct from the doorway forecourt. Archived ways 182398389 and 182398391 record 16 and 17 steps west of the building. The study did not register retaining cheeks or a raised stair landing at the doorway. The change preserves the path and existing steps. [Conservancy self-guided tour, stop 17](https://piedmontpark.org/wp-content/uploads/2017/12/Piedmont-Park-Conservancy-Self-Guided-Tour.pdf#page=3) · [First step control](https://www.openstreetmap.org/way/182398389) · [Second step control](https://www.openstreetmap.org/way/182398391)

The across-lake night photograph shows warm pool-deck globes and building openings. The west forecourt is out of frame. I found no full-night photo registering the west doorway and paving under ordinary park lighting. City keeps the existing Greystone fixtures, windows and light pools. [Night exterior across the lake](https://www.flickr.com/photos/31171751@N00/5167519050) · [Contractor’s pool-side day view](https://www.gayconstruction.com/wp-content/uploads/2019/09/Greystone-5.jpg)

## Verification

`pnpm test` passed on the rebased rendering head, with 2,303 web tests passing and one existing skip. `pnpm build` generated 253 share entries. The two normal-orbit viewpoints were checked at 14:00 and 23:00.

`pnpm audit:ground` completed the High full-board pass on the first attempt on the rebased rendering head. Its Greystone layer recorded 18,679 samples and zero penetrations. The tighter forecourt-only pass sampled 108 triangles at 0.25 m spacing, with 17,799 samples and zero penetrations. Its 17,714 near-planar samples fall within the audit’s ±3 cm window because the paving clearance is deliberately 2 cm. Both Low full-board attempts reached the 210-second timeout and exited 124. The retry used a fresh Chrome profile. Neither Low attempt returned an audit result. Low adds no forecourt geometry.

Review (Grok, e07aa4505): MERGEABLE; 0 confirmed, 0 plausible, 0 dismissed

Review (Claude, e07aa4505): MERGEABLE; 0 confirmed, 0 plausible, 1 dismissed

The reviewed patch was unchanged by the rebase. I checked Claude’s possible paving flicker at 150 m, at bearings 84°, 87°, 90°, 93° and 96°, at 14:00 and 17:00. The surface stayed stable as the camera orbited, including where the moving shadow crossed it.

| Measurement | Base | Head |
| --- | ---: | ---: |
| Low east-walk peak heap, individual MB | 348, 348, 349 | 349, 348, 348 |
| Low east-walk peak heap, median MB | 348 | 348 |
| Low east-walk heap after final collection, MB | 324, 323, 323 | 323, 323, 323 |
| Low east-walk peak geometry, MB | 173 | 173 |
| Low east-walk final geometry, MB | 172.7 | 172.7 |
| High default day programs | 99 | 99 |
| High default day draws | 193 | 193 |
| High default night programs | 99 | 99 |
| High default night draws | 222 | 222 |
| High board day programs | 94 | 94 |
| High board day triangles | 6,605,207 | 6,605,326 (+119) |
| High board day draws | 431 | 431 |
| High board night programs | 94 | 94 |
| High board night triangles | 7,006,049 | 7,006,168 (+119) |
| High board night draws | 482 | 482 |
| High board day, east=1 programs | 94 | 94 |
| High board day, east=1 triangles | 6,730,596 | 6,730,715 (+119) |
| High board day, east=1 draws | 435 | 435 |
| High board night, east=1 programs | 94 | 94 |
| High board night, east=1 triangles | 7,131,046 | 7,131,557 (+511) |
| High board night, east=1 draws | 486 | 486 |
| Low Greystone 150 m geometry, east=1, MB | 173 | 173 |
| High board night draws, frozen clock | 482 | 482 |
| High board night triangles, frozen clock | 7,008,409 | 7,008,528 (+119) |
| High board night draws, east=1, frozen clock | 486 | 486 |
| High board night triangles, east=1, frozen clock | 7,133,798 | 7,133,917 (+119) |

The frozen-clock trace found the same draw owners and materials on both builds. Greystone’s existing draw accounts for all 119 added triangles. The 511-triangle change in one moving-clock median includes frame-to-frame scene variation. The three current Low walks per build have the same peak distribution.

Deploy with `pnpm data:bake` from the current staged data before rebuilding `web/dist`. The application source changes invalidate the downtown transport bake fingerprint. The PR is ready for review at the two pinned City cameras. The small dog enclosure follows in its separate dispatch.
