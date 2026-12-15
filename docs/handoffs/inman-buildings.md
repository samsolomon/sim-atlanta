# Inman Park buildings: North Highland Steel (item 3)

Owner: the inman-buildings worker, branch `samsolomon/inman-buildings`. Rebuild only: no `pnpm data`, no `data:bake`, no worker change.

## A correction to the proposal

The 2012 photo of an [old brick base with grey corrugated upper floors](https://commons.wikimedia.org/wiki/File:North_Highland_Avenue_in_Inman_Park_Village.JPG) is **200 N Highland Avenue**, the small block at the Highland bridge (OSM way 211062188), not North Highland Steel. Street View from 33.76145, -84.36080 heading 320 (November 2025) shows the same brick and grey walls. That block is not in an approved item and is unchanged. 240 N Highland is built as Street View shows it.

## What changed

`web/src/city/north-highland-steel.ts` dresses relation 4314932 through the existing building finish: red brick over a white ground floor with shopfronts, grey corrugated balcony bays, an orange entry tower with a blade sign reading HIGHLAND and STEEL, red awnings on the north-east bays, mustard walls over a brick base on the Eastside Trail side, and the pool court (patio, pool, lawn, orange umbrellas). Shared bays and lettering are in `web/src/city/inman-kit.ts`; heights (17 m, inferred) are in `web/src/city/inman-village.ts`. Windows, balconies, sign letters and lit panes go into the row's single building mesh (night styles -2 and -5): no new mesh, material or shader program.

Shared file: `web/src/square-board/sections.ts` takes three small edits (import, the `east-s8` scenery chain, `finishFor`). The second Inman Park worker builds on the same row; whichever merges second rebases there. `web/src/city/stream/` and `east-far.ts` are untouched.

## Sources (linked, none committed)

- N Highland front, day: Street View 33.76214, -84.35952 heading 310 (November 2025); listing photos [ext00](https://assets.aptamigo.com/GA/Atlanta/Apartment/n-highland-steel/ext00.jpg) and [ext07](https://assets.aptamigo.com/GA/Atlanta/Apartment/n-highland-steel/ext07.jpg).
- Dusk: [ext05](https://assets.aptamigo.com/GA/Atlanta/Apartment/n-highland-steel/ext05.jpg). It shows the blade sign lit (warm letters on red, white on blue), one warm wall light by the entry and mostly dark windows. No full-night photo was found, so **the night lighting is estimated** from that dusk frame: dark brick, a lit sign, the shopfronts warm, about a third of the windows lit.
- Trail side, a second angle: Street View 33.76259, -84.36029 heading 120 (August 2019; the newest pano there).
- Court: [ext19](https://assets.aptamigo.com/GA/Atlanta/Apartment/n-highland-steel/ext19.jpg), [ext26](https://assets.aptamigo.com/GA/Atlanta/Apartment/n-highland-steel/ext26.jpg) and Google satellite.

## Estimated

Height (17 m) and floor heights; bay widths and where they fall along the front; the north-east faces and the south-west end; the court's deck level, pool size and position; the rooftop units; which windows are lit at night and how brightly; shopfront and balcony lighting. The mustard trail side rests on a 2019 pano. Left out: the painted sunset mural on the court's parking deck (an artwork), shop and agency signs.

## Views

Day and full night from matched cameras, High; the Low tier day.

| View | Camera |
|---|---|
| Village | `/?view=city&east=1&q=high&cam=2870,-850,0,48,750` |
| N Highland from the west | `/?view=city&east=1&q=high&cam=2800,-840,40,62,330` |
| Front | `cam=2956,-930,330,62,200` |
| Trail side | `cam=2900,-960,110,60,170` |
| Court | `cam=2930,-945,200,35,190` |
| Close | `cam=2931,-901,240,68,55` (add `&dev&mindist=20`) |

Stills: [day](../log/inman-buildings/nhs-day.jpg), [night](../log/inman-buildings/nhs-night.jpg), [close](../log/inman-buildings/nhs-close.jpg), [Low](../log/inman-buildings/nhs-low.jpg).

## Budget

Timed `test:perf` entries `low-east-stay`, `-visit`, `-walk` and `-seams` (PERF_ONLY, through the lock) on main 26a82eb80 and this branch, geometry MB:

| Entry | main | this branch |
|---|---|---|
| stay | 130.5 | 130.5 |
| visit | 126.2 | 126.2 |
| walk | 187.7 | 187.7 |
| seams | 170.5 | 170.6 |

Those views barely reach the building, so the direct count is the better figure: North Highland Steel is 5.2k Low and 10.2k High vertices, about 0.23 MB Low at roughly 45 bytes a vertex. Programs are 81 Low and 97 High, unchanged; the stills runs show 81 and 96 on both sides.

## Checks

`tsc --noEmit` clean; `inman-village.test.ts` builds the finish and checks every vertex is finite, within 3.2 m of the footprint, inside the height, with both night styles present, Low under 75 percent of High and High under 30,000 vertices. The full web suite has 4 failures that also fail on unmodified main in this checkout, which has release-50 data: `row-rail.contract` (north band), `terrain-rail` (Civic Center) and two `ground-bake` stale-bake tests. Review: Grok, two rounds; round one asked for the roof plant to move inside the footprint and the entry tower to be closed at the back (both done); its claim that the sign lettering reads backwards was checked against renders and is wrong. Round two: no findings, MERGEABLE.
