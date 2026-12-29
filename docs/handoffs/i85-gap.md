# I-85 viaduct gap at the Midtown edge · Refs #1394

Branch `samsolomon/i85-gap`. Status: **built; stills, bake, strip-off build and `test:perf` done.**

## What was wrong
r16's I-85 deck ends at x 1800. East S1 maps the last 300 m as two bridge ways with no heights, so the kit left them undrawn (a way cut at both ends with no profile is skipped) and traffic got no height there: no cars were drawn.

## The change
- `web/scripts/tiles/roads/midtown-i85.study.ts` has the road kit draw both ways at the levels in `pipeline/prototypes/ga400/i85-join.json` (copied unchanged from `samsolomon/i85-road`), then cuts at x 1800 (less a 15 cm overlap into r16, which removes ink pinholes) and z −6500. Result: `web/src/terrain/i85-viaduct.json`. Regenerate from `web/`: `I85_WRITE=1 npx vitest run -c scripts/tiles/roads/midtown-i85.config.ts`; without the variable it checks the pack against the kit. It is not in the default suite.
- `web/src/terrain/i85-viaduct.ts` gives East S1's two bridge runs that deck, and East S1's far form the same deck, lines included, so the markings do not stop at x 1800 when seen from r16.
- A bent whose cap would cross z −6500 slides back (`pierMinZ`, `terrain/piers.ts`); before this, one cap hung past the board edge. No other board's piers move.
- Lane dashes are timed from the strip run's start. Within 20 m of x 1800 the 12 cm kit lift and r16's crown ease in, so the heights carry on from r16.

## Price
| | Low | High |
|---|---:|---:|
| Deck triangles (East S1 near or far: same faces) | +3,349 | +3,349 |
| Columns and caps (34 and 13 boxes, one instanced mesh) | +564 | +564 |
| New programs, textures | +0 | +0 |

Measured in City before and after at the same camera, when the deck was 2 triangles smaller: Low +3,911 with no traffic on the deck, up to +4,295 with it; High up to +6,941 with the shadow pass. Draws: +0 for the deck itself; +1 (High up to +2) in views where cars now show on it, because before none were drawn there. Far vertices are about 100 KB, near about 180 KB; the pack adds 103 KB of JSON (31 KB gzipped).

**The strip ledger moves.** East S1's verified Low bound (`scripts/tiles/s1-proof.ts`, strip candidate only) rose by 6,698, from 331,095 to 337,793: its count charges a shadow-casting mesh twice. Without the new number the candidate falls back to 470,000. `docs/handoffs/winter-point.md` still lists 331,095; I did not edit it. Against the join's 27,732 spare Low triangles, charging the bound rise plus 564 for columns (7,262) and the strip's own I-85 at about 6,600 (`docs/plans/ga400-bridges.md`) leaves about 13,900. The 27,732 is from the join's plan and was not measured again.

## Checked offline, on real East S1 data
- Tread sides, every painted line and the centreline height at z −6500 match the join file (`src/terrain/i85-viaduct.test.ts`).
- Heights at x 1800 are within 8 cm of r16's, drawn by r16's own code.
- Traffic rides the deck, 266.8 to 268.9 m, largest step 4 cm per 3 m.
- Columns, as built in City: the nearest column face is 1.9 m from a road's edge (a one-lane motorway link), then Armour Drive 2.5 m, a wider link 2.7 m, a sidewalk 4.9 m.
- Piedmont Road and ways 9236868, 483808688 and 814526893 lie east of x 2200, under the strip's part, not this one.
- East S1 maps no water, so no column was tested against a creek.

## Stills
Before is main at b4c1e4ae6, after is this branch; day and night.
- [High](../log/i85-gap/high-before-after.jpg): the x 1800 join from r16 (East S1 in its far form), far, Midtown and the board edge at night.
- [High, day](../log/i85-gap/high-day-before-after.jpg): Midtown, from above (beside the NAIP link below), board edge.
- [Low](../log/i85-gap/low-before-after.jpg): Midtown, board edge, the join, under the deck.

The "Far" row is a distant camera with East S1 still in its near form; East S1's far form is what the r16-side row shows. The near ground shows no road under the deck (it never painted one there). These stills predate the far map's change: East S1's far map no longer paints the two ways it decks. The deck casts a shadow on High; the columns cast none.

## Perf
`pnpm test:perf` on d5e415bfd (now 07807d657 after rebasing; untimed, Studio lock): passed, 0 retries, no perf ceiling raised. Low 1,243,265 triangles / 166 calls / 82 programs, heap after GC 289 MB; High 2,846,457 / 218 / 97. No new program. Tightest Low triangle row: `low-christmas-midtown`, 1,522,704 of 1,528,000; main at b4c1e4ae6 reads the same, so this change does not move it.

The `LOW` and `HIGH` rows above do not draw this deck. Rows that reach the east side, heap after GC / peak in MB against their ceilings: `low-east-walk` 338 / 347, `low-east-seams` 325 / 338, `low-east-far` 350 / 351 (ceilings 370 / 400), `high-east-walk` 428 / 438 (460 / 460). Programs: `high-r16` and `high-visit` 98 of 100. `low-r16` heap after GC is 347 MB against a 340 target (no heap ceiling on that row); no base run was made to compare.

## Review
Codex round 1 on 4830efb67, one P2: in the strip build, `fitRim` took the buffer's tail for East S1's far skirt, but the I-85 deck is appended after it. It moved two deck heights, removed deck triangles and left the north skirt wall. `farMasses` now records where its skirt ends and `fitRim` uses that. `tiles/rim.test.ts` covers the rim ready first and published later; both failed before the change.

Codex round 2 (the last) on ee1a382b9: the seam test skipped every height if an r16 carriageway vanished, and the far map painted the two I-85 ways on the ground under the far deck. The test now requires r16 tread beside each sample (checked by removing each carriageway), and `farRoads` leaves out the roads `farI85` decks, through one predicate (`onFarDeck`), with a test that failed before.

## Tests
Rebased onto main at 0766be965, no conflicts. On 90dcf0633: `data:bake` (S1 bound unchanged at 337,793), the strip-off build (`CHECK_STRIP_OFF=1`), `tsc` and the full web suite: 3,839 passed, 20 skipped, 1 failed. The failure is `house-upload`, `__ATLANTIC_DECK__ is not defined`, which also failed on a clean checkout of 01130a896.

The stills and `test:perf` predate both Codex rounds; the far map's paint change has not been seen in a still.

## Not checked
- The join was never shot with r16 and East S1 both in their near forms.
- No phone run. No CPU or heap trace beyond what `test:perf` reads.
- `test:perf` was not repeated after the 15 cm overlap (2 triangles), and only the two join views were re-shot after it.
- No lamps were added; r16's end has none in these views, and the deck is as dark as r16 at night.
- The kit's parapets start at x 1800; r16's deck has none, so they begin at the join. Northbound, a few lane dashes look split there: r16 and the strip time theirs differently.
- Traffic is checked by height offline and seen in stills, not watched in motion.
- The strip side of the join is the GA 400 owner's; only this side is tested against the file.
- The rim fix is tested on the meshes, not seen in a strip-build still.

## Deploy
`sections.ts` changed, so the staged ground bake is stale: `pnpm data:bake`, then rebuild `web/dist`. No data pipeline change and no worker change.

## Aerial reference
[USGS NAIP, flown 7–8 October 2023](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage?bbox=-84.3735,33.8094,-84.3675,33.8130&bboxSR=4326&imageSR=3857&size=1200,864&format=jpg&f=image) (public domain; linked, not committed). It shows both directions on one wide viaduct over this stretch, and no creek under it that I could see.
