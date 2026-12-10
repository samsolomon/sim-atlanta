# Boulevard Southeast underpass

The Hulsey underpass worker owns the crossing on `hulsey-underpass`. The City coordinator owns integration after the rail kinds and seam changes.

**Release 44.** Rebased onto main at `4cf4d5840` ahead of the rail-seam PR. This branch uses its own local formation and keeps main’s existing rail mounting. Fresh stills, the release suite and both production budgets passed. [PR #940](https://github.com/samsolomon/sim-atlanta/pull/940)

Boulevard Southeast passes under the west throat of Hulsey Yard at FRA crossing 717928R. OSM maps the road bore as `tunnel=yes`, `layer=-1` between the north and south approaches. The CSX mains and yard ways in the pinned East S9 and S10 packs cross it as ground track. The separately fitted MARTA deck stays with the existing guideway. [Bore 44062157](https://www.openstreetmap.org/way/44062157) · [North approach 569525459](https://www.openstreetmap.org/way/569525459) · [South approach 824979190](https://www.openstreetmap.org/way/824979190) · [LiDAR survey and FRA record](../king-freight-crossings.md)

The pinned 5 m bare-earth model drops from about 313.5 m NAVD88 on the yard to 307.5 m in the road. The rails took separate rides down that trough, and the terrain painter omitted the road's tunnel clip. Mesh isolation identified the orange wedge as the skirt on the East S9 far-mass mesh. With East S10 detailed and East S9 coarse, the far mesh's 40 m cells spanned over the low mouth. Both far rims now use the same pinned 5 m samples as the near terrain across the three far cells between x 1840 and 1960. Buildings and bridges stay in the far-mass batch.

The fitted roof grade uses 313.56 m NAVD88 from the class-17 returns. The bore pavement uses 307.69 m at the north control and an inferred 0.5% fall to the south. Roof coverage is about 27 m along the road, with an estimated 20 m clear opening including the separated walking bay. The soffit is estimated at 312.15 m NAVD88, and the two-lane clear envelope checks above 4.1 m. The pale fascia, steel band, retaining walls, posts and lamp blocks use estimated dimensions and placement. Daytime Street View shows the beam, a footway separated by a rail and posts, painted walls, and lights under the roof. No reliable full-night photograph was found. The night render uses the City's existing light and material treatment. [May 2025 Street View](https://www.google.com/maps/@?api=1&map_action=pano&pano=V20_F9nUuCK2qxJrK3c8xg&heading=0&pitch=0&fov=85) · [2016 street survey](https://www.flickr.com/photos/terrykearns/albums/72157675031265405/) · [Aerial](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=-84.37155,33.75075,-84.3704,33.7520&bboxSR=4326&imageSR=3857&size=650,650&format=jpg&f=image)

Reuse the source contexts and terrain packs. Run `pnpm data:grade` and `pnpm data:bake`, build the web bundle and stage the bakes with it for deployment.

The earlier Astra review caught the unequal far rims and the missing mesh regression. Both were fixed. The Sonnet review of the rebased code found no code defects and asked for a browser check. The final High and Low day and night views confirm the supported freight deck, continuous pavement, and closed terrain rim.

## Render evidence

| Camera | Before and after, day | Before and after, 22:00 |
| --- | --- | --- |
| Sam's `1807,325,-71,65,150` | [Before](../log/hulsey-underpass/wide-day-before.jpg) · [After](../log/hulsey-underpass/wide-day-after.jpg) | [Before](../log/hulsey-underpass/wide-night-before.jpg) · [After](../log/hulsey-underpass/wide-night-after.jpg) |
| Crossing `1855,319,-71,65,250` | [Before](../log/hulsey-underpass/site-day-before.jpg) · [After](../log/hulsey-underpass/site-day-after.jpg) | [Before](../log/hulsey-underpass/site-night-before.jpg) · [After](../log/hulsey-underpass/site-night-after.jpg) |
| Low crossing | [After](../log/hulsey-underpass/low-site-day-after.jpg) | [After](../log/hulsey-underpass/low-site-night-after.jpg) |
| Street level from the south | [Before](../log/hulsey-underpass/street-day-before.jpg) · [After](../log/hulsey-underpass/street-day-after.jpg) | [Before](../log/hulsey-underpass/street-night-before.jpg) · [After](../log/hulsey-underpass/street-night-after.jpg) |
| Low street level | [Before](../log/hulsey-underpass/low-street-day-before.jpg) · [After](../log/hulsey-underpass/low-street-day-after.jpg) | [Before](../log/hulsey-underpass/low-street-night-before.jpg) · [After](../log/hulsey-underpass/low-street-night-after.jpg) |

The street proofs use the same 42° lens and `__setView(-20, 88, 48, 1913, 310)` pose, with the dev orbit limit raised to 90°. City resolves the target height from the version's ground. The six isolated far-skirt triangles changed the wedge from orange to a hole with the same outline. [Isolation](../log/hulsey-underpass/site-day-isolated.jpg)

The straight south end of the trench grade left a dashed ink line across the road. The last 10 m now blend back to the drawn approach. The line clears in both tiers, and the pin tests check the pavement on either side of the former joint. All four street stills were refreshed.

At the High daytime crossing view, the bridge, grading and refined far terrain add 900 triangles. Draws are 128 → 128, programs 95 → 95 and resident geometry 239.1 → 239.1 MiB. High night at the same crossing is 145 → 145 draws and 95 → 95 programs. The Low night crossing adds 688 triangles at 111 → 111 draws and 80 → 80 programs. The Low close view holds 152.4 MiB of resident geometry.

The browser terrain solver at 0.5 m sampled the crossing at x 1875–1945, z 280–345. High went from 2,538 to nine penetrations, with the deepest dropping from 1.12 m to 3.4 cm. The residual contacts are inherited at the west approach, and none fell on the 10,116 ballast-tread samples. Low went from 632 penetrations to zero in 57,525 samples. The pinned High and Low tests measure the open envelope after the ballast cuts, including a continuous pavement profile and at least 4.1 m of clear vertical space. The standard `pnpm audit:ground` also completed on both tiers of the base board.

The local CI-equivalent run passed `pnpm data:grade`, `pnpm data:bake`, `pnpm test:release` with CI's browser skips, and `pnpm --filter web build:app`. It passed 2,371 web, 20 Rust, 41 Python and 10 Worker tests. The separate device gate and lock suite passed all 33 tests.

## Rebased production budgets

High night full board measured **478 draws and 93 programs** on both main and the rebased branch. Both rendered 7,029,417 triangles and held 208.6 MiB of geometry.

Three alternating pairs used one untimed Studio session and fresh production bakes on each revision.

| Pair | Peak heap MiB, main → branch | Heap after GC MiB | Peak geometry MiB |
| --- | ---: | ---: | ---: |
| 1 | 350 → 350 | 324 → 324 | 174.6 → 174.6 |
| 2 | 350 → 350 | 324 → 324 | 174.6 → 174.6 |
| 3 | 350 → 350 | 324 → 324 | 174.6 → 174.6 |

All walks were settled, started on the full board, and mounted East S1, S2 and S3 in that order. The local release suite passed 2,371 web, 20 Rust, 41 Python and 10 Worker tests after rebase. The grade and data bakes, type check and production build also passed.

### Earlier stacked-build Low east walk

| Run | Peak heap MiB | Heap after GC MiB | Peak geometry MiB |
| --- | ---: | ---: | ---: |
| 1 | 351 | 324 | 175.7 |
| 2 | 351 | 324 | 175.7 |
| 3 | 352 | 324 | 175.7 |

Each settled 384 × 692, DPR 1 walk started with R16 on the full board, mounted East S1 through S3 and ended with only S3 resident from that strip. Geometry clears 190 MiB. The third walk misses the absolute 351 MiB heap gate. The walk exercises the northern rows, while the crossing mounts in East S10. All three ended at 58 draws and 80 programs. Measurements used the requested untimed Studio queue and the production bundle, with one forced collection per sample second.

## Integration

The rail-seam PR will rebase after Boulevard. When adding its endpoint joins, sample the Boulevard formation for each freight way before choosing the join elevation. Keep the main terrain options and the local floor, paint and deck calls in `sections.ts`.
