# I-85 viaduct gap at the Midtown edge · Refs #1394

Branch `samsolomon/i85-gap`. Status: **built and checked offline; stills, build, bake and perf wait for R83.**

## What was wrong
r16's I-85 deck ends at x 1800. East S1 maps the last 300 m as two bridge ways with no heights, so the kit left them undrawn (a way cut at both ends with no profile is skipped) and traffic got no height there: no cars were drawn.

## The change
- `web/scripts/tiles/roads/midtown-i85.study.ts` has the road kit draw both ways at the levels in `pipeline/prototypes/ga400/i85-join.json` (copied unchanged from `samsolomon/i85-road`), then cuts at x 1800 and z −6500. Result: `web/src/terrain/i85-viaduct.json`.
- `web/src/terrain/i85-viaduct.ts` gives East S1's two bridge runs that deck, and East S1's far form the same deck, lines included, so the markings do not stop at x 1800 when seen from r16.
- Lane dashes are timed from the strip run's start. Within 20 m of x 1800 the 12 cm kit lift and r16's crown ease in, so the heights carry on from r16.

## Price
| | Low | High |
|---|---:|---:|
| Deck triangles (East S1 near) | +3,347 | +3,347 |
| Columns and caps (47 boxes, instanced) | +564 | +564 |
| Far form, instead of near | +1,994 | +1,994 |
| Draws, programs, textures | +0 | +0 |

Memory: about 180 KB of vertices near, 60 KB far; the pack adds 103 KB of JSON (31 KB gzipped). Counted offline from the built meshes, not from a running City. High's shadow pass draws the deck again.

Against the join's 27,732 spare Low triangles: this takes 3,911 if East S1 is charged in that view, and the strip's own I-85 is priced at about 6,600 there (`docs/plans/ga400-bridges.md`), leaving about 17,200.

## Checked offline, on real East S1 data
- Tread sides, every painted line and the centreline height at z −6500 match the join file (`src/terrain/i85-viaduct.test.ts`).
- Heights at x 1800 are within 8 cm of r16's, drawn by r16's own code.
- Traffic rides the deck, 266.8 to 268.9 m, largest step 4 cm per 3 m.
- Columns: nearest mapped road centreline is 5.0 m (a motorway link); Armour Drive 7.9 m; a footway 6.5 m.
- Piedmont Road and ways 9236868, 483808688 and 814526893 lie east of x 2200, under the strip's part, not this one.
- East S1 maps no water, so no column was tested against a creek.

## Deploy
`sections.ts` changed, so the staged ground bake is stale: `pnpm data:bake`, then rebuild `web/dist`. No data pipeline change and no worker change.

## Aerial reference
[USGS NAIP, flown 7–8 October 2023](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage?bbox=-84.3735,33.8094,-84.3675,33.8130&bboxSR=4326&imageSR=3857&size=1200,864&format=jpg&f=image) (public domain; linked, not committed). It shows both directions on one wide viaduct over this stretch, and no creek under it that I could see.
