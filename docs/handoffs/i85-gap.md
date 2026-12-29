# I-85 viaduct gap at the Midtown edge · Refs #1394

Branch `samsolomon/i85-gap`. Status: **built; stills, bake, strip-off build and `test:perf` done.**

## What was wrong
r16's I-85 deck ends at x 1800. East S1 maps the last 300 m as two bridge ways with no heights, so the kit left them undrawn (a way cut at both ends with no profile is skipped) and traffic got no height there: no cars were drawn.

## The change
- `web/scripts/tiles/roads/midtown-i85.study.ts` has the road kit draw both ways at the levels in `pipeline/prototypes/ga400/i85-join.json` (copied unchanged from `samsolomon/i85-road`), then cuts at x 1800 and z −6500. Result: `web/src/terrain/i85-viaduct.json`.
- `web/src/terrain/i85-viaduct.ts` gives East S1's two bridge runs that deck, and East S1's far form the same deck, lines included, so the markings do not stop at x 1800 when seen from r16.
- Lane dashes are timed from the strip run's start. Within 20 m of x 1800 the 12 cm kit lift and r16's crown ease in, so the heights carry on from r16.

## Price
| | Low | High |
|---|---:|---:|
| Deck triangles (East S1 near or far: same faces) | +3,347 | +3,347 |
| Columns and caps (47 boxes, one instanced mesh) | +564 | +564 |
| New programs, textures | +0 | +0 |

Measured in City (before and after, same camera): Low +3,911 triangles with no traffic on the deck, up to +4,295 with it. High up to +6,941, which includes the shadow pass. Draws: +0 for the deck itself; +1 (High up to +2) in views where cars now show on it, because before none were drawn there. The far form is the deck's own faces welded, about 100 KB of vertices; near is about 180 KB; the pack adds 103 KB of JSON (31 KB gzipped).

East S1's verified Low bound (`scripts/tiles/s1-proof.ts`, strip candidate only) rose from 331,095 to 337,789: its count charges a shadow-casting mesh twice. Without the new number the candidate falls back to 470,000. The bake and `s1-bake`, `bridge`, `residency` and `release` tests pass with it.

Against the join's 27,732 spare Low triangles, taking the conservative charge: 6,694 for the deck in S1's bound plus 564 for columns is 7,258; the strip's own I-85 is priced at about 6,600 there (`docs/plans/ga400-bridges.md`), leaving about 13,900. The 27,732 is from the join's plan and was not measured again.

## Checked offline, on real East S1 data
- Tread sides, every painted line and the centreline height at z −6500 match the join file (`src/terrain/i85-viaduct.test.ts`).
- Heights at x 1800 are within 8 cm of r16's, drawn by r16's own code.
- Traffic rides the deck, 266.8 to 268.9 m, largest step 4 cm per 3 m.
- Columns: nearest mapped road centreline is 5.0 m (a motorway link); Armour Drive 7.9 m; a footway 6.5 m.
- Piedmont Road and ways 9236868, 483808688 and 814526893 lie east of x 2200, under the strip's part, not this one.
- East S1 maps no water, so no column was tested against a creek.

## Stills
[High](../log/i85-gap/high-before-after.jpg) and [Low](../log/i85-gap/low-before-after.jpg), before and after, day and night: from Midtown, the board-edge end, the x 1800 join, the side, and far.

## Perf
`pnpm test:perf` on 7223c6d07 before the rebase (now e2690b359; untimed, Studio lock): passed, 0 retries, no ceiling raised. Low 1,243,265 triangles / 166 calls / 82 programs, heap after GC 289 MB; High 2,846,457 / 218 / 97; `high-visit` programs 98 of 100, unchanged by this (it adds no program). Lowest Low triangle room: `low-christmas-midtown` 1,522,704 of 1,528,000. `low-r16` heap after GC reads 346 MB against a 340 target (that row has no heap ceiling); no base run was made to compare.

## Tests
Rebased onto main at b4c1e4ae6. On e4d577134: `data:bake`, the strip-off build (`CHECK_STRIP_OFF=1`) and `tsc` pass. Full web suite: 3,799 passed, 20 skipped, 4 failed, none from this diff:
- `christmas-midnight`: port 5173 was taken by another server.
- `holiday-card` (2): passed when run alone.
- `house-upload`: `__ATLANTIC_DECK__ is not defined`, a flag main's Atlantic Station deck added. Worth telling its owner; not checked on a clean main.

The stills and `test:perf` were run before that rebase and not repeated after it.

## Not checked
- No phone run. No CPU or heap trace beyond what `test:perf` reads.
- No lamps were added; r16's end has none in these views, and the deck is as dark as r16 at night.
- The kit's parapets start at x 1800; r16's deck has none, so they begin at the join.
- Traffic is checked by height offline and seen in stills, not watched in motion.
- The strip side of the join is the GA 400 owner's; only this side is tested against the file.
- No Studio review yet (the lead runs Codex).

## Deploy
`sections.ts` changed, so the staged ground bake is stale: `pnpm data:bake`, then rebuild `web/dist`. No data pipeline change and no worker change.

## Aerial reference
[USGS NAIP, flown 7–8 October 2023](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage?bbox=-84.3735,33.8094,-84.3675,33.8130&bboxSR=4326&imageSR=3857&size=1200,864&format=jpg&f=image) (public domain; linked, not committed). It shows both directions on one wide viaduct over this stretch, and no creek under it that I could see.
