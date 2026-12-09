# Piedmont Park small dog enclosure

Owner is Codex. State is ready for review on `samsolomon/piedmont-dog-park`. The measured scene is `e01a63eb1dc3bcd36385289fc9ad220fe0906af7` against `327bf4f66fecf69c9e61c5335305e36919737162`.

[Matched stills and cameras](../log/piedmont-dog-park/README.md)

## Placement

The small enclosure follows the 20 archived nodes of OSM way 182396488 in their original order, including the closing node. In City it spans x 1814.59–1908.39 and z −3869.30 to −3809.75. The 2020 ground photo shows dark chain link above warm wood chips, with the paved approach against the enclosure. The February 2, 2026 WorldView-2 overview registers the perimeter against the same walk and park restroom. That overview predates the September renovation. I used a 1.25 m fence height and simplified posts and rails. Their widths and chip tint are visual estimates. [Archived enclosure](https://www.openstreetmap.org/way/182396488) · [Small enclosure ground photo](https://www.atlantaareaparks.com/wp-content/uploads/Piedmont-Park-Fulton-Atlanta-Midtown-Small-Dog-Park_c-1024x576.jpg) · [Dated overview](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=-84.37256291419514%2C33.78690505734869%2C-84.36975061742852%2C33.789872814548986&bboxSR=4326&size=1000%2C1269&format=jpg&f=image)

The Conservancy describes double-gated entry. The concrete approach runs along the southeast side in the overview and the archived path. The mapped concrete walk crosses the archived fence near (1904.05, −3853.92) and (1907.09, −3858.07). A 20.8 m section of the archived ring is omitted where the 2 m path clips and follows the corner, from about (1893.30, −3849.40) to (1908.06, −3861.50). The remaining rail centreline stays at least 1.24 m from the walk centreline. The nearest post corner clears the painted edge by 0.15 m. The two leaf positions and the apron boundary are unresolved at the available image resolution. The rendering leaves both unmodeled. Later renovation photos show benches and boulders in the large enclosure, so they do not register new fixtures in the small one. [Approach walk](https://www.openstreetmap.org/way/182302110) · [Conservancy entry information](https://piedmontpark.org/dog-parks/) · [2026 renovation photos](https://piedmontpark.org/dog-park-renovations-2026/)

The small ring is 21.06 m from archived trail way 182302109 and 19.38 m from the Beltline’s published built alignment for Northeast Trail section TRL-NET-1B. The 4.5–14.5 m west rail reservation misses the paint polygon by 4.88 m and the fence envelope by at least 4.78 m after a 0.10 m thickness allowance. The GIS line identifies the built trail. Its metadata gives no survey accuracy, so these are projected clearances for the scene. [Archived trail](https://www.openstreetmap.org/way/182302109) · [Built alignment](https://gis.beltline.org/server/rest/services/ABI_Trails_Sections_public/FeatureServer/0/17) · [Corridor mask](../log/piedmont-dog-park/corridor-day.jpg)

High posts and rails share S4’s existing `Decks and embedded rails` mesh and material. Both tiers paint the chips into the existing ground map. The open rails give the fence a silhouette without a solid panel. The large enclosure fence remains held for the rail strip. No ordinary full-night enclosure photos registered the entrance. The matched 23:00 stills show City’s existing night lighting.

## Verification

- `pnpm test` passed (2,316 web tests and 10 Worker tests, with one existing web skip). The Rust and pipeline suites passed. `pnpm build` and `pnpm data:bake` passed.
- Checked the matched High views from both sides of the trail and the Low Beltline view in Orca at 150 m by day and at 23:00. The High fence remains readable in silhouette at night and the Low view carries the chip paint. The corridor overlay shows the clear band.
- Main advanced to `327bf4f66` during the queue. `git range-diff` confirmed both reviewed patches survived the rebase unchanged. Local checks and measurements were rerun on the rebased branch.

| Measurement | Base | Head |
| --- | ---: | ---: |
| High default day draws | 194 | 194 |
| High default day programs | 99 | 99 |
| High default night draws | 222 | 222 |
| High default night programs | 99 | 99 |
| High board day draws | 431 | 431 |
| High board day programs | 94 | 94 |
| High board day triangles | 6,600,648 | 6,600,648 (+0) |
| High board night draws | 482 | 482 |
| High board night programs | 94 | 94 |
| High board night triangles | 7,009,956 | 7,009,956 (+0) |
| High board day, east=1 draws | 435 | 435 |
| High board day, east=1 programs | 94 | 94 |
| High board day, east=1 triangles | 6,726,047 | 6,726,047 (+0) |
| High board night, east=1 draws | 486 | 486 |
| High board night, east=1 programs | 94 | 94 |
| High board night, east=1 triangles | 7,135,355 | 7,135,355 (+0) |
| High S4 day, 150 m draws | 106 | 106 |
| High S4 day, 150 m programs | 95 | 95 |
| High S4 day, 150 m triangles | 4,576,224 | 4,577,622 (+1,398) |
| High S4 night, 150 m draws | 118 | 118 |
| High S4 night, 150 m programs | 95 | 95 |
| High S4 night, 150 m triangles | 4,575,533 | 4,576,931 (+1,398) |
| Low 150 m geometry, east=1, MB | 171.5 | 171.5 |
| Low east-walk peak heap, trials MB | [348, 348, 348, 348, 348, 348, 349] | [349, 348, 348, 348, 348, 348, 348] |
| Low east-walk after collection, MB | [324, 323, 323, 324, 323, 323, 323] | [324, 323, 323, 323, 323, 324, 323] |
| Low east-walk peak geometry, MB | [173, 173, 173, 173, 173, 173, 173] | [173, 173, 173, 173, 173, 173, 173] |
| Low east-walk modal peak heap, MB | 348 | 348 |

Deploy with `pnpm data:bake` and a rebuild of `web/dist` on the current staged packs. Review the matched day/night angles and clearance diagnostic in the PR.
